import { forwardRef, type ReactElement, type ReactNode } from "react";
import { ImagePage, PAGE_SHELL, PAGE_SHELL_RIGHT } from "@/components/book/BookPages";
import { ImageGenLoader } from "@/components/ImageGenLoader";
import { IllustrationPlaceholder } from "@/components/ui/IllustrationPlaceholder";
import { useFlipIsolation } from "@/hooks/useFlipIsolation";
import type { AppendixTtsScope } from "@/hooks/useAppendixAudio";
import { isRoomyPage } from "@/lib/appendix/pageSize";
import { talkKindLabel, type TalkBook } from "@/lib/talk/talkTypes";
import { cn } from "@/lib/utils";
import { TalkPage } from "./TalkPage";

export interface BuildTalkLeavesArgs {
  book: TalkBook;
  heroName: string;
  mobileSpread: boolean;
  /** 리프 한 변 px — 부록과 같은 축(`leafShortSide`). 뷰포트로 나누지 않는다. */
  pageSide: number;
  pages: ReadonlyArray<{ number: number; imageUrl?: string; isGeneratingImage?: boolean }>;
  tts: AppendixTtsScope;
  /**
   * 앞에 선 뒤장 수 — 별 트레일의 시작 번호를 정한다. 스펙 §11로 뒤 4장이 전부 토론이라
   * 라이브 값은 **0**(토론이 1~4번째)이다. 숫자를 박지 않고 호출부가 넘긴다 — 앞칸이 생기는
   * 날에도 트레일과 스트립 칸이 같은 통산 번호를 말하게 하는 축이 이것이다.
   */
  backOffset: number;
  backTotal: number;
}

/**
 * 토론 리프. 데스크탑 = 왼쪽 그 책의 쪽 삽화(`ImagePage` 그대로) · 오른쪽 `TalkPage`.
 * 폰 = 한 리프: 그림 띠(140px) 위로 종이 카드가 올라온다(목업 v3.3).
 * ⚠️ 반환 배열에 falsy가 섞이면 react-pageflip이 크래시한다(부록 선례) — 항상 요소만.
 */
export function buildTalkLeaves({ book, heroName, mobileSpread, pageSide, pages, tts, backOffset, backTotal }: BuildTalkLeavesArgs): ReactElement[] {
  const roomy = isRoomyPage(pageSide);
  const narrow = pageSide < 340;
  return book.items.flatMap((item, i) => {
    const page = pages.find((p) => p.number === item.scene.page) ?? { number: item.scene.page };
    const position = backOffset + i + 1;
    if (!mobileSpread) {
      return [
        <ImagePage key={`talk-img-${item.n}`} page={page} />,
        <TalkLeaf key={`talk-${item.n}`} variant="desk">
          <TalkPage item={item} heroName={heroName} position={position} total={backTotal} roomy={roomy} narrow={narrow} tts={tts} variant="desk" />
        </TalkLeaf>,
      ];
    }
    return [
      <TalkLeaf key={`talk-m-${item.n}`} variant="phone">
        {/* Task 14 — 시트로 비운 자리를 그림이 받는다. roomy(≥480, 실사용은 없음)면 종전 140px, 폰 실사용
            (!roomy)이면 230px(목업 기준, 폰 리프 371px). 도움말이 `ParentHelpSheet`로 빠져 종이가
            말풍선·읽어줄게·손잡이만 남으면서 생긴 자리를 그림 띠가 받는다. */}
        <div className={cn("relative shrink-0 overflow-hidden bg-muted", roomy ? "h-[140px]" : "h-[230px]")}>
          {page.isGeneratingImage ? (
            <ImageGenLoader />
          ) : page.imageUrl ? (
            <img src={page.imageUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <IllustrationPlaceholder className="aspect-auto h-full w-full rounded-none border-0" />
          )}
          <span className="absolute right-3 top-2.5 rounded-full bg-card/85 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
            {`${talkKindLabel(item.kind)} · ${position}/${backTotal}`}
          </span>
        </div>
        <TalkPage item={item} heroName={heroName} position={position} total={backTotal} roomy={roomy} narrow={narrow} tts={tts} variant="phone" />
      </TalkLeaf>,
    ];
  });
}

/**
 * react-pageflip 계약: 리프는 forwardRef 필수. 눌림은 안쪽 셸에서 격리(`useFlipIsolation`) — 부록
 * `MobileAppendixLeaf`와 같다.
 *
 * ⚠️ **셸은 변형마다 다르다 — 부록을 따라 하나로 통일하면 안 된다.**
 * 부록(`AppendixStage.tsx`·`AppendixSlotPage.tsx`)은 왼쪽이 "무대"(그림이 아니라 배경+레일)라
 * 양쪽 다 평범한 `PAGE_SHELL`을 쓴다. 토론은 다르다 — 데스크 변형의 **왼쪽 리프가 `ImagePage`
 * 그 자체**이고, `ImagePage`는 `PAGE_SHELL_LEFT`(책등 쪽 안 그늘 + 바깥 호박색 띠)를 두른다.
 * 그 옆에 평범한 `PAGE_SHELL`을 붙이면 펼침 한쪽에만 책등 그늘이 지고 반대쪽은 민짜라
 * 비대칭해 보인다(검수 지적 2026-10-01). 그래서 토론 데스크 리프는 **본문 펼침과 같은 자격**으로
 * `TextPage`(`BookPages.tsx:283-284`)를 그대로 베낀다 — `PAGE_SHELL_RIGHT` + 오른쪽 바깥 띠.
 * 폰은 펼침이 아니라 리프 한 장(부록의 `MobileAppendixLeaf`와 동형)이라 그대로 `PAGE_SHELL`.
 */
const TalkLeaf = forwardRef<HTMLDivElement, { children: ReactNode; variant: "desk" | "phone" }>(({ children, variant }, ref) => {
  const inner = useFlipIsolation<HTMLDivElement>();
  return (
    <div ref={ref} className="book-page h-full font-sans">
      <div ref={inner} className={cn(variant === "desk" ? PAGE_SHELL_RIGHT : PAGE_SHELL, "flex h-full flex-col")}>
        {variant === "desk" && (
          <div className="absolute right-0 top-0 bottom-0 w-2.5 bg-gradient-to-l from-amber-200/35 to-transparent pointer-events-none" />
        )}
        {children}
      </div>
    </div>
  );
});
TalkLeaf.displayName = "TalkLeaf";
