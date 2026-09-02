import { useEffect, useRef, useState } from "react";
import { bookShellCopy, fill } from "@/lib/bookShellCopy";
import { cn } from "@/lib/utils";
import type { WordEntry } from "@/lib/appendix/appendixTypes";
import { wordArtSrc } from "@/lib/appendix/wordArt";
import { pieceColor } from "@/lib/rewardPieces";

/** 다섯이 다 걸어 나오기까지 — 마지막 낱말 지연(4×220) + 등장 0.32s + 숨 고르기. */
export const WALK_IN_MS = 1800;
/** 낱말 하나가 나오는 간격. 220ms면 "줄지어 나온다"로 읽히고, 그보다 짧으면 한 덩어리로 보인다. */
export const WALK_IN_STAGGER_MS = 220;

/** 모션을 줄여 달라고 한 사용자인가(리포 관례 — `matchMedia` 직접 조회). */
function reduced(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export interface WordWalkInProps {
  words: readonly WordEntry[];
  /** 서사 한 줄 — "{이름}의 책에서 다섯 낱말이 걸어 나왔어요." */
  narration: string;
  onDone: () => void;
  /** 그 책의 언어 (ADR-0052). */
  lang?: "ko" | "en";
}

/**
 * **낱말이 책에서 걸어 나온다** — 부록 1장에 들어선 순간 딱 한 번(개선안 ①).
 *
 * ## 왜
 * 부록의 첫 문장은 "{이름}의 책에서 다섯 낱말이 걸어 나왔어요"인데, 화면에서는 **아무도 걷지
 * 않았다.** 글이 주장하고 그림이 증명하지 않으면 그건 학습 앱 한 장이지 이야기의 뒷장이 아니다.
 * 부록이 왜 이 책 안에 있는지가 이 2초에 걸려 있다.
 *
 * ## 안전 규율 (이게 지연이 아니라 연출이 되는 조건)
 * - **탭하면 즉시 끝난다.** 기다리게 하지 않는다 — 스킵 비율이 곧 이 연출의 반증 지표다.
 * - **책 한 권에 한 번**(호출부가 세션에 기록). 넘겨 올 때마다 나오면 그때부터는 방해다.
 * - `prefers-reduced-motion`이면 **아예 안 뜬다**(마운트 즉시 `onDone`).
 * - 이 층은 활동 위에 `absolute`로 덮는다 — 리프 밖으로 나가지 않으므로 react-pageflip의
 *   DOM 조작과 겹치지 않는다(`fixed`는 리프 transform 아래에서 기울어진다 · `WordArtZoom` 참조).
 */
export function WordWalkIn({ words, narration, onDone, lang = "ko" }: WordWalkInProps) {
  const doneRef = useRef(false);
  const [leaving, setLeaving] = useState(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const finish = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      setLeaving(true);
      onDoneRef.current();
    };
    if (reduced()) { finish(); return; }
    const t = setTimeout(finish, WALK_IN_MS);
    return () => clearTimeout(t);
  }, []);

  const skip = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setLeaving(true);
    onDoneRef.current();
  };

  if (reduced()) return null;

  return (
    <div
      data-testid="word-walk-in"
      role="presentation"
      onClick={skip}
      /* 포인터를 플립북에서 끊는다 — 이 층은 페이지 전체를 덮어 넘김으로 오해되기 쉽다. */
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className={cn(
        "absolute inset-0 z-20 flex flex-col items-center justify-center gap-5 px-6",
        "bg-card/95 backdrop-blur-[2px] transition-opacity duration-300",
        leaving ? "pointer-events-none opacity-0" : "opacity-100",
      )}
    >
      <p className="text-center text-base font-bold leading-snug break-keep">{narration}</p>
      <ul className="flex flex-wrap items-center justify-center gap-2">
        {words.slice(0, 5).map((w, i) => (
          <li
            key={w.id}
            data-testid="walk-in-word"
            style={{ animationDelay: `${i * WALK_IN_STAGGER_MS}ms`, borderColor: pieceColor(i) }}
            className="h-14 w-14 animate-pop rounded-xl border-2 bg-card opacity-0 [animation-fill-mode:forwards]"
          >
            <img
              src={wordArtSrc(w.id)}
              alt=""
              aria-hidden
              onError={(e) => { e.currentTarget.style.display = "none"; }}
              className="h-full w-full rounded-lg object-cover"
            />
          </li>
        ))}
      </ul>
      {/* 아이는 아무 데나 탭한다. 이 줄은 그걸 모르는 어른을 위한 것이다. */}
      <span className="text-[11px] text-muted-foreground">{bookShellCopy(lang).tapToStart}</span>
    </div>
  );
}
