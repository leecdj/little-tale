/**
 * 책 페이지 렌더러 — 미리보기(`PreviewStory`)와 공유 뷰어(`/s/:token`)가 **함께 쓰는** 조판.
 *
 * ⚠️ 왜 분리했나(F9 설계 §9-10, design-reviewer 지적): 이 렌더러들이 `PreviewStory.tsx`
 * 내부 로컬 컴포넌트로 묶여 있어서, 공유 뷰어를 만들며 복제하면 이후 조판·폰트·줄바꿈
 * 수정이 **한쪽에만 적용되는 영구 포크**가 된다. 그래서 뷰어를 붙이기 **전에** 먼저 뺐다.
 *
 * 이 커밋은 **순수 이동**이다 — 마크업·클래스·동작 변경 0. 잠금(결제 게이트) 분기도
 * 그대로 남긴다: 공유 뷰어는 `isLocked`를 넘기지 않으므로 그 경로를 타지 않는다.
 *
 * react-pageflip 계약: 페이지 컴포넌트는 **forwardRef 필수**.
 */
import { Fragment, forwardRef, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { HiddenMilli } from "@/components/book/HiddenMilli";
import type { MilliSpot } from "@/lib/hiddenMilli";
import { bookShellCopy, fill } from "@/lib/bookShellCopy";
import { deskProseScale, phoneProseFontPx, tabletProseFontPx, PROSE_LINE_HEIGHT } from "@/lib/bookTypeScale";
import { PAGE_SHELL, PAGE_SHELL_LEFT, PAGE_SHELL_RIGHT } from "./pageShell";
import { PORTRAIT_FIT_CLASS } from "@/lib/portraitAspect";
import { ChevronDown, Lock, RefreshCw } from "lucide-react";
import { useFlipIsolation } from "@/hooks/useFlipIsolation";
import { Button } from "@/components/ui/button";
import { IllustrationPlaceholder } from "@/components/ui/IllustrationPlaceholder";
import { ImageGenLoader } from "@/components/ImageGenLoader";
import { PieceTheaterLoader, PieceGatherOverlay } from "@/components/book/PieceTheaterLoader";
import { GameGlyph } from "@/components/GameGlyph";
import { PaywallCtaPanel } from "@/components/PaywallGate";
import { authorLetter } from "@/lib/authorLetter";
import { coverByline } from "@/lib/paywallCopy";
import { FREE_PREVIEW_PAGES, STORYBOOK_PAGE_COUNT } from "@/lib/storyConstants";
import { proseLines, proseSegments } from "@/lib/bookProse";
import { typesetLine, columnCharsFrom, BOOK_COLUMN_CHARS } from "@/lib/bookTypeset";
import type { TheaterPiece } from "@/lib/pieceTheater";
import { cn } from "@/lib/utils";

/**
 * 책 본문 조판 — 데스크톱(TextPage)·모바일(SpreadPage)이 **같은 규칙**을 쓴다.
 * 치수는 전부 `bookTypeScale.ts`가 쥔다(데스크톱은 리프 비례, 모바일은 고정 — 그쪽 주석).
 *
 * **정렬은 왼쪽** [편집장 결정 2026-08-14]. 종전 가운데 정렬을 버린 이유: 저작 줄이
 * 길이가 제각각이라(4~20자) 가운데로 놓으면 줄마다 시작점이 흔들리는데, 글자를 아직
 * 해독 중인 4~8세는 그 시작점을 눈으로 다시 찾아야 한다. 왼쪽은 앵커가 한 곳에 고정된다.
 *
 * 🔴 **그런데 그게 데스크톱에서 안 되고 있었다**(2026-09-03 실측). `text-left`는 켜져 있었지만
 *    바깥 상자가 `flex … justify-center`라 이 `<p>`가 **그 쪽에서 가장 긴 줄의 폭**으로 줄어들어
 *    가운데 놓였다. 쪽마다 최장 줄이 다르니 왼끝이 매번 다른 자리에 섰다 — 같은 상자에서
 *    시작점이 0 / 75 / 96 / 177px로 이동(브라우저 실측). 모바일은 세로 flex라 늘어나서
 *    고정이었고, 그래서 「어디는 왼쪽 정렬이고 어디는 이상하다」로 보였다.
 *    ⇒ 이제 두 화면 모두 세로 flex + 폭 100%다. 상자를 `justify-center`로 되돌리지 말 것.
 *
 * 줄 사이 `mt-[0.28em]`은 **저작된 줄바꿈과 자동 줄바꿈(wrap)을 눈으로 구분**시킨다 —
 * 줄간격만으로는 둘이 똑같이 보여 호흡이 뭉갠다. 그래서 줄간격은 1.55로 좁히고(리듬은
 * 줄바꿈이 만든다) 저작 줄 사이에만 여백을 준다.
 *
 * **대사 = 굵기(색 없음)** [편집장 결정 2026-09-04 — 「quote 검정색으로 하자, 볼드 처리는 유지」]. ⚠️ 2026-10-10 바뀜: 대사색 + 주아체(아래 103행).
 * 🔴 종전은 «코랄(`--book-dialogue`) + 굵기»였다. 색을 걷은 것이지 강조를 걷은 게 아니다 —
 *    대사는 이제 지문(`text-foreground/90`)보다 **진한 잉크**(`text-foreground`)를 받아,
 *    한 지면에서 가장 어두운 글이 된다. 강조는 굵기 + 잉크 농도 두 축으로 남는다.
 * ⚠️ `--book-dialogue` 토큰은 **지우지 않았다** — 부록(`ListenAndFind`의 「책에서 나온 문장」·
 *    `AppendixDemo` 라벨)이 여전히 쓴다. 그건 본문 대사가 아니라 «책을 가리키는 라벨»이라
 *    같이 검정으로 만들면 부록에서 인용이 평범한 글로 가라앉는다.
 * 아래는 그 이전(2026-09-03)에 이탤릭을 걷은 경위 — 여전히 유효하다.
 * 기울기를 걷은 이유: 한글에도 라틴(Quicksand)에도 이탤릭 자형이 실려 있지 않아 브라우저가
 * 비틀어 만든 **가짜**였고, BDA Dyslexia Style Guide가 "Avoid underlining and italics…
 * Use bold if you need to emphasise words"로 정면 반대한다. DESIGN.md §2가 «되돌릴 근거는
 * 실기기 육안 판정뿐»이라 예고해 둔 그 판정이 왔다.
 * ⚠️ 한글 굵기는 **여전히 합성이다**(Gowun Dodum 400 한 벌) — 편집장이 44px 확대 견본을
 *    보고 수용한 결정이다(N3 ①). 라틴은 진짜 700을 받는다(`fontFamily.book` + index.html).
 *    「합성이라서」를 근거로 되돌리지 말 것 — 이미 그 사실을 알고 고른 값이다.
 */
export function BookProse({ content, className, style }: { content: string; className?: string; style?: CSSProperties }) {
  /* [조판 2026-09-21 · 편집장 지적] 단 폭을 넘는 저작 줄은 **우리가 고른 자리**에서 접는다
     (`bookTypeset.ts` — 쉼표 > 절 경계 > 어구 경계). 안 그러면 브라우저가 뜻과 무관한 자리에서
     접는다(「…달려가 바람에 떨어진 / 이름표를…」). 이어진 조각(soft)에는 줄 사이 여백을 주지
     않는다 — 0.28em은 «저작된 호흡»의 표지이고, 이 접힘은 한 호흡이 길어서 접힌 것뿐이다.

     🔴 **단 폭을 상수로 두면 폰에서 틀린다.** 데스크톱은 글자·여백이 리프에 비례해 22.4자로
        일정하지만, 폰은 글자가 17px 고정이고 상자만 줄어 360px에서 18자다(에뮬레이션 실측).
        그래서 제 폭을 직접 잰다 — `useLayoutEffect`라 첫 페인트 **전**에 보정돼 깜빡임이 없다. */
  const ref = useRef<HTMLParagraphElement>(null);
  const [cap, setCap] = useState(BOOK_COLUMN_CHARS);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const fontPx = parseFloat(getComputedStyle(el).fontSize);
      setCap(columnCharsFrom(el.clientWidth, fontPx));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;       // jsdom·구형 브라우저 — 기본값으로 산다
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const typeset = proseLines(content).flatMap((line, i) =>
    typesetLine(line, cap).map((text, k) => ({ text, key: `${i}-${k}`, spaced: i > 0 && k === 0 })));
  return (
    <p ref={ref} className={className} style={style}>
      {typeset.map(({ text, key, spaced }) => (
        <span key={key} className={cn("block", spaced && "mt-[0.28em]")}>
          {proseSegments(text).map((seg, j) =>
            seg.dialogue
              /* 대사색(--book-dialogue) — 2026-10-10 편집장이 «색을 다르게» 해 헤더 「대사 = 굵기(색 없음)」를 바꿨다. */
              /* [2026-10-10 편집장 «대사 글씨가 잘 안 읽힌다»] 손글씨(개구) → 둥근 고딕(주아) + 대사색. 주아는 한 굵기라 font-bold를 쓰지 않는다. */
              ? <span key={j} className="font-dialogue text-[1.05em] leading-[1.4] text-book-dialogue" data-dialogue>{seg.text}</span>
              : <Fragment key={j}>{seg.text}</Fragment>,
          )}
        </span>
      ))}
    </p>
  );
}

// react-pageflip 페이지는 forwardRef 필수.
// Model C 펼침(spread): 왼쪽=그림 페이지(ImagePage), 오른쪽=글 페이지(TextPage).
/**
 * 🔴 **책 안을 눌러도 페이지가 넘어가지 않는다**(편집장 결정 2026-08-05).
 *
 * 종전엔 넓은 화면에서만 "책 아무 데나 클릭 = 다음 장"이었다. 그런데
 *  ① **폰에서는 원래 안 됐고**(`useMouseEvents={!isMobile}` = false — 터치·클릭 둘 다 실측 확인),
 *  ② 부록(놀이판)에서는 그게 **오작동**이었다(카드를 노렸는데 책이 넘어감).
 * 그래서 규칙이 기기마다·장마다 갈렸다. 이제 **전 기기·전 페이지가 같다** — 넘기는 것은
 * 하단 화살표와 읽기 위치 바다. 넘김 애니메이션은 그대로다(그 둘은 프로그램 호출이라
 * `disableFlipByClick` 가드를 안 만난다 — 브라우저 실측 2026-08-05).
 *
 * 종이 셸 문자열은 `pageShell.ts`로 나갔다(랜딩 시연이 이 무거운 모듈 없이 같은 종이를
 * 쓰기 위해 — 그쪽 주석 참조). 기존 소비자를 위해 여기서 재수출한다.
 */
export { PAGE_SHELL, PAGE_SHELL_LEFT, PAGE_SHELL_RIGHT };

/** 왼쪽 페이지 — 1:1 삽화가 정사각 페이지를 꽉 채움 (object-cover) */
export const ImagePage = forwardRef<HTMLDivElement, {
  page: { number: number; imageUrl?: string; isGeneratingImage?: boolean };
  isLocked?: boolean;
  /** 잠금 페이지 왼쪽 = 캐릭터 초상(확정 설계 2026-07-11) — 없으면 기존 잠금 플레이스홀더 */
  portraitUrl?: string;
  characterName?: string;
  /** [B] 이 삽화가 **방금 도착했나** — 켜진 동안만 develop-in을 건다(상시 금지, 아래 img 주석) */
  justArrived?: boolean;
  /** [조각 극장] 아이가 챗에서 고른 조각(≤5장) — 있으면 생성 대기를 극장으로, 없으면 기존 로더(회귀 0) */
  pieces?: readonly TheaterPiece[];
  theme?: string;
  onRetry?: () => void;
  /** 그 책의 언어 (ADR-0052) — 쪽 안의 틀 문구가 이걸 따른다. */
  language?: string;
  /**
   * [숨은 밀리] 이 쪽에 밀리가 숨는 자리. 숨지 않는 쪽이면 `null`/`undefined`(현행 그대로).
   * 판정은 화면이 안 한다 — `@/lib/hiddenMilli`가 책 단위로 정하고 호출부가 실어 보낸다.
   */
  milliSpot?: MilliSpot | null;
  milliFound?: boolean;
  onMilliFound?: () => void;
}>(({ page, isLocked, portraitUrl, characterName, justArrived, pieces, theme, onRetry, language, milliSpot, milliFound, onMilliFound }, ref) => {
  const leafRef = useFlipIsolation<HTMLDivElement>();
  const shell = bookShellCopy(language);
  return (
  <div ref={ref} className="book-page h-full">
    <div ref={leafRef} className={`${PAGE_SHELL_LEFT} flex items-center justify-center overflow-hidden`}>
      <div className="absolute left-0 top-0 bottom-0 w-2.5 z-10 bg-gradient-to-r from-amber-200/35 to-transparent pointer-events-none" />
      <div className="w-full h-full overflow-hidden bg-gradient-to-br from-lilac/12 via-sky/10 to-mint/12 flex items-center justify-center">
        {isLocked ? (
          portraitUrl ? (
            /* [2026-08-31 검수] 이 잠금 페이지도 **같은 초상·같은 결함**을 갖고 있었다.
               종이 한 장은 정사각(`computeSquareFlipDims`가 pageW===pageH)인데 초상은
               세로로 길다 — `object-cover`면 세로가 잘려 «머리 없는 몸통»이 남는다.
               초상이 순정 3:4가 되어도 정사각 안에서는 위아래 25%가 잘리므로, 이 자리에서는
               비율과 무관하게 **자르지 않는 쪽**(contain)이 유일하게 안전한 선택이다.
               여백은 초상 배경과 같은 순백으로 채워 이음매를 없앤다(`portraitAspect.ts`). */
            /* [2026-10-10 편집장 «결제 직전 왼쪽에 하얀 배경 캐릭터가 나와서 이상하다 — 크기도 안 맞는다»]
               페이지 전체를 흰 종이로 채우던 것을 걷고, 초상을 **3:4 인물 카드**(금빛 테두리)로 책의 밤 바탕 위에 띄운다.
               카드 비율이 초상과 같아 자르지도 늘이지도 않는다(위 contain 원칙 그대로) — 흰 배경은 카드 안에만 남는다. */
            <div className="relative flex h-full w-full flex-col items-center justify-center gap-3 px-6">
              <div className="relative aspect-[3/4] h-[74%] max-h-full max-w-[78%] overflow-hidden rounded-2xl bg-white shadow-2xl ring-2 ring-primary/80">
                <img
                  src={portraitUrl}
                  alt={characterName ? `${characterName} 초상` : "주인공 초상"}
                  className={`h-full w-full ${PORTRAIT_FIT_CLASS}`}
                />
              </div>
              <span className="text-base font-bold text-foreground break-keep whitespace-nowrap">
                {characterName?.trim() || shell.heroFallback}
              </span>
            </div>
          ) : (
          <div className="flex flex-col items-center justify-center gap-2.5 text-muted-foreground/70 px-4 text-center">
            <div className="w-14 h-14 rounded-full bg-white/80 shadow-md grid place-items-center">
              <Lock className="w-7 h-7" aria-hidden />
            </div>
            <p className="text-sm leading-snug break-keep">
              {shell.pictureSoon}
            </p>
            <p className="text-[11px] text-muted-foreground/50">
              {fill(shell.pageOf, { n: String(page.number), total: String(STORYBOOK_PAGE_COUNT) })}
            </p>
          </div>
          )
        ) : page.isGeneratingImage ? (
          <div className="relative w-full h-full">
            {/* [조각 극장] 아이의 조각이 있으면 극장, 없으면(DB 재열람·공유 뷰어) 기존 로더 — 회귀 0 */}
            {pieces && pieces.length > 0 ? <PieceTheaterLoader pieces={pieces} theme={theme} /> : <ImageGenLoader />}
          </div>
        ) : page.imageUrl ? (
          /* [B] 삽화 도착 연출 — 자리표시(ImageGenLoader)에서 그림으로 **툭** 바뀌던 순간을
             "현상되듯 자리잡는" 0.5s로 만든다. 결제 후 16장이 채워지는 구간이 여정 최장인데
             그동안 도착이 사건이 아니었다.
             🔴 `justArrived`가 켜진 동안만 클래스를 건다 — 상시로 걸면 안 된다(실측 근거는
             PreviewStory의 justArrivedPages 주석). react-pageflip이 안 보이는 페이지를
             display:none으로 두는데, CSS 애니메이션은 거기서 진행하지 않으므로 상시 클래스는
             "도착할 때"가 아니라 "그 페이지로 넘어갈 때마다" 재생된다. */
          <div className="relative w-full h-full">
            <img
              src={page.imageUrl}
              alt={`페이지 ${page.number} 삽화`}
              className={cn(
                "w-full h-full object-cover",
                justArrived && "animate-develop-in motion-reduce:animate-none",
              )}
            />
            {/* [조각 극장] 도착 순간 1회 — 조각들이 그림 속으로 빨려 들어간다(수렴 0.6s < 창 700ms) */}
            {justArrived && pieces && pieces.length > 0 && <PieceGatherOverlay pieces={pieces} theme={theme} />}
            {/* [숨은 밀리] 그림이 실제로 있는 쪽에만 — 로딩·잠금 쪽에 「찾아보세요」는 거짓말이다. */}
            {milliSpot && (
              <HiddenMilli
                spot={milliSpot}
                found={!!milliFound}
                onFound={() => onMilliFound?.()}
                language={language}
              />
            )}
          </div>
        ) : (
          <div className="w-full h-full p-4 sm:p-6 flex flex-col items-center justify-center gap-3 text-center">
            <IllustrationPlaceholder
              label={fill(shell.pageLabel, { n: String(page.number) })}
              sceneColor="mint"
              className="w-full max-w-[14rem] shrink-0"
            />
            <p className="text-sm text-muted-foreground leading-snug break-keep">
              {shell.pictureResting}
            </p>
            {onRetry && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetry}
                className="rounded-full"
              >
                <RefreshCw className="w-3.5 h-3.5 mr-1.5" aria-hidden />
                {shell.drawAgain}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  </div>
  );
});
ImagePage.displayName = "ImagePage";

/**
 * 오른쪽 페이지 — 본문 글 (전체 페이지, 큰 글씨).
 * isLocked=true(미리보기 async split, 무료범위 밖·미결제)면 글 대신 잠금 안내(결제 후크).
 */
export const TextPage = forwardRef<HTMLDivElement, {
  page: { number: number; content: string };
  isLocked?: boolean;
  isReadAloudHighlight?: boolean;
  authorName?: string;
  storyTitle?: string;
  /** 결제 게이트 증거 스트립용 — 이미 생성된 무료 구간 삽화 URL */
  freeShots?: readonly { page: number; url: string }[];
  onPayClick?: () => void;
  /**
   * 이 종이 한 장의 폭(px) — **조판이 여기에 비례한다**(`bookTypeScale.ts`).
   * 리프가 창 크기에 따라 576~336px로 움직이는데 글자가 고정이면 작은 창에서 넘친다
   * (실측: 리프 508에서 2.71%, 440에서 24.2%). 안 넘기면 기준값 576으로 떨어진다.
   */
  leafPx?: number;
  /** 그 책의 언어 (ADR-0052) — 영어 본문은 줄이 1.7배 길어 크기를 따로 쥔다. */
  language?: string;
  /** 쪽 번호의 분모 — 기본 본문 장수(10). 데모처럼 뒤장(속마음 질문 등)까지 한 권으로 세면 그 합을 넘긴다(2026-10-09). */
  pageTotal?: number;
}>(({ page, isLocked, isReadAloudHighlight, authorName, storyTitle, freeShots, onPayClick, leafPx, language, pageTotal }, ref) => {
  const leafRef = useFlipIsolation<HTMLDivElement>();
  const scale = deskProseScale(leafPx, language);
  return (
  <div ref={ref} className="book-page h-full">
    <div ref={leafRef} className={`${PAGE_SHELL_RIGHT} flex flex-col`}>
      <div className="absolute right-0 top-0 bottom-0 w-2.5 bg-gradient-to-l from-amber-200/35 to-transparent pointer-events-none" />
      <div
        className={cn(
          "absolute bottom-0 right-0 w-11 h-11 pointer-events-none",
          "bg-[linear-gradient(315deg,hsl(40_26%_88%)_46%,transparent_47%)]",
          "shadow-[-3px_-3px_8px_rgba(0,0,0,0.1)]",
        )}
      />
      {/* 🔴 `items-center justify-center`(가로 flex) → **세로 flex + 폭 100%**.
             그 조합이 «왼끝이 쪽마다 움직이는» 결함의 원인이었다(BookProse 주석의 실측).
             여백은 리프 비례라 클래스가 아니라 인라인이다 — `px-9`로 되돌리면 보장이 깨진다.
          ⚠️ `overflow-y-auto`는 남긴다. 보장(넘침 0%)이 지켜지는 동안 이 속성은 발동하지
             않지만, 미래에 저작이 더 길어지면 **글이 잘리는 대신 스크롤이 생긴다** —
             조용히 지워지는 쪽이 훨씬 나쁘다. 이건 안전 밸브이지 스크롤 설계가 아니다. */}
      <div
        className="flex-1 min-h-0 flex flex-col overflow-y-auto relative"
        /* 🔴 좌우가 **다르다** [편집장 판정 2026-09-04 «너무 왼쪽으로 붙어 답답해»].
              이 종이는 펼침의 오른쪽이라 왼쪽 변이 책등이고, 실물 책은 책등 쪽을 더 넓게 잡는다.
              값·대가는 `bookTypeScale.ts`의 `padLeft`/`padRight` 주석. */
        style={{
          paddingTop: `${scale.padYPx}px`,
          paddingBottom: `${scale.padYPx}px`,
          paddingLeft: `${scale.padLeftPx}px`,
          paddingRight: `${scale.padRightPx}px`,
        }}
      >
        {isLocked ? (
          /* 결제 게이트: 왼쪽 페이지=캐릭터 초상(책 그림), 여기=안내 카드+티저+CTA.
             [MON-P0-001] 말풍선·in-world 호칭은 제거됐다 — 왼쪽 초상은 책의 삽화로 남지만
             그쪽을 향해 말을 거는 꼬리가 없으므로 "캐릭터가 결제를 권하는" 구조가 아니다. */
          <div className="w-full max-w-sm mx-auto my-auto">
            <PaywallCtaPanel
              authorName={authorName}
              storyTitle={storyTitle}
              freePages={FREE_PREVIEW_PAGES}
              totalPages={STORYBOOK_PAGE_COUNT}
              freeShots={freeShots}
              onPayClick={onPayClick}
            />
          </div>
        ) : (
          /* `my-auto`(인라인 marginBlock:auto)로 광학 중앙 — 여유가 있으면 가운데, 넘치면
             0으로 접혀 위에서 시작한다. 모바일이 쓰던 것과 같은 모형이다. */
          <BookProse
            content={page.content}
            className={cn(
              "w-full text-foreground/90 text-left break-keep font-book transition-colors duration-300",
              isReadAloudHighlight && "bg-primary/10 rounded-lg px-2 py-1",
            )}
            style={{ fontSize: `${scale.fontPx}px`, lineHeight: PROSE_LINE_HEIGHT, marginBlock: "auto" }}
          />
        )}
      </div>
      <div
        className="flex-shrink-0 text-center flex items-center justify-center"
        style={{ height: `${scale.footPx}px` }}
      >
        <span className="text-muted-foreground/55 tracking-wide" style={{ fontSize: `${scale.footFontPx}px` }}>
          {page.number} / {pageTotal ?? STORYBOOK_PAGE_COUNT}
        </span>
      </div>
    </div>
  </div>
  );
});
TextPage.displayName = "TextPage";

/** 모바일 — 위 1:1 그림 + 아래 글(스크롤). 본문 조판은 TextPage와 같은 `BookProse` */
export const SpreadPage = forwardRef<HTMLDivElement, {
  page: {
    number: number;
    content: string;
    imageUrl?: string;
    isGeneratingImage?: boolean;
  };
  isImageLocked?: boolean;
  isTextLocked?: boolean;
  isReadAloudHighlight?: boolean;
  authorName?: string;
  storyTitle?: string;
  portraitUrl?: string;
  characterName?: string;
  /** 결제 게이트 증거 스트립용 — 이미 생성된 무료 구간 삽화 URL */
  freeShots?: readonly { page: number; url: string }[];
  /** [B] 이 삽화가 **방금 도착했나** — ImagePage와 같은 계약 */
  justArrived?: boolean;
  /** [조각 극장] ImagePage와 같은 계약 — 있으면 극장, 없으면 기존 로더 */
  pieces?: readonly TheaterPiece[];
  theme?: string;
  onPayClick?: () => void;
  onRetry?: () => void;
  /** 그 책의 언어 (ADR-0052) — ImagePage와 같은 계약. 본문 크기도 이걸 따른다. */
  language?: string;
  /**
   * **태블릿 세로**인가 — 같은 단면이라도 폰보다 글자가 크다(`tabletProseFontPx`).
   * 판정은 `useSinglePageBook()` 하나가 한다(폭이 아니라 화면 방향).
   */
  tablet?: boolean;
  /** [숨은 밀리] ImagePage와 같은 계약 — 숨지 않는 쪽이면 없다. */
  milliSpot?: MilliSpot | null;
  milliFound?: boolean;
  onMilliFound?: () => void;
  /** 쪽 번호의 분모 — TextPage와 같은 계약(기본 10). */
  pageTotal?: number;
}>(({ page, isImageLocked, isTextLocked, isReadAloudHighlight, authorName, storyTitle, portraitUrl, characterName, freeShots, justArrived, pieces, theme, onPayClick, onRetry, language, tablet, milliSpot, milliFound, onMilliFound, pageTotal }, ref) => {
  const leafRef = useFlipIsolation<HTMLDivElement>();
  const shell = bookShellCopy(language);
  const bodyText = page.content.trim();

  /**
   * [D6 · 편집장 결정 2026-09-03] **넘치면 «더 있어요» 신호.**
   * 폰은 스크롤을 허용한 화면이지만 종전엔 스크롤바도 표식도 없어서, 아이가 아래에 글이
   * 더 있다는 걸 **알 방법이 없었다**(기본 읽기 모드에서 줄의 48.9%가 접힘선 아래였다).
   * 결함을 고치는 건 판면 예산이고(그림 4:3 + 「크게 보기」 기본), 이건 그 다음의 그물이다.
   *
   * 🔴 왜 `useEffect`가 아니라 `ResizeObserver`인가 — react-pageflip은 **안 보이는 쪽을
   *    `display:none`으로 둔다.** 그 상태에서 재면 clientHeight가 0이라 「넘친다」로 잘못
   *    읽히고, 그 쪽으로 넘어올 때 다시 재는 계기가 없어 값이 굳는다. ResizeObserver는
   *    0 → 실치수 전환에서 발동하므로 «보이게 된 순간»이 곧 측정 시점이 된다.
   */
  const scrollRef = useRef<HTMLDivElement>(null);
  const [hasMore, setHasMore] = useState(false);
  /**
   * [2026-10-11 편집장 실기 캡처 «아이폰 사파리 아래 바 때문에 글이 잘린다 — 데모처럼 늘 훤하게»]
   * 사파리의 주소창·아래 바는 웹이 접을 수 없다. 바가 펴진 채 책을 열면 판면이 ~120px 줄어 글이 접힘선 아래로 밀렸다
   * (데모는 랜딩을 스크롤한 뒤 열려 바가 이미 접혀 있었을 뿐). 그래서 **글이 넘칠 때만 그림을 1:1 그대로 작게** 그려
   * 남는 높이를 글에 준다 — 그림은 자르지 않는다(2026-09-04 «1:1 규격» 판정 유지). 하한은 폭의 55%(그 아래면 그림이 너무 작다 —
   * 그때는 종전처럼 스크롤 + «더 있어요»가 받는다). 글 높이는 그림 폭과 무관해서(글 칸은 늘 전폭) 한 번 재면 값이 안정된다.
   */
  const [imgSide, setImgSide] = useState<number | null>(null);
  const fitImage = useCallback(() => {
    const leaf = leafRef.current;
    const sc = scrollRef.current;
    if (!leaf || !sc || leaf.clientHeight === 0) return;   // display:none 상태에서는 재지 않는다
    const prose = sc.firstElementChild as HTMLElement | null;
    const pageNo = sc.parentElement?.nextElementSibling as HTMLElement | null;
    if (!prose) return;
    const W = leaf.clientWidth;
    const need = prose.offsetHeight + 24 /* py-3 */ + (pageNo?.offsetHeight ?? 20) + 12; // +12 = 위 여백(mt-2)·테두리·반올림 여유(실측 7px 모자랐다)
    const side = Math.max(Math.round(W * 0.55), Math.min(W, leaf.clientHeight - need));
    setImgSide(side >= W - 2 ? null : side);
  }, [leafRef]);
  const syncMore = useCallback(() => {
    const el = scrollRef.current;
    if (!el || el.clientHeight === 0) return;   // display:none 상태에서는 판정하지 않는다
    fitImage();
    setHasMore(el.scrollHeight - el.scrollTop - el.clientHeight > 4);
  }, [fitImage]);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    syncMore();
    /**
     * 🔴 폰트 스왑을 따로 기다린다 [2026-09-03 reviewer 경고].
     *    `ResizeObserver`는 **관찰 대상 자신의 박스**만 본다. 이 스크롤러는 `flex-1 min-h-0`라
     *    크기를 부모가 정하므로, 웹폰트가 늦게 도착해 **안쪽 `scrollHeight`만 늘어나는** 경우
     *    RO가 발동하지 않는다 — 콜드 캐시 첫 방문(특히 Newsreader를 처음 받는 영어책, 여백도
     *    더 빠듯하다)에서 실제로는 넘치는데 표식이 안 뜨는 창이 생긴다.
     */
    if (typeof document !== "undefined" && document.fonts?.ready) {
      void document.fonts.ready.then(syncMore).catch(() => {});
    }
    if (typeof ResizeObserver === "undefined") return;   // 미지원 환경(구형 브라우저)
    const ro = new ResizeObserver(syncMore);
    ro.observe(el);
    // 판면(leaf) 자체가 바뀔 때도 다시 잰다 — 사파리 바가 접히고 펴지면 판면 높이가 바뀐다.
    if (leafRef.current) ro.observe(leafRef.current);
    return () => ro.disconnect();
  }, [syncMore, bodyText, leafRef]);

  if (isTextLocked) {
    return (
      <div ref={ref} className="book-page h-full">
        <div ref={leafRef} className={`${PAGE_SHELL} flex flex-col h-full`}>
          {/* 결제 게이트: 모바일 = 안내 카드 + 티저 + CTA 한 페이지.
              [MON-P0-001] 초상 아바타·말풍선 제거 — 아이에게 말을 거는 화자를 없앤다. */}
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center px-5 py-4 overflow-y-auto overscroll-contain">
            <div className="w-full max-w-sm mx-auto">
              <PaywallCtaPanel
                authorName={authorName}
                storyTitle={storyTitle}
                freePages={FREE_PREVIEW_PAGES}
                totalPages={STORYBOOK_PAGE_COUNT}
                freeShots={freeShots}
                onPayClick={onPayClick}
                compact
              />
            </div>
          </div>
          <div className="flex-shrink-0 text-center pb-2 pt-0.5">
            <span className="text-[10px] text-muted-foreground/55 tracking-wide">
              {page.number} / {pageTotal ?? STORYBOOK_PAGE_COUNT}
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={ref} className="book-page h-full">
      <div ref={leafRef} className={`${PAGE_SHELL} flex flex-col h-full`}>
        {/* 🔴 **정사각이다** [편집장 판정 2026-09-04 — 2026-09-03의 4:3을 하루 만에 되돌린다].
               판정 원문: 「모바일에서는 크게보기에도 스크롤이 있더라도 사진이 1:1 사진 규격이여야 해」.
               4:3은 글에 +93px을 벌어 줬지만 그 대가가 **삽화의 25%**였다(원본이 1:1이라
               `object-cover`가 위아래를 12.5%씩 잘랐다). 그림이 이 제품의 물건이므로
               **자르지 않는 쪽**이 이긴다 — 스크롤은 「더 있어요」 신호가 받는다.
            ⚠️ 되돌리면 본문 상자가 226px(크게 보기)·100px(작게 보기)로 줄고 한국어 쪽의
               3.75%가 넘친다(실측). 그건 **알고 치르는 값**이지 결함이 아니다. */}
        <div
          className={cn(
            "aspect-square shrink-0 relative overflow-hidden bg-gradient-to-br from-lilac/12 via-sky/10 to-mint/12",
            imgSide ? "mx-auto mt-2 rounded-xl" : "w-full",
          )}
          style={imgSide ? { width: imgSide } : undefined}
        >
          {isImageLocked ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground/70 px-4 text-center">
              <div className="w-12 h-12 rounded-full bg-white/80 shadow-md grid place-items-center">
                <Lock className="w-6 h-6" aria-hidden />
              </div>
              <p className="text-xs leading-snug break-keep">{shell.pictureSoon}</p>
            </div>
          ) : page.isGeneratingImage ? (
            /* [조각 극장] ImagePage와 같은 분기 — 조각 있으면 극장, 없으면 기존 로더(회귀 0) */
            pieces && pieces.length > 0 ? <PieceTheaterLoader pieces={pieces} theme={theme} /> : <ImageGenLoader />
          ) : page.imageUrl ? (
            /* [B] 모바일 펼침(SpreadPage)도 같은 도착 연출 — 위 ImagePage 주석 참조 */
            <>
              <img
                src={page.imageUrl}
                alt={`페이지 ${page.number} 삽화`}
                className={cn(
                  "w-full h-full object-cover object-center",
                  justArrived && "animate-develop-in motion-reduce:animate-none",
                )}
              />
              {/* [조각 극장] 도착 순간 1회 수렴 — ImagePage와 같은 계약 (컨테이너가 이미 relative) */}
              {justArrived && pieces && pieces.length > 0 && <PieceGatherOverlay pieces={pieces} theme={theme} />}
              {/* [숨은 밀리] ImagePage와 같은 계약 — 그림이 실제로 있는 쪽에만 */}
              {milliSpot && (
                <HiddenMilli
                  spot={milliSpot}
                  found={!!milliFound}
                  onFound={() => onMilliFound?.()}
                  language={language}
                />
              )}
            </>
          ) : (
            <div className="w-full h-full p-3 flex flex-col items-center justify-center gap-2 text-center">
              <IllustrationPlaceholder
                label={fill(shell.pageLabel, { n: String(page.number) })}
                sceneColor="mint"
                className="w-full max-w-[10rem] shrink-0"
              />
              <p className="text-xs text-muted-foreground break-keep">{shell.pictureResting}</p>
              {onRetry && (
                <Button type="button" variant="outline" size="sm" onClick={onRetry} className="rounded-full h-8 text-xs">
                  <RefreshCw className="w-3 h-3 mr-1" aria-hidden />
                  {shell.drawAgain}
                </Button>
              )}
            </div>
          )}
        </div>
        <div className="flex-1 min-h-0 flex flex-col border-t border-black/[0.06] relative">
          {/* 짧은 본문이 판면 상단 1/3에 붙고 아래 2/3가 비던 것을 광학 중앙으로.
              `flex flex-col` + 자식 `my-auto` 조합을 쓰는 이유: items-center를 스크롤
              컨테이너에 걸면 본문이 길 때 위쪽이 잘려 스크롤로도 못 올라간다.
              auto 마진은 여유가 있을 때만 중앙 정렬하고, 넘치면 0으로 접혀 정상 스크롤된다. */}
          {/* 🔴 스크롤 칸만 감싸는 래퍼 [2026-09-04 수정]. 「더 있어요」 신호를 바깥 상자에
                 `bottom-0`으로 걸었더니 그 상자가 **쪽번호 줄까지 포함**해서, 꺾쇠가 «글의 끝»이
                 아니라 «쪽의 끝»에 붙어 `5 / 10`을 덮었다(실기 캡처로 확인).
                 기준면을 스크롤 칸 하나로 좁히면 꺾쇠가 글 바로 아래에 앉는다. */}
          <div className="relative flex-1 min-h-0 flex flex-col">
            <div
              ref={scrollRef}
              onScroll={syncMore}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3 flex flex-col"
            >
              <BookProse
                content={bodyText}
                className={cn(
                  "my-auto text-foreground text-left break-keep font-book transition-colors duration-300",
                  isReadAloudHighlight && "bg-primary/10 rounded-lg px-2 py-1",
                )}
                style={{
                fontSize: `${(tablet ? tabletProseFontPx : phoneProseFontPx)(language)}px`,
                lineHeight: PROSE_LINE_HEIGHT,
                /* [2026-10-08 편집장 «폰 책 글이 흐리다 — 그림 크기는 그대로»] 고운돋움은 굵기가 400 한 벌이라
                   가늘게 읽힌다. 글자 크기·행간은 그대로(넘침 0 계약 유지) 두고 **획만** 0.35px 덧그려 진하게 한다 —
                   히어로 제목 `.ww-hero-weight`와 같은 기법의 약한 판. 색도 /90 → 100%. */
                textShadow: "0.35px 0 0 currentColor, -0.35px 0 0 currentColor, 0 0.35px 0 currentColor",
              }}
              />
            </div>
            {/* «더 있어요» — 글이 접힘선 아래로 이어질 때만. 종이색에서 올라오는 페이드 + 아래꺾쇠.
                `aria-hidden`인 이유: 본문은 이미 DOM에 전부 있어 스크린리더는 다 읽는다.
                이 표식은 «눈으로 스크롤을 찾는» 아이 몫이다.
                ⚠️ 그림을 1:1로 되돌리면서(2026-09-04) 이 신호가 **상시 장치**가 됐다 —
                   종전엔 넘치는 쪽이 0%라 거의 안 떴지만 이제 한국어 3.75%·최악 50%가 넘친다. */}
            {hasMore && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center pb-1" aria-hidden>
                <div className="absolute inset-x-0 bottom-0 h-9 bg-gradient-to-t from-book-paper via-book-paper/85 to-transparent" />
                <ChevronDown
                  className="relative h-4 w-4 text-book-dialogue animate-bounce motion-reduce:animate-none"
                  strokeWidth={2.5}
                />
              </div>
            )}
          </div>
          <div className="flex-shrink-0 text-center pb-2 pt-0.5">
            <span className="text-[10px] text-muted-foreground/55 tracking-wide">
              {page.number} / {pageTotal ?? STORYBOOK_PAGE_COUNT}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});
SpreadPage.displayName = "SpreadPage";


// Cover page — Q3 미리보기 삽화(있으면) + 기존 따뜻한 표지 톤
// 표지를 본문과 동일한 soft 페이지-컬로 넘기려면 data-density 제거만으론 부족하다(그건 no-op):
// react-pageflip은 showCover=true일 때 createSpread에서 pages[0]·마지막 낱장을 hard로 강제 덮어쓴다.
// → showCover={false} + 데스크톱 앞/뒤 BlankPage(짝 맞춤)로 표지·뒤표지가 hard 낱장이 안 되게 한다.
// (넘김 트리거 자체는 disableFlipByClick={false}가 보장 — 그 prop 주석 참조.)
/**
 * 표지. 그림이 아직 없을 때 **두 가지 다른 상태**가 있고, 화면도 둘이어야 한다.
 *
 * ## 왜 로더가 생겼나 (편집장 2026-10-07 「표지책도 빈 모양으로 두지 말고 … 생성중인
 *    화면 있지, 원 circle 그거 넣자」)
 * 표지는 `COVER_SOURCE_PAGE`(3쪽) 그림을 물려받는데 그건 1쪽보다 늦게 온다. 그 사이
 * 표지는 **제목 + 금색 선 두 줄**만 선 채였다. 설계 당시 적힌 이유는 「빈 액자가 아니라
 * 완성된 다른 얼굴이라 기다림이 결손으로 안 읽힌다」(PreviewStory의 COVER_SOURCE_PAGE
 * 주석)였는데, 실제로 보고 내려온 판정은 그 반대였다 — **본문 쪽은 전부 마법진이 도는데
 * 표지만 아무 일도 안 일어나니 「만들다 만 것」으로 읽힌다.** 그래서 쪽이 쓰는 그 로더를
 * 표지에도 그대로 쓴다(새 연출을 만들지 않는다 — 한 책 안에서 대기 화면이 둘이면 그게 더
 * 산만하다).
 *
 * ## 🔴 「생성 중」과 「영영 없음」을 반드시 가른다
 * 이 분기는 **공유 뷰어·샘플북·표지 생성 실패**도 지난다. 거기서 로더를 돌리면 영원히 도는
 * 화면이 된다(fail-silent). 그래서 로더는 호출부가 `isGeneratingCover`를 **명시로 켤 때만**
 * 돈다 — 기본값은 꺼짐이고, 그때는 종전의 글자 표지 그대로다(공유·샘플 회귀 0).
 * 켜는 책임은 한 곳뿐이다: 미리보기가 `COVER_SOURCE_PAGE` 쪽의 `isGeneratingImage`를 본다.
 * 그 플래그는 성공·실패 양쪽에서 꺼지므로, 생성이 실패해도 로더는 멈추고 글자 표지로 내려앉는다.
 *
 * 조각(`pieces`)이 있으면 쪽과 같은 조각 극장, 없으면 같은 폴백(`ImageGenLoader`) —
 * 분기 규칙도 `BookPages`의 쪽 분기와 한 식이다.
 */
/** 폰 표지(`artFit="square"`) 아래 밤하늘 — 작은 별 점들. 고정 좌표라 매번 같은 하늘이다(깜빡이는 건 금별만). */
const COVER_STARFIELD = [
  "8% 22%", "21% 64%", "34% 30%", "47% 82%", "58% 18%", "69% 56%", "83% 34%", "92% 74%",
  "14% 88%", "39% 52%", "76% 90%", "63% 40%", "27% 12%", "88% 12%",
].map((pos, i) => `radial-gradient(circle at ${pos}, hsl(45 100% 92% / ${i % 3 === 0 ? 0.9 : 0.55}) ${i % 4 === 0 ? 1.4 : 0.9}px, transparent 1.8px)`).join(", ");
/** 반짝이는 금별 몇 알 — 제목 둘레를 피해서 가장자리에 둔다. */
const COVER_TWINKLES = [
  { left: "9%", bottom: "30%", size: 14, delay: "0s" },
  { left: "86%", bottom: "38%", size: 11, delay: ".6s" },
  { left: "18%", bottom: "8%", size: 9, delay: "1.1s" },
  { left: "78%", bottom: "10%", size: 13, delay: ".3s" },
] as const;

export const CoverPage = forwardRef<
  HTMLDivElement,
  {
    title: string;
    author: string;
    coverImageUrl?: string;
    language?: string;
    /** 표지 그림이 **오는 중**인가. 기본 false — 켜지 않으면 종전 글자 표지 그대로다. */
    isGeneratingCover?: boolean;
    /** 아이가 고른 조각. 쪽과 같은 규칙으로 극장/폴백을 가른다(쪽 분기와 같은 `readonly`). */
    pieces?: readonly TheaterPiece[];
    theme?: string;
    /**
     * 그림을 리프에 어떻게 앉히나. 기본 `cover` = 종전(꽉 채움).
     * `square` = 정사각 그림을 위에 **그대로** 두고 남는 세로를 같은 그림을 흐려 채운다 —
     * 세로로 긴 폰 리프에서 정사각 표지가 1.4배 확대·잘려 «늘어져» 보이던 것(2026-10-09 편집장)을 막는다.
     */
    artFit?: "cover" | "square";
  }
>(
  ({ title, author, coverImageUrl, language, isGeneratingCover = false, pieces, theme, artFit = "cover" }, ref) => {
  const leafRef = useFlipIsolation<HTMLDivElement>();
  return (
    <div ref={ref} className="book-page h-full font-sans">
      <div
        ref={leafRef}
        className="h-full flex flex-col items-center justify-end font-sans bg-gradient-to-br from-primary/20 via-lilac/20 to-peach/20 p-6 sm:p-10 relative rounded-lg border border-black/[0.06]
        shadow-[inset_0_1px_0_rgba(255,255,255,0.5),4px_0_28px_-8px_rgba(0,0,0,0.15),0_14px_36px_-10px_rgba(0,0,0,0.2)] overflow-hidden"
      >
        {coverImageUrl ? (
          <>
            {artFit === "square" ? (
              <>
                {/* [2026-10-09 편집장 «표지 하단은 우리 밤 톤 — 밤하늘처럼 화려하게, 작가 이름 크게»]
                    위 = 정사각 그림 그대로(늘이지 않는다) · 아래 = 남색 밤하늘(작은 별 + 반짝이는 금별) 위에 제목(크림)과
                    **작가 이름(금빛, 크게)**. 그림 아래 끝은 밤하늘로 녹인다. 색은 DESIGN.md §3-N 밤 토큰 값과 같다. */}
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_115%,hsl(256_42%_30%),hsl(236_46%_16%)_55%,hsl(232_48%_10%))]" aria-hidden />
                <div className="absolute inset-x-0 bottom-0 top-1/2 opacity-90" style={{ backgroundImage: COVER_STARFIELD }} aria-hidden />
                {COVER_TWINKLES.map((t, i) => (
                  <span
                    key={i}
                    className="absolute animate-twinkle text-[hsl(42_95%_75%)] drop-shadow-[0_0_6px_hsl(42_95%_70%/0.9)] motion-reduce:animate-none"
                    style={{ left: t.left, bottom: t.bottom, fontSize: t.size, animationDelay: t.delay }}
                    aria-hidden
                  >✦</span>
                ))}
                <div className="absolute inset-x-0 top-0 aspect-square">
                  <img src={coverImageUrl} alt="" className="h-full w-full object-cover" />
                  <div className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-b from-transparent to-[hsl(236_46%_16%)]" aria-hidden />
                </div>
                {/* 그림 몫만큼 비워 두고(리프 여백 p-6/sm:p-10을 되돌려 폭 = 리프 폭) 제목은 **그림 아래 남는 칸 가운데**에 앉힌다. */}
                <div className="relative -mx-6 -mt-6 aspect-square w-[calc(100%+3rem)] shrink-0 sm:-mx-10 sm:-mt-10 sm:w-[calc(100%+5rem)]" aria-hidden />
                <div className="relative flex w-full min-h-0 flex-1 flex-col items-center justify-center gap-1 px-2 text-center">
                  <h2 className="font-jua text-2xl font-normal leading-snug text-[hsl(40_45%_94%)] break-keep drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]">{title}</h2>
                  <p className="mt-1 text-[26px] font-bold leading-tight tracking-tight">
                    <span className="-my-2 inline-block animate-write-in px-4 py-2 text-[hsl(42_70%_70%)] [text-shadow:0_0_10px_hsl(42_80%_55%/0.3)] motion-reduce:animate-none">
                      {coverByline(author, language)}
                    </span>
                  </p>
                </div>
                {/* 폰은 밀어서 넘긴다는 걸 첫 장에서 한 번 말한다(2026-10-09 «폰에서 페이지를 못 넘긴다»). 낮은 칸이면 숨는다. */}
                <p className="relative hidden pb-1 text-xs text-[hsl(40_45%_94%/0.6)] [@media(min-height:640px)]:block" aria-hidden>
                  {language === "en" ? "Swipe to turn the page ›" : "옆으로 밀어서 넘겨요 ›"}
                </p>
              </>
            ) : (
              <>
                <img src={coverImageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
            {/* [5-1] 제목·저자 스크림 — 삽화는 매 책마다 새로 생성되므로 배경색을 설계 시점에 알 수 없다.
                보호막 없이 얹으면 가독이 책마다 복불복이 된다(2026-07-25 실측: 저자명 2.0:1로 AA 미달,
                제목의 drop-shadow는 "어두운 글자 밑 밝은 그림자"라 무효였다).
                §8.3의 "하단 어두운 wash 없음" 취지(삽화 훼손 최소)는 지키기 위해
                **하단 38%에만** 깐다 — 삽화 상단 62%는 원본 그대로.
                수치 근거(합성 대비 계산, 최악 배경 = 밝은 하늘·모래):
                  제목 20~30px bold = WCAG 큰 글자 → 기준 3:1, 실측 4.2~6.0 ✅
                  저자 14px          = 일반 텍스트 → 기준 4.5:1, 실측 6.0~17.0 ✅
                ⚠️ 불투명도는 Tailwind 기본 스케일 값만(§4) — /58 같은 값은 클래스가 생성되지 않는다. */}
            <div
              className="absolute inset-x-0 bottom-0 h-[38%] bg-gradient-to-t from-black/60 via-black/30 to-transparent pointer-events-none"
              aria-hidden
            />
            <div className="relative text-center space-y-2 px-4 mt-auto w-full pb-6">
              <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-white leading-snug break-keep drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)]">
                {title}
              </h2>
              {/* [C] 이름이 쓰여진다 — North Star("읽는 아이에서 만드는 아이로")가 화면에서 실제로
                  일어나는 유일한 순간. 지금까지 바이라인은 이미 완성된 채 나타나 "내가 만들었다"가
                  사건이 아니라 상태였다. inline-block이 필요하다: clip-path는 요소 박스를 자르므로
                  블록이면 줄 전체 폭이 잘려 왼쪽부터 빈 공간이 지나간다. */}
              <p className="text-sm text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.5)]">
                <span className="inline-block animate-write-in motion-reduce:animate-none">
                  {coverByline(author, language)}
                </span>
              </p>
            </div>
              </>
            )}
          </>
        ) : isGeneratingCover ? (
          /* 표지 그림이 오는 중 — 쪽과 **같은** 대기 화면을 쓴다(머리말의 분기 규칙 참조).
             제목·저자는 일부러 겹쳐 두지 않는다: 조각 극장은 「글자는 대기 문구 한 줄뿐」이
             계약이고(PieceTheaterLoader 머리말), 그 위에 제목까지 얹으면 작은 정사각
             화면에 글이 둘이 된다 — 그 파일이 이미 한 번 빼낸 결함이다. */
          <div className="absolute inset-0">
            {pieces && pieces.length > 0 ? <PieceTheaterLoader pieces={pieces} theme={theme} /> : <ImageGenLoader language={language} />}
          </div>
        ) : (
          <div
            className="relative h-full w-full grid place-items-center text-center p-8
              bg-[linear-gradient(160deg,hsl(var(--primary)/.18),hsl(var(--sky)/.2)_55%,hsl(var(--peach)/.2))]"
          >
            <div>
              <div className="w-11 h-0.5 bg-gold mx-auto mb-5" />
              <h2 className="text-2xl sm:text-3xl font-bold leading-[1.25] text-foreground break-keep">
                {title}
              </h2>
              <div className="w-11 h-0.5 bg-gold mx-auto my-5" />
              {/* [C] 삽화 없는 표지도 같은 순간을 갖는다 — 위 분기 주석 참조 */}
              <p className="text-sm text-muted-foreground">
                <span className="inline-block animate-write-in motion-reduce:animate-none">
                  {coverByline(author, language)}
                </span>
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
  },
);
CoverPage.displayName = "CoverPage";

/** 금색 별 한 알 — 뒤표지 금가루. 기존 뒤표지가 쓰던 clip-path 그대로(모양 유지, 색만 금색). */
const GOLD_STAR_CLIP =
  "polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)";

/**
 * 뒤표지 책 모형 — **닫힌 책**. Q10 "책 탄생"(`SceneInterstitial`)에서 태어난 그 책이다.
 *
 * ## 표지 면은 Q10과 같은 물건이어야 한다
 * 코랄→피치 보드 · 금색 링 2겹 · 안쪽 종이판 · 금색 제목선 2줄 — 이 어휘를 그쪽에서 그대로
 * 가져온다. 아이는 질문 10개를 끝내고 이 책이 태어나는 걸 봤고, 마지막 장에서 같은 물건을
 * 다시 만나야 "내가 만든 그것"으로 읽힌다. 조판을 바꿀 일이 생기면 **두 곳을 함께** 고칠 것.
 *
 * ## 왜 여기만 **책배**가 붙나 [편집장 2026-08-14 "책이 닫힌 거같이 해야지"]
 * Q10의 책은 **태어나는 중**이고 여기는 **다 읽고 덮는** 자리다. 표지 면만 있으면
 * "책 표지 그림"이지 "닫힌 책"이 아니다 — 닫혔다고 말하는 것은 종이 단면이다.
 *  - **책배**(여기만): 표지 뒤로 7px 어긋나게 깐 종이 블록. 오른쪽·아래로 삐져나온 그 7px이
 *    두께다. 미세 줄무늬(repeating-linear-gradient)가 낱장이 쌓인 단면을 만든다.
 *  - **책등·광택·표제선**(양쪽 공통): 2026-08-15에 `SceneInterstitial`에도 같이 넣었다.
 *    형태는 한 벌이어야 하고, 다른 것은 배경이 요구하는 **농도**뿐이다(그쪽 주석).
 * 3D transform(rotateY)을 쓰지 않는 이유: 이 노드는 react-pageflip이 리프마다 rotateY를 거는
 * 3D 컨텍스트 **안**에 있다. 여기서 perspective를 또 열면 넘김 중 자식이 뒤집히거나 잘린다
 * (`useFlipIsolation`이 존재하는 이유와 같은 계열의 문제). 두께는 층과 그림자로만 만든다.
 */
const BookObject = ({ coverImageUrl, title }: { coverImageUrl?: string; title: string }) => {
  const [coverFailed, setCoverFailed] = useState(false);
  const showCover = Boolean(coverImageUrl) && !coverFailed;
  return (
    <span className="relative block h-full w-full drop-shadow-[0_12px_20px_hsl(var(--foreground)/0.22)]">
      {/* 책배 — 표지 아래 깔린 종이 뭉치. translate로 어긋나게 두어 오른쪽·아래 단면만 보인다.
          줄무늬는 3px 주기 중 1px만 잉크 8% — 더 진하면 "빗금 무늬"로 보이고 종이가 아니게 된다. */}
      <span
        aria-hidden
        className="absolute inset-0 translate-x-[7px] translate-y-[7px] rounded-[3px_13px_13px_3px] bg-paper
          shadow-[0_1px_2px_hsl(var(--foreground)/0.10)]"
        style={{
          backgroundImage:
            "repeating-linear-gradient(to bottom, hsl(var(--paper)) 0 2px, hsl(var(--ink)/0.08) 2px 3px)",
        }}
      />
      {/* 앞표지 */}
      <span
        className="relative flex h-full w-full flex-col rounded-[3px_14px_14px_3px] border border-[hsl(var(--gold)/0.6)]
          bg-paper p-[7%] pl-[15%]
          shadow-[inset_0_0_0_1px_hsl(var(--gold)/0.28),inset_0_1px_0_hsl(0_0%_100%/0.5)]"
      >
        {/* 보드 색면 — 종이 위에 얹은 **반투명** 물감이다.
            🔴 [편집장 2026-08-14 "주황색 지금 너무 색이 진해"] 종전엔 peach→primary를 100%로 깔아
            책 둘레 하드커버 보드(코랄 25~30%)보다 훨씬 진했다. 같은 책의 보드와 표지가 다른 채도면
            한 물건으로 안 읽힌다. 종이를 바탕에 두고 그 위에 70/55%로 얹어 **한 계열 안**에 넣는다.
            ⚠️ Q10 "책 탄생"은 사진 배경 위라 같은 농도면 묻혀서 불투명을 유지한다(그쪽 주석 참조) —
            형태는 같고 농도만 배경 때문에 갈린다. 형태를 바꿀 때만 두 곳을 함께 고치면 된다. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[3px_14px_14px_3px]
            bg-[linear-gradient(150deg,hsl(var(--peach)/0.70),hsl(var(--primary)/0.55))]"
        />
        {/* 판면 광택 — 왼쪽 위에서 빛이 든다. 코팅된 보드지의 결. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[3px_14px_14px_3px]
            bg-[linear-gradient(135deg,hsl(0_0%_100%/0.35),transparent_45%)]"
        />

        {/* 책등 — 접힘 그늘 + 금색 이중 밴드 2조. 굵은 한 줄보다 가는 두 줄이 장정처럼 보인다. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 w-[10%] rounded-l-[3px]
            bg-[linear-gradient(90deg,hsl(var(--primary)/0.42),hsl(var(--primary)/0.16)_58%,transparent)]
            shadow-[inset_-4px_0_7px_-5px_hsl(var(--foreground)/0.45)]"
        />
        {[16, 19, 81, 84].map((top) => (
          <span
            key={top}
            aria-hidden
            className="pointer-events-none absolute left-[2%] h-px w-[6.5%] bg-[hsl(var(--gold)/0.75)]"
            style={{ top: `${top}%` }}
          />
        ))}

        <span
          className="relative flex-1 overflow-hidden rounded-[1px_4px_4px_1px] border border-[hsl(var(--gold)/0.45)] bg-paper
            shadow-[0_1px_3px_hsl(var(--foreground)/0.22)]"
        >
          {showCover ? (
            <img
              src={coverImageUrl}
              alt={`${title} 표지`}
              className="h-full w-full object-cover"
              onError={() => setCoverFailed(true)}
            />
          ) : (
            /* 표지가 아직 없거나 로드 실패 — 책 모형은 유지하고 안쪽만 글리프로 대신한다.
               빈 종이판으로 두면 "그림이 안 나온 책"으로 읽힌다. */
            <span className="grid h-full w-full place-items-center">
              <GameGlyph name="book" className="h-1/2 w-1/2 opacity-60" />
            </span>
          )}
        </span>
        {/* 표제 자리 — 굵은 막대 2개는 자리표시자로 읽혔다. 가운데 정렬한 머리카락선 2줄로 바꾼다. */}
        <span className="relative mt-[6%] flex flex-col items-center gap-[3px]" aria-hidden>
          <i className="h-px w-[62%] bg-[hsl(var(--gold)/0.85)]" />
          <i className="h-px w-[34%] bg-[hsl(var(--gold)/0.6)]" />
        </span>
      </span>
    </span>
  );
};

