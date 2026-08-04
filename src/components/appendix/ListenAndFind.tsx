import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import type { ListenQuestion } from "@/lib/appendix/appendixQuestions";
import {
  initialSupport,
  nextSupport,
  shouldNudgeAnswer,
  visibleChoices,
  type SupportLevel,
} from "@/lib/appendix/appendixProgress";
import { useAppendixAudio } from "@/hooks/useAppendixAudio";
import { wordArtSrc } from "@/lib/appendix/wordArt";
import { markSlotSolved, markWordSolved, setActiveWord } from "@/lib/appendix/appendixBus";

/**
 * 무엇을 단서로 주는가 — **이 하나가 슬롯을 가른다.**
 *   word  = 낱말 소리 (슬롯 1 만나기)
 *   gloss = 뜻을 먼저 들려주고 묻는다 (슬롯 2 의미 — teach→test)
 *   onset = 첫소리만 준다 (슬롯 4 인출 — 음운 변별)
 */
export type ClueKind = "word" | "gloss" | "onset";

export interface ListenAndFindProps {
  questions: ListenQuestion[];
  /** 기본 word(슬롯 1). 같은 화면을 세 번 쓰지 않으려고 단서만 바꾼다. */
  clue?: ClueKind;
  slotIndex?: number;
  onAllDone?: () => void;
}

/**
 * 슬롯 1 — **소리 듣고 찾기**(스펙 D16).
 *
 * 왜 이 활동인가: 낱말 오디오만으로 **100% 성립**한다(문장 빈칸은 65%). 그리고
 * **글자를 못 읽는 4세도 카드를 탭해 소리로 판별**한다 — 그게 통글자 학습 그 자체다(§3.2).
 *
 * 소리 예산(§5): 카드 탭은 **낱말 TTS만**(SFX 없음) · 오답은 **무음**(카드가 되돌아가는
 * 모션이 이미 말한다) · 새 SFX 0.
 *
 * 오디오는 `q9/` 전역 캐시에서 온다(씨딩 완료 — `scripts/seed_appendix_tts.ts`).
 * 실패해도 조용하다 — 낱말은 글자로 화면에 있다.
 */
