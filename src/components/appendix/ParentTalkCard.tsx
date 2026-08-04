import { cn } from "@/lib/utils";
import type { WordEntry } from "@/lib/appendix/appendixTypes";
import { TALK_PROMPTS, talkQuestionFor, todayWords } from "@/lib/appendix/parentTalk";
import { pieceColor } from "@/lib/rewardPieces";

export interface ParentTalkCardProps {
  words: readonly WordEntry[];
  authorName: string;
  pages: readonly { number: number; content?: string }[];
  /** 페이지가 넉넉한가(`isRoomyPage`). 뷰포트가 아니라 **페이지 한 변**이 기준이다. */
  roomy?: boolean;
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
  words, authorName, pages, onGoToPage, roomy = true, className,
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
            <li key={p.kind} className="rounded-xl bg-primary/8 px-3.5 py-1.5">
              <span className="block text-[10px] font-semibold text-primary">{p.label}</span>
              <span className="block text-sm">{talkQuestionFor(p, authorName)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          오늘의 낱말 다섯 · 평소에 한 번씩 써 보세요
        </h3>
        {/*
          ⚠️ **행 전체가 탭 영역이다**(2026-08-04). 이전에는 16px 글자 옆에 `min-h-[44px]`
             버튼을 따로 달아 행이 60px가 됐고, 다섯 행이 300px — 페이지(576) 안에 못 들어갔다
             (실측 넘침 178px). 행을 눌러 그 쪽으로 가게 하면 **행 자체가 44px 타깃**이라
             접근성을 안 깎고 높이만 준다. 넓으면 2열로 흘려 세 줄로 접는다.
        */}
        {/*
          좁은 페이지(폰 한 장 = 371px)에서는 **뜻풀이를 접고 2열로 흘린다.**
          다섯 줄에 뜻까지 담으면 부모 카드만 +262px 넘친다(실측 2026-08-04).
          뜻은 아이가 이미 슬롯 1·2에서 들었고, 부모에게 급한 것은 **어느 낱말이 어느 쪽인가**다.
        */}
        <ul className="grid grid-cols-2 gap-1.5">
          {rows.map((r, i) => {
            const jump = r.page !== null && onGoToPage ? () => onGoToPage(r.page!) : undefined;
            const body = (
              <>
                <span className="shrink-0 text-sm font-bold">{r.word}</span>
                {roomy && <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{r.gloss}</span>}
                {!roomy && <span className="flex-1" />}
                {/* 못 찾은 쪽은 링크를 숨긴다 — 거짓 링크보다 없는 게 낫다 */}
                {r.page !== null && onGoToPage && (
                  <span data-testid="go-to-page-label" className="shrink-0 text-[11px] font-semibold text-primary">
                    {r.page}쪽
                  </span>
                )}
              </>
            );
            return (
              <li key={r.id} data-testid="today-word">
                {jump ? (
                  <button
                    type="button"
                    data-testid="go-to-page"
                    onClick={jump}
                    className="flex min-h-[44px] w-full items-center gap-2 rounded-xl border-l-[3px] bg-card px-3 text-left"
                    style={{ borderLeftColor: pieceColor(i) }}
                  >
                    {body}
                  </button>
                ) : (
                  <div
                    className="flex min-h-[44px] w-full items-center gap-2 rounded-xl border-l-[3px] bg-card px-3"
                    style={{ borderLeftColor: pieceColor(i) }}
                  >
                    {body}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