/**
 * 뒤표지 — 아이가 Q10에서 **태어나는 걸 본 그 책**이 완성된 채로 놓인 마지막 장.
 * (CTA는 여기 없다 — 결제·공유는 완성 섹션의 몫이고 이 장은 감정만 맡는다.)
 *
 * ## 왜 통짜 코랄 면을 버렸나 [편집장 2026-08-14]
 * 종전 뒤표지는 `from-primary to-peach` 전면 + 완료 배지("다 읽었어요!")였다. 셋이 어긋나 있었다.
 *  ① **이 한 장만 종이가 아니었다** — 표지·본문·부록·면지는 전부 `PAGE_SHELL`을 쓰는데 여기만 안 썼다.
 *  ② **페이지 경계가 사라졌다** — 책 둘레 하드커버 보드가 이미 `from-primary/25 to-peach/30`
 *     (`PreviewStory`)이라, 그 위에 같은 계열 100% 면을 얹으면 종이 한 장이 아니라 **보드가
 *     두꺼워진 것**으로 보인다. 무대(`--stage-*`)까지 같은 온도라 대비가 사실상 없었다.
 *  ③ **아이 것이 하나도 없었다** — 책 전체에서 아이가 만든 게 0개인 유일한 장이었다(범용 book 글리프).
 *
 * ## 🔴 갈색 보드(`--hardcover`)로 되돌리지 말 것
 * 1차 제안이 갈색 하드커버였고 기각됐다. 새 판정이 아니라 **2026-08-01 CEO 판정의 재적용**이다 —
 * "책이 갈색인데 우리 책은 핑크빛이잖아"(`SceneInterstitial.tsx` 주석). 아이가 받는 책의 보드도,
 * Q10에서 태어나는 책도 코랄→피치 + 금색 링이다. 뒤표지만 갈색이면 태어난 책·받는 책·닫는 책이
 * 서로 다른 물건이 된다. `--hardcover` 토큰은 그 판정 이후 소비처 0이다.
 *
 * ## 금색은 선이지 글자가 아니다
 * "금박 각인 제목"은 대비가 안 나온다 — 금색(`--gold`) 글자는 피치 위 **1.14:1**, 종이 위 **1.76:1**
 * 로 사실상 안 보인다. 그래서 금색은 **링·괘선·모서리**에만 쓰고 글자는 잉크로 간다(먹색/종이 8.5:1).
 * 화려함은 금색 글자가 아니라 금색 테두리가 만든다 — 실제 하드커버도 그렇다.
 *
 * ## 닫힘 의식(모션) — 순서가 의미다
 * 금색 모서리·괘선이 그어지고 → 책이 앉고 → 제목이 왼쪽부터 각인되고 → 금가루가 반짝인다.
 * 전부 **기존 모션 어휘**다(`draw-in`/`develop-in`/`write-in`/`twinkle`, DESIGN.md §6) — 새 keyframe 0.
 * `write-in`을 가로 괘선에도 쓰는 이유: 그것이 "왼쪽부터 그어진다"의 가로 원형이고(§6 "draw-in의
 * 가로 형제"), 세로 룰 전용인 `draw-in`(scaleY)은 1px 높이 가로선에서 시각적으로 no-op이다.
 * ⚠️ 애니메이션은 **리프가 보일 때** 시작한다 — react-pageflip이 안 보이는 페이지를 `display:none`
 * 으로 두기 때문이다(CSS 애니메이션은 display:none에서 돌지 않는다). 그래서 첫 장에서 미리 소진되지
 * 않는다. 이 전제가 깨지면(라이브러리 교체 등) 도착 시점을 prop으로 받아야 한다.
 */
