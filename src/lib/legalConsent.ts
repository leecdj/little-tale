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
 * `LEGAL_VERSION()`이 실제 날짜(YYYY-MM-DD) 모양인지. `PENDING_IGNITION_DATE` 같은
 * 자리표시자를 걸러내는 유일한 방벽이라 별도로 뽑아 둔다 — 아래 두 곳(저장 거부·비교)에서
 * 재사용한다.
 */
const isDateShapedVersion = (v: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(v);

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
 *
 * 🔴 [Fix round 1, 2026-09-04 — CRITICAL 리뷰 반영] 이 함수는 이제 **무조건 덮어쓰지
 * 않는다.** 배경 — `LEGAL_VERSION()`이 Q3 점화 Phase 2에서 플래그-분기 함수로 바뀌면서
 * "현재 버전"이 **단조 증가가 아니라 플래그 상태에 따라 오르내리는 값**이 됐다. 시나리오:
 *   ① 플래그 ON일 때 부모가 결제하며 동의 → `terms_version = "<점화일>"`로 저장(narrower
 *      8조②에 동의했다는 유일한 증거).
 *   ② 그 뒤 플래그를 롤백(이 점화 자체가 «롤백 가능 상태 유지»를 성공기준으로 삼는다) →
 *      `LEGAL_VERSION()`이 다시 `"2026-08-05"`로 돌아온다.
 *   ③ 같은 유저가 다른 책을 결제하며 `TermsAgreementCheckbox`를 다시 체크 →
 *      옛 코드는 `upsert`로 `terms_version`을 `"2026-08-05"`로 **덮어써서**, narrower
 *      조항에 동의했다는 유일한 증거를 지워 버렸다. 결제는 새 모델로 남는데 동의 기록만
 *      옛 모델로 되돌아가는 — 정확히 이 파일 3번째 줄이 말하는 "분쟁 시 유일한 증거"가
 *      사라지는 사고다.
 *
 * 처방 — **저장된 버전보다 오래된(사전순으로 더 작은) 값으로는 절대 덮어쓰지 않는다**
 * (단조성 가드). `terms_version`은 전부 `YYYY-MM-DD` 형식이라 문자열 비교가 곧 날짜
 * 비교와 같다(`isDateShapedVersion`이 그 전제를 지킨다 — 아래 참고).
 *
 * 왜 별도 `terms_agreements` 이력 테이블(append-only, 리뷰가 제안한 "가장 견고한" 안)로
 * 옮기지 않았는가 — 이 방식이 근본적으로 더 낫다는 것은 동의한다(각 동의 시점에 실제로
 * 무엇을 보여줬는지 전부 재구성 가능). 다만 ① 이 워크트리엔 프로덕션 DB에 마이그레이션을
 * 적용할 자격증명이 없다(공개키만 배선된 격리 환경 — 서비스 롤·DB 비밀번호 없음), ②
 * 지금 막아야 하는 구멍은 "이미 기록된 더 강한 동의가 더 약한 값으로 되돌려 써진다"는
 * **한 가지 실패 모드**뿐이고, 단조성 가드만으로 그 실패 모드는 완전히 막힌다(한 번
 * 기록된 최댓값은 이후 어떤 호출로도 낮아지지 않는다). 남는 한계 — 여러 버전에 걸쳐
 * "그때그때 정확히 무엇에 동의했는가"의 전체 이력은 여전히 재구성할 수 없다(행이 하나뿐
 * 이므로). 이건 이 CRITICAL 수정의 범위 밖이다 — 별도 스프린트에서 이력 테이블 도입을
 * 재검토할 것.
 */
export async function recordTermsAgreement(): Promise<{ ok: boolean; error?: string }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "no authenticated user" };

  // [점화 Phase 2] 함수 호출 — OFF/ON 분기는 legalVersion.ts 참조.
  const newVersion = LEGAL_VERSION();

  /*
   * 🔴 [Fix round 1 — CRITICAL, 두 번째 구멍] 자리표시자는 화면에만 새는 게 아니라
   * **DB에도 영구히 새어 들어갈 수 있었다.** 점화 당일 `LEGAL_VERSION_Q3`를 실제 날짜로
   * 바꾸는 것을 잊은 채 플래그만 켜면, 이 값이 그대로 `terms_version = "PENDING_IGNITION_DATE"`
   * 로 매 결제마다 DB에 저장된다 — `/terms` 쪽은 눈에 띄게 깨진 문자열이 뜨니 금방
   * 들키지만(legalVersion.ts 상단 주석 참고), 이쪽은 **화면에 안 보이는 컬럼**이라 아무도
   * 못 알아챈 채 실제 동의 기록이 전부 무의미한 문자열로 쌓인다 — 나중에 "언제 어느
   * 버전에 동의했는가"를 되짚을 수 없다. 그래서 날짜 모양이 아니면 아예 쓰지 않고
   * 실패를 반환한다(throw는 여전히 안 한다 — 위 설명대로 결제를 막을 이유는 아니다).
   */
  if (!isDateShapedVersion(newVersion)) {
    console.error(
      "[legal] LEGAL_VERSION()이 날짜 형식이 아니다(자리표시자 추정) — 동의 기록을 거부한다:",
      newVersion,
    );
    return { ok: false, error: `invalid terms version (not date-shaped): ${newVersion}` };
  }

  // 🔴 [Fix round 1 — CRITICAL] 단조성 가드 — 이미 저장된 버전이 지금 쓰려는 버전과
  // 같거나 더 나중(사전식 비교로 더 큰)이면 아무것도 쓰지 않는다. 위 큰 주석의 시나리오가
  // 바로 이 분기다: 플래그 롤백으로 `newVersion`이 예전 값("2026-08-05")으로 되돌아와도,
  // 이미 저장된 값("<점화일>", 예: "2026-09-10")이 더 크므로 여기서 멈춘다 — 더 강한
  // 동의 증거를 더 약한 값으로 덮어쓰지 않는다.
  const { data: existing, error: readError } = await supabase
    .from("profiles")
    .select("terms_version")
    .eq("id", user.id)
    .maybeSingle();

  if (readError) {
    // 비교 없이 쓰면 단조성을 보장할 수 없다 — 조회 실패 시 쓰지 않고 실패로 알린다.
    console.error("[legal] 기존 동의 버전 조회 실패 — 비교 없이 덮어쓸 수 없어 중단:", readError.message);
    return { ok: false, error: readError.message };
  }

  if (existing?.terms_version && existing.terms_version >= newVersion) {
    // 이미 같은 버전이거나 더 나중 버전에 동의한 이력이 있다 — no-op으로 성공 처리.
    // (체크박스는 이번에도 눌렸으니 유저 입장에서 실패가 아니다.)
    return { ok: true };
  }

  // `.select()`를 붙여 **쓰인 행을 되받는다.** 이게 없으면 정책·트리거 문제로 0행이 쓰여도
  // error가 null이라 성공과 구별되지 않는다 — 조용한 전량 유실이 가장 나쁜 실패다.
  const { data, error } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        email: user.email ?? null,
        terms_agreed_at: new Date().toISOString(),
        terms_version: newVersion,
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
 *
 * ⚠️ [Fix round 1] 위 단조성 가드와 맞물려, 플래그가 롤백된 뒤에는 이미 더 나중 버전에
 * 동의한 유저에게도 이 함수가 `false`를 낼 수 있다(저장된 값이 `LEGAL_VERSION()`과
 * **다르기만** 하면 되니, 저장된 값이 더 최신이어도 "일치"는 아니다). 그 결과 체크박스를
 * 한 번 더 누르게 되지만 `recordTermsAgreement`가 no-op으로 받아 기존 값을 지키므로
 * 데이터는 안전하다 — 이 파일이 지키는 것은 "기록의 단조성"이지 "재동의 요청 최소화"가
 * 아니다. 롤백은 이미 이 점화 플랜에서 "결제 1건 이후엔 비대칭"이라고 못박은 사건이라,
 * 이 정도의 추가 마찰은 새 위험이 아니라 기존에 문서화된 트레이드오프의 연장이다.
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
