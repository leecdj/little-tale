/**
 * wallLifted.ts — 「로그인 벽을 걷어도 되는가」의 판정과, 서버가 알려 준 게이트 상태의 보관.
 *
 * [ADR-0053 §2.5] 로그인 벽 제거는 **Q3 페이월 게이트가 실제로 켜져 있을 때만** 안전하다.
 * 게이트가 꺼진 채 벽만 걷히면 Q4~Q10이 무인증·무료로 열린다(무료 1인 268원 · Q3 ON이면 68원).
 *
 * ## 🔴 왜 프런트 플래그 하나로는 안 되나 (설계검토 R-C가 초안을 반증했다)
 * 게이트의 유일한 진실은 **Edge 시크릿** `CHAT_PAYWALL_Q3`이고(`featureFlags.ts:74-82`가
 * 그렇게 못박았다), 프런트 `VITE_CHAT_PAYWALL_Q3`는 **문구** 플래그다(`chatPaywallFlag.ts`).
 * 둘은 **독립된 둘**이라 「프런트 ON + Edge 미설정」이 한 번의 실수로 만들어진다.
 * ADR-0049 §5의 «한 쌍» 규율은 문서상 절차이지 **코드가 강제하는 장치가 아니다.**
 *
 * ## 그래서 서버가 말한다
 * `story-questions`가 응답에 `chatPaywallOn`을 실어 보내고(`index.ts` 응답 경로 둘 다),
 * 프런트는 그 값을 확인하기 전까지 **벽을 유지한다.** 최악의 실패 방향이 「오늘로 되돌아감」이다.
 * 같은 처방을 이미 쓴 자리가 `chatLanguage`다 — 「같은 판정을 양쪽이 각자 유도하면 갈린다」.
 *
 * ## 세 상태를 구분한다
 * `null`(아직 안 물어봄) · `false`(Edge OFF) · `true`(Edge ON). 앞의 둘은 결과가 같지만
 * **원인이 다르다** — 합치면 «켰는데 안 켜진다»의 원인을 화면에서 가릴 수 없다.
 * 그래서 서버도 값을 조건부로 싣지 않고 프런트도 둘을 합치지 않는다.
 */

/** sessionStorage 키. 탭 수명 — 새 탭은 다시 물어본다(플래그를 껐다 켠 직후를 오래 끌지 않는다). */
const KEY = "chat_paywall_server_gate_v1";

/** 벽을 걷어도 되는가. **순수** — 둘 다 참일 때만 참이고, 모르면 유지한다(fail-closed). */
export function isWallLifted(input: {
  /** `isChatPaywallCopyEnabled()` — 프런트 빌드에 박힌 문구 플래그. */
  frontFlag: boolean;
  /** 서버가 알려 준 Edge 게이트 상태. `null` = 아직 확인 못 했다. */
  serverGateOn: boolean | null;
}): boolean {
  return input.frontFlag === true && input.serverGateOn === true;
}

/**
 * 서버 응답에서 게이트 상태를 꺼낸다. 키가 없으면 `null`(미확인) — `false`와 구분한다.
 * 응답 파싱은 절대 던지지 않는다: 이 값 때문에 챗이 죽으면 안 된다.
 */
export function readGateFromResponse(data: unknown): boolean | null {
  if (!data || typeof data !== "object") return null;
  const v = (data as { chatPaywallOn?: unknown }).chatPaywallOn;
  return typeof v === "boolean" ? v : null;
}

/** 서버가 알려 준 값을 이 탭에 기억한다. 저장 실패는 무시한다(그러면 계속 미확인 = 벽 유지). */
export function rememberServerGateOn(v: boolean | null): void {
  if (v === null) return;
  try {
    sessionStorage.setItem(KEY, v ? "1" : "0");
  } catch {
    /* 프라이빗 모드 등 — 미확인으로 남는다 */
  }
}

/** 이 탭이 기억하는 게이트 상태. 없거나 읽지 못하면 `null`(미확인). */
export function readServerGateOn(): boolean | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw === "1") return true;
    if (raw === "0") return false;
    return null;
  } catch {
    return null;
  }
}
