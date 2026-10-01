import { forwardRef, type ReactElement, type ReactNode } from "react";
import { ImagePage, PAGE_SHELL, PAGE_SHELL_RIGHT } from "@/components/book/BookPages";
import { PAGE_SHELL_FINISH } from "@/components/book/pageShell";
import { ImageGenLoader } from "@/components/ImageGenLoader";
import { IllustrationPlaceholder } from "@/components/ui/IllustrationPlaceholder";
import { useFlipIsolation } from "@/hooks/useFlipIsolation";
import type { AppendixTtsScope } from "@/hooks/useAppendixAudio";
import { isRoomyPage } from "@/lib/appendix/pageSize";
import { TALK_LABEL } from "@/lib/backMatterCopy";
import type { TalkBook, TalkTreatment } from "@/lib/talk/talkTypes";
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
   * **앞에 선 뒤장 장수.** 별 트레일·폰 배지의 번호가 `backOffset + i + 1`이다.
   *
   * 🔴 스펙 §13.1로 순서가 뒤집혀 속마음 질문이 뒤장 **맨 앞**에 선다 → 라이브 값은 **0**이고
   *    트레일은 1/4·2/4를 그린다(낱말놀이가 3·4를 잇는다). 그래도 인자로 남긴다 — 호출부가
   *    넘기는 축이라야 앞칸 수가 또 달라지는 날에도 트레일과 스트립 칸(`pageStrip.ts`의
   *    `StripCell.slot`)이 **같은 통산 번호**를 말한다. 숫자를 이 파일에 박지 않는다.
   */
  backOffset: number;
  backTotal: number;
  /**
   * 분리안(§13.2) — 기본값 `current`가 **라이브 ON 모양**이다. `PreviewStory`·공유 뷰어·랜딩은
   * 이 인자를 넘기지 않으므로 둘 다 종전 렌더 그대로다. 고르는 곳은 `/_design` 하네스 하나다.
   */
  treatment?: TalkTreatment;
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
 * ── 분리안의 바탕(§13.2) ────────────────────────────────────────────────────────
 *
 * 기하(`PAGE_SHELL_FINISH`)는 세 안이 공유하고 **색·그림자만 갈린다** — 리프가 쪽마다 다른
 * 모서리를 가지면 react-pageflip 펼침이 어긋난다.
 *
 * - 안 A(`ground`) = **무대 그라데이션** `--stage-top`→`--stage-bottom`. 새로 만든 색이 아니라
 *   이미 「무대 그라데이션」으로 등재된 토큰 쌍(`DESIGN.md` §6 색 토큰 목록 · `tailwind.config.ts`
 *   `stage.top/bottom` · `SceneInterstitial.tsx:106`이 풀스크린 바탕으로 쓰는 그 쌍)이다.
 *   **종이 그림자를 달지 않는다** — 그게 「한 장의 종이」라는 신호라서, 걷어야 바탕이 지면이
 *   아니라 «자리»로 읽힌다.
 *   🔴 **챗 화면의 폴백 그라데이션**(`StoryStudio.tsx`의 `stageBackgrounds` — `from-lilac/20
 *      via-background to-sky/10`)을 먼저 붙여 봤고 **반려했다**: 실렌더에서 거의 흰색이라
 *      크림 종이와 구분이 안 됐고, 흰 말풍선(`bg-card`)이 바탕에 묻혀 「대화」로도 안 읽혔다
 *      (낱말놀이 옆에 놓고 캡처 비교 — 2026-10-02). 등재된 무대 쌍이 **눈에 보이는 유일한 축**이었다.
 * - 안 B(`card`) = 바탕은 책 쪽에 남기되 **가라앉힌다**(`--muted` — 체계가 「조용한 면」으로
 *   쥐고 있는 토큰. 크림 종이 `--book-paper` 40 70% 94%보다 채도를 뺀 36 24% 94%라 같은 밝기에서
 *   뒤로 물러난다). 그 위에 뜨는 카드가 `bg-paper` + `shadow-lg`(= `--shadow-large`)를 받는다.
 */
