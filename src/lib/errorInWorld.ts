/**
 * errorInWorld.ts — 순수 로직 (런타임 import 없음 → node:test 가능).
 * 에러 순간의 아이 채널: 어른 토스트(부모 채널)와 별개로, 컴패니언이 세계 안에서
 * 재시도를 청한다 — "내 답이 말없이 사라졌다"는 체감 제거 (몰입 스프린트 S7).
 * 문구는 고정 1종(결정론) — 테마·이름 치환 없음(누수 위험 0).
 */
export const RETRY_BUBBLE_TEXT = '앗! 이야기가 잠깐 딴 길로 샜나 봐. 카드를 다시 골라줄래?';

/**
 * 🔴 **이 파일의 문구는 아이 채널이다 — 그래서 언어를 따른다**(편집장 지시 2026-09-02).
 *
 * 부모가 읽는 오류 토스트는 한국어로 남지만, 여기 있는 것은 **밀리가 아이에게 하는 말**이다.
 * 챗이 영어로 진행되는데 실패 한 번에 밀리가 한국어로 말하면 그 자리에서 세계가 깨진다.
 *
 * ⚠️ 검수(2026-09-02)가 이 구멍을 잡았다 — 호출부가 이 문구를 **식별자로만** 참조해서
 *    화면 파일을 훑는 게이트에 안 잡혔다. 「식별자 뒤에 숨은 문구」가 이 게이트의 사각지대다.
 * ⚠️ 언어를 안 주면 한국어다 = 종전과 byte-동일(회귀 0).
 */
type Lang = string | undefined;
const en = (l: Lang) => l === 'en';

const RETRY_BUBBLE_TEXT_EN = "Oops! The story wandered off for a moment. Will you pick a card again?";

/** 시퀀서·TTS 파이프라인에 태울 단일 버블 배열 */
export function retrySayBubbles(language?: string): string[] {
  return [en(language) ? RETRY_BUBBLE_TEXT_EN : RETRY_BUBBLE_TEXT];
}

/** 아이 채널 기본 폴백(무슨 에러인지 모를 때). */
export const CHILD_SAFE_FALLBACK = '앗, 잠깐 멈췄네. 다시 해볼까?';
const CHILD_SAFE_FALLBACK_EN = "Oops, we stopped for a second. Shall we try again?";

/** 그 언어의 기본 폴백. */
export const childSafeFallback = (language?: string): string =>
  en(language) ? CHILD_SAFE_FALLBACK_EN : CHILD_SAFE_FALLBACK;

/**
 * 에러 → **아이가 봐도 되는 한글 문구**. 원문은 절대 새지 않는다.
 *
 * ## 왜 필요한가 (2026-07-26 감사)
 * 기존 `friendlyErrorDescription`(StoryStudio)은 3개 패턴만 잡고 **`return rawMessage`로
 * 폴스루**했다. 그래서 아이 화면에 이런 것들이 떴다:
 * - `"Failed to fetch"` · `"NetworkError when attempting to fetch resource."`
 * - `String(e)` 결과인 `"[object Object]"`
 * - 서버 원문과 HTTP 상태번호 — `"잠시 후 다시 시도해주세요. (503)"`
 * - Supabase 영문 — `"Email not confirmed"`
 *
 * ## 설계 — 화이트리스트
 * 아는 패턴만 한글로 바꾸고 **모르면 fallback**을 준다. 블랙리스트(위험한 것만 거르기)는
 * 새 에러 문구가 생길 때마다 뚫린다 — 실제로 그렇게 뚫려 있었다.
 * **어떤 입력에도 원문을 반환하지 않는다**(테스트로 고정).
 */
/**
 * 실패 판정에 쓰는 패턴들 — **아이 문구와 계측 라벨이 같은 규칙을 본다.**
 *
 * 두 소비처가 각자 정규식을 들고 있으면 반드시 어긋난다(한쪽만 고치는 날이 온다).
 * 그래서 패턴은 여기 한 벌만 두고 `toChildSafeMessage`(문구)와 `failureKind`(라벨)가 함께 쓴다.
 */
