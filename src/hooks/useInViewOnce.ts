import { useEffect, useRef, useState } from "react";

/**
 * 뷰포트 진입 1회 감지 — 스크롤 등장 모션(DESIGN.md §6 pop stagger)용.
 * 한 번 보이면 관찰을 끊는다(재등장 반복 애니메이션 금지 — 장식 반복은 §6 감속 대상).
 * IntersectionObserver 미지원 환경은 즉시 보임 처리(콘텐츠 숨김 사고 방지).
 */
/**
 * `rootMargin` — 뷰포트를 **넓혀서** 미리 감지한다(CSS margin 문법, `"700px 0px"` 등).
 * 등장 모션에는 필요 없고, **무거운 것을 미리 내려받을 때** 쓴다(`GamePlayDemo`가 그 경우).
 * ⚠️ 값을 «첫 화면에서 그 요소까지의 거리»보다 크게 잡으면 **페이지 로드 순간에 발화**한다 —
 *    그러면 미리받기가 히어로(LCP) 위로 올라온다. 그 거리는 화면마다 다르니 재고 정할 것.
 */
export function useInViewOnce<T extends Element>(threshold = 0.2, rootMargin = "0px") {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold, rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold, rootMargin]);
  return { ref, inView };
}
