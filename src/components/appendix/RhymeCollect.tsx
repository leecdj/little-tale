import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PRIMARY } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AppendixWordSet } from "@/lib/appendix/appendixTypes";
import { buildRhymeRound, isRhymeMatch, isRoundDone, playableWords, type RhymeRound } from "@/lib/appendix/rhymeCollect";
import { wordArtSrc } from "@/lib/appendix/wordArt";
import { wordArtRewardMax } from "@/lib/appendix/appendixSizing";
import { useAppendixAudio } from "@/hooks/useAppendixAudio";
import { markSlotSolved, markWordSolved, setActiveWord, solvedWordsIn, useAppendixProgress } from "@/lib/appendix/appendixBus";
import { CollectedWords } from "./CollectedWords";
import { ActivityBoard } from "./kit/ActivityBoard";
import { CueButton } from "./kit/CueButton";

export interface RhymeCollectProps {
  wordSet: AppendixWordSet;
  /** 결정론 씨앗 — 같은 경로면 늘 같은 판(불변식 5). */
  seed: string;
  slotIndex?: number;
  roomy?: boolean;
  narrow?: boolean;
  onDone?: () => void;
}

/**
 * 부록 3장 — **운 맞는 낱말 모으기**(영어 책 전용).
 *
 * ## 한국어판 자리에 무엇이 들어왔나
 * 한국어 3장은 **글자 쌓기**다(살·금·살·금). 한글은 네모 한 칸이 곧 한 소리라 조각이 눈에
 * 보이는데, 영어엔 그 단위가 없다 — `fluttered`를 나눌 자리가 글자에 안 적혀 있다.
 * 그래서 영어 그림책이 원래 하는 놀이인 **운**으로 바꿨다(편집장 확정 2026-08-23,
 * 세 안 중 선택. 규칙 = `rhymeCollect.ts`, 재료 = `rimeBank.ts`).
 *
 * ## 감정 5줄 (game-design 스킬 게이트 1)
 *  ① 소리가 같은 낱말을 **내가 알아보는** 뿌듯함 — 뜻을 몰라도 끝소리는 보인다
 *  ② 탭 하나 (드래그 0 · 멀티터치 0) — 형제 장과 같은 손짓
 *  ③ 맞는 낱말이 판에서 **선반으로 올라가며** 그 자리가 켜진다
 *  ④ 가족을 다 모으면 오늘의 낱말·뜻이 서고 낭독 1회
 *  ⑤ 무대의 그 낱말이 물든다(무대가 곧 진행 표시 — §4.1)
 *
 * ## 🔴 여기서는 틀려도 잃는 것이 없다
 * 글자 쌓기는 순서를 틀리면 조각이 튕긴다 — 정답이 하나뿐인 놀이다. 모으기는 아닌 것을
 * 누르면 **제자리에서 살짝 흔들릴 뿐** 모은 것이 줄지 않는다. 부록 마지막 장을 «지는 판»으로
 * 만들지 않는다는 규율(슬롯 4가 인출 시험에서 심부름으로 바뀐 이유)을 이 장도 따른다.
 *
 * ## 자리·치수
 * 자리와 순서는 `ActivityBoard`가 정한다(도구 → 판 → 선반). 탭 타깃 ≥44px.
 * 맥동 없음 — 아이가 안 건드렸는데 움직이는 것은 부록에서 전부 폐지(결정 1-B).
 */
