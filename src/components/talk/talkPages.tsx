import { forwardRef, type ReactElement, type ReactNode } from "react";
import { ImagePage, PAGE_SHELL, PAGE_SHELL_RIGHT } from "@/components/book/BookPages";
import { ImageGenLoader } from "@/components/ImageGenLoader";
import { IllustrationPlaceholder } from "@/components/ui/IllustrationPlaceholder";
import { useFlipIsolation } from "@/hooks/useFlipIsolation";
import type { AppendixTtsScope } from "@/hooks/useAppendixAudio";
import { isRoomyPage } from "@/lib/appendix/pageSize";
import type { TalkBook } from "@/lib/talk/talkTypes";
import { cn } from "@/lib/utils";
import { TalkPage } from "./TalkPage";

export interface BuildTalkLeavesArgs {
  book: TalkBook;
  heroName: string;
  /** 그 책의 언어 — `TalkPage`의 틀 문구가 이 축으로 갈린다(부록과 같은 축). */
  lang?: string;
  mobileSpread: boolean;
  /** 리프 한 변 px — 부록과 같은 축(`leafShortSide`). 뷰포트로 나누지 않는다. */
  pageSide: number;
  pages: ReadonlyArray<{ number: number; imageUrl?: string; isGeneratingImage?: boolean }>;
  tts: AppendixTtsScope;
  /**
   * **앞에 선 뒤장 장수.** 상단 왼쪽 진행 기호(`BackMatterMark`)의 번호가 `backOffset + i + 1`이다
   * (별 트레일·띠 배지는 §13.3으로 은퇴 — 기호는 낱말놀이와 공유하는 조각색 점 하나다).
   *
   * 🔴 스펙 §13.1로 순서가 뒤집혀 속마음 질문이 뒤장 **맨 앞**에 선다 → 라이브 값은 **0**이고
   *    기호는 1/4·2/4를 말한다(낱말놀이가 3/4·4/4를 잇는다 — 그쪽은 `buildAppendixLeaves`의
   *    `backOffset`이 같은 일을 한다). 그래도 인자로 남긴다 — 호출부가 넘기는 축이라야 앞칸 수가
   *    또 달라지는 날에도 이 기호와 스트립 칸(`pageStrip.ts`의 `StripCell.slot`)이 **같은 통산
   *    번호**를 말한다. 숫자를 이 파일에 박지 않는다.
   */
  backOffset: number;
  backTotal: number;
}

/**
 * 폰 그림 띠의 높이 — **고정 하나가 아니라 «최대·최소» 한 쌍**이다(검수 2026-10-01 fix round 1).
 *
 * Task 14가 시트로 비운 자리를 그림에 주면서 띠를 230px로 **고정**했는데, 그 상수는 폰 리프
 * 371×640을 기준으로 고른 값이라 **짧은 리프에서 종이의 자리를 빼앗았다**(하네스 실측: 짧은 창
 * 390에서 종이 넘침 41 → 131px · 320px 폰에서 93 → 183px — 리프가 364px인 기기에서 230px을
 * 띠가 먹었다).
 *
 * 그래서 높이를 **재지 않고**(측정 코드 0) flex 수축 순서로 푼다 — 모자란 높이를 **띠가 먼저,
 * 바닥(`MIN`)까지** 내놓고, 그래도 모자라면 종이가 줄며 내부 스크롤이 남는다(잘림이 아니다):
 *   - 띠  = `flex: 0 999 230px` + `min-height: 140px` → 자라지 않고(grow 0), 부족분을 **먼저**
 *           흡수하고(shrink 999 — 가중치가 종이를 압도한다), 140px에서 멈춘다.
 *   - 종이 = `flex: 1 1 auto` + `min-h-0`(`TalkPage` 폰 변형) → basis **auto**라야 «내용 높이»가
 *           flex 계산에 들어가 부족분이 **생긴다**. grow 1이라 넉넉한 리프에서는 남은 자리를
 *           다 덮어 종전과 같은 그림(틈 없음)이고, shrink 1이라 바닥을 치면 스크롤로 받는다.
 *
 * 🔴 **`flex-1`(basis 0%)로는 이 효과가 0이다** — 실측으로 확인했다(띠만 수축 가능하게 바꾼 1차
 *    시도: 짧은 창 390이 131px 그대로). basis 0%면 종이의 내용 높이가 레이아웃에 안 들어가
 *    컨테이너에 «부족분»이 아예 생기지 않고, 그래서 띠가 양보할 기회도 없다.
 *
 * 실측(하네스 `band_probe`): 아이폰 390(리프 640)·크게 보기 390(766) = 띠 **230**·넘침 0(종전과
 * 같다) · 짧은 창 390(416) = 띠 **140**·넘침 41/2/23/42 · 좁은 폰 320(364) = 띠 **140**·
 * 넘침 93/94/75/94. 바닥 140px은 Task 14 이전 값이라 «최악이어도 그때만큼은 보인다».
 *
 * ⚠️ 두 값은 **Tailwind 리터럴 클래스**로 둔다 — 숫자를 조립해 클래스명을 만들면 JIT가 그
 *    클래스를 못 본다(빌드에서 스타일이 통째로 사라지는 함정). `flex` 단축 속성 하나로 쓰는
 *    것도 같은 이유다: `flex-1`·`basis-*`를 겹쳐 쓰면 **생성 순서**에 따라 뒤에 온 선언이
 *    이겨서 조용히 무효가 된다(pageShell.ts의 `shadow-*` 두 번 사고와 같은 부류).
 */