const TALK_GROUND_SHELL = `${PAGE_SHELL_FINISH}bg-gradient-to-b from-stage-top to-stage-bottom`;
const TALK_CARD_SURFACE_SHELL = `${PAGE_SHELL_FINISH}bg-muted`;

/**
 * 안 B의 들여쓰기 — **8px 하나**다. 취향이 아니라 **넘침 0에서 역산한 값**이다.
 *
 * 들여쓴 만큼 카드 안쪽 높이가 줄고, 데스크탑 펼침 넘침 0(스펙 §3.5 · `talk_sheet.mjs`)이 그
 * 높이에 걸려 있다. 자[尺]는 576이 아니라 **노트북 1180(리프 557)**이다 — 거기가 「넘침 0인
 * 치수 중 가장 빡빡한 곳」이고, 실측 여유가 문항 2 펼침에서 **7px**뿐이다(2026-10-02).
 *   12px(`p-3`)로 썼을 때: 세로 24px 소모 + 테두리 2px − 안쪽 회수 8px = **18px** → 1180에서 11px 넘침.
 *   8px(지금): 16 + 2 − 16(아래 `pt-1 pb-1`) = **2px** → 1180·576 둘 다 0.
 * 「카드가 떠 있다」는 말은 여백이 아니라 **테두리 + 그림자**가 한다 — 여백은 그 둘이 보일
 * 만큼만 준다. 넓히고 싶으면 먼저 1180 문항 2 펼침을 재고, 쓴 만큼 안쪽에서 돌려받을 것.
 */
const TALK_CARD_INSET = "p-2";

/**
 * 안 B의 카드 면 — **제품 `Card` 부품의 조리법 그대로**(`components/ui/card.tsx`: 테두리 + 면 +
 * 그림자). 새 재료를 만들지 않는다는 뜻이고, 「다른 물건」이라는 말이 장식이 아니라 체계 안의
 * 기존 물건으로 성립한다는 뜻이다. 면은 `--paper`(책 종이보다 밝은 흰 종이 — 랜딩 시연이 쓰는
 * 그 색)라 가라앉은 `--muted` 바탕 위에서 **카드가 위로** 읽힌다.
 *
 * ⚠️ 책등 쪽 변의 테두리는 호출부가 `border-r-0`/`border-l-0`으로 **끈다** — 안 끄면 펼침
 *    가운데에서 두 반쪽의 테두리가 맞붙어 카드 한가운데에 선이 생긴다(한 장이라는 말이 깨진다).
 */
const TALK_CARD_FACE = "relative overflow-hidden border border-border bg-paper shadow-lg";

/**
 * 토론 리프. 데스크탑 = 왼쪽 그 책의 쪽 삽화(`ImagePage` 그대로) · 오른쪽 `TalkPage`.
 * 폰 = 한 리프: 그림 띠(230px까지, 좁으면 140px로 양보) 위로 종이 카드가 올라온다(목업 v3.3).
 * ⚠️ 반환 배열에 falsy가 섞이면 react-pageflip이 크래시한다(부록 선례) — 항상 요소만.
 *
 * 🔴 `treatment`는 **바탕·틀·물성만** 바꾼다 — 말풍선 DOM·터치 타깃·`motion-reduce`·바텀시트·
 *    읽어줄게 `{scoped:true}`·저작 문구는 세 안이 **같은 `TalkPage`** 하나를 쓰므로 공통이다.
 */