const P = {
  /** 🔴 network보다 **먼저** 봐야 한다 — 청크 실패 메시지에 "Failed to fetch"가 들어 있다. */
  chunk: /dynamically imported module|importing a module script|chunkloaderror|loading chunk \d+ failed/i,
  network: /fail(ed)? to fetch|networkerror|network request|load failed|offline|err_internet/i,
  timeout: /timeout|timed out|abort/i,
  congestion: /rate.?limit|too many requests|\b429\b|overload/i,
  server: /\b5\d\d\b|server error|internal error|bad gateway|unavailable/i,
} as const;

/**
 * 예상 밖 실패의 **종류**. 계측 라벨용이고 화면에는 안 나간다.
 *
 * ## 왜 문구가 아니라 종류가 따로 필요한가 (2026-08-15)
 * 프로덕션 실측에서 실패를 본 세션이 13건인데 종류가 붙은 것은 3건뿐이었다 —
 * **10건은 무슨 일이 났는지 모른다.** 문구(`toChildSafeMessage`)는 아이를 위한 것이라
 * 다섯 갈래를 세 문장으로 접는다. 우리가 고칠 수 있으려면 접기 전 갈래가 필요하다.
 *
 * ## 🔴 `chunk`를 새로 가른 이유
 * 청크 로드 실패("Failed to fetch dynamically imported module")는 지금 **network로 분류된다** —
 * 문자열에 "Failed to fetch"가 들어 있기 때문이다. 그래서 **배포가 나가서 옛 탭이 깨진 것**과
 * **아이가 지하철에 있는 것**이 한 칸에 섞인다. 원인도 처방도 정반대다(전자는 우리 배포 타이밍,
 * 후자는 사용자 회선). main 머지가 최근 24시간 78회(≈18분 간격)인데 책 세션이 5~15분이라
 * 이 둘이 겹치는 것은 예외가 아니라 정상이다(App.tsx의 청크 재적재 주석이 같은 근거를 든다).
 *
 * ⚠️ 이 함수는 **문구를 바꾸지 않는다.** `toChildSafeMessage`는 손대지 않았다 —
 *    아이가 보는 말은 편집장 소관이고, 이 변경의 목적은 계측이지 카피가 아니다.
 *    그래서 지금 청크 실패는 화면상 여전히 "인터넷이 잠깐 멀어졌나 봐"로 보인다(의도).
 */
export type FailureKind =
  | 'render' | 'chunk' | 'network' | 'timeout' | 'congestion' | 'server' | 'unknown';

export function failureKind(err: unknown): FailureKind {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  if (!raw) return 'unknown';
  if (P.chunk.test(raw)) return 'chunk';
  if (P.network.test(raw)) return 'network';
  if (P.timeout.test(raw)) return 'timeout';
  if (P.congestion.test(raw)) return 'congestion';
  if (P.server.test(raw)) return 'server';
  return 'unknown';
}

