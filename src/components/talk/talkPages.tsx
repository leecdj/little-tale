import { forwardRef, type ReactElement, type ReactNode } from "react";
import { ImagePage, PAGE_SHELL } from "@/components/book/BookPages";
import { useFlipIsolation } from "@/hooks/useFlipIsolation";
import type { AppendixTtsScope } from "@/hooks/useAppendixAudio";
import { isRoomyPage } from "@/lib/appendix/pageSize";
import type { TalkBook } from "@/lib/talk/talkTypes";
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
  /** 앞에 선 뒤장 수(낱말놀이 2) — 별 트레일에서 토론은 3·4번째 */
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
        <TalkLeaf key={`talk-${item.n}`}>
          <TalkPage item={item} heroName={heroName} position={position} total={backTotal} roomy={roomy} narrow={narrow} tts={tts} variant="desk" />
        </TalkLeaf>,
      ];
    }
    return [
      <TalkLeaf key={`talk-m-${item.n}`}>
        <div className="relative h-[140px] shrink-0 overflow-hidden bg-muted">
          {page.imageUrl && <img src={page.imageUrl} alt="" className="h-full w-full object-cover" />}
          <span className="absolute right-3 top-2.5 rounded-full bg-card/85 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
            {item.kind === "wish" ? "우리 책" : "속마음"} · {position}/{backTotal}
          </span>
        </div>
        <TalkPage item={item} heroName={heroName} position={position} total={backTotal} roomy={roomy} narrow={narrow} tts={tts} variant="phone" />
      </TalkLeaf>,
    ];
  });
}

/** react-pageflip 계약: 리프는 forwardRef 필수. 눌림은 안쪽 셸에서 격리(`useFlipIsolation`) — 부록 `MobileAppendixLeaf`와 같다. */
const TalkLeaf = forwardRef<HTMLDivElement, { children: ReactNode }>(({ children }, ref) => {
  const inner = useFlipIsolation<HTMLDivElement>();
  return (
    <div ref={ref} className="book-page h-full font-sans">
      <div ref={inner} className={cn(PAGE_SHELL, "flex h-full flex-col")}>{children}</div>
    </div>
  );
});
TalkLeaf.displayName = "TalkLeaf";
