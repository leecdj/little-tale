import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import useEmblaCarousel from "embla-carousel-react";
import { cn } from "@/lib/utils";

interface SampleSpreadStaggerProps {
  images: string[];
}

/** 데스크탑=카드 스택 회전 / 모바일=embla 스와이프(가운데+peek). 우리 북커버 스타일 유지. */
export const SampleSpreadStagger = ({ images }: SampleSpreadStaggerProps) => {
  return (
    <>
      <StaggerDesktop images={images} />
      <EmblaMobile images={images} />
    </>
  );
};

const StaggerDesktop = ({ images }: { images: string[] }) => {
  const [order, setOrder] = useState(images.map((_, i) => i));
  const move = (dir: number) =>
    setOrder((o) => {
      const n = [...o];
      if (dir > 0) n.push(n.shift()!);
      else n.unshift(n.pop()!);
      return n;
    });
  const mid = Math.floor(order.length / 2);

  return (
    <div className="relative hidden md:block h-[400px]" style={{ perspective: 1200 }}>
      {order.map((imgIdx, pos) => {
        const rel = pos - mid;
        const isCenter = rel === 0;
        return (
          <button
            key={imgIdx}
            type="button"
            onClick={() => rel !== 0 && move(rel)}
            className={cn(
              "absolute left-1/2 top-[42%] w-[240px] rounded-2xl overflow-hidden border border-border/60 transition-all duration-500 ease-in-out",
              isCenter ? "shadow-xl cursor-default" : "shadow-md brightness-[0.97] hover:brightness-100 cursor-pointer",
            )}
            style={{
              zIndex: 20 - Math.abs(rel) * 2,
              transform: `translate(-50%,-50%) translateX(${rel * 150}px) translateY(${isCenter ? -6 : Math.abs(rel) === 1 ? 14 : 26}px) rotate(${isCenter ? 0 : rel * 3}deg) scale(${isCenter ? 1 : 1 - Math.abs(rel) * 0.07})`,
            }}
            aria-label={`동화책 샘플 ${imgIdx + 1}${isCenter ? " (가운데)" : " 로 이동"}`}
          >
            <img src={images[imgIdx]} alt={`동화책 샘플 ${imgIdx + 1}`} className="w-full aspect-square object-cover" loading="lazy" />
          </button>
        );
      })}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 flex gap-2 z-30">
        <button onClick={() => move(-1)} className="w-11 h-11 rounded-full bg-primary/10 text-primary hover:bg-primary/20 shadow-sm flex items-center justify-center touch-target transition-colors" aria-label="이전 샘플">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button onClick={() => move(1)} className="w-11 h-11 rounded-full bg-primary/10 text-primary hover:bg-primary/20 shadow-sm flex items-center justify-center touch-target transition-colors" aria-label="다음 샘플">
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};

const EmblaMobile = ({ images }: { images: string[] }) => {
  const [ref] = useEmblaCarousel({ align: "center", loop: true });
  return (
    <div className="md:hidden overflow-hidden" ref={ref}>
      <div className="flex -ml-3">
        {images.map((src, i) => (
          <div key={i} className="shrink-0 basis-[78%] min-w-0 pl-3">
            <div className="rounded-2xl overflow-hidden border border-border/60 shadow-md">
              <img src={src} alt={`동화책 샘플 ${i + 1}`} className="w-full aspect-square object-cover" loading="lazy" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