export function toChildSafeMessage(
  err: unknown,
  fallback?: string,
  language?: string,
): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  /* 폴백 기본값을 **매개변수 기본값으로 두지 않는다** — 그러면 언어를 알기 전에 한국어가
     굳는다. 호출부가 폴백을 명시하면 그 문자열을 그대로 존중한다(부모 토스트가 그렇게 쓴다). */
  const fb = fallback ?? childSafeFallback(language);

  /**
   * 🔴 패턴은 위 `P`를 **그대로 쓴다**(리터럴을 여기 다시 적지 않는다).
   *
   * 초판은 `P`를 뽑아 놓고도 이 함수는 옛 리터럴을 그대로 들고 있었다 — 주석은
   * "한 벌만 둔다"고 선언하는데 코드는 두 벌이었다(검수 지적 2026-08-15).
   * 지금은 문자 단위로 같지만, 그런 상태가 바로 이 파일이 경고하던 함정이다.
   *
   * ⚠️ 청크는 여기서 **가르지 않는다.** `failureKind`는 `chunk`를 network보다 먼저 보지만,
   *    이 함수는 순서에 chunk가 없어 청크 실패가 그대로 network 문구로 간다 — **의도다.**
   *    계측을 갈랐다고 아이가 보는 말을 바꾸지 않는다(카피는 편집장 소관).
   *    `failureKind.test.ts`가 이 동작을 문자열로 고정한다.
   */
  // 네트워크 — 지하철·엘리베이터에서 가장 흔하다
  if (P.network.test(raw)) {
    return en(language) ? "The internet went away for a moment. Shall we try again?" : '인터넷이 잠깐 멀어졌나 봐. 다시 해볼까?';
  }
  // 시간 초과
  if (P.timeout.test(raw)) {
    return en(language) ? "This is taking a little long. Shall we try again?" : '조금 오래 걸리고 있어. 다시 해볼까?';
  }
  // 혼잡 — 레이트리밋(429)·공급자 과부하
  if (P.congestion.test(raw)) {
    return en(language) ? "Lots of friends came at once! Will you try again in a moment?" : '지금 친구들이 많이 왔대! 잠깐 뒤에 다시 해줄래?';
  }
  // 서버 오류 — 5xx·공급자 장애
  if (P.server.test(raw)) {
    return en(language) ? "Something went wrong for a second. Shall we try again?" : '잠깐 문제가 생겼어. 다시 해볼까?';
  }
  // 그 외 전부 — 원문 금지
  return fb;
}

/**
 * Q1 자동 재시도 지연. 즉시 재시도는 순단(엘리베이터·지하철·콜드스타트)을 못 넘고,
 * 너무 길면 아이가 "멈췄다"고 느낀다 — 기존 TypingIndicator가 떠 있는 채로 흡수되는 길이.
 */
export const FIRST_QUESTION_AUTO_RETRY_DELAY_MS = 2000;

/**
 * Q1 생성 실패를 **조용히 한 번 다시 해볼 것인가**. false면 아이에게 재시도 버튼을 준다.
 *
 * 원칙 하나: **재시도로 풀릴 실패만 자동 재시도한다.**
 * - 혼잡(429)은 2초 뒤에도 혼잡이고, 자동 재시도는 **부하를 더한다** → 즉시 버튼.
 * - 크레딧 부족(402)은 재시도로 안 풀린다 → 즉시 버튼.
 * - 모르는 실패도 재시도하지 않는다(fail-closed) — 정체를 모르는 것을 서버에 다시 던지느니
 *   아이 손에 결정권을 주는 쪽이 안전하다.
 *
 * 상한 1회. 두 번째부터는 자동으로 매달리지 않고 버튼을 보여준다 —
 * 자동 재시도가 길어지면 아이는 그냥 "안 되는 화면"을 오래 보는 것이다.
 *
 * ⚠️ 판정 순서 주의: **재시도 금지 패턴을 먼저** 본다. 나중에 보면 5xx 패턴이
 *    `502`를 물듯이 넓은 정규식이 금지 대상을 먼저 삼킬 수 있다.
 */
export function shouldAutoRetryFirstQuestion(err: unknown, attempt: number): boolean {
  if (attempt >= 1) return false;
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';

  // ── 재시도 금지 (먼저 판정) ──
  if (/rate.?limit|too many requests|\b429\b|overload/i.test(raw)) return false;
  if (/\b402\b|credit|quota|insufficient/i.test(raw)) return false;

  // ── 일시적 — 대부분이 여기 ──
  if (/fail(ed)? to fetch|networkerror|network request|load failed|offline|err_internet/i.test(raw)) return true;
  if (/timeout|timed out|abort/i.test(raw)) return true;
  if (/\b5\d\d\b|server error|internal error|bad gateway|unavailable/i.test(raw)) return true;

  return false;
}