export function buildTalkLeaves({ book, heroName, mobileSpread, pageSide, pages, tts, backOffset, backTotal, treatment = "current" }: BuildTalkLeavesArgs): ReactElement[] {
  const roomy = isRoomyPage(pageSide);
  const narrow = pageSide < 340;
  return book.items.flatMap((item, i) => {
    const page = pages.find((p) => p.number === item.scene.page) ?? { number: item.scene.page };
    const position = backOffset + i + 1;
    const talk = (variant: "desk" | "phone") => (
      <TalkPage item={item} heroName={heroName} position={position} total={backTotal} roomy={roomy} narrow={narrow} tts={tts} variant={variant} treatment={treatment} />
    );
    if (!mobileSpread) {
      return [
        /* 왼쪽 — 현재안은 본문과 **같은 자격**의 `ImagePage`(크림 종이 액자 + 책등 그늘 + 호박색 띠).
           분리안 둘은 그 액자를 쓰지 않는다: A는 사진처럼 리프를 꽉 채우고, B는 카드의 왼쪽 반이 된다. */
        treatment === "current"
          ? <ImagePage key={`talk-img-${item.n}`} page={page} />
          : <TalkSceneLeaf key={`talk-img-${item.n}`} page={page} treatment={treatment} />,
        <TalkLeaf key={`talk-${item.n}`} variant="desk" treatment={treatment}>
          {talk("desk")}
        </TalkLeaf>,
      ];
    }
    return [
      <TalkLeaf key={`talk-m-${item.n}`} variant="phone" treatment={treatment}>
        {/* 그림 띠 — 세 안이 **같은 띠**다(수축 계약은 `TALK_BAND_MAX`/`MIN` 머리 주석).
            갈리는 것은 띠가 **어디에 담기는가**뿐이다: 현재·A는 리프에 직접, B는 `TalkLeaf`가
            둘러 주는 카드 안에. 그래서 이 JSX는 분기 없이 하나다.

            ⚠️ **컴포넌트로 빼지 말 것.** `talkPages.test.tsx`의 띠 계약(«230까지, 140에서 멈춤»·
               `shrink-0` 없음)은 `leaves[0].props`를 **JSON으로 훑어** className을 찾는다. 자식
               컴포넌트로 빼면 className이 그 컴포넌트 안에서 계산돼 props에 안 실리고, 그 자[尺]가
               조용히 **아무것도 못 재는 상태**가 된다(실제로 한 번 그렇게 깨뜨렸다 — 2026-10-02).

            Task 14 — 시트로 비운 자리를 그림이 받는다. roomy(≥480, 실사용은 없음)면 종전 140px 고정,
            폰 실사용(!roomy)이면 **230px까지 쓰되 좁은 리프에서는 140px로 양보**한다. */}
        <div
          className={cn(
            "relative overflow-hidden bg-muted",
            roomy ? "h-[140px] shrink-0" : `${TALK_BAND_MAX} ${TALK_BAND_MIN}`,
          )}
        >
          <SceneArt page={page} />
          <span className="absolute right-3 top-2.5 rounded-full bg-card/85 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
            {`${TALK_LABEL} · ${position}/${backTotal}`}
          </span>
        </div>
        {talk("phone")}
      </TalkLeaf>,
    ];
  });
}

type TalkScenePage = { number: number; imageUrl?: string; isGeneratingImage?: boolean };

/** 그 쪽 그림 — 생성 중·미도착 갈래까지 `ImagePage`와 **같은 세 가지**를 그린다(틀만 다르다). */
const SceneArt = ({ page }: { page: TalkScenePage }) =>
  page.isGeneratingImage ? (
    <ImageGenLoader />
  ) : page.imageUrl ? (
    <img src={page.imageUrl} alt="" className="h-full w-full object-cover" />
  ) : (
    <IllustrationPlaceholder className="aspect-auto h-full w-full rounded-none border-0" />
  );

