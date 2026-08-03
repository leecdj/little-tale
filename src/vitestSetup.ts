/**
 * jsdom이 구현하지 않은 브라우저 API를 채운다.
 *
 * 원칙: **깨진 것만 채운다.** 여기에 미리 잔뜩 넣어 두면 "테스트에선 되는데 실기기에서
 * 안 되는" 가짜 통과를 만든다. 실패를 보고 한 줄씩 늘리는 게 맞다.
 */

// 레이아웃 API — jsdom엔 레이아웃 엔진이 없어 아예 정의돼 있지 않다.
// (BookCreationCard가 스텝 전환 시 카드 상단으로 스크롤한다.)
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = function scrollIntoView() {
    /* 레이아웃 없음 — 호출만 삼킨다 */
  };
}

// 포인터 이벤트 — jsdom은 PointerEvent를 구현하지 않는다. 그래서 testing-library의
// `fireEvent.pointerDown`이 일반 Event로 폴백하고 **clientX가 유실된다**(좌표로 위치를
// 계산하는 UI가 NaN을 받는다 — ReadingPositionBar에서 실제로 잡혔다).
// MouseEvent가 좌표를 이미 갖고 있으므로 그것을 상속해 채운다.
if (typeof window !== "undefined" && !("PointerEvent" in window)) {
  class PointerEventPolyfill extends MouseEvent {
    readonly pointerId: number;
    readonly pointerType: string;
    constructor(type: string, params: PointerEventInit = {}) {
      super(type, params);
      this.pointerId = params.pointerId ?? 0;
      this.pointerType = params.pointerType ?? "mouse";
    }
  }
  (window as unknown as { PointerEvent: unknown }).PointerEvent = PointerEventPolyfill;
}
