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

export interface ListenAndFindProps {
  questions: ListenQuestion[];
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
export function ListenAndFind({ questions, onAllDone }: ListenAndFindProps) {
  const [qi, setQi] = useState(0);
  const [support, setSupport] = useState<SupportLevel>(initialSupport());
  const [solved, setSolved] = useState(false);

  const { play } = useAppendixAudio();
  const q = questions[qi];

  /**
   * 문항이 바뀌면 목표 낱말을 들려준다 — **이게 "듣고" 찾기의 '듣고'다.**
   * 자동재생은 오디오 잠금이 풀린 뒤에만 울린다(모바일 정책). 안 울려도 아이는
   * 카드를 탭해 소리를 들을 수 있으므로 활동이 막히지 않는다.
   */
  useEffect(() => {
    if (q) void play(q.answer.word, { auto: true });
  }, [q, play]);

  const pick = useCallback(
    (id: string, word: string) => {
      if (!q || solved) return;
      if (id === q.answer.id) {
        setSolved(true);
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
      onAllDone?.();
      return;
    }
    setQi((i) => i + 1);
    setSupport(initialSupport());
    setSolved(false);
  }, [qi, questions.length, onAllDone]);

  if (!q) return null;
  const choices = visibleChoices(q, support);

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
        {/* 헤더가 이미 "1 / 5 · 만나기"(슬롯 번호)를 쓴다 — 같은 문자열이면 헷갈리므로
            여기는 **무엇의 순번인지** 붙인다(브라우저 검수에서 잡혔다). */}
        <span data-testid="q-index">낱말 {qi + 1} / {questions.length}</span>
        {support > 0 && !solved && <span>천천히 들어 볼까요</span>}
      </div>

      <ul className="flex flex-col gap-2.5">
        {choices.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              data-testid="choice-card"
              onClick={() => pick(c.id, c.word)}
              disabled={solved}
              className={cn(
                // 클레이 언어(§6.1) + 터치 타깃 44px
                "w-full min-h-[44px] rounded-2xl border-[3px] px-4 py-3 text-center text-base font-bold",
                "border-border bg-card transition-transform duration-200 ease-out",
                "shadow-[inset_0_2px_0_hsl(var(--card)/.7),0_3px_0_hsl(var(--foreground)/.10)]",
                "active:scale-[.98] disabled:opacity-70",
                shouldNudgeAnswer(support) && c.id === q.answer.id && "animate-pulse border-primary",
                solved && c.id === q.answer.id && "border-primary",
              )}
            >
              {c.word}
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