/**
 * 뒤표지의 **지면 자체** — 리프 껍데기를 뺀 알맹이.
 *
 * 왜 갈랐나: 마지막에 책이 덮이는 연출(`BookClosing`)이 접히는 면과 덮인 면에 **같은 지면**을
 * 그려야 한다. 마크업을 복제하면 뒤표지를 손볼 때 한쪽만 바뀌어 접히는 도중에 다른 그림이
 * 나타난다 — 그 종류의 조용한 어긋남을 구조로 막는다. `BackCover`는 이걸 리프에 담는 껍데기다.
 */
export function BackCoverFace({
  title,
  author,
  coverImageUrl,
  className,
  language,
}: {
  title: string;
  author: string;
  coverImageUrl?: string;
  className?: string;
  /**
   * 그 책의 언어 — **지면의 모든 글**이 따른다(ADR-0052).
   *
   * 🔴 종전 주석은 「AI 고지는 법적 표시라 한국어다」였고, 그것이 **뒤집혔다**
   *    [2026-09-04 편집장 「이것도 영어로 하자」]. 그 전제가 거꾸로였기 때문이다 —
   *    AI기본법이 요구하는 것은 「한국어로 적어라」가 아니라 **사람이 인식할 수 있게 표시하라**다.
   *    영어 책을 읽는 사람에게 한국어 한 줄은 표시가 아니라 «알아볼 수 없는 글자»라서,
   *    한국어로 두는 편이 오히려 의무를 못 지킨다. 한국어 책은 그대로 한국어다.
   */
  language?: string;
}) {
  const shell = bookShellCopy(language);
  return (
    <div
      className={cn(
        PAGE_SHELL,
        "flex flex-col items-center justify-center px-7 py-9 text-center",
        className,
      )}
      >
        {/* peach 워시 — 앞 면지(`LetterPage`)와 **같은 문법**으로 뒤를 닫는다. 강도만 한 단계 낮다:
            면지는 글이 가득 찬 색지고 여기는 책 모형이 주인공이라, 같은 25%면 모형의 코랄과 겹친다. */}
        <div className="pointer-events-none absolute inset-0 bg-peach/20" aria-hidden />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-peach/30 to-transparent opacity-70"
          aria-hidden
        />
        <div className="pointer-events-none absolute inset-0 storybook-pattern" aria-hidden />

        {/* 금색 모서리 4 — 닫힘 의식 1비트. 판권장의 테두리 관습이자 "여기서 끝"의 표시. */}
        <span
          className="pointer-events-none absolute left-3 top-3 h-4 w-4 border-l border-t border-gold/70 animate-fade-in motion-reduce:animate-none"
          aria-hidden
        />
        <span
          className="pointer-events-none absolute right-3 top-3 h-4 w-4 border-r border-t border-gold/70 animate-fade-in motion-reduce:animate-none"
          aria-hidden
        />
        <span
          className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 border-b border-l border-gold/70 animate-fade-in motion-reduce:animate-none"
          aria-hidden
        />
        <span
          className="pointer-events-none absolute bottom-3 right-3 h-4 w-4 border-b border-r border-gold/70 animate-fade-in motion-reduce:animate-none"
          aria-hidden
        />

        {/* 금가루 2 — 3개 이상이면 "입자 효과"가 된다(과자극 경계, PreviewOfferParcel과 같은 규율). */}
        <span
          className="pointer-events-none absolute left-[16%] top-[13%] h-2 w-2 bg-gold/80 animate-twinkle [animation-delay:1.1s] motion-reduce:animate-none"
          style={{ clipPath: GOLD_STAR_CLIP }}
          aria-hidden
        />
        <span
          className="pointer-events-none absolute right-[15%] top-[19%] h-1.5 w-1.5 bg-gold/70 animate-twinkle [animation-delay:1.6s] motion-reduce:animate-none"
          style={{ clipPath: GOLD_STAR_CLIP }}
          aria-hidden
        />

        {/* 🔴 이 래퍼의 상한이 곧 책 크기다 [편집장 2026-08-14 "너무 작잖아"] — 종전 `max-w-[17rem]`은
            읽기 좋은 **글줄 길이**로 잡은 값이라, 그 안에 든 책이 리프의 32%까지 눌려 아이콘으로 읽혔다
            (실측 185px/576px). 책은 이 장의 주인공이므로 글줄 기준에서 꺼내 20rem로 넓힌다 —
            제목·바이라인·고지는 어차피 짧은 줄이라 이 폭에서도 래그가 안 생긴다. */}
        <div className="relative flex w-full max-w-[20rem] flex-col items-center">
          {/* 책 모형 — 표지가 1:1이라 정사각. 폭 기준(%)이라 데스크탑 정사각 리프와 세로 폰 리프 모두에서 앉는다.
              데스크탑 리프(576)에서 ~256px = 44%, 세로 폰 리프에서 ~68%. 책배가 오른쪽으로 6px 나가므로
              상한(16rem)은 래퍼(20rem)보다 충분히 작게 둔다 — 리프 여백을 침범하면 단면이 잘린다. */}
          <div className="aspect-square w-[80%] max-w-[16rem] animate-develop-in motion-reduce:animate-none">
            <BookObject coverImageUrl={coverImageUrl} title={title} />
          </div>

          {/* 제목 — 왼쪽부터 각인된다. 표지 바이라인과 같은 어휘라 앞뒤가 한 쌍이 된다.
              inline-block 필수: clip-path는 요소 박스를 자르므로 블록이면 줄 전체 폭이 잘린다(표지 [C] 주석). */}
          {/* 🔴 판권 글자는 **브랜드 온도**로 [편집장 2026-08-14] — 종전 `--ink`(중성 먹색)는
              이 장의 코랄·금색과 온도가 갈려 "다른 화면의 글"처럼 떠 있었다. 새 색을 만들지 않고
              이미 있는 따뜻한 두 잉크를 쓴다:
               · 제목 = `--hero-ink`(18 72% 16%) — 히어로 CTA가 primary 위에서 쓰는 브랜드 잉크
               · 나머지 = `--book-dialogue`(14 48% 36%) — **책 본문 대사**가 쓰는 색이라 같은 책의 목소리다
              🔴 **불투명도를 안 쓴다.** 이 지면은 종이가 아니라 peach 워시가 얹힌 지면(≈#FBE9DE)이라
              반투명이 곧바로 대비를 깎는다 — `/70`이면 10px에서 3.3:1로 AA(4.5:1) 미달이다(계산 근거:
              워시 합성값 위 실효색). 전강도로 두면 12.4:1(hero-ink) · 6.1:1(book-dialogue)로 넉넉하다.
              위계는 불투명도가 아니라 **크기와 자간**이 만든다. 특히 AI 고지는 법정 표시라 흐리면 안 된다
              (종전 `text-ink/45`는 이 기준으로 이미 미달이었다 — 이번에 같이 고친다). */}
          <p className="mt-6 text-[17px] font-bold leading-snug text-hero-ink break-keep">
            <span className="inline-block animate-write-in [animation-delay:0.7s] motion-reduce:animate-none">
              {title}
            </span>
          </p>
          <p className="mt-1 text-[12px] font-medium text-book-caption">{coverByline(author, language)}</p>

          <span
            className="mt-3 block h-px w-14 bg-gold/70 animate-write-in [animation-delay:0.25s] motion-reduce:animate-none"
            aria-hidden
          />
          {/* 각인 — 상호라 번역이 아니라 그 언어의 표기다("Little Tale"). 영어 편지 서명과 같은 표기. */}
          <p className="mt-2.5 text-[10px] tracking-[0.14em] text-book-caption">{shell.imprint}</p>

          {/* [AI기본법 2026-01-22 시행 · CPL-P0-005] 생성형 AI 결과물임을 사람이 인식할 수 있게 표시한다.
              종전엔 제품 어디에도 이 고지가 **0건**이었다(처리방침 본문에만 1회 언급).

              🔴 왜 뒤표지인가 — 이 컴포넌트는 미리보기(PreviewStory)와 공유 뷰어(SharedStory)가
              **함께 쓴다**. 즉 한 곳에 두면 링크를 받은 사람에게도 같이 간다. 표시 의무는
              "우리 사용자"가 아니라 **결과물을 보는 사람**에 대한 것이라 그 성질과 맞는다.
              반대로 화면 하단 UI에 붙이면 공유 경로에서 빠지기 쉽다.

              ⚠️ 문구를 아이가 읽을 수 있는 말로 쓰되 사실을 흐리지 않는다 — "AI가 그렸어요"는
              참이고, "함께 만들었어요"는 아이의 기여를 지우지 않는다. 둘 다 필요하다.

              🔴 **그 책의 언어를 따른다** [2026-09-04 · 편집장 「이것도 영어로 하자」].
                 종전엔 한국어 리터럴이라 **영어 책 뒤표지에만 한국어 고지**가 박혀 있었다 —
                 세 화면(미리보기·공유 링크·랜딩 샘플북 팝업) 전부. 법정 표시는 «결과물을 보는
                 사람»이 읽을 수 있어야 뜻이 있으므로, 영어 독자에게 한국어 한 줄은 표시가 아니라
                 알아볼 수 없는 글자다. 원문은 `bookShellCopy`의 `aiDisclosure`가 진실이고
                 (두 언어 다), 여기서는 이름만 채운다. */}
          <p className="mt-4 text-[10px] leading-relaxed text-book-caption break-keep">
            {fill(shell.aiDisclosure, { author })}
          </p>
      </div>
    </div>
  );
}

