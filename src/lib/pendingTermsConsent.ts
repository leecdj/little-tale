/**
 * pendingTermsConsent.ts — "약관에 동의하고 소셜 로그인하러 갔다"를 **왕복 너머로** 나른다.
 * 순수(주입식 저장소) 구현 — 판정만 하고 DB는 건드리지 않는다.
 *
 * 왜 필요한가 (ADR-0028): 동의는 계정이 생기는 순간에 받아야 하는데, 소셜 로그인은
 * **전체 페이지 리다이렉트**라 체크한 순간과 계정이 생기는 순간이 다른 페이지 로드에 있다.
 * 게다가 복귀 착지점은 로그인 화면이 아니라 `returnTo`(대개 `/story-studio/new`)다 —
 * 그래서 표식은 **앱 어디서 돌아오든** 읽을 수 있어야 하고, 소비도 앱 루트에서 한다.
 *
 * 설계 규율 (`pendingStoryStart.ts`와 같은 문법):
 * - **sessionStorage**(탭 스코프). localStorage면 어제 체크한 동의가 오늘 다른 가입에 붙는다.
 * - **만료 시간**을 함께 저장한다. 로그인하다 말고 한참 뒤 돌아온 것은 "그 동의"가 아니다.
 * - 읽기는 **검증 후 소비**. 손상되면 조용히 옛 값을 쓰지 않고 없는 것으로 본다.
 *
 * 🔴 실패 방향: 표식이 유실되면 동의가 기록되지 않고, 그러면 **결제 화면이 다시 묻는다.**
 * 중복 질문은 불편이고 누락은 법적 결함이다 — 안전한 쪽으로 실패한다.
 */

export const PENDING_CONSENT_KEY = "pending_terms_consent";

/** 소셜 왕복 유효 기간. 이보다 오래 걸렸으면 그 동의로 보지 않는다. */
export const PENDING_CONSENT_TTL_MS = 15 * 60 * 1000;

type WritableStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** 리다이렉트 **직전**에 부른다. 실패(프라이빗 모드 등)는 삼킨다 — 로그인을 막지 않는다. */
export function markTermsConsentPending(
  store: WritableStore | undefined | null,
  nowMs: number,
): void {
  try {
    store?.setItem(PENDING_CONSENT_KEY, String(nowMs));
  } catch {
    /* 저장 못 하면 결제 화면이 다시 묻는다 — 안전한 실패 */
  }
}

/**
 * 표식이 살아 있으면 true를 주고 **지운다**(1회 소비).
 *
 * 만료·손상·부재는 전부 false. 지우는 것을 성공 경로와 묶는 이유: 남겨 두면 다음 로그인
 * (예: 취소 후 다른 계정으로 재시도)이 **동의하지 않은 채로** 기록될 수 있다.
 */
export function consumePendingTermsConsent(
  store: WritableStore | undefined | null,
  nowMs: number,
  ttlMs: number = PENDING_CONSENT_TTL_MS,
): boolean {
  let raw: string | null = null;
  try {
    raw = store?.getItem(PENDING_CONSENT_KEY) ?? null;
  } catch {
    return false;
  }
  try {
    store?.removeItem(PENDING_CONSENT_KEY);
  } catch {
    /* 못 지워도 아래 만료 판정이 결국 막는다 */
  }
  if (!raw) return false;
  const savedAt = Number(raw);
  if (!Number.isFinite(savedAt)) return false;
  const age = nowMs - savedAt;
  // 음수(기기 시계가 뒤로 감) 도 무효로 본다 — 그 표식은 신뢰할 근거가 없다.
  if (age < 0 || age > ttlMs) return false;
  return true;
}
