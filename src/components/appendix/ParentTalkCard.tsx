import { cn } from "@/lib/utils";
import type { WordEntry } from "@/lib/appendix/appendixTypes";
import { TALK_PROMPTS, talkQuestionFor, todayWords } from "@/lib/appendix/parentTalk";
import { pieceColor } from "@/lib/rewardPieces";

export interface ParentTalkCardProps {
  words: readonly WordEntry[];
  authorName: string;
  pages: readonly { number: number; content?: string }[];
  /** "나온 쪽으로 가기" — 부모가 그 쪽을 다시 읽어준다(§1.2 반복 읽기). */
  onGoToPage?: (page: number) => void;
  className?: string;
}

/**
 * 슬롯 5 — **부모와 함께**(스펙 §3.5).
 *
 * 여기엔 **정답도 채점도 없다.** §1.2의 child-analytic talk 효과는 아이가 말할 때 나오고,
 * 앱이 3지선다로 채점하는 건 토론이 아니라 시험이기 때문이다.
 *
 * 화면의 주인이 아이가 아니라 **부모**라 어투가 다르다 — 안내문은 해요체
 * (`docs/PRODUCT.md` 부모 카피 규칙), 질문은 부모가 아이에게 건네는 말이다.
 */
export function ParentTalkCard({
  words, authorName, pages, onGoToPage, className,
}: ParentTalkCardProps) {
  const rows = todayWords(words, pages);

  return (
    <div className={cn("flex h-full min-h-0 flex-col gap-4 overflow-y-auto", className)}>
      <section className="flex flex-col gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          같이 이야기해 보세요
        </h3>
        <ul className="flex flex-col gap-2">
          {TALK_PROMPTS.map((p) => (
            <li key={p.kind} className="rounded-xl bg-primary/8 px-3.5 py-2.5">
              <span className="block text-[10px] font-semibold text-primary">{p.label}</span>
              <span className="block text-sm">{talkQuestionFor(p, authorName)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          오늘의 낱말 다섯
        </h3>
        <p className="text-xs text-muted-foreground">
          평소에 한 번씩 써 보면 아이 말에 오래 남아요.
        </p>
        <ul className="flex flex-col gap-1.5">
          {rows.map((r, i) => (
            <li
              key={r.id}
              data-testid="today-word"
              className="flex items-baseline gap-2.5 rounded-xl border-l-[3px] bg-card px-3 py-2"
              style={{ borderLeftColor: pieceColor(i) }}
            >
              <span className="text-sm font-bold">{r.word}</span>
              <span className="min-w-0 flex-1 text-xs text-muted-foreground">{r.gloss}</span>
              {/* 못 찾은 쪽은 링크를 숨긴다 — 거짓 링크보다 없는 게 낫다 */}
              {r.page !== null && onGoToPage && (
                <button
                  type="button"
                  data-testid="go-to-page"
                  onClick={() => onGoToPage(r.page!)}
                  className="min-h-[44px] shrink-0 rounded-full px-2.5 text-[11px] font-semibold text-primary"
                >
                  {r.page}쪽 보기
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