export const BackCover = forwardRef<
  HTMLDivElement,
  { title: string; author: string; coverImageUrl?: string; language?: string }
>(({ title, author, coverImageUrl, language }, ref) => {
  const leafRef = useFlipIsolation<HTMLDivElement>();
  return (
    <div ref={ref} className="book-page h-full font-sans">
      {/* 리프 격리 ref는 **루트가 아닌** 요소에 건다 — 루트는 react-pageflip이 style과 ref를
          자기 것으로 쓴다(pageShell.ts 주석). 여기서는 지면(`BackCoverFace`)이 자기 루트에
          `PAGE_SHELL`을 갖고 있으므로 그 바깥 래퍼에 건다. 격리는 네이티브 눌림 이벤트를
          stopPropagation하는 것이라 리프 전체를 덮는 요소면 어디든 같게 동작한다. */}
      <div ref={leafRef} className="h-full">
        <BackCoverFace title={title} author={author} coverImageUrl={coverImageUrl} language={language} />
      </div>
    </div>
  );
});
BackCover.displayName = "BackCover";

// 데스크톱 전용 엔드페이퍼(빈 페이지). showCover={false}에서 표지·뒤표지가 "낱장"으로 남으면
// 라이브러리가 createSpread에서 hard로 강제하므로, 앞뒤로 BlankPage를 짝지어 soft를 보장한다.
// 모바일(세로 단일페이지)은 총 페이지가 짝수라 블랭크 없이도 soft — 그래서 렌더하지 않는다.
// props 타입에 인덱스 시그니처가 있으면(Record<string, never>) JSX의 key가 그 시그니처에
// 걸려 타입에러(TS2322) — 인덱스 시그니처 없는 빈 객체(Record<never, never>)로 둔다.
export const BlankPage = forwardRef<HTMLDivElement, Record<never, never>>((_props, ref) => {
  const leafRef = useFlipIsolation<HTMLDivElement>();
  return (
  <div ref={ref} className="book-page h-full font-sans" aria-hidden>
    <div ref={leafRef} className={PAGE_SHELL} />
  </div>
  );
});
BlankPage.displayName = "BlankPage";

