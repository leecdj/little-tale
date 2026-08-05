import { useState } from "react";
import { cn } from "@/lib/utils";
import type { WordEntry } from "@/lib/appendix/appendixTypes";
import { TALK_PROMPTS, talkQuestionFor, todayWords } from "@/lib/appendix/parentTalk";
import { pieceColor } from "@/lib/rewardPieces";
import { wordArtSrc } from "@/lib/appendix/wordArt";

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
  /**
   * 🔴 **오늘의 질문은 아이가 고른다**(2026-08-05 · 편집장 B안).
   *
   * 종전엔 부모용 질문 3줄과 낱말 5줄이 **한 화면에 전부 쌓여** 있었다. 결과 둘:
   *   ① 폰(371px)에서 이 장만 +162px 넘쳤다 — 부록 다섯 장 중 최악이었다.
   *   ② 부록의 마지막 장인데 **아이가 할 일이 하나도 없었다.** 앞 네 장을 아이가 다 하고
   *      와서, 정작 "이야기 나누는 장"에서는 관객이 된다.
   * 낱말을 고르는 일 하나를 아이에게 돌려주면 질문은 **한 번에 하나만** 서면 되고,
   * 넘침은 그 구조 변경의 부산물로 사라진다(문구를 줄여서 고친 게 아니다).
   *
   * ⚠️ 채점은 여전히 없다(스펙 §3.5) — 고르는 것에 정답·오답이 없다. 무엇을 고르든
   *    질문이 하나 열릴 뿐이고, 그 질문에 답하는 사람은 화면이 아니라 부모와 아이다.
   */
  const [pickedId, setPickedId] = useState<string | null>(null);
  const pickedAt = rows.findIndex((r) => r.id === pickedId);
  const picked = pickedAt >= 0 ? rows[pickedAt] : null;
  /**
   * 낱말 → 질문. CROWD 3갈래를 낱말 순서로 돌려 배정하되, 질문 문장은
   * **고른 그 낱말로** 만든다(`talkQuestionFor` — 편집장 지적 2026-08-06: 종전엔
   * 무엇을 골라도 낱말과 무관한 같은 질문이 나와 고르는 의미가 없었다).
   * 다섯 낱말이면 떠올리기·상상하기·내 삶과 잇기가 2·2·1로 갈린다.
   */
  const prompt = picked ? TALK_PROMPTS[pickedAt % TALK_PROMPTS.length] : null;
  /**
   * 좁은 페이지(폰 한 장 = 371px)에서 **고르고 나면 픽커가 자리를 양보한다.**
   * 안 그러면 픽커 107 + 질문 패널 142 > 가용 202px이라 59px이 페이지 밖으로 나간다
   * (브라우저 실측 2026-08-05 · `/_design` 폰 프리셋). 한 단계 위 `ListenAndFind`가
   * 같은 자리에서 같은 선택을 한다(`collapsed` — 보상을 카드 아래에 쌓지 않고 카드와 바꾼다).
   * 지우지 않고 **줄이는** 이유: 아이가 다른 낱말로 갈아탈 길은 남아 있어야 한다.
   */
  const compact = !roomy && picked !== null;

  return (
    <div className={cn("flex h-full min-h-0 flex-col overflow-y-auto", compact ? "gap-2" : "gap-3", className)}>
      <section className={cn("flex flex-col", compact ? "gap-1.5" : "gap-2")}>
        {!compact && (
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            오늘의 낱말 다섯 · 아이가 하나를 고르게 해 주세요
          </h3>
        )}
        {/*
          ⚠️ 다섯을 **한 줄로 눕힌다.** 세로가 이 페이지의 유일한 희소 자원이다
             (`flipbookDims.ts` — 페이지는 늘어나지 않는 정사각). 카드가 곧 터치 타깃이라
             44px은 그림 크기만으로 이미 넘는다.
        */}
        <ul className="grid grid-cols-5 gap-1.5">
          {rows.map((r, i) => (
            <li key={r.id} data-testid="today-word" className="min-w-0">
              <button
                type="button"
                data-testid="pick-word"
                aria-pressed={r.id === pickedId}
                onClick={() => setPickedId(r.id)}
                className={cn(
                  // 선은 얇게·그림자로 입체(D4-B) — 62px 카드에서 3px은 폭의 4.8%였다(`ListenAndFind` 주석).
                  "flex w-full min-h-[44px] flex-col items-center gap-1 rounded-xl border-[1.5px] bg-card p-1 shadow-md",
                  "transition-[border-color,box-shadow] duration-200 ease-out active:scale-[.97]",
                  /*
                    고른 것만 링과 그림자로 도드라진다. ⚠️ 테두리를 굵히거나 `translate`로 띄우지
                    않는다 — 상자 크기가 바뀌거나 변형이 조상의 스크롤 범위에 더해지면 늘어나지
                    않는 종이 한 장에서 그대로 넘침이 된다(`ListenAndFind` 같은 자리 주석).
                  */
                  r.id === pickedId
                    ? "border-primary shadow-lg ring-2 ring-primary/45"
                    : "border-border",
                )}
                /* 안 고른 카드는 아래 선만 제 무지개 색 — 다섯이 나란한 다섯으로 보이게(D1·D2). */
                style={r.id === pickedId ? undefined : { borderBottomColor: pieceColor(i), borderBottomWidth: "3px" }}
              >
                {/* 글자를 못 읽는 아이가 고를 수 있게 — 없으면 조용히 빠진다(글자는 남는다). */}
                <img
                  src={wordArtSrc(r.id)}
                  alt=""
                  aria-hidden
                  loading="lazy"
                  onError={(e) => { e.currentTarget.style.display = "none"; }}
                  className={cn("w-full rounded-lg object-cover", compact ? "h-7" : "aspect-square")}
                />
                <span className="w-full truncate text-center text-[11px] font-bold">{r.word}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/*
        고르기 전에는 **빈 자리를 그대로 둔다.** 미리 질문 하나를 띄워 두면 아이가 고르는 일이
        장식이 되고, 부모는 이미 뜬 질문을 읽어 버린다. 안내는 부모에게 한 줄이면 족하다.
      */}
      {picked && prompt ? (
        <section
          data-testid="picked-talk"
          className={cn("flex flex-col rounded-xl bg-primary/10 px-3.5", compact ? "gap-1.5 py-2" : "gap-2 py-3")}
        >
          <div className="flex items-baseline gap-2">
            <span className="text-base font-extrabold">{picked.word}</span>
            {roomy && <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{picked.gloss}</span>}
          </div>
          <div>
            <span className="block text-[10px] font-semibold text-primary">{prompt.label}</span>
            <span className="block text-sm leading-snug">{talkQuestionFor(prompt, authorName, picked)}</span>
          </div>
          {/* 못 찾은 쪽은 링크를 숨긴다 — 거짓 링크보다 없는 게 낫다 */}
          {picked.page !== null && onGoToPage && (
            <button
              type="button"
              data-testid="go-to-page"
              onClick={() => onGoToPage(picked.page!)}
              className="self-end min-h-[44px] rounded-full bg-primary px-4 text-[13px] font-semibold text-primary-foreground"
            >
              <span data-testid="go-to-page-label">{picked.page}쪽 다시 읽기</span>
            </button>
          )}
        </section>
      ) : (
        <p className="rounded-xl bg-primary/8 px-3.5 py-3 text-sm text-muted-foreground">
          낱말을 하나 골라 보라고 해 주세요. 고른 낱말로 나눌 이야기가 열려요.
        </p>
      )}
    </div>
  );
}