const TALK_BAND_MAX = "[flex:0_999_230px]";
const TALK_BAND_MIN = "min-h-[140px]";

/**
 * 토론 리프. 데스크탑 = 왼쪽 그 책의 쪽 삽화(`ImagePage` 그대로) · 오른쪽 `TalkPage`.
 * 폰 = 한 리프: 그림 띠(230px까지, 좁으면 140px로 양보) 위로 종이 카드가 올라온다(목업 v3.3).
 * ⚠️ 반환 배열에 falsy가 섞이면 react-pageflip이 크래시한다(부록 선례) — 항상 요소만.
 */
export function buildTalkLeaves({ book, heroName, lang, mobileSpread, pageSide, pages, tts, backOffset, backTotal }: BuildTalkLeavesArgs): ReactElement[] {
  const roomy = isRoomyPage(pageSide);
  const narrow = pageSide < 340;
  return book.items.flatMap((item, i) => {
    const page = pages.find((p) => p.number === item.scene.page) ?? { number: item.scene.page };
    const position = backOffset + i + 1;
    if (!mobileSpread) {
      return [
        <ImagePage key={`talk-img-${item.n}`} page={page} />,
        <TalkLeaf key={`talk-${item.n}`} variant="desk">
          <TalkPage item={item} heroName={heroName} lang={lang} position={position} total={backTotal} roomy={roomy} narrow={narrow} tts={tts} variant="desk" />
        </TalkLeaf>,
      ];
    }
    return [
      <TalkLeaf key={`talk-m-${item.n}`} variant="phone">
        {/* Task 14 — 시트로 비운 자리를 그림이 받는다. roomy(≥480, 실사용은 없음)면 종전 140px 고정,
            폰 실사용(!roomy)이면 **230px까지 쓰되 좁은 리프에서는 140px로 양보**한다
            (`TALK_BAND_MAX`/`TALK_BAND_MIN` 머리 주석 — 고정 230이 짧은 리프의 종이를 빼앗았다). */}
        <div
          className={cn(
            "relative overflow-hidden bg-muted",
            roomy ? "h-[140px] shrink-0" : `${TALK_BAND_MAX} ${TALK_BAND_MIN}`,
          )}
        >
          {page.isGeneratingImage ? (
            <ImageGenLoader />
          ) : page.imageUrl ? (
            <img src={page.imageUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <IllustrationPlaceholder className="aspect-auto h-full w-full rounded-none border-0" />
          )}
          {/* 🔴 **띠 위의 배지(「속마음 질문 · N/4」)를 걷었다**(스펙 §13.3 — 하나의 시스템).
                 그 배지는 이름과 번호를 말하던 **네 번째 기호**였고, 이제 그 둘을 종이 하단
                 가운데의 `BackMatterMark`가 낱말놀이와 **같은 모양**으로 말한다. 한 리프에서 같은
                 말을 두 번 하지 않는다(`AppendixSlotPage`가 쪽 마크를 아래로 내릴 때 쓴 그 규율).
                 ⚠️ 세로 손익: 배지는 `absolute`라 걷어도 띠 높이가 그대로이고, 종이가 마크 한 줄
                    (≈18px)만큼 두꺼워진다 — 부족분은 띠가 `shrink:999`로 먼저 양보해 흡수한다
                    (위 `TALK_BAND_MAX` 주석 · 폰 390 접힘 넘침 0 실측 유지). */}
        </div>
        <TalkPage item={item} heroName={heroName} lang={lang} position={position} total={backTotal} roomy={roomy} narrow={narrow} tts={tts} variant="phone" />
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