/**
 * 앞 면지(endpaper) — 리틀테일이 어린 작가에게 보내는 편지.
 * 데스크탑에서 책을 펼치면 좌측 절반이 순백이라 "로딩 실패"로 읽혔다(감사 P·1).
 * 실제 하드커버 책의 면지 자리이고, 하필 결제를 결정하는 화면이라 가장 비싼 공백이었다.
 * [T5 2026-07-30] 편지지 색은 테마 무관 **peach 고정**(CEO 확정) — 책 모형의 핑크빛과
 * 한 계열로 통일한다. 새 hex 없음: DESIGN.md 4색 팔레트의 peach 토큰 그대로
 * (cardTone의 band 25% / wash 40% 강도 문법을 peach로 고정한 것 — 강도 근거는 종전 실측:
 * tile 15%는 종이 위에서 안 보였고, band 25%가 지면 전체 색지로 읽히는 최소 강도).
 * 본문은 인생 레슨 노트 — 문장별 줄 렌더(가독성), 원문은 authorLetter.ts(CEO 확정).
 * 모바일(mobileSpread)에서는 렌더하지 않는다 — 단면 뷰라 읽기를 방해한다.
 */
export const LetterPage = forwardRef<HTMLDivElement, { theme?: string; authorName: string; language?: string }>(
  ({ theme, authorName, language }, ref) => {
    const leafRef = useFlipIsolation<HTMLDivElement>();
    /* 편지도 그 책의 언어를 따른다(ADR-0052 5-B) — 영어 표지 옆에 한국어 편지가
       펼쳐지던 자리다. 원문은 두 언어 다 사람 검수가 최종 게이트다. */
    const letter = authorLetter(theme, authorName, language);
    return (
      <div ref={ref} className="book-page h-full font-sans">
        <div ref={leafRef} data-letter className={cn(PAGE_SHELL, "flex flex-col items-center justify-center px-10 py-12 text-center")}>
          {/* peach 색 워시 — 종이 자체를 물들인다(면지 관습). 강도 근거는 헤더 주석. */}
          {/* `letter-wash` — 밤 종이(`.book-night`)에서는 걷는다(index.css). 낮 종이에서는 종전 그대로. */}
          <div className="letter-wash pointer-events-none absolute inset-0 bg-peach/25" aria-hidden />
          <div
            className="letter-wash pointer-events-none absolute inset-0 bg-gradient-to-b from-peach/40 to-transparent opacity-70"
            aria-hidden
          />
          <div className="letter-wash pointer-events-none absolute inset-0 storybook-pattern" aria-hidden />

          <div className="relative flex w-full max-w-[19rem] flex-col items-center gap-4">
            <div className="h-px w-14 bg-gold/70" aria-hidden />
            <p className="text-[15px] font-bold text-ink break-keep">{letter.greeting}</p>
            {/* 노트 형태 — 문장별 줄. 중앙 정렬 6줄은 래그가 심해 본문만 좌측 정렬. */}
            <div className="space-y-1.5 text-left">
              {letter.body.map((line) => (
                <p key={line} className="text-[13px] leading-[1.75] text-ink/85 break-keep">
                  {line}
                </p>
              ))}
            </div>
            <p className="text-[12.5px] leading-[1.8] text-ink/70 break-keep">{letter.closing}</p>
            <div className="h-px w-14 bg-gold/70" aria-hidden />
            <p className="text-[12px] tracking-[0.12em] text-ink/60">{letter.signature}</p>
          </div>
        </div>
      </div>
    );
  },
);
LetterPage.displayName = "LetterPage";
