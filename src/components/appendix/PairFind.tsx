import { useCallback, useState } from "react";
import { cn } from "@/lib/utils";
import type { WordEntry } from "@/lib/appendix/appendixTypes";
import { pieceColor } from "@/lib/rewardPieces";
import { wordArtSrc } from "@/lib/appendix/wordArt";
import { useAppendixAudio } from "@/hooks/useAppendixAudio";
import { markSlotSolved, setActiveWord } from "@/lib/appendix/appendixBus";

export interface PairFindProps {
  /** 짝꿍 쌍 — 둘 다 뽑힌 다섯 안에 있어야 한다(`partnerPairIn`). */
  pair: [WordEntry, WordEntry];
  /** 오답으로 쓸 같은 세트의 다른 낱말들. */
  others: WordEntry[];
  slotIndex?: number;
  onDone?: () => void;
}

/**
 * 슬롯 3 — **짝꿍 찾기**.
 *
 * 왜 이 활동인가: 앞의 1·2가 "낱말 하나"를 다루는 데 비해 여기는 **낱말 사이의 관계**를 묻는다.
 * 여정에서 이 자리가 위기·전환이라, 처음으로 "혼자가 아니라 짝"이라는 새 규칙이 들어온다.
 *
 * ⚠️ 짝이 성립하지 않는 경로에서는 이 컴포넌트를 **부르지 않는다**(호출부가 판정한다).
 *    짝 없는 낱말을 억지로 짝지으면 활동의 전제가 거짓이 된다.
 *
 * 소리 예산(§5)은 슬롯 1과 같다 — 카드 탭은 그 낱말 TTS만, **오답은 무음**(되돌아가는 모션이
 * 이미 말한다), 새 SFX 0.
 */
export function PairFind({ pair, others, slotIndex = 3, onDone }: PairFindProps) {
  const [cue, answer] = pair;
  const [picked, setPicked] = useState<string | null>(null);
  const solved = picked === answer.id;
  const { play } = useAppendixAudio();

  // 보기 = 정답 1 + 오답 2. 정답 위치를 가운데로 두지 않는다(늘 같은 자리면 소리를 안 듣는다).
  const choices = [others[0], answer, others[1]].filter(Boolean) as WordEntry[];

  const pick = useCallback(
    (w: WordEntry) => {
      if (solved) return;
      void play(w.id === answer.id ? w.gloss : w.word);
      setPicked(w.id);
      if (w.id === answer.id) {
        setActiveWord(null);
        markSlotSolved(slotIndex);
        onDone?.();
      }
    },
    [solved, play, answer.id, slotIndex, onDone],
  );

  return (
    <div className="flex h-full flex-col gap-3" data-testid="pair-find">
      <div className="flex flex-col items-center gap-1.5 pt-1">
        {/* 제시어 — 이 낱말의 짝을 찾는 것이다. 그림이 곧 문제다. */}
        <div
          className={cn(
            "w-[5.5rem] overflow-hidden rounded-2xl border-[3px] bg-card",
            "shadow-[inset_0_2px_0_hsl(var(--card)/.7),0_3px_0_hsl(var(--foreground)/.10)]",
          )}
          style={{ borderColor: pieceColor(0) }}
        >
          <img
            src={wordArtSrc(cue.id)}
            alt=""
            aria-hidden
            onError={(e) => { e.currentTarget.style.display = "none"; }}
            className="aspect-square w-full object-cover"
          />
        </div>
        <p className="text-sm font-bold" data-testid="pair-cue">{cue.word}</p>
        <p className="text-[11px] text-muted-foreground">
          {solved ? "짝을 찾았어요" : "짝꿍을 골라 봐"}
        </p>
      </div>

      <ul className="grid grid-cols-2 gap-2.5">
        {choices.map((c, i) => (
          <li
            key={c.id}
            className={cn(choices.length === 3 && i === 2 && "col-span-2 mx-auto w-[calc(50%-0.3125rem)]")}
          >
            <button
              type="button"
              data-testid="pair-choice"
              onClick={() => pick(c)}
              disabled={solved}
              className={cn(
                "flex w-full min-h-[44px] flex-col items-center gap-1 rounded-2xl border-[3px] px-2 pb-1.5 pt-2",
                "border-border bg-card text-center text-base font-bold",
                "transition-transform duration-200 ease-out",
                "shadow-[inset_0_2px_0_hsl(var(--card)/.7),0_3px_0_hsl(var(--foreground)/.10)]",
                "active:scale-[.98] disabled:opacity-70",
                solved && c.id === answer.id && "border-primary",
              )}
            >
              <img
                src={wordArtSrc(c.id)}
                alt=""
                aria-hidden
                loading="lazy"
                onError={(e) => { e.currentTarget.style.display = "none"; }}
                className="aspect-square w-full max-w-[4.6rem] rounded-xl object-cover"
              />
              <span>{c.word}</span>
            </button>
          </li>
        ))}
      </ul>

      {solved && (
        // 왜 짝인지 말해준다 — 맞혔다고 넘기면 관계를 배우지 못한다.
        <div className="flex flex-col gap-1 rounded-xl bg-primary/10 px-4 py-3">
          <p className="text-sm">
            <b>{cue.word}</b>와 <b>{answer.word}</b>는 같은 장면에서 만난 짝꿍이에요.
          </p>
          <p className="text-xs text-muted-foreground">{answer.gloss}</p>
        </div>
      )}
    </div>
  );
}
