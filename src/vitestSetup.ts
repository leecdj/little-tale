/**
 * jsdom이 구현하지 않은 브라우저 API를 채운다.
 *
 * 원칙: **깨진 것만 채운다.** 여기에 미리 잔뜩 넣어 두면 "테스트에선 되는데 실기기에서
 * 안 되는" 가짜 통과를 만든다. 실패를 보고 한 줄씩 늘리는 게 맞다.
 */

// localStorage — 이 실행 환경엔 **없다**. 러너가 직접 알려준다:
// "localStorage is not available because --localstorage-file was not provided".
// `sessionStorage`는 있는데 이것만 없어서, 부록 진행을 기기 영속으로 올리자
// appendixCrossBook 테스트 6개가 `Cannot read properties of undefined`로 죽었다
// (PRD-P1-002 · 2026-08-08).
//
// ⚠️ 이 폴리필은 위 원칙이 경계하는 "가짜 통과"에 해당하지 않는다 — localStorage는
//    모든 실브라우저에 있고, **없는 쪽이 테스트 환경**이다. 실기기에서 되는 것을
//    테스트에서도 되게 만드는 것이지, 없는 능력을 있는 척하는 게 아니다.
// 실물과 같은 계약으로: 키·값은 문자열로 강제, 없는 키는 null.
if (typeof globalThis.localStorage === "undefined") {
  const mem = new Map<string, string>();
  const store: Storage = {
    get length() { return mem.size; },
    key: (i: number) => Array.from(mem.keys())[i] ?? null,
    getItem: (k: string) => (mem.has(String(k)) ? mem.get(String(k))! : null),
    setItem: (k: string, v: string) => { mem.set(String(k), String(v)); },
    removeItem: (k: string) => { mem.delete(String(k)); },
    clear: () => { mem.clear(); },
  };
  Object.defineProperty(globalThis, "localStorage", { value: store, configurable: true });
}

// 레이아웃 API — jsdom엔 레이아웃 엔진이 없어 아예 정의돼 있지 않다.
// (BookCreationCard가 스텝 전환 시 카드 상단으로 스크롤한다.)
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = function scrollIntoView() {
    /* 레이아웃 없음 — 호출만 삼킨다 */
  };
}

// ResizeObserver — jsdom엔 없다(레이아웃 엔진이 없으니 관찰할 크기도 없다). PageStrip이
// 스트립 폭 변화로 "낱말놀이 칸이 화면 밖인가"를 다시 재면서 17개 테스트가 한꺼번에
// `ResizeObserver is not defined`로 죽었다(2026-08-13).
//
// ⚠️ 위 원칙의 "가짜 통과"가 아니다 — 모든 실브라우저에 있는 API이고 **없는 쪽이 테스트
//    환경**이다. 다만 이 스텁은 콜백을 **부르지 않는다**: 리사이즈로 갱신되는 동작을
//    테스트가 검증한다고 착각하면 안 된다(그 판정은 브라우저 실측이 한다).
if (typeof globalThis.ResizeObserver === "undefined") {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(globalThis, "ResizeObserver", { value: ResizeObserverStub, configurable: true });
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
