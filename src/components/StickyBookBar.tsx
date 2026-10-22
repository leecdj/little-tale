import { useEffect, useState, type RefObject } from 'react';
import { BookOpen } from 'lucide-react';

/**
 * StickyBookBar — 결과 카드를 지나 스크롤하면 아래에 붙는 책 버튼.
 * [2026-10-21 두 테스트 개선 PR3 #13] 결과가 길어(데스크톱 ~2,400px) 책 버튼이 맨 아래에 있었다 — 카드가 화면 위로 지나가면 나타난다.
 * 라벨·동작은 ADR-0071 D1-A 다리(1분 책 직행) 그대로. 카드가 다시 보이면 숨는다.
 */
export const StickyBookBar = ({ anchor, label, onClick, enabled = true }: { anchor: RefObject<HTMLElement>; label: string; onClick: () => void; enabled?: boolean }) => {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = anchor.current;
    if (!el || !enabled || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [anchor, enabled]);
  if (!enabled || !show) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-background/95 px-4 pt-3 backdrop-blur" style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}>
      <div className="mx-auto max-w-xl">
        <button type="button" onClick={onClick} className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-lg font-extrabold text-hero-ink">
          <BookOpen aria-hidden className="h-5 w-5" />{label}
        </button>
      </div>
    </div>
  );
};
