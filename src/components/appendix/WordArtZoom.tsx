import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { wordArtSrc } from "@/lib/appendix/wordArt";

export interface WordArtZoomProps {
  wordId: string;
  /** 크게 볼 때 그림 아래에 적는 낱말. 그림이 없으면 이 글자가 유일한 내용이 된다. */
  word: string;
  /** 접힌 상태(썸네일)의 크기 클래스. */
  className?: string;
  /** 썸네일 테두리 색(조각 토큰) — 없으면 기본 테두리. */
  borderColor?: string;
}

/**
 * 낱말 그림 **크게 보기** — 썸네일을 탭하면 화면을 채운다.
 *
 * ## 왜 필요한가 (편집장 2026-08-05)
 * "부록에 있는 그림 클릭하는 것도 그림 크기를 더 키울 수 있는 옵션이 필요하고" — 부록의 그림은
 * 책 페이지 안에 갇혀 있어 최대 104px였다. 낱말 그림은 **글자를 못 읽는 4세의 유일한 의미 통로**
 * (`wordArt.ts`)인데 그게 우표만 하면 통로 노릇을 못 한다.
 *
 * ## 왜 포털인가
 * react-pageflip은 넘기는 동안 리프에 `transform`을 건다. transform이 걸린 조상 아래에서는
 * `position: fixed`가 그 조상 기준으로 붙어(CSS containing block 규칙) 오버레이가 페이지와 같이
 * 기울어진다. `document.body`로 포털하면 그 사슬에서 빠져나온다 — 덤으로 포인터가 플립북
 * 컨테이너에 아예 닿지 않아 "탭했더니 페이지가 넘어가는" 사고(§AppendixSlotPage)와도 무관해진다.
 *
 * ⚠️ 그림이 없으면 **버튼 자체가 평범한 이미지로 물러선다**(`onError`) — 없는 그림을 크게 보여줘야
 *    할 이유가 없다. 낱말은 글자로 남는다(`wordArt.ts`와 같은 규율).
 */
export function WordArtZoom({ wordId, word, className, borderColor }: WordArtZoomProps) {
  const [open, setOpen] = useState(false);
  const [broken, setBroken] = useState(false);

  // 크게 본 채로 페이지가 넘어가면 오버레이만 남는다 — 언마운트 시 반드시 닫는다.
  useEffect(() => () => setOpen(false), []);

  // 뒤로가기·ESC로도 닫힌다(어른이 닫는 길). 아이는 아무 데나 탭한다.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const thumb = (
    <img
      src={wordArtSrc(wordId)}
      alt=""
      aria-hidden
      loading="lazy"
      data-testid="word-art-thumb"
      onError={() => setBroken(true)}
      className={cn("h-full w-full rounded-lg object-cover", broken && "hidden")}
    />
  );

  if (broken) return null;

  return (
    <>
      <button
        type="button"
        data-testid="word-art-zoom"
        aria-label={`${word} 그림 크게 보기`}
        // 포인터를 플립북에서 끊는다 — 이 버튼은 페이지 안쪽이라 넘김으로 오해될 수 있다.
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={() => setOpen(true)}
        className={cn(
          "relative overflow-hidden rounded-lg border-2 bg-card",
          "transition-transform duration-200 ease-out active:scale-95",
          className,
        )}
        style={borderColor ? { borderColor } : undefined}
      >
        {thumb}
      </button>

      {open && createPortal(
        <div
          data-testid="word-art-overlay"
          role="dialog"
          aria-label={`${word} 그림`}
          onClick={() => setOpen(false)}
          onPointerDown={(e) => e.stopPropagation()}
          className={cn(
            "fixed inset-0 z-[60] flex flex-col items-center justify-center gap-4 p-6",
            "bg-foreground/70 backdrop-blur-sm",
            "animate-fade-in motion-reduce:animate-none",
          )}
        >
          <img
            src={wordArtSrc(wordId)}
            alt={word}
            className={cn(
              "max-h-[70vh] w-auto max-w-[86vw] rounded-3xl border-4 border-card bg-card object-contain shadow-2xl",
              "animate-pop motion-reduce:animate-none",
            )}
          />
          <span className="rounded-full bg-card px-5 py-2 text-2xl font-bold text-foreground shadow-lg">
            {word}
          </span>
          {/* 아이는 아무 데나 탭해 닫는다 — 이 버튼은 그걸 모르는 사람을 위한 두 번째 길이다. */}
          <button
            type="button"
            aria-label="닫기"
            onClick={() => setOpen(false)}
            className="grid h-11 w-11 place-items-center rounded-full bg-card/90 text-foreground shadow-lg active:scale-95"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>,
        document.body,
      )}
    </>
  );
}
