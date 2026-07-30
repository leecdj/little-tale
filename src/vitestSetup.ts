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
