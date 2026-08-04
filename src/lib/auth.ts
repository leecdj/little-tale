import { supabase } from '@/integrations/supabase/client';
import { resetRequestErrorMessage } from '@/lib/resetPasswordErrors';

/**
 * 현재 활성 child_profile id를 담는 localStorage 키.
 *
 * 🔴 **이름을 바꾸지 않는다.** `anon_`은 익명 시대의 잔재라 지금은 오해를 부르지만, 리터럴이
 * 여러 곳에 흩어져 있고(`storyPersistence.ts`·`MyLibrary.tsx`·테스트) 무엇보다 **키 마이그레이션
 * 코드가 없다** — 바꾸는 순간 기존 로그인 사용자의 브라우저에 옛 키만 남아 책장이 한 번 비어
 * 보인다. 이름값보다 그 대가가 크다(③-A 2026-08-03 판정).
 */
export const CHILD_PROFILE_KEY = 'anon_child_profile_id';

/**
 * 진행 중인 적재 1건. 이 함수는 **여러 마운트 지점에서 동시에** 불린다 —
 * `useAuth`가 App·TopNav 등에 각각 걸려 있고(훅이라 인스턴스마다 구독한다),
 * 거기에 책장의 `resolveChildProfileId`가 더해진다.
 *
 * 🔴 실측(2026-08-04, 프로덕션 빌드): 합치기 전 `/auth/v1/user`가 **4회 직렬**로 나갔다
 * (875·1112·1293·1474ms — supabase-js가 auth 작업을 내부 락으로 줄 세운다) + `child_profiles`
 * 3회. 프로필 키 도착이 2.25초로 밀렸고 그동안 책 조회는 시작조차 못 했다.
 * 왕복을 한 벌로 합치는 자리는 호출부가 아니라 **공유 자원인 이 함수**다.
 */
let ensureInFlight: Promise<string | null> | null = null;

/** 현재 user의 child_profile id를 조회→없으면 생성. localStorage에도 적재. */
export function ensureChildProfileForCurrentUser(): Promise<string | null> {
  if (ensureInFlight) return ensureInFlight;
  const run = runEnsureChildProfile();
  ensureInFlight = run;
  void run.finally(() => {
    if (ensureInFlight === run) ensureInFlight = null;
  });
  return run;
}

async function runEnsureChildProfile(): Promise<string | null> {
  /**
   * 🔴 `getUser()`가 아니라 `getSession()`인 이유(2026-08-04): `getUser`는 **서버 왕복**으로
   * 토큰을 검증한다. 여기서 필요한 건 "어느 계정의 프로필을 읽을까" 하나이고, 그 판정의
   * 권위는 클라이언트가 아니라 **RLS**다 — `parent_id`를 위조해도 Postgres가 검증한 JWT의
   * `auth.uid()`와 안 맞으면 조회·삽입이 막힌다. 즉 이 왕복은 안전을 더하지 않으면서
   * 첫 조회를 그만큼 늦춘다. 만료 토큰이면 `getSession`이 갱신하고, 갱신 실패면 null이라
   * 실패 방향도 같다.
   */
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) return null;
  const { data: existing } = await supabase
    .from('child_profiles')
    .select('id')
    .eq('parent_id', user.id)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  let id = existing?.id ?? null;
  if (!id) {
    const { data: created, error } = await supabase
      .from('child_profiles')
      .insert({ parent_id: user.id, name: '내 아이' })
      .select('id')
      .single();
    if (error) {
      console.error('ensureChildProfileForCurrentUser failed', error);
      return null;
    }
    id = created.id;
  }
  if (id) localStorage.setItem(CHILD_PROFILE_KEY, id);
  return id;
}

/**
 * 이메일 신규 가입 — **새 계정을 만든다**(`signUp`).
 *
 * 🔴 왜 `updateUser`가 아닌가 (2026-08-02, ADR-0031)
 * 옛 코드는 `upgradeToEmailAccount`(=`updateUser`)로 **현재 익명 세션에 이메일을 얹었다.**
 * 근거는 "이 화면에 오는 사람은 익명 세션을 갖고 있고, `signUp`은 새 계정이라 만들던 것이
 * 남의 것이 된다"였다. 익명 세션이 사라지면 그 전제가 통째로 뒤집힌다 —
 * **얹을 세션이 없어서 `updateUser`가 실패**하고, 보존할 익명 작업물도 존재하지 않는다.
 * (같은 판단이 `Login.tsx`에도 이미 적혀 있었다: "게이트 단계에는 아직 만들어진 책이 없고".)
 *
 * ✅ 실측(2026-08-02, `GET /auth/v1/settings` + 실제 왕복): `mailer_autoconfirm: true`라
 * 확인 메일 없이 **세션이 즉시 발급**된다 → 게이트가 요구한 로그인이 그 자리에서 완료된다.
 *
 * ⚠️ `session`을 함께 돌려준다. 훗날 이메일 확인이 켜지면 `signUp`은 **세션 없이** 성공을
 * 반환하고, 그러면 "가입은 됐는데 채팅에 못 들어가는" 상태가 된다. 호출부가 그 경우를
 * 성공으로 착각하지 않도록 사실을 그대로 넘긴다(침묵하는 실패를 만들지 않는다).
 */
