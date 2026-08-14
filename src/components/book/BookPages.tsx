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
import { Fragment, forwardRef } from "react";
import { PAGE_SHELL, PAGE_SHELL_LEFT, PAGE_SHELL_RIGHT } from "./pageShell";
import { Lock, RefreshCw } from "lucide-react";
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
import type { TheaterPiece } from "@/lib/pieceTheater";
import { cn } from "@/lib/utils";

/**
 * 책 본문 조판 — 데스크톱(TextPage)·모바일(SpreadPage)이 **같은 규칙**을 쓴다.
 *
 * 화면별로 나누지 않는 이유(실측): 저작 줄 중앙값이 15자인데 한 줄 수용량이 폰 ≈21자
 * (370px/17px) · 데스크톱 ≈18자(576px/26px)라 어느 쪽이든 대부분의 줄이 접히지 않고
 * 그대로 앉는다. 다른 건 글자 크기뿐이다.
 *
 * **정렬은 왼쪽** [편집장 결정 2026-08-14]. 종전 가운데 정렬을 버린 이유: 저작 줄이
 * 길이가 제각각이라(4~20자) 가운데로 놓으면 줄마다 시작점이 흔들리는데, 글자를 아직
 * 해독 중인 4~8세는 그 시작점을 눈으로 다시 찾아야 한다. 왼쪽은 앵커가 한 곳에 고정된다.
 * 데스크톱만 바꾸지 않은 이유도 위와 같다 — 두 화면의 한 줄 수용량이 비슷해서 가운데가
 * 데스크톱에서 문제면 폰에서도 같은 문제다. 조판 규칙을 두 벌로 가르지 않는다.
 *
 * 줄 사이 `mt-[0.28em]`은 **저작된 줄바꿈과 자동 줄바꿈(wrap)을 눈으로 구분**시킨다 —
 * 줄간격만으로는 둘이 똑같이 보여 호흡이 뭉갠다. 그래서 줄간격은 1.55로 좁히고(리듬은
 * 줄바꿈이 만든다) 저작 줄 사이에만 여백을 준다.
 */
