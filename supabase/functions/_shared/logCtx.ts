/**
 * logCtx — Edge 로그 한 줄에 **어느 책 이야기인지**를 붙인다. (OBS-P0-004)
 *
 * ## 왜 있는가
 *
 * 부모 문의는 언제나 같은 모양으로 온다 — "어제 만든 책이 안 나왔어요."
 * 그런데 종전엔 그 한 건을 로그에서 찾을 방법이 없었다. 함수마다 `console.log`가 제각각이고
 * 공통 식별자가 없어, 같은 책의 결제·본문·삽화 로그가 **서로 다른 줄에 흩어져** 있었다.
 * 시간대로 훑는 수밖에 없고, 사용자가 몇 명만 돼도 그건 불가능해진다.
 *
 * ## 왜 분산 trace(OTel)가 아닌가
 *
 * 이 제품에는 이미 자연 키가 있다 — `storyId`. 부모 문의의 조사 단위("어제 그 책")와
 * **정확히 같은 단위**다. 프런트에서 새 UUID를 만들어 전 계층에 전파하는 것보다 싸고,
 * 무엇보다 그 키가 이미 모든 관련 함수의 요청 본문에 들어 있다.
 *
 * ## 왜 앞 8자만인가
 *
 * 검색에는 8자면 충분하고(랜덤 UUID라 충돌이 실질적으로 없다), 로그 전체에 36자 UUID를
 * 까는 것보다 읽기 쉽다. storyId는 PII가 아니지만(무작위 값), 그렇다고 필요 이상으로
 * 길게 남길 이유도 없다.
 *
 * ⚠️ **아이 이름·답변 원문은 여기에 넣지 않는다.** 이 헬퍼는 로그를 *찾기 쉽게* 만드는 것이지
 *    더 많이 남기려는 것이 아니다. `funnelCounter.ts`의 PII 0 계약과 같은 선이다.
 *
 * ## 쓰는 법
 *
 * ```ts
 * const l = logCtx("confirm-payment", storyId);
 * l.log("주문 확인 시작");        // → [confirm-payment:3f2a91cd] 주문 확인 시작
 * l.warn("게이트 통과 실패");
 * ```
 */

export interface LogCtx {
  log: (...args: unknown[]) => void;
  warn: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
  /** 접두어 문자열 자체. 기존 템플릿 리터럴 로그를 점진 이관할 때 쓴다. */
  tag: string;
}

/** storyId에서 로그용 짧은 키를 뽑는다. 값이 없거나 형태가 아니면 빈 문자열. */
export function shortStoryKey(storyId?: string | null): string {
  if (typeof storyId !== "string") return "";
  const trimmed = storyId.trim();
  if (!trimmed) return "";
  return trimmed.slice(0, 8);
}

export function logCtx(fn: string, storyId?: string | null): LogCtx {
  const key = shortStoryKey(storyId);
  const tag = `[${fn}${key ? `:${key}` : ""}]`;
  return {
    tag,
    log: (...args: unknown[]) => console.log(tag, ...args),
    warn: (...args: unknown[]) => console.warn(tag, ...args),
    error: (...args: unknown[]) => console.error(tag, ...args),
  };
}
