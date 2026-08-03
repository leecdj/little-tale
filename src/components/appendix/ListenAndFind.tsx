import { useCallback, useState } from "react";
import { cn } from "@/lib/utils";
import type { ListenQuestion } from "@/lib/appendix/appendixQuestions";
import {
  initialSupport,
  nextSupport,
  shouldNudgeAnswer,
  visibleChoices,
  type SupportLevel,
} from "@/lib/appendix/appendixProgress";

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
 * ⚠️ 오디오 재생은 아직 배선하지 않았다 — 씨딩(`scripts/seed_appendix_tts.ts --run`)이
 *    사람 승인 대기라, 클립 없이 붙이면 무음 버튼이 된다. 씨딩 후 후속 커밋으로 붙인다.
 */
export function ListenAndFind({ questions, onAllDone }: ListenAndFindProps) {
  const [qi, setQi] = useState(0);
  const [support, setSupport] = useState<SupportLevel>(initialSupport());
  const [solved, setSolved] = useState(false);

  const q = questions[qi];

  const pick = useCallback(
    (id: string) => {
      if (!q || solved) return;
      if (id === q.answer.id) {
        setSolved(true);
        return;
      }
      // 오답 = 벌이 아니라 도움이 세지는 것. 부정음·문구 없음(불변식 2).
      setSupport((s) => nextSupport(s));
    },
    [q, solved],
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
              onClick={() => pick(c.id)}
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