export async function signUpWithEmail(
  email: string,
  password: string,
): Promise<{ ok: boolean; error?: string; code?: string; hasSession?: boolean }> {
  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
  // `code`를 함께 돌려준다 — 호출부가 "이미 가입된 이메일"을 **영문 문구가 아니라 코드로**
  // 판정할 수 있어야 한다. 문구는 언제든 바뀔 수 있고, 그때 실패 방향이 나쁘다.
  if (error) return { ok: false, error: error.message, code: (error as { code?: string }).code };
  return { ok: true, hasSession: !!data.session };
}

/**
 * 익명→정식 승격 (`updateUser` — uid 보존).
 *
 * ⚠️ **결제 화면의 익명 분기 전용 잔재다.** 게이트 ON에서 그 분기는 도달 불가이고
 * (`payStepGate`가 `isAnonymous`일 때만 `account` 단계를 연다), 익명이 사라지면 영구 사문화된다.
 * 신규 가입은 위 `signUpWithEmail`을 쓴다. 이 함수 제거는 `isAnonymous` 분기 정리와 한 몸이라
 * 후속 배치로 미룬다(ADR-0031 §작업 크기 — "이미 죽은 가지의 기계적 삭제").
 */
export async function upgradeToEmailAccount(
  email: string,
  password: string,
): Promise<{ ok: boolean; error?: string; code?: string }> {
  const { error } = await supabase.auth.updateUser({ email: email.trim(), password });
  if (error) return { ok: false, error: error.message, code: (error as { code?: string }).code };
  return { ok: true };
}

/**
 * GoTrue가 "이미 가입된 이메일"이라고 답했는가. 코드 우선, 문구는 폴백.
 *
 * 🔴 코드가 **둘**인 이유 — 호출 API마다 다르다(2026-08-02 라이브 실측):
 *   - `updateUser` → `422 email_exists`
 *   - `signUp`     → `422 user_already_exists` + "User already registered"
 * `signUp` 전환 때 이걸 안 넣으면 판정이 **영문 문구 정규식으로 강등**된다 — 원저자가
 * "문구는 언제든 바뀐다"며 코드 검사를 넣은 바로 그 취약함으로 되돌아간다. 그때 실패 방향은
 * "이미 계정이 있는 사람에게 로그인 탭 대신 날 에러를 보여주는 것"이라 나쁘다.
 */
export function isEmailAlreadyRegistered(r: { error?: string; code?: string }): boolean {
  if (r.code === "email_exists" || r.code === "user_already_exists") return true;
  return /already|registered|exists/i.test(r.error ?? "");
}

/** 기존 회원 로그인. */
export async function signInWithEmail(
  email: string,
  password: string,
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** 로그아웃 — 세션 종료 + 익명 child_profile 키 제거. */
export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
  localStorage.removeItem(CHILD_PROFILE_KEY);
}

/**
 * 비밀번호 재설정 메일 발송 (착지: /reset-password).
 *
 * 반환하는 `sentTo`는 **화면에 그대로 보여줄 정규화된 주소**다. 이 제품에서 오타 난 가입 주소를
 * 사용자가 자각할 수 있는 지점이 사실상 여기 하나뿐이라(ADR-0031 §이메일 검증 — 확인 메일을
 * 강제하지 않기로 한 대가), 발송 성공 문구가 "어디로 보냈는지"를 반드시 되읽어 줘야 한다.
 *
 * ⚠️ 성공(ok:true)은 **발송 요청이 접수됐다**는 뜻이지 도달했다는 뜻이 아니다. GoTrue는 계정
 * 열거 방지로 미가입 주소에도 200을 준다(실측 2026-08-03: 미가입 0.2s vs 실발송 2.6s).
 */
export async function requestPasswordReset(
  email: string,
): Promise<{ ok: boolean; error?: string; sentTo?: string }> {
  const target = email.trim();
  const redirectTo = `${window.location.origin}/reset-password`;
  const { error } = await supabase.auth.resetPasswordForEmail(target, { redirectTo });
  if (error) {
    // 공급자 원문은 콘솔로만 — ResetPassword.tsx:55가 정한 정책인데 이 함수만 누락돼 있었다.
    console.error("[reset-password] send failed:", error.message);
    return { ok: false, error: resetRequestErrorMessage(error.message) };
  }
  return { ok: true, sentTo: target };
}

// ── 승계(anon→기존 계정 로그인 시 진행중 책 이관)에 대한 메모 ─────────────────
// 클라이언트만으로는 불가능: 익명으로 만든 story는 익명 user 소유라, 다른 계정으로 로그인하면
// auth.uid()가 바뀌어 stories RLS(child_profile_id IN (… parent_id = auth.uid() …))가 그 UPDATE를
// 막는다(에러 없이 0행 = silent no-op). 진짜 승계는 SECURITY DEFINER RPC(서버측, 양쪽 소유 검증)가
// 필요하다. rare 케이스(대부분 신규=업그레이드라 id 보존이라 승계 불필요, 또는 시작 전 로그인)라
// MVP에선 보류한다. 필요해지면 `claim_anon_stories(anon_profile, target_profile)` RPC로 구현.
