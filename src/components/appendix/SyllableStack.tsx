import { useCallback, useEffect, useState } from "react";
import { Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AppendixWordSet } from "@/lib/appendix/appendixTypes";
import { initStackAt, stackWordsFor, tapPiece, isStackDone, filledSyllables, type StackState } from "@/lib/appendix/syllableStack";
import { pieceColor } from "@/lib/rewardPieces";
import { wordArtSrc } from "@/lib/appendix/wordArt";
import { useAppendixAudio } from "@/hooks/useAppendixAudio";
import { markSlotSolved, markWordSolved, setActiveWord, solvedWordsIn, useAppendixProgress } from "@/lib/appendix/appendixBus";
import { CollectedWords } from "./CollectedWords";

export interface SyllableStackProps {
  wordSet: AppendixWordSet;
  /** 결정론 씨앗 — 같은 경로면 늘 같은 배치(불변식 5). */
  seed: string;
  slotIndex?: number;
  /** 페이지가 넉넉한가(`isRoomyPage`) — 뷰포트가 아니라 **페이지 한 변**이 기준이다. */
  roomy?: boolean;
  onDone?: () => void;
}

/**
 * 슬롯 3 — **순서대로 쌓기**.
 *
 * 감정 5줄(`game-design` 스킬 게이트 1, 편집장 승인 2026-08-04):
 *  ① 흩어진 순서를 내가 알아내 낱말이 완성되는 뿌듯함
 *  ② 탭 하나 (드래그 0 · 멀티터치 0)
 *  ③ 맞는 조각이 빈칸으로 들어가며 그 자리 색이 켜진다
 *  ④ 마지막 칸이 채워지면 낱말·뜻이 서고 낭독 1회
 *     (🔴 파티클(`BurstFx`)은 뺐다 — 아이가 안 건드려도 화면이 튀는 것을 이 개편에서 전부
 *      없앴고(결정 1-B), 그 층이 늘어나지 않는 종이의 스크롤 범위를 96px 늘리고 있었다.)
 *  ⑤ 무대의 그 낱말이 조각 색으로 물든다(무대가 곧 진행 표시 — §4.1)
 *
 * 이전과 무엇이 다른가: 부록 1·2는 **고르기**, 여기는 **쌓기**다. 화면도 카드 격자가 아니라
 * 빈칸 줄이다.
 *
 * 🔴 **다섯 낱말을 차례로 세운다**(편집장 결정 2026-08-06). 종전엔 세트에서 낱말 **하나**만
 *    뽑아 그것만 세우고 장이 끝났다 — 실측 보고가 "하나만 되고 그다음 건 안 되더라"였다.
 *    다른 장이 전부 다섯인데 여기만 하나면 다섯 낱말의 여정이 이 장에서 끊긴다.
 * 🔴 **그림이 판 안에 있다**(같은 판정 — "글자 밑에 사진이 있어야 사진을 보고 글자 맞추기를
 *    하지"). 종전엔 다 맞힌 뒤에야 그림이 나왔다. 무엇을 세우는 중인지 모르는 채로 순서를
 *    맞히는 것은 글 읽는 아이만 할 수 있는 일이다.
 *
 * 수치 기준(스킬 v2): 탭 타깃 **≥44px**(2cm 권고의 실용 하한) · 정밀 드래그 0 ·
 * 시각+청각 동시 발화 · **무벌**. 맥동(무언 어포던스)은 2026-08-06에 걷어냈다 —
 * 부록에서 아이가 안 건드렸는데 움직이는 것은 전부 폐지(결정 1-B).
 */
