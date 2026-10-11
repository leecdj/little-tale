/**
 * wallLifted.ts — 「로그인 벽을 걷어도 되는가」의 판정과, 서버가 알려 준 게이트 상태의 보관.
 *
 * [ADR-0053 §2.5] 로그인 벽 제거는 **Q3 페이월 게이트가 실제로 켜져 있을 때만** 안전하다.
 * 게이트가 꺼진 채 벽만 걷히면 Q5~Q10이 무인증·무료로 열린다(무료 1인 268원 · 게이트 ON이면 68원).
 *   (경계 4→5, 2026-10-06 ADR-0063. 금액은 그때 추산이라 한 턴만큼 어긋난다 — 재추산 전까지
 *    «무료 쪽이 조금 더 든다»로 읽을 것.)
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

/**
 * sessionStorage 키. 탭 수명 — 새 탭은 다시 물어본다.
 *
 * 🔴 **이미 열린 탭은 롤백을 못 본다**(검수 지적 2026-09-03). 갱신 지점이 `HomePage` warmup
 * 하나뿐이라, 이미 챗에 들어가 초안으로 대화 중인 탭은 운영자가 Edge 시크릿을 꺼도
 * **그 탭이 홈으로 돌아가거나 닫힐 때까지 `true`를 들고 있다.**
 * 즉 ADR-0053 §6의 "Edge를 먼저 끄면 프런트가 자동으로 벽을 되살린다"는
 * **새 방문·새 탭에만** 성립한다.
 *
 * 지금 감수하는 이유: ⑴ 런칭 전이라 그런 탭이 0개고 ⑵ 그 탭이 하는 일은 «서버가 어차피
 * 403으로 막는 구간 앞까지 초안을 만드는 것»이라 새는 것이 결제도 유료 콘텐츠도 아니며
 * ⑶ 매 턴 서버에 되묻게 만들면 응답 지연이 챗 진행에 붙는다.
 * 유저가 생긴 뒤 이 창이 문제가 되면, 갱신 지점을 챗의 매 턴 응답으로 넓히면 된다
 * (`story-questions`가 이미 모든 응답에 `chatPaywallOn`을 싣는다 — 읽는 곳만 늘리면 된다).
 */
const KEY = "chat_paywall_server_gate_v1";

/**
 * 벽을 걷어도 되는가. **순수.**
 *
 * 🔴 **「모르면 걷는다」로 뒤집었다** (편집장 지시 2026-10-06, 런칭 D-1).
 *    종전은 `serverGateOn === true` 만 참이었다 — 즉 **모르면 벽을 세웠다**(fail-closed).
 *
 * ## 왜 뒤집는가 — 그 fail-closed 가 실제로 손님을 잃고 있었다
 *
 * 편집장 보고: 「가끔 3단계 진입하고 채팅 진입 전에 로그인을 물어볼 때가 있다. **한 번도
 * 웹사이트 안 들어온 컴퓨터**면 그런 것 같다」. 정확한 진단이었다. 추적한 경로:
 *
 *   `serverGateOn` 의 값을 채우는 통로가 **홈 화면 effect 의 비동기 프로브 하나**다
 *   (`HomePage.tsx` 의 warmup). 그 값은 `sessionStorage` 에 산다. 그래서
 *     ⑴ **첫 방문**엔 비어 있다 → 미확인 → 벽
 *     ⑵ 프로브는 **0.6~1.4초**(유선 실측, 폰·셀룰러는 2~4초) 걸린다 → 그 전에 「시작하기」를
 *        누르면 → 미확인 → 벽. **아이가 빠를수록 벽을 만난다.**
 *     ⑶ 홈을 **안 거치면**(링크·북마크로 바로 진입) 프로브가 아예 안 돈다 → **항상 벽**
 *     ⑷ 새 탭·프라이빗 모드도 같다(sessionStorage 는 탭 단위)
 *
 * ## 🔴 그리고 fail-closed 의 근거가 성립하지 않았다
 *
 * 그 근거는 「프런트 ON + Edge 미설정이면 Q5~Q10 이 무인증·무료로 샌다」였다. 그런데
 * **그 상황에서 로그인 벽은 새는 것을 막지 못한다** — Edge 가 꺼져 있으면 서버가 Q5 를
 * **로그인한 사람에게도** 그냥 준다. 벽은 「누가 공짜로 받는지」만 바꿨다
 * (전원 → 로그인한 사람). **진짜 게이트는 서버 하나뿐이고**, 오늘 curl 로 켜져 있음을
 * 확인했다(Q4 200 · Q5 403 · 프로브 응답 `chatPaywallOn: true`).
 *
 * ⇒ 벽은 **없는 위험을 막으려고 있는 손님을 돌려보내고** 있었다.
 *
 * ## 그래서 「모르면 걷고, 아니라고 들었을 때만 세운다」
 *
 * - `serverGateOn === false` (= 서버가 **꺼졌다고 분명히 말했다**) → 벽을 **세운다.**
 *   그건 설정 사고이고, 그때는 벽이 유일한 방어가 아니라 **경보**여야 한다.
 * - `null`(미확인) → **걷는다.** 서버가 어차피 Q5 를 403 으로 막는다.
 * - `frontFlag` 는 **우리 스위치**라 그대로 요구한다 — 빌드에 박혀 있어 경주가 없다.
 *
 * ⚠️ **되살리는 쪽에 입증 책임이 있다**(이 파일의 기존 규율). 이 줄을 fail-closed 로
 *    돌리려는 사람은 위 ⑴~⑷가 해결됐는지, 그리고 「벽이 막는 위험이 실재하는지」를
 *    먼저 보여야 한다.
 */
export function isWallLifted(input: {
  /** `isChatPaywallCopyEnabled()` — 프런트 빌드에 박힌 문구 플래그. */
  frontFlag: boolean;
  /** 서버가 알려 준 Edge 게이트 상태. `null` = 아직 확인 못 했다. */
  serverGateOn: boolean | null;
}): boolean {
  /**
   * 🔴 [2026-10-11 편집장 «15분도 1분과 결제하는 위치·방식이 똑같다»] 서버가 챗 중간 결제(Q5 벽)를 **안 하면**
   * 15분 책도 1분 책과 같이 **책 화면**(무료 장 → 잠금 → 로그인 → 결제)에서 산다 — 그러니 챗 입구에서 로그인을
   * 물을 이유가 없다. 챗은 초안(`draftMode.ts`)으로 끝까지 가고, 끝의 핸드오프는 1분 책과 같은 길이다
   * (`writeStoryHandoff` → `/story-studio/preview`). 종전엔 서버 «꺼짐»을 설정 사고로 보고 벽을 세웠다 —
   * ADR-0067(1분 길·책 화면 결제) 뒤로 «꺼짐»은 사고가 아니라 **정상 운영 상태**다.
   * 서버가 챗 중간 결제를 켰다고 **분명히 말할 때만**(true) 종전 Q3 모델을 따른다: 문구 플래그가 같이 켜져 있어야 걷는다.
   */
  if (input.serverGateOn !== false && input.serverGateOn !== null) return input.frontFlag === true; // 서버 ON — Q3 모델
  return true; // 서버 OFF·미확인 — 책 화면 결제(1분과 같음), 입구 로그인 없음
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
