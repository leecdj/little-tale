import { useEffect, useRef, type RefObject } from "react";

/** 넘김 판정을 만드는 눌림 이벤트 — react-pageflip이 컨테이너에서 듣는 것 전부. */
const PRESS_EVENTS = ["pointerdown", "mousedown", "touchstart"] as const;

/** 모듈 스코프 = **동일성이 고정**된다. 렌더마다 새 함수를 만들면 remove가 헛돈다. */
const stopPress = (e: Event) => e.stopPropagation();

/**
 * **이 요소 안의 눌림을 플립북에서 격리한다.** 반환한 ref를 붙인 요소 아래에서는
 * 탭·클릭이 페이지 넘김으로 해석되지 않는다.
 *
 * ## 왜 네이티브 리스너인가
 * react-pageflip은 컨테이너에 **네이티브** 리스너를 달아 눌림을 넘김으로 읽는다
 * (`page-flip/src/UI/UI.ts` — `distElement.addEventListener('mousedown' | 'touchstart')`).
 * React의 `onPointerDown={e => e.stopPropagation()}`으로는 못 막는다 — React 17+는
 * root에 위임하므로 **컨테이너의 네이티브 리스너가 먼저** 발화한다.
 *
 * ## 왜 리프 전체인가 (2026-08-05 · 편집장 "카드가 선택이 안 되고 책이 넘어감")
 * 처음엔 활동 상자(`slot-activity`) 하나만 격리했다(2026-08-04). 그때 근거는 "카드는
 * 페이지 중앙이라 안 걸린다"였는데, **상자 밖은 그대로 넘김 영역**이었다 — 브라우저 실측
 * (2026-08-05 · 1440px): 활동 상자 25px 아래를 누르니 낱말놀이 2 → 3으로 넘어갔다.
 * 부록은 읽는 장이 아니라 **노는 장**이라, 놀이판 위 어디를 눌러도 판이 사라지면 안 된다.
 * 게다가 그 경계는 아이에게 보이지 않는다.
 *
 * ⚠️ 격리한 리프에서는 **탭으로 책장을 넘길 수 없다.** 부록에서 나가는 길은 이전/다음
 *    버튼과 읽기 위치 바다(둘 다 책 **바깥**이라 이 격리와 무관). 폰은 원래
 *    `useMouseEvents={!isMobile}` = false라 탭 넘김이 없었으므로, 이 변경은
 *    **넓은 화면을 폰과 같게 만드는 것**이다.
 */
export function useFlipIsolation<T extends HTMLElement = HTMLDivElement>(): RefObject<T> {
  const ref = useRef<T>(null);
  const attached = useRef<HTMLElement | null>(null);

  /**
   * ⚠️ **deps가 없다 = 매 렌더 뒤 확인한다.** 한 컴포넌트가 분기마다 다른 요소를 그리면
   *    (무대의 `compact` ↔ 펼침) 빈 deps는 **첫 요소에 못 박혀** 조용히 무력해진다.
   *    붙일 대상이 그대로면 즉시 빠지므로 비용은 참조 비교 한 번이다.
   */
  useEffect(() => {
    const el = ref.current;
    if (el === attached.current) return;
    if (attached.current) {
      for (const type of PRESS_EVENTS) attached.current.removeEventListener(type, stopPress);
    }
    attached.current = el;
    if (el) for (const type of PRESS_EVENTS) el.addEventListener(type, stopPress);
  });

  // 언마운트 정리 — 위 effect는 deps가 없어 cleanup을 쓸 수 없다(매 렌더 떼었다 붙는다).
  useEffect(() => () => {
    const el = attached.current;
    if (!el) return;
    for (const type of PRESS_EVENTS) el.removeEventListener(type, stopPress);
    attached.current = null;
  }, []);

  return ref;
}