/**
 * 분리안의 **왼쪽 리프**(데스크탑 전용) — 현재안은 `ImagePage`를 쓰고 여기 오지 않는다.
 *
 * - A(`ground`): 삽화가 리프를 **꽉 채운다**. 액자(안쪽 그라데이션 판·호박색 띠·책등 그늘)가
 *   전부 없어서 「책 안의 그림」이 아니라 「사진 한 장」으로 읽힌다(§13.2 「꽉 찬 화면」).
 * - B(`card`): 가라앉은 면 위에 **카드의 왼쪽 반**이 뜬다. 바깥(위·아래·왼쪽)만 들여쓰고
 *   책등 쪽은 붙여 둔다 — 카드 한 장이 펼침 가운데를 **건너간다**는 말이 그래야 성립한다.
 *   오른쪽으로 나가는 그림자는 리프의 `overflow-hidden`이 잘라 주므로 이음매가 보이지 않는다.
 */
const TalkSceneLeaf = forwardRef<HTMLDivElement, { page: TalkScenePage; treatment: Exclude<TalkTreatment, "current"> }>(({ page, treatment }, ref) => {
  const inner = useFlipIsolation<HTMLDivElement>();
  return (
    <div ref={ref} className="book-page h-full font-sans">
      {treatment === "ground" ? (
        <div ref={inner} className={TALK_GROUND_SHELL}>
          <SceneArt page={page} />
        </div>
      ) : (
        <div ref={inner} className={cn(TALK_CARD_SURFACE_SHELL, `flex ${TALK_CARD_INSET} pr-0`)}>
          <div className={cn(TALK_CARD_FACE, "flex-1 rounded-l-2xl border-r-0")}>
            <SceneArt page={page} />
          </div>
        </div>
      )}
    </div>
  );
});
TalkSceneLeaf.displayName = "TalkSceneLeaf";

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
 *
 * 🔴 **분리안 둘은 그 호박색 띠와 종이 그림자를 쓰지 않는다**(§13.2). 띠·세 겹 그림자·크림 색이
 *    모여 「책의 한 장」을 말하는 신호라서, 그걸 달아 둔 채 바탕만 갈면 「색이 이상한 책장」이 된다.
 *    A는 바탕을 무대로 갈고 신호를 전부 걷는다. B는 바탕을 가라앉히고 신호를 **카드**에 옮긴다
 *    (그림자가 종이가 아니라 카드에 붙는다).
 */
const TalkLeaf = forwardRef<HTMLDivElement, { children: ReactNode; variant: "desk" | "phone"; treatment: TalkTreatment }>(({ children, variant, treatment }, ref) => {
  const inner = useFlipIsolation<HTMLDivElement>();
  const desk = variant === "desk";
  if (treatment === "ground") {
    return (
      <div ref={ref} className="book-page h-full font-sans">
        <div ref={inner} className={cn(TALK_GROUND_SHELL, "flex h-full flex-col")}>{children}</div>
      </div>
    );
  }
  if (treatment === "card") {
    return (
      <div ref={ref} className="book-page h-full font-sans">
        <div ref={inner} className={cn(TALK_CARD_SURFACE_SHELL, `flex h-full flex-col ${TALK_CARD_INSET}`, desk && "pl-0")}>
          {/* 카드 한 장 — 데스크탑은 **오른쪽 반**(책등 쪽을 붙여 펼침을 건너간다), 폰은 한 장 통째.
              `min-h-0`이라야 안쪽 `TalkPage`의 스크롤이 카드 밖으로 자라지 않는다. */}
          <div className={cn(TALK_CARD_FACE, "flex min-h-0 flex-1 flex-col", desk ? "rounded-r-2xl border-l-0" : "rounded-2xl")}>
            {children}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div ref={ref} className="book-page h-full font-sans">
      <div ref={inner} className={cn(desk ? PAGE_SHELL_RIGHT : PAGE_SHELL, "flex h-full flex-col")}>
        {desk && (
          <div className="absolute right-0 top-0 bottom-0 w-2.5 bg-gradient-to-l from-amber-200/35 to-transparent pointer-events-none" />
        )}
        {children}
      </div>
    </div>
  );
});
TalkLeaf.displayName = "TalkLeaf";