export function SyllableStack({ wordSet, seed, slotIndex = 3, roomy = true, onDone }: SyllableStackProps) {
  const words = stackWordsFor(wordSet);
  /** 지금 몇 번째 낱말인가 — 다섯을 차례로 세운다. */
  const [wi, setWi] = useState(0);
  const [state, setState] = useState<StackState | null>(() => initStackAt(wordSet, seed, 0));
  const { play } = useAppendixAudio();
  const progress = useAppendixProgress();
  const done = state ? isStackDone(state) : false;
  const last = wi + 1 >= words.length;

  // 무대의 그 낱말을 짚어 준다 — 왼쪽 면에서 자리가 빈다(슬롯 1과 같은 장치).
  useEffect(() => {
    if (state && !done) setActiveWord(slotIndex, state.word.id);
  }, [state, done, slotIndex]);

  const onTap = useCallback((pieceId: string) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = tapPiece(prev, pieceId);
      if (next === prev) return prev;
      const advanced = next.filled > prev.filled;
      if (advanced && isStackDone(next)) {
        // 불변식 1 — 완성은 소리로도 말한다. 낱말 1회만(뜻은 글자로 아래 뜬다 · §5 한 사건에 한 소리).
        void play(next.word.word);
        markWordSolved(slotIndex, next.word.id);
        setActiveWord(slotIndex, null);
      }
      return next;
    });
  }, [play, slotIndex]);

  /** 다음 낱말로 — 마지막이면 이 장을 닫는다(다른 장의 `다음` 버튼과 같은 규율). */
  const goNext = useCallback(() => {
    if (last) {
      markSlotSolved(slotIndex);
      onDone?.();
      return;
    }
    const at = wi + 1;
    setWi(at);
    setState(initStackAt(wordSet, seed, at));
  }, [last, wi, wordSet, seed, slotIndex, onDone]);

  if (!state) return null;
  const { word, pieces } = state;
  const placed = filledSyllables(state);

  return (
    <div className={cn("relative flex h-full min-h-0 flex-col", roomy ? "gap-3" : "gap-2")} data-testid="syllable-stack">
      <p className="shrink-0 text-center text-[11px] text-muted-foreground">
        {done ? "다 맞췄어요" : "앞에서부터 차례로 눌러 봐"}
      </p>

      {/* 모은 낱말 다섯 — 슬롯 1·2와 **같은 줄**이라 세 장의 진행이 한 언어로 읽힌다. */}
      <CollectedWords
        words={words}
        solvedIds={solvedWordsIn(progress, slotIndex)}
        activeId={done ? null : word.id}
        dense={!roomy}
        className={roomy ? "px-6" : "px-3"}
      />

      {/*
        빈칸 줄 — 왼쪽부터 채워진다.
        🔴 **글자를 키웠다**(편집장 지시 2026-08-06 "좀 더 글자를 키워야 하고").
           종전 칸 44px·글자 18px에서 넓은 페이지 기준 칸 64px·글자 30px로 올린다.
      */}
      <ol className="flex shrink-0 flex-wrap justify-center gap-1.5" data-testid="stack-holes">
        {word.syllables.map((syl, i) => {
          const filled = i < placed.length;
          return (
            <li
              key={i}
              data-testid="stack-hole"
              data-filled={String(filled)}
              className={cn(
                /* 🔴 빈칸은 점선이 아니라 **옅은 채움 한 장**이다(부록 재마감 2026-08-06 —
                   시연 `StackBeat`와 같은 언어. 점선 테두리·색 테두리 전부 폐지, 채워지면
                   그 자리에 조각색이 **채움으로** 켜진다 — ③ "그 자리 색이 켜진다"는 그대로다). */
                "grid place-items-center rounded-xl px-2 font-extrabold",
                /* ⚠️ 폰에서 다 세우면 한 치수 접는다 — 완성 패널이 들어올 자리를 만든다
                   (실측 2026-08-06 +19px). 세운 낱말은 바로 아래 패널이 글자로 다시 말한다. */
                roomy ? "h-16 min-w-[3.5rem] text-3xl"
                  : done ? "h-9 min-w-[2.1rem] text-base" : "h-11 min-w-[2.4rem] text-lg",
                "transition-[background-color] duration-200 ease-out",
              )}
              style={{
                backgroundColor: filled
                  ? `color-mix(in srgb, ${pieceColor(i)} 16%, hsl(var(--card)))`
                  : "hsl(var(--muted) / .6)",
              }}
            >
              {filled ? syl : ""}
            </li>
          );
        })}
        {/*
          🔊 낱말 듣기 — 빈칸 줄의 끝. 그림이 "무엇"을 보여주고 이 버튼이 그 이름을 **말한다**
          (글 못 읽는 아이의 둘째 단서 · 그림이 없는 낱말에겐 유일한 단서). 침묵 규율
          (`appendixSilence.test`)대로 소리는 **눌러야만** 난다 — 자동재생 없음.
          ⚠️ 왜 빈칸 줄인가: 폰 판의 세로는 전부 고정 행이라 남는 것은 그림 행뿐인데, 실측
             (하네스 fit-badge) 그 몫이 33px라 44px 버튼을 새 층으로 세우면 어디든 `넘침`이
             붉는다. 빈칸 줄은 폰 놀이 상태에서 이미 44px(h-11)라 **높이 비용 0**이고, 줄이
             길어 넘치면 flex-wrap이 받는다. 폰 완성 화면은 줄이 h-9로 접히는 자리라(실측
             +11px 사고) 버튼도 그림과 함께 물러난다 — 완성 낭독은 마지막 탭이 이미 했다.
          치수는 형제(슬롯 1·2) 주인공 스피커의 한 치수 아래 — 여기의 첫째 단서는 그림이다.
        */}
        {(roomy || !done) && (
          <li className="grid place-items-center">
            <button
              type="button"
              data-testid="speak"
              /* 포인터 전파 차단 — 형제 스피커와 같은 이유(react-pageflip이 눌림을 넘김으로 오독). */
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={() => void play(word.word)}
              aria-label="낱말 듣기"
              className={cn(
                "grid shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30",
                roomy ? "h-14 w-14" : "h-11 w-11",
                "transition-transform duration-200 active:scale-95",
              )}
            >
              <Volume2 className={roomy ? "h-7 w-7" : "h-5 w-5"} strokeWidth={2} aria-hidden />
            </button>
          </li>
        )}
      </ol>

      {/*
        🔴 **글자 밑에 그림**(편집장 지시 2026-08-06). 무엇을 세우는 중인지 그림이 말해 주므로
           글을 못 읽는 4세도 순서를 추론할 근거가 생긴다 — 종전엔 다 맞힌 뒤에야 그림이 떴다.
        ⚠️ 없으면 조용히 빠진다(`wordArt.ts`의 규율) — 그래도 조각 글자는 화면에 있다.
      */}
      {/*
        ⚠️ 폰에서는 **다 세우면 그림이 물러난다.** 완성 패널(낱말·뜻·다음)이 들어오면 세로가
           27px 모자란다(실측 2026-08-06). 그림의 일은 "무엇을 세우는 중인가"를 말하는 것이라
           다 세운 뒤에는 할 일이 끝났다 — 넓은 페이지에서는 자리가 있으므로 그대로 둔다.
      */}
      {(roomy || !done) && (
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <img
          src={wordArtSrc(word.id)}
          alt=""
          aria-hidden
          data-testid="stack-word-art"
          loading="lazy"
          onError={(e) => { e.currentTarget.style.display = "none"; }}
          /* ⚠️ 폰에서는 **남는 세로만큼만** 차지한다. 고정 높이를 주면 조각 줄을 페이지 밖으로
             민다(실측 2026-08-06 +18px). `max-h-full`이라 판이 좁아지면 그림이 먼저 줄어든다. */
          /* ⚠️ **남는 세로만큼만** 차지한다(넓은 쪽도 마찬가지). 고정 높이를 주면 완성 패널이
             떴을 때 조각 줄·보상이 페이지 밖으로 밀린다(실측 2026-08-06: 완성 화면 +33px). */
          className={cn("aspect-square h-full w-auto rounded-2xl object-cover", roomy ? "max-h-32" : "max-h-12")}
        />
      </div>
      )}

      {done ? (
        /* 다 세운 낱말 — 뜻이 여기서 한 줄로 붙고, `다음`이 그 아래 선다(다른 장과 같은 자리).
           보상 상자 = 중립 옅은 채움(`ListenAndFind` 보상 상자와 같은 언어 · 부록 재마감). */
        <div className={cn("flex shrink-0 flex-col rounded-xl bg-muted/60",
          roomy ? "gap-1.5 px-4 py-3" : "gap-1 px-3 py-2")}>
          {/* ⚠️ 폰에서는 낱말과 뜻이 **한 줄**이다 — 두 줄이면 `다음` 버튼(44px 터치 하한)이
                 페이지 밖으로 밀린다(실측 2026-08-06 +11px). 넓은 쪽은 두 줄 그대로. */}
          {roomy ? (
            <>
              <p className="text-xl font-extrabold">{word.word}</p>
              <p className="text-base leading-snug">{word.gloss}</p>
            </>
          ) : (
            <p className="text-xs leading-snug">
              <span className="font-extrabold">{word.word}</span> {word.gloss}
            </p>
          )}
          <button
            type="button"
            data-testid="next-word"
            onClick={goNext}
            className="self-end min-h-[44px] rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            {last ? "다 했어요" : "다음"}
          </button>
        </div>
      ) : (
        /* 흩어진 조각 — 놓인 것은 자리를 지키되 흐려진다(사라지면 몇 개였는지 잊는다) */
        /*
          🔴 6음절(바스락바스락 등)은 폰에서 조각 줄이 두 줄(120px)로 접혀 **페이지를 32px
             뚫었다**(실측 2026-08-07 · nature/큰 나무/분기 B). 조각이 6개면 틈과 폭을 한
             치수 접어 한 줄(56px)에 세운다 — 조각 폭 46px은 여전히 터치 하한(44px) 위다.
        */
        <ul className={cn("flex shrink-0 flex-wrap justify-center",
          !roomy && pieces.length >= 6 ? "gap-1.5" : "gap-2")}>
          {pieces.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                data-testid="stack-piece"
                data-placed={String(p.placed)}
                onClick={() => onTap(p.id)}
                disabled={p.placed}
                aria-label={p.syllable}
                className={cn(
                  // 터치 타깃 ≥44px — 아동 미스율이 급등하는 하한(스킬 수치 기준 v2)
                  /* 🔴 색 테두리 + 베벨 → **중립 헤어라인 + 그림자**(부록 재마감 2026-08-06).
                     조각 자체는 무색이다 — 색은 조각이 **제 빈칸에 앉는 순간** 그 자리 채움으로
                     켜진다(위 빈칸 줄). 무지개를 두 곳에 두면 어느 쪽이 진행인지 흐려진다. */
                  "grid place-items-center rounded-xl border border-black/[0.06] font-extrabold",
                  roomy ? "h-16 min-w-[3.75rem] px-3 text-2xl"
                    : pieces.length >= 6 ? "h-14 min-w-[2.9rem] px-2 text-xl"
                    : "h-14 min-w-[3.25rem] px-3 text-xl",
                  "bg-card shadow-sm transition-transform duration-200 ease-out active:scale-[.96]",
                  p.placed && "opacity-30",
                  // 틀린 조각 — 흔들림만. 부정음·문구·차감 없음(스테이크≠벌)
                  state.shakeId === p.id && "animate-wiggle",
                )}
              >
                {p.syllable}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
