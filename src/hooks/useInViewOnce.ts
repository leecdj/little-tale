import { useEffect, useRef, useState } from "react";

/**
 * 뷰포트 진입 1회 감지 — 스크롤 등장 모션(DESIGN.md §6 pop stagger)용.
 * 한 번 보이면 관찰을 끊는다(재등장 반복 애니메이션 금지 — 장식 반복은 §6 감속 대상).
 * IntersectionObserver 미지원 환경은 즉시 보임 처리(콘텐츠 숨김 사고 방지).
 */
export function useInViewOnce<T extends Element>(threshold = 0.2) {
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
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return { ref, inView };
}
