/**
 * 약관 동의 이력 — 기록과 조회 (설계 §3-4 / 성공기준 S5).
 *
 * 두 가지 사실을 다룬다:
 *   1. **기록** — 누가·언제·어느 버전에 동의했는가. 분쟁 시 유일한 증거다.
 *   2. **조회** — 이미 동의한 유저에게 재동의를 강요하지 않기 위한 판정(전환율 보호).
 */
import { supabase } from "@/integrations/supabase/client";
import { LEGAL_VERSION } from "@/lib/legalVersion";

/**
 * 현재 유저의 동의 이력을 기록한다.
 *
 * ⚠️ 호출 시점 = **동의가 실제로 성립한 직후**여야 한다:
 *   - 익명 유저: 폼 검증 통과가 아니라 `upgradeToEmailAccount` **성공 직후**.
 *     검증만 통과하고 업그레이드가 실패하면 계정이 없으므로 동의 기록이 유령이 된다.
 *   - 로그인 유저: 체크박스를 켠 채 결제를 진행한 직후(계정은 이미 존재하므로 유령 위험 없음).
 *
 * update가 아니라 **upsert**인 이유: profiles 행은 handle_new_user 트리거가 만들지만
 * 이 테이블은 지금까지 앱에서 읽거나 쓴 적이 0건이라 그 경로가 실측된 적이 없다.
 * 행이 없으면 update는 **조용히 0행**을 쓰고 동의 기록이 사라진다 — 그게 가장 나쁜 실패다.
 *
 * 실패해도 **throw하지 않는다.** 유저는 실제로 동의했고, 기록 실패는 우리 쪽 사정이다.
 * 이걸로 결제를 막으면 동의한 유저의 구매를 장부 문제로 되돌리는 셈이 된다.
 * 대신 ok=false로 알려 호출부가 로깅할 수 있게 한다.
 */
export async function recordTermsAgreement(): Promise<{ ok: boolean; error?: string }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "no authenticated user" };

  // `.select()`를 붙여 **쓰인 행을 되받는다.** 이게 없으면 정책·트리거 문제로 0행이 쓰여도
  // error가 null이라 성공과 구별되지 않는다 — 조용한 전량 유실이 가장 나쁜 실패다.
  const { data, error } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        email: user.email ?? null,
        terms_agreed_at: new Date().toISOString(),
        // [점화 Phase 2] 함수 호출 — OFF/ON 분기는 legalVersion.ts 참조.
        terms_version: LEGAL_VERSION(),
      },
      { onConflict: "id" },
    )
    .select("id, terms_agreed_at, terms_version")
    .maybeSingle();

  if (error) {
    console.error("[legal] 약관 동의 기록 실패:", error.message);
    return { ok: false, error: error.message };
  }
  if (!data?.terms_agreed_at) {
    // 에러 없이 0행 = RLS나 트리거가 조용히 막은 것. 반드시 눈에 띄어야 한다.
    console.error("[legal] 약관 동의 기록이 0행 — profiles 정책/트리거 확인 필요", { userId: user.id });
    return { ok: false, error: "consent row not written" };
  }
  return { ok: true };
}

/**
 * 현재 유저가 **현재 버전** 문서에 동의한 이력이 있는가.
 *
 * 실패 시 `false`(= 체크박스 표시)로 **fail-closed**. 조회가 안 된다고 동의를 건너뛰면
 * 동의 없는 결제가 생긴다 — 그건 이 작업이 고치려는 결함(§1-5 결함 3) 그 자체다.
 * 반대 방향의 비용은 이미 동의한 유저가 체크박스를 한 번 더 누르는 것뿐이다.
 */
export async function hasAgreedToCurrentTerms(): Promise<boolean> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return false;

  const { data, error } = await supabase
    .from("profiles")
    .select("terms_agreed_at, terms_version")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    console.warn("[legal] 동의 이력 조회 실패 — 재동의를 요청합니다:", error.message);
    return false;
  }
  return Boolean(data?.terms_agreed_at) && data?.terms_version === LEGAL_VERSION();
}