export function BookProse({ content, className }: { content: string; className?: string }) {
  return (
    <p className={className}>
      {proseLines(content).map((line, i) => (
        <span key={i} className={cn("block", i > 0 && "mt-[0.28em]")}>
          {proseSegments(line).map((seg, j) =>
            seg.dialogue
              ? <span key={j} className="text-book-dialogue italic">{seg.text}</span>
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
}>(({ page, isLocked, portraitUrl, characterName, justArrived, pieces, theme, onRetry }, ref) => {
  const leafRef = useFlipIsolation<HTMLDivElement>();
  return (
  <div ref={ref} className="book-page h-full">
    <div ref={leafRef} className={`${PAGE_SHELL_LEFT} flex items-center justify-center overflow-hidden`}>
      <div className="absolute left-0 top-0 bottom-0 w-2.5 z-10 bg-gradient-to-r from-amber-200/35 to-transparent pointer-events-none" />
      <div className="w-full h-full overflow-hidden bg-gradient-to-br from-lilac/12 via-sky/10 to-mint/12 flex items-center justify-center">
        {isLocked ? (
          portraitUrl ? (
            <div className="relative w-full h-full">
              <img
                src={portraitUrl}
                alt={characterName ? `${characterName} 초상` : "주인공 초상"}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-background/85 to-transparent pointer-events-none" aria-hidden />
              <span className="absolute bottom-3 left-1/2 -translate-x-1/2 text-xs font-semibold text-foreground bg-card/85 border border-border/60 rounded-full px-3 py-1 shadow-sm break-keep whitespace-nowrap">
                {characterName?.trim() || "주인공"}
              </span>
            </div>
          ) : (
          <div className="flex flex-col items-center justify-center gap-2.5 text-muted-foreground/70 px-4 text-center">
            <div className="w-14 h-14 rounded-full bg-white/80 shadow-md grid place-items-center">
              <Lock className="w-7 h-7" aria-hidden />
            </div>
            <p className="text-sm leading-snug break-keep">
              이 장면도 곧 예쁜 그림이 돼요
            </p>
            <p className="text-[11px] text-muted-foreground/50">
              전체 {STORYBOOK_PAGE_COUNT}장 중 {page.number}장째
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
          </div>
        ) : (
          <div className="w-full h-full p-4 sm:p-6 flex flex-col items-center justify-center gap-3 text-center">
            <IllustrationPlaceholder
              label={`${page.number}장`}
              sceneColor="mint"
              className="w-full max-w-[14rem] shrink-0"
            />
            <p className="text-sm text-muted-foreground leading-snug break-keep">
              그림이 잠깐 쉬어가고 있어요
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
                다시 그리기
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
}>(({ page, isLocked, isReadAloudHighlight, authorName, storyTitle, freeShots, onPayClick }, ref) => {
  const leafRef = useFlipIsolation<HTMLDivElement>();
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
      <div className="flex-1 min-h-0 flex items-center justify-center px-6 sm:px-9 py-6 overflow-y-auto relative">
        {isLocked ? (
          /* 결제 게이트: 왼쪽 페이지=캐릭터 초상(책 그림), 여기=안내 카드+티저+CTA.
             [MON-P0-001] 말풍선·in-world 호칭은 제거됐다 — 왼쪽 초상은 책의 삽화로 남지만
             그쪽을 향해 말을 거는 꼬리가 없으므로 "캐릭터가 결제를 권하는" 구조가 아니다. */
          <div className="w-full max-w-sm mx-auto">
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
          <BookProse
            content={page.content}
            className={cn(
              "text-[26px] leading-[1.55] text-foreground/90 text-left break-keep transition-colors duration-300",
              isReadAloudHighlight && "bg-primary/10 rounded-lg px-2 py-1",
            )}
          />
        )}
      </div>
      <div className="flex-shrink-0 text-center pb-4">
        <span className="text-[11px] sm:text-xs text-muted-foreground/55 tracking-wide">
          {page.number} / {STORYBOOK_PAGE_COUNT}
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
}>(({ page, isImageLocked, isTextLocked, isReadAloudHighlight, authorName, storyTitle, portraitUrl, characterName, freeShots, justArrived, pieces, theme, onPayClick, onRetry }, ref) => {
  const leafRef = useFlipIsolation<HTMLDivElement>();
  const bodyText = page.content.trim();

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
              {page.number} / {STORYBOOK_PAGE_COUNT}
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={ref} className="book-page h-full">
      <div ref={leafRef} className={`${PAGE_SHELL} flex flex-col h-full`}>
        <div className="w-full aspect-square shrink-0 relative overflow-hidden bg-gradient-to-br from-lilac/12 via-sky/10 to-mint/12">
          {isImageLocked ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground/70 px-4 text-center">
              <div className="w-12 h-12 rounded-full bg-white/80 shadow-md grid place-items-center">
                <Lock className="w-6 h-6" aria-hidden />
              </div>
              <p className="text-xs leading-snug break-keep">이 장면도 곧 예쁜 그림이 돼요</p>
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
            </>
          ) : (
            <div className="w-full h-full p-3 flex flex-col items-center justify-center gap-2 text-center">
              <IllustrationPlaceholder
                label={`${page.number}장`}
                sceneColor="mint"
                className="w-full max-w-[10rem] shrink-0"
              />
              <p className="text-xs text-muted-foreground break-keep">그림이 잠깐 쉬어가고 있어요</p>
              {onRetry && (
                <Button type="button" variant="outline" size="sm" onClick={onRetry} className="rounded-full h-8 text-xs">
                  <RefreshCw className="w-3 h-3 mr-1" aria-hidden />
                  다시 그리기
                </Button>
              )}
            </div>
          )}
        </div>
        <div className="flex-1 min-h-0 flex flex-col border-t border-black/[0.06]">
          {/* 짧은 본문이 판면 상단 1/3에 붙고 아래 2/3가 비던 것을 광학 중앙으로.
              `flex flex-col` + 자식 `my-auto` 조합을 쓰는 이유: items-center를 스크롤
              컨테이너에 걸면 본문이 길 때 위쪽이 잘려 스크롤로도 못 올라간다.
              auto 마진은 여유가 있을 때만 중앙 정렬하고, 넘치면 0으로 접혀 정상 스크롤된다. */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3 flex flex-col">
            <BookProse
              content={bodyText}
              className={cn(
                "my-auto text-[17px] leading-[1.55] text-foreground/90 text-left break-keep transition-colors duration-300",
                isReadAloudHighlight && "bg-primary/10 rounded-lg px-2 py-1",
              )}
            />
          </div>
          <div className="flex-shrink-0 text-center pb-2 pt-0.5">
            <span className="text-[10px] text-muted-foreground/55 tracking-wide">
              {page.number} / {STORYBOOK_PAGE_COUNT}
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
export const CoverPage = forwardRef<HTMLDivElement, { title: string; author: string; coverImageUrl?: string }>(
  ({ title, author, coverImageUrl }, ref) => {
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
                  {coverByline(author)}
                </span>
              </p>
            </div>
          </>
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
                  {coverByline(author)}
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

// Back cover — 시각 축하만 (CTA는 완성 섹션). data-density 미지정 이유는 CoverPage 주석 참조.
export const BackCover = forwardRef<HTMLDivElement, { title: string; author: string }>(
  ({ title, author }, ref) => {
  const leafRef = useFlipIsolation<HTMLDivElement>();
  return (
    <div ref={ref} className="book-page h-full font-sans">
      <div
        ref={leafRef}
        className="h-full grid place-items-center rounded-lg overflow-hidden text-center text-white relative font-sans
          bg-gradient-to-br from-primary to-peach
          shadow-[0_16px_40px_hsl(var(--primary)/.34)]"
      >
        <span
          className="absolute top-[18%] left-[22%] w-2 h-2 bg-white/70 animate-twinkle"
          style={{ clipPath: "polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)" }}
          aria-hidden
        />
        <span
          className="absolute top-[28%] right-[20%] w-1.5 h-1.5 bg-white/60 animate-twinkle [animation-delay:0.6s]"
          style={{ clipPath: "polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)" }}
          aria-hidden
        />
        <span
          className="absolute bottom-[32%] left-[30%] w-1.5 h-1.5 bg-white/50 animate-twinkle [animation-delay:1.2s]"
          style={{ clipPath: "polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)" }}
          aria-hidden
        />
        <div className="relative px-6">
          <div className="w-[72px] h-[72px] mx-auto mb-4 rounded-full bg-white/20 grid place-items-center animate-bob">
            <GameGlyph name="book" className="h-10 w-10" />
          </div>
          <p className="text-2xl font-bold mb-1.5">다 읽었어요!</p>
          <p className="text-sm font-semibold opacity-95 break-keep leading-relaxed">
            {author}의 동화책이 완성됐어요.
          </p>
          <p className="text-xs opacity-80 mt-3">{title}</p>
          {/* [AI기본법 2026-01-22 시행 · CPL-P0-005] 생성형 AI 결과물임을 사람이 인식할 수 있게 표시한다.
              종전엔 제품 어디에도 이 고지가 **0건**이었다(처리방침 본문에만 1회 언급).

              🔴 왜 뒤표지인가 — 이 컴포넌트는 미리보기(PreviewStory)와 공유 뷰어(SharedStory)가
              **함께 쓴다**. 즉 한 곳에 두면 링크를 받은 사람에게도 같이 간다. 표시 의무는
              "우리 사용자"가 아니라 **결과물을 보는 사람**에 대한 것이라 그 성질과 맞는다.
              반대로 화면 하단 UI에 붙이면 공유 경로에서 빠지기 쉽다.

              ⚠️ 문구를 아이가 읽을 수 있는 말로 쓰되 사실을 흐리지 않는다 — "AI가 그렸어요"는
              참이고, "함께 만들었어요"는 아이의 기여를 지우지 않는다. 둘 다 필요하다. */}
          <p className="text-[10px] opacity-70 mt-4 break-keep leading-relaxed">
            글과 그림은 {author}의 이야기를 바탕으로 AI가 만들었어요.
          </p>
        </div>
      </div>
    </div>
  );
  },
);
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
export const LetterPage = forwardRef<HTMLDivElement, { theme?: string; authorName: string }>(
  ({ theme, authorName }, ref) => {
    const leafRef = useFlipIsolation<HTMLDivElement>();
    const letter = authorLetter(theme, authorName);
    return (
      <div ref={ref} className="book-page h-full font-sans">
        <div ref={leafRef} className={cn(PAGE_SHELL, "flex flex-col items-center justify-center px-10 py-12 text-center")}>
          {/* peach 색 워시 — 종이 자체를 물들인다(면지 관습). 강도 근거는 헤더 주석. */}
          <div className="pointer-events-none absolute inset-0 bg-peach/25" aria-hidden />
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-peach/40 to-transparent opacity-70"
            aria-hidden
          />
          <div className="pointer-events-none absolute inset-0 storybook-pattern" aria-hidden />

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