export function RhymeCollect({ wordSet, seed, slotIndex = 3, roomy = true, narrow = false, onDone }: RhymeCollectProps) {
  /** 놀 수 있는 낱말마다 한 판. 다섯 중 운이 있는 것만 선다(`rhymeCollect.ts`). */
  const rounds = useMemo(() => {
    const n = playableWords(wordSet).length;
    return Array.from({ length: n }, (_, i) => buildRhymeRound(wordSet, seed, i)).filter(Boolean) as RhymeRound[];
  }, [wordSet, seed]);

  const [ri, setRi] = useState(0);
  const [got, setGot] = useState<string[]>([]);
  const [missed, setMissed] = useState<string | null>(null);
  const [cued, setCued] = useState(false);
  const { play } = useAppendixAudio();
  const progress = useAppendixProgress();

  const round = rounds[ri] ?? null;
  const done = round ? isRoundDone(round, got) : false;
  const last = ri + 1 >= rounds.length;

  // 무대의 그 낱말을 짚어 준다 — 왼쪽 면에서 자리가 빈다(형제 장과 같은 장치).
  useEffect(() => {
    if (round && !done) setActiveWord(slotIndex, round.anchor.id);
  }, [round, done, slotIndex]);

  /**
   * 완성 부수효과 — 낱말 1회 낭독(§5 한 사건에 한 소리) + 진행 기록.
   * ⚠️ setState updater 안에서 진행 버스를 갱신하면 렌더 중 다른 컴포넌트를 갱신하는
   *    콘솔 오류가 난다(슬롯 3 한국어판이 실제로 겪었다). effect로 옮겨 렌더 밖에서 흐른다.
   */
  const doneRef = useRef<string | null>(null);
  useEffect(() => {
    if (!round || !done || doneRef.current === round.anchor.id) return;
    doneRef.current = round.anchor.id;
    void play(round.anchor.word);
    markWordSolved(slotIndex, round.anchor.id);
    setActiveWord(slotIndex, null);
  }, [round, done, slotIndex, play]);

  const onTap = useCallback((word: string) => {
    if (!round) return;
    setCued(true);
    if (isRhymeMatch(word, round.rime)) {
      setGot((prev) => (prev.some((g) => g.toLowerCase() === word.toLowerCase()) ? prev : [...prev, word]));
      return;
    }
    // 아닌 것 — 흔들리고 끝이다. 모은 것은 줄지 않는다(무벌).
    setMissed(word);
    window.setTimeout(() => setMissed(null), 320);
  }, [round]);

  const goNext = useCallback(() => {
    if (last) {
      markSlotSolved(slotIndex);
      onDone?.();
      return;
    }
    setRi((i) => i + 1);
    setGot([]);
    /* 다음 판도 **단서부터**다 — 유도는 온보딩이 아니라 규칙 그 자체라 판마다 되살아난다. */
    setCued(false);
  }, [last, slotIndex, onDone]);

  if (!round) return null;
  const { anchor, rime, board } = round;
  /** 오늘의 낱말에서 운을 떼어 보여 준다 — `h` + `op`. 아이가 볼 것은 뒷조각이다. */
  const head = anchor.word.slice(0, anchor.word.length - rime.length);

  return (
    <ActivityBoard
      roomy={roomy}
      narrow={narrow}
      tool={!roomy && !done ? (
        <CueButton
          onPress={() => { setCued(true); void play(anchor.word); }}
          label="Hear the word"
          cued={!cued}
          roomy={roomy}
          narrow={narrow}
        />
      ) : undefined}
      board={
        <div className={cn("flex flex-col items-center", narrow ? "gap-2" : "gap-3")}>
          {/* ── 오늘의 소리 ── 운을 색으로 떼어 보여 준다. 뜻이 아니라 **끝 글자**가 단서다. */}
          <div className="flex items-center gap-2">
            {roomy && !done && (
              <CueButton
                onPress={() => { setCued(true); void play(anchor.word); }}
                label="Hear the word"
                variant="inline"
                cued={!cued}
                roomy={roomy}
                narrow={narrow}
              />
            )}
            <span className={cn("font-bold tracking-tight text-foreground", narrow ? "text-2xl" : "text-3xl")}>
              {head}
              <span className="text-primary-ink">{rime}</span>
            </span>
          </div>
          {!done && (
            <p className={cn("text-muted-foreground", narrow ? "text-xs" : "text-sm")}>
              Find the words that end the same way.
            </p>
          )}

          {/*
            ── 판 ── 탭 타깃 ≥44px. 맞으면 사라지고 선반으로 간다.
            🔴 **다 모으면 보상으로 교체한다**(형제 장과 같은 규율 — `SlotActivity` 주석
               "완주하면 활동을 교체한다. 둘을 쌓으면 페이지 높이를 넘어 하단 컨트롤을 덮는다").
               실제로 처음엔 타일 아래에 보상을 쌓았고, 브라우저 실측에서 `Next`(474~518)가
               선반 그림(495~573)을 **23px 덮었다**. 다 푼 판을 계속 두는 것도 의미가 없다.
          */}
          {!done && <div className={cn("flex flex-wrap justify-center", narrow ? "gap-1.5" : "gap-2")}>
            {board.map((w) => {
              const taken = got.some((g) => g.toLowerCase() === w.toLowerCase());
              return (
                <button
                  key={w}
                  type="button"
                  onClick={() => onTap(w)}
                  disabled={taken}
                  aria-label={w}
                  className={cn(
                    "min-h-[44px] rounded-xl border font-bold transition-all",
                    narrow ? "px-3 text-base" : "px-4 text-lg",
                    taken
                      ? "border-transparent bg-transparent text-transparent"
                      : "border-border bg-card text-foreground active:scale-95",
                    /* 🔴 형제 활동과 **같은 몸짓**이다 — `ListenAndFind`·`SyllableStack`이 이미
                       틀린 것을 `animate-wiggle`로 흔든다. 새 언어를 만들지 않는다.
                       벌이 아니다(불변식 2): 문구·부정음·차감 0, 모은 것도 줄지 않는다. */
                    missed === w && "animate-wiggle",
                  )}
                >
                  {w}
                </button>
              );
            })}
          </div>}

          {/* ── 다 모았을 때 ── 그림과 뜻이 선다. 여기가 이 판의 보상이다. */}
          {done && (
            <div className="flex flex-col items-center gap-2">
              {/* 그림은 **한국어판과 같은 파일**이다 — id가 같기 때문(`wordDictionaryEn.ts`).
                  없으면 조용히 빠진다(형제 활동과 같은 규율 — 낱말은 이미 글자로 서 있다). */}
              <img
                src={wordArtSrc(anchor.id)}
                alt=""
                loading="eager"
                className={cn("aspect-square h-full w-auto rounded-2xl object-cover", wordArtRewardMax({ roomy, narrow }))}
                onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
              />
              <p className={cn("text-center text-foreground", narrow ? "text-xs" : "text-sm")}>{anchor.gloss}</p>
              <button
                type="button"
                onClick={goNext}
                className={cn(PRIMARY, "min-h-[44px] rounded-xl px-6 active:scale-95")}
              >
                {last ? "Done" : "Next"}
              </button>
            </div>
          )}
        </div>
      }
      shelf={
        <CollectedWords
          words={rounds.map((r) => r.anchor)}
          solvedIds={solvedWordsIn(progress, slotIndex)}
          activeId={done ? null : anchor.id}
          dense={narrow}
          roomy={roomy}
          fluid
        />
      }
    />
  );
}