export function ListenAndFind({ questions, clue = "word", slotIndex = 1, onAllDone }: ListenAndFindProps) {
  const [qi, setQi] = useState(0);
  const [support, setSupport] = useState<SupportLevel>(initialSupport());
  const [solved, setSolved] = useState(false);
  /** 스피커를 한 번이라도 눌렀나 — 어포던스 맥동을 멈추는 신호. */
  const [touched, setTouched] = useState(false);

  const { play } = useAppendixAudio();
  const q = questions[qi];

  /**
   * 문항이 바뀌면 목표 낱말을 들려준다 — **이게 "듣고" 찾기의 '듣고'다.**
   * 자동재생은 오디오 잠금이 풀린 뒤에만 울린다(모바일 정책). 안 울려도 아이는
   * 카드를 탭해 소리를 들을 수 있으므로 활동이 막히지 않는다.
   */
  useEffect(() => {
    if (!q) return;
    void play(clue === "gloss" ? q.answer.gloss : q.answer.word, { auto: true });
    setActiveWord(q.answer.id);
  }, [q, play, clue]);

  const pick = useCallback(
    (id: string, word: string) => {
      if (!q || solved) return;
      if (id === q.answer.id) {
        setSolved(true);
        markWordSolved(q.answer.id);
        // 불변식 1 — 맞힌 순간 뜻을 들려준다(PEER-E). 화면 문구와 짝이다.
        // ⚠️ 낱말은 **일부러 안 울린다**: 정답 순간에 낱말+뜻이 겹치면 과다발화다
        //    (§5 "한 사건에 한 소리"). 아이는 방금 그 낱말을 들었고 카드도 눌렀다.
        void play(q.answer.gloss);
        return;
      }
      // 오답 카드는 **탭하면 그 낱말을 읽어준다** — 글자를 못 읽는 4세가 소리로 판별하는 길(§3.2).
      // 부정음은 없다(불변식 2). 들려주는 것 자체가 "이건 다른 낱말이야"를 말한다.
      void play(word);
      // 오답 = 벌이 아니라 도움이 세지는 것. 부정음·문구 없음(불변식 2).
      setSupport((s) => nextSupport(s));
    },
    [q, solved, play],
  );

  const goNext = useCallback(() => {
    if (qi + 1 >= questions.length) {
      // 슬롯 1 완주 — 무대가 자라고 지도가 나타난다(§7.2 ②: 정점에 보여준다).
      markSlotSolved(slotIndex);
      onAllDone?.();
      return;
    }
    setQi((i) => i + 1);
    setSupport(initialSupport());
    setSolved(false);
    setTouched(false);
  }, [qi, questions.length, onAllDone, slotIndex]);

  if (!q) return null;
  const choices = visibleChoices(q, support);
  // 들려주는 것 — 낱말 / 뜻 / 첫소리. 카드는 같아도 **단서가 다르면 다른 활동이다.**
  const clueText = clue === "gloss" ? q.answer.gloss : q.answer.word;
  const clueLabel = clue === "gloss" ? "무슨 낱말일까요" : clue === "onset" ? "이 소리로 시작해요" : "듣고 골라 봐";

  return (
    <div className="flex h-full flex-col gap-3">
      {/*
        🔊가 이 활동의 **주인공**이다 — 소리를 듣고 고르는 놀이인데 이전엔 스피커가
        가장 작고 흐린 요소였다(사용자 검수: "룰이 이해가 안 된다").

        무언 어포던스(game-design 스킬): 아직 아무것도 안 눌렀을 때만 **은은히 맥동**한다.
        "여길 만져"만 몸으로 말하고, **대신 눌러주지는 않는다**(AI 자동 시연 폐기, 2026-07-23).
      */}
      <div className="flex flex-col items-center gap-1.5 pt-1">
        <button
          type="button"
          data-testid="speak"
          /**
           * ⚠️ 포인터 전파를 끊는다 — 이 버튼은 페이지 **상단**에 있어 react-pageflip이
           * 모서리 근처 눌림으로 보고 페이지 넘김을 시작한다(브라우저 실측: 탭하면 리프가
           * 사라졌다). 카드는 중앙~하단이라 같은 일이 안 난다.
           */
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => { setTouched(true); void play(clueText); }}
          aria-label="낱말 다시 듣기"
          className={cn(
            "grid h-16 w-16 place-items-center rounded-full border-[3px] border-primary",
            "bg-primary/10 text-3xl transition-transform duration-200 active:scale-95",
            !touched && !solved && "animate-pulse",
          )}
        >
          <span aria-hidden>🔊</span>
        </button>
        {clue === "onset" && (
          <span className="text-2xl font-extrabold text-primary" data-testid="onset-clue">
            {q.answer.onsetKey}
          </span>
        )}
        <span className="text-[11px] text-muted-foreground">
          {solved ? "잘했어요" : support > 0 ? "천천히 들어 볼까요" : clueLabel}
        </span>
      </div>

      <div className="flex items-center justify-center text-[11px] text-muted-foreground">
        {/* 헤더가 이미 "1 / 5 · 만나기"(슬롯 번호)를 쓴다 — 같은 문자열이면 헷갈리므로
            여기는 **무엇의 순번인지** 붙인다. */}
        <span data-testid="q-index">낱말 {qi + 1} / {questions.length}</span>
      </div>

      {/*
        격자 2×2 — 보기는 **3개 그대로**다(편집장 판정 2026-08-04 · 배치 B).
        세로 목록에서는 카드가 가로로 길어 정사각 그림을 크게 못 키운다. 칸이 정사각이면
        그림이 곧 카드가 된다. 보기를 4개로 늘리지 않은 이유: 4지선다는 4세에게 더 어렵고,
        오답 때 보기를 줄이는 지원 단계(3→2)가 4→3이 되어 "줄었다"는 체감이 사라진다.
        ⚠️ 3개일 때 마지막 칸은 두 칸을 걸쳐 **가운데**로 온다(왼쪽에 붙으면 정답 위치가 샌다).
      */}
      <ul className="grid grid-cols-2 gap-2.5">
        {choices.map((c, i) => (
          <li
            key={c.id}
            className={cn(choices.length === 3 && i === 2 && "col-span-2 mx-auto w-[calc(50%-0.3125rem)]")}
          >
            <button
              type="button"
              data-testid="choice-card"
              onClick={() => pick(c.id, c.word)}
              disabled={solved}
              className={cn(
                // 클레이 언어(§6.1) + 터치 타깃 44px
                "flex w-full min-h-[44px] flex-col items-center gap-1 rounded-2xl border-[3px] px-2 pb-1.5 pt-2",
                "border-border bg-card text-center text-base font-bold",
                "transition-transform duration-200 ease-out",
                "shadow-[inset_0_2px_0_hsl(var(--card)/.7),0_3px_0_hsl(var(--foreground)/.10)]",
                "active:scale-[.98] disabled:opacity-70",
                shouldNudgeAnswer(support) && c.id === q.answer.id && "animate-pulse border-primary",
                solved && c.id === q.answer.id && "border-primary",
              )}
            >
              {/* 글자를 못 읽는 4세의 **두 번째 단서**. 없으면 조용히 빠진다(글자는 남는다). */}
              <img
                src={wordArtSrc(c.id)}
                alt=""
                aria-hidden
                loading="lazy"
                onError={(e) => { e.currentTarget.style.display = "none"; }}
                className="w-full max-w-[4.6rem] aspect-square rounded-xl object-cover"
              />
              <span>{c.word}</span>
            </button>
          </li>
        ))}
      </ul>

      {solved && (
        // 불변식 1 — 축하만 하고 넘어가지 않는다. 뜻을 한 번 더 말해준다(PEER-E).
        <div className="flex flex-col gap-2 rounded-xl bg-primary/10 px-4 py-3">
          <p className="text-sm">{q.answer.gloss}</p>
          <button
            type="button"
            data-testid="next-question"
            onClick={goNext}
            className="self-end min-h-[44px] rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            다음
          </button>
        </div>
      )}
    </div>
  );
}
