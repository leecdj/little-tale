import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import type { AppendixWordSet } from "@/lib/appendix/appendixTypes";
import { initStack, tapPiece, isStackDone, filledSyllables, type StackState } from "@/lib/appendix/syllableStack";
import { pieceColor } from "@/lib/rewardPieces";
import { wordArtSrc } from "@/lib/appendix/wordArt";
import { useAppendixAudio } from "@/hooks/useAppendixAudio";
import { markSlotSolved, markWordSolved, setActiveWord } from "@/lib/appendix/appendixBus";
import { BurstFx, type Burst } from "@/components/games/BurstFx";

export interface SyllableStackProps {
  wordSet: AppendixWordSet;
  /** 결정론 씨앗 — 같은 경로면 늘 같은 배치(불변식 5). */
  seed: string;
  slotIndex?: number;
  onDone?: () => void;
}

/**
 * 슬롯 3 — **순서대로 쌓기**.
 *
 * 감정 5줄(`game-design` 스킬 게이트 1, 편집장 승인 2026-08-04):
 *  ① 흩어진 순서를 내가 알아내 낱말이 완성되는 뿌듯함
 *  ② 탭 하나 (드래그 0 · 멀티터치 0)
 *  ③ 맞는 조각이 빈칸으로 들어가며 그 자리 색이 켜진다
 *  ④ 마지막 칸이 채워지면 낱말이 커지고 그림이 팡 + 낭독 1회
 *  ⑤ 무대의 그 낱말이 조각 색으로 물든다(무대가 곧 진행 표시 — §4.1)
 *
 * 이전과 무엇이 다른가: 부록 1·2·4는 전부 **고르기**, 여기는 **쌓기**다. 기존 8엔진 중
 * 순서를 요구하는 것은 없다(rhythm=박자, echo=재현). 화면도 카드 격자가 아니라 빈칸 줄이다.
 *
 * 수치 기준(스킬 v2): 탭 타깃 **≥44px**(2cm 권고의 실용 하한) · 정밀 드래그 0 ·
 * 시각+청각 동시 발화 · 무언 어포던스(다음 조각이 아니라 **빈칸**이 맥동) · **무벌**.
 */
export function SyllableStack({ wordSet, seed, slotIndex = 3, onDone }: SyllableStackProps) {
  const [state, setState] = useState<StackState | null>(() => initStack(wordSet, seed));
  const [bursts, setBursts] = useState<Burst[]>([]);
  const { play } = useAppendixAudio();
  const done = state ? isStackDone(state) : false;

  // 무대의 그 낱말을 짚어 준다 — 왼쪽 면에서 자리가 빈다(슬롯 1과 같은 장치).
  useEffect(() => {
    if (state && !done) setActiveWord(state.word.id);
  }, [state, done]);

  const onTap = useCallback((pieceId: string) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = tapPiece(prev, pieceId);
      if (next === prev) return prev;
      const advanced = next.filled > prev.filled;
      if (advanced && isStackDone(next)) {
        // 불변식 1 — 완성은 소리로도 말한다. 낱말 1회만(뜻은 글자로 아래 뜬다 · §5 한 사건에 한 소리).
        void play(next.word.word);
        markWordSolved(next.word.id);
        setActiveWord(null);
        markSlotSolved(slotIndex);
        setBursts((bs) => [...bs, { id: Date.now(), xPct: 50, yPct: 58, combo: next.filled }]);
        onDone?.();
      }
      return next;
    });
  }, [play, slotIndex, onDone]);

  if (!state) return null;
  const { word, pieces } = state;
  const placed = filledSyllables(state);

  return (
    <div className="relative flex h-full flex-col gap-3" data-testid="syllable-stack">
      <BurstFx bursts={bursts} />

      <div className="flex flex-col items-center gap-1 pt-1">
        <p className="text-[11px] text-muted-foreground">
          {done ? "다 맞췄어요" : "앞에서부터 차례로 눌러 봐"}
        </p>
      </div>

      {/* 빈칸 줄 — 왼쪽부터 채워진다. 다음 칸만 은은히 맥동한다(무언 어포던스 최대치). */}
      <ol className="flex flex-wrap justify-center gap-1.5" data-testid="stack-holes">
        {word.syllables.map((syl, i) => {
          const filled = i < placed.length;
          const isNext = !done && i === placed.length;
          return (
            <li
              key={i}
              data-testid="stack-hole"
              data-filled={String(filled)}
              className={cn(
                "grid h-11 min-w-[2.4rem] place-items-center rounded-xl border-[3px] px-2 text-lg font-extrabold",
                "transition-[background-color,transform] duration-200 ease-out",
                filled ? "bg-card" : "border-dashed border-border bg-transparent",
                isNext && "animate-pulse",
              )}
              style={filled ? {
                borderColor: pieceColor(i),
                backgroundColor: `color-mix(in srgb, ${pieceColor(i)} 20%, hsl(var(--card)))`,
              } : undefined}
            >
              {filled ? syl : ""}
            </li>
          );
        })}
      </ol>

      {/* 흩어진 조각 — 놓인 것은 자리를 지키되 흐려진다(사라지면 몇 개였는지 잊는다) */}
      <ul className="flex flex-wrap justify-center gap-2 pt-1">
        {pieces.map((p, i) => (
          <li key={p.id}>
            <button
              type="button"
              data-testid="stack-piece"
              data-placed={String(p.placed)}
              onClick={() => onTap(p.id)}
              disabled={p.placed || done}
              aria-label={p.syllable}
              className={cn(
                // 터치 타깃 ≥44px — 아동 미스율이 급등하는 하한(스킬 수치 기준 v2)
                "grid h-14 min-w-[3.25rem] place-items-center rounded-2xl border-[3px] px-3 text-xl font-extrabold",
                "bg-card transition-transform duration-200 ease-out active:scale-[.96]",
                "shadow-[inset_0_2px_0_hsl(var(--card)/.7),0_3px_0_hsl(var(--foreground)/.10)]",
                p.placed && "opacity-30",
                // 틀린 조각 — 흔들림만. 부정음·문구·차감 없음(스테이크≠벌)
                state.shakeId === p.id && "animate-wiggle",
              )}
              style={{ borderColor: p.placed ? "hsl(var(--border))" : pieceColor(i) }}
            >
              {p.syllable}
            </button>
          </li>
        ))}
      </ul>

      {done && (
        <div className="flex flex-col items-center gap-2 rounded-xl bg-primary/10 px-4 py-3">
          <img
            src={wordArtSrc(word.id)}
            alt=""
            aria-hidden
            onError={(e) => { e.currentTarget.style.display = "none"; }}
            className="aspect-square w-20 rounded-xl object-cover"
          />
          <p className="text-base font-extrabold">{word.word}</p>
          <p className="text-center text-sm">{word.gloss}</p>
        </div>
      )}
    </div>
  );
}
