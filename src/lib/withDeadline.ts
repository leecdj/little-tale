/**
 * withDeadline — "이 프라미스는 반드시 N ms 안에 settle된다"를 보장하는 순수 유틸.
 *
 * 왜 필요한가: 조연 초상 생성(`helperPortrait.ts`)은 **소비처가 await로 기다린다**
 * (`PreviewStory.tsx` — 조연이 등장하는 페이지는 초상이 준비돼야 이미지를 요청).
 * 그래서 초상 프라미스가 영영 settle되지 않으면 **그 페이지 이미지가 영영 생성되지 않는다.**
 * 설계: `docs/superpowers/specs/2026-07-20-preview-latency-design.md` §6-B.
 *
 * 취소가 아니라 **탈출**이 목적이다 — 원 프라미스를 중단시키지는 않는다(그건 AbortSignal 담당).
 * 여기 보장은 "호출부가 영원히 막히지 않는다" 하나뿐이며, 그래서 network·storage·auth 등
 * 어느 단계에서 멈추든 동일하게 덮인다(단계별 타임아웃을 일일이 다는 것보다 불변식이 강하다).
 */
export function withDeadline<T>(
  promise: Promise<T>,
  timeoutMs: number,
  fallback: T,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), timeoutMs);
  });
  return Promise.race([promise, deadline]).finally(() => {
    if (timer !== undefined) clearTimeout(timer);
  });
}
