import { Button } from "@/components/ui/button";
import { IllustrationPlaceholder } from "@/components/ui/IllustrationPlaceholder";
import { Mascot } from "@/components/ui/Mascot";
import { ImageGenLoader } from "@/components/ImageGenLoader";
import { ArrowLeft, Edit, ChevronLeft, ChevronRight, Maximize2, Minimize2, Download, Lock, BookOpen, RefreshCw, Plus, ShoppingBag, Palette, Loader2 } from "lucide-react";
import { GameGlyph } from "@/components/GameGlyph";
import { authorLetter } from "@/lib/authorLetter";
import { cardTone } from "@/lib/cardTone";
import { DIGITAL_STORY_PRODUCT, DIGITAL_PRICE_LABEL, checkoutDisplayName, checkoutOrderName } from "@/lib/checkoutProduct";
import { CheckoutValueStack, CheckoutParentNote } from "@/components/CheckoutValueStack";
import { PostPaySurvey } from "@/components/PostPaySurvey";
import { useNavigate, useParams } from "react-router-dom";
import { useState, useEffect, useRef, useCallback, forwardRef, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { generateHelperPortrait, type HelperPortrait } from "@/lib/helperPortrait";
import { takePrefetchedPortrait, type PortraitInputs } from "@/lib/portraitPrefetch";
import HTMLFlipBook from "react-pageflip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { toEdgeCharacterPayload, worldMetaFromPreset, type StoryCreationData } from "@/lib/bookTypes";
import { useIsMobile } from "@/hooks/use-mobile";
import { FREE_PREVIEW_PAGES, STORYBOOK_PAGE_COUNT, ENABLE_PHYSICAL_GOODS } from "@/lib/storyConstants";
import { PersonaPicker } from "@/components/PersonaPicker";
import { ReadAloudPlayer } from "@/components/ReadAloudPlayer";
import type { Persona } from "@/lib/voicePersonas";
import { confirmPayment, createPaymentOrder, completeStory as dbCompleteStory } from "@/lib/storyPersistence";
import { requestPayment, validatePaymentAccountForm, validateTermsConsent } from "@/lib/payments";
import { fetchWithTimeout } from "@/lib/fetchWithTimeout";
import { downscaleDataUrl } from "@/lib/downscaleImage";
import {
  foregroundRange,
  backgroundRange,
  isTextLocked,
  toPriorPages,
  padWithLockedPlaceholders,
  mergePagesByNumber,
  authoredPagesInRange,
  canMarkCompleted,
  type PageRange,
  type SceneSpecLite,
} from "@/lib/previewAsync";
import { upgradeToEmailAccount } from "@/lib/auth";
import { recordTermsAgreement, hasAgreedToCurrentTerms } from "@/lib/legalConsent";
import { RefundNotice, TermsAgreementCheckbox } from "@/components/TermsConsent";
import { ParentalGate } from "@/components/ParentalGate";
import { useAuth } from "@/hooks/useAuth";
import { uploadStoryImage } from "@/lib/uploadStoryImage";
import { computeSquareFlipDims, computeMobileSpreadDims, DESKTOP_BOOK_SCALE } from "@/lib/flipbookDims";
import {
  computeLastFreeFlipIndex,
  computeTotalFlipPages,
  flipIndexToStoryPage,
  shouldOpenPaywallOnNext,
  storyPageToFlipIndex,
} from "@/lib/previewFlipIndex";
import type { Json } from "@/integrations/supabase/types";
import { computePreviewImageProgress } from "@/lib/previewImageProgress";
import { PaywallCtaPanel } from "@/components/PaywallGate";
import { BookCelebration } from "@/components/BookCelebration";
import { playPaperFlip } from "@/lib/paperFlipSfx";
import { pickSfxSrc, playbackRateForCue, readSfxMuted } from "@/lib/sfxCore";
import { FALLBACK_AUTHOR_NAME, coverByline } from "@/lib/paywallCopy";
import { cn } from "@/lib/utils";
import { devPopup, DEV_POPUP_SAMPLE } from "@/lib/devPopupPreview";
import { buildEdgeHeaders } from "@/lib/edgeHeaders";

const PRICE_LABEL = DIGITAL_PRICE_LABEL;

// react-pageflip 페이지는 forwardRef 필수.
// Model C 펼침(spread): 왼쪽=그림 페이지(ImagePage), 오른쪽=글 페이지(TextPage).
const PAGE_SHELL =
  "h-full relative overflow-hidden rounded-lg border border-black/[0.06] font-sans " +
  "bg-gradient-to-br from-paper via-white to-paper " +
  "shadow-[inset_0_1px_0_rgba(255,255,255,0.6),4px_0_24px_-6px_rgba(0,0,0,0.12),0_12px_32px_-8px_rgba(0,0,0,0.18)]";

const PAGE_SHELL_LEFT =
  PAGE_SHELL + " shadow-[inset_-18px_0_24px_-14px_rgba(0,0,0,0.4)]";

const PAGE_SHELL_RIGHT =
  PAGE_SHELL + " shadow-[inset_18px_0_24px_-14px_rgba(0,0,0,0.4)]";

/** 왼쪽 페이지 — 1:1 삽화가 정사각 페이지를 꽉 채움 (object-cover) */
const ImagePage = forwardRef<HTMLDivElement, {
  page: { number: number; imageUrl?: string; isGeneratingImage?: boolean };
  isLocked?: boolean;
  /** 잠금 페이지 왼쪽 = 캐릭터 초상(확정 설계 2026-07-11) — 없으면 기존 잠금 플레이스홀더 */
  portraitUrl?: string;
  characterName?: string;
  onRetry?: () => void;
}>(({ page, isLocked, portraitUrl, characterName, onRetry }, ref) => (
  <div ref={ref} className="book-page h-full">
    <div className={`${PAGE_SHELL_LEFT} flex items-center justify-center overflow-hidden`}>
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
            <ImageGenLoader />
          </div>
        ) : page.imageUrl ? (
          <img
            src={page.imageUrl}
            alt={`페이지 ${page.number} 삽화`}
            className="w-full h-full object-cover"
          />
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
));
ImagePage.displayName = "ImagePage";

/**
 * 오른쪽 페이지 — 본문 글 (전체 페이지, 큰 글씨).
 * isLocked=true(미리보기 async split, 무료범위 밖·미결제)면 글 대신 잠금 안내(결제 후크).
 */
const TextPage = forwardRef<HTMLDivElement, {
  page: { number: number; content: string };
  isLocked?: boolean;
  isReadAloudHighlight?: boolean;
  authorName?: string;
  storyTitle?: string;
  /** 결제 게이트 증거 스트립용 — 이미 생성된 무료 구간 삽화 URL */
  freeShotUrls?: string[];
  onPayClick?: () => void;
}>(({ page, isLocked, isReadAloudHighlight, authorName, storyTitle, freeShotUrls, onPayClick }, ref) => {
  const firstChar = page.content.trim().charAt(0) || "";
  const restContent = page.content.trim().slice(firstChar.length);

  return (
  <div ref={ref} className="book-page h-full">
    <div className={`${PAGE_SHELL_RIGHT} flex flex-col`}>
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
          /* 결제 게이트(확정 설계 2026-07-11): 왼쪽 페이지=캐릭터 초상, 여기=말풍선+블러 티저+CTA */
          <div className="w-full max-w-sm mx-auto">
            <PaywallCtaPanel
              authorName={authorName}
              storyTitle={storyTitle}
              freePages={FREE_PREVIEW_PAGES}
              totalPages={STORYBOOK_PAGE_COUNT}
              freeShotUrls={freeShotUrls}
              onPayClick={onPayClick}
            />
          </div>
        ) : (
          <p
            className={cn(
              "text-[26px] sm:text-[25px] leading-[1.85] text-foreground/90 text-center break-keep transition-colors duration-300",
              isReadAloudHighlight && "bg-primary/10 rounded-lg px-2 py-1",
            )}
          >
            {firstChar && <span className="drop-cap">{firstChar}</span>}
            {restContent}
          </p>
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

/** 모바일 — 위 1:1 그림 + 아래 글(스크롤). 드롭캡 없음(데스크톱 TextPage만 유지) */
const SpreadPage = forwardRef<HTMLDivElement, {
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
  freeShotUrls?: string[];
  onPayClick?: () => void;
  onRetry?: () => void;
}>(({ page, isImageLocked, isTextLocked, isReadAloudHighlight, authorName, storyTitle, portraitUrl, characterName, freeShotUrls, onPayClick, onRetry }, ref) => {
  const bodyText = page.content.trim();

  if (isTextLocked) {
    return (
      <div ref={ref} className="book-page h-full">
        <div className={`${PAGE_SHELL} flex flex-col h-full`}>
          {/* 결제 게이트(확정 설계 2026-07-11): 모바일 = 초상 아바타 + 말풍선 + 블러 티저 + CTA 한 페이지 */}
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center px-5 py-4 overflow-y-auto overscroll-contain">
            <div className="w-full max-w-sm mx-auto">
              <PaywallCtaPanel
                authorName={authorName}
                storyTitle={storyTitle}
                freePages={FREE_PREVIEW_PAGES}
                totalPages={STORYBOOK_PAGE_COUNT}
                freeShotUrls={freeShotUrls}
                onPayClick={onPayClick}
                portraitUrl={portraitUrl}
                characterName={characterName}
                showAvatar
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
      <div className={`${PAGE_SHELL} flex flex-col h-full`}>
        <div className="w-full aspect-square shrink-0 relative overflow-hidden bg-gradient-to-br from-lilac/12 via-sky/10 to-mint/12">
          {isImageLocked ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground/70 px-4 text-center">
              <div className="w-12 h-12 rounded-full bg-white/80 shadow-md grid place-items-center">
                <Lock className="w-6 h-6" aria-hidden />
              </div>
              <p className="text-xs leading-snug break-keep">이 장면도 곧 예쁜 그림이 돼요</p>
            </div>
          ) : page.isGeneratingImage ? (
            <ImageGenLoader />
          ) : page.imageUrl ? (
            <img
              src={page.imageUrl}
              alt={`페이지 ${page.number} 삽화`}
              className="w-full h-full object-cover object-center"
            />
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
            <p
              className={cn(
                "my-auto text-base leading-[1.75] text-foreground/90 text-center break-keep transition-colors duration-300",
                isReadAloudHighlight && "bg-primary/10 rounded-lg px-2 py-1",
              )}
            >
              {bodyText}
            </p>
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

/**
 * 요정 대기 화면 — 미리보기 async split에서 첫 페이지가 준비되기 전(포그라운드 생성 중) 표시.
 * ⚠️ Lottie placeholder(CSS 애니). 화려한 bespoke 요정 비주얼은 §8.3 디자인 패스에서 교체 예정.
 */
const FairyWaiting = ({ childName, phase, onRetry }: { childName?: string; phase: "foreground" | "background" | "error"; onRetry?: () => void }) => {
  const who = childName?.trim() ? childName.trim() : "우리 아이";
  if (phase === "error") {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
        {/* 생성 실패 = 고객이 가장 실망하는 순간이라 브랜드가 가장 필요한 자리.
            OS마다 다르게 렌더되는 😢(48px) 대신 토큰 글리프로 (DESIGN.md §9 이모지 전면 금지). */}
        <GameGlyph name="sparkle" className="h-12 w-12 opacity-50 saturate-0" />
        <p className="text-base font-semibold text-foreground">동화책을 만들지 못했어요</p>
        <p className="text-sm text-muted-foreground">잠시 후 다시 시도해주세요.</p>
        {/* 복구 버튼 — 없으면 이 화면이 막다른 골목(수동 새로고침만이 탈출구인데 부모는 모른다. 감사 P0-2①) */}
        {onRetry && (
          <Button size="sm" variant="outline" className="mt-1" onClick={onRetry}>
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" aria-hidden />
            다시 만들기
          </Button>
        )}
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-24 text-center" aria-live="polite" role="status">
      <Mascot size={56} tone="companion" />
      <div className="h-2 w-48 overflow-hidden rounded-full bg-muted/50">
        <div className="h-full w-full bg-gradient-to-r from-primary via-peach to-primary bg-[length:200%_100%] animate-shim" />
      </div>
      <p className="text-base font-semibold text-foreground break-keep animate-twinkle">
        요정이 {who}의 동화책을 쓰고 있어요…
      </p>
      <p className="text-sm text-muted-foreground break-keep">
        {phase === "foreground" ? "첫 장면을 그리는 중이에요" : "나머지 이야기도 이어서 만들고 있어요"}
      </p>
    </div>
  );
};

function pickPortraitDataUrlFromPayload(payload: Record<string, unknown> | null | undefined): string | undefined {
  if (!payload) return undefined;
  const vb = payload.visualAnchorBible as { visualAnchor?: { selectedImageUrl?: string } } | undefined;
  const u = vb?.visualAnchor?.selectedImageUrl;
  if (typeof u === "string" && u.startsWith("data:")) return u;
  const cc = payload.customCharacter as { avatarImageUrl?: string } | undefined;
  const av = cc?.avatarImageUrl;
  if (typeof av === "string" && av.startsWith("data:")) return av;
  return undefined;
}

function pickPortraitUrlFromPayload(payload: Record<string, unknown> | null | undefined): string | undefined {
  if (!payload) return undefined;
  const cc = payload.customCharacter as { avatarImageUrl?: string } | undefined;
  const av = cc?.avatarImageUrl;
  if (typeof av === "string" && !av.startsWith("data:") && av.length > 0) return av;
  const vb = payload.visualAnchorBible as { visualAnchor?: { selectedImageUrl?: string } } | undefined;
  const u = vb?.visualAnchor?.selectedImageUrl;
  if (typeof u === "string" && !u.startsWith("data:") && u.length > 0) return u;
  return undefined;
}

function stripDataUrlFromVisualBibleClone(vb: unknown): unknown {
  if (!vb || typeof vb !== "object") return vb;
  const b = vb as Record<string, unknown>;
  const va = b.visualAnchor as Record<string, unknown> | undefined;
  if (!va || typeof va !== "object") return vb;
  const u = va.selectedImageUrl;
  if (typeof u === "string" && u.startsWith("data:")) {
    return {
      ...b,
      visualAnchor: { ...va, selectedImageUrl: "" },
    };
  }
  return vb;
}

function hasVisualAnchorDescription(v: unknown): boolean {
  return !!(
    v &&
    typeof v === "object" &&
    typeof (v as { visualAnchor?: { description?: string } }).visualAnchor?.description === "string" &&
    String((v as { visualAnchor?: { description?: string } }).visualAnchor?.description).trim().length > 0
  );
}

function resolveAuthorName(
  storedCharacter: { authorName?: string } | null,
  storyData: { customCharacter?: { authorName?: string } } | null,
): string {
  const fromCustom = storyData?.customCharacter?.authorName?.trim();
  const fromStored = storedCharacter?.authorName?.trim();
  return fromCustom || fromStored || FALLBACK_AUTHOR_NAME;
}

function pickPreviewCoverUrl(storyData: { messages?: Array<{ previewImageUrl?: string }> } | null): string | undefined {
  const fromMsg = storyData?.messages?.find((m) => typeof m.previewImageUrl === "string" && m.previewImageUrl.length > 10);
  return fromMsg?.previewImageUrl;
}

// Cover page — Q3 미리보기 삽화(있으면) + 기존 따뜻한 표지 톤
// 표지를 본문과 동일한 soft 페이지-컬로 넘기려면 data-density 제거만으론 부족하다(그건 no-op):
// react-pageflip은 showCover=true일 때 createSpread에서 pages[0]·마지막 낱장을 hard로 강제 덮어쓴다.
// → showCover={false} + 데스크톱 앞/뒤 BlankPage(짝 맞춤)로 표지·뒤표지가 hard 낱장이 안 되게 한다.
// (넘김 트리거 자체는 disableFlipByClick={false}가 보장 — 그 prop 주석 참조.)
const CoverPage = forwardRef<HTMLDivElement, { title: string; author: string; coverImageUrl?: string }>(
  ({ title, author, coverImageUrl }, ref) => (
    <div ref={ref} className="book-page h-full font-sans">
      <div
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
              <p className="text-sm text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.5)]">{coverByline(author)}</p>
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
              <p className="text-sm text-muted-foreground">{coverByline(author)}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  ),
);
CoverPage.displayName = "CoverPage";

// Back cover — 시각 축하만 (CTA는 완성 섹션). data-density 미지정 이유는 CoverPage 주석 참조.
const BackCover = forwardRef<HTMLDivElement, { title: string; author: string }>(
  ({ title, author }, ref) => (
    <div ref={ref} className="book-page h-full font-sans">
      <div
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
        </div>
      </div>
    </div>
  ),
);
BackCover.displayName = "BackCover";

// 데스크톱 전용 엔드페이퍼(빈 페이지). showCover={false}에서 표지·뒤표지가 "낱장"으로 남으면
// 라이브러리가 createSpread에서 hard로 강제하므로, 앞뒤로 BlankPage를 짝지어 soft를 보장한다.
// 모바일(세로 단일페이지)은 총 페이지가 짝수라 블랭크 없이도 soft — 그래서 렌더하지 않는다.
// props 타입에 인덱스 시그니처가 있으면(Record<string, never>) JSX의 key가 그 시그니처에
// 걸려 타입에러(TS2322) — 인덱스 시그니처 없는 빈 객체(Record<never, never>)로 둔다.
const BlankPage = forwardRef<HTMLDivElement, Record<never, never>>((_props, ref) => (
  <div ref={ref} className="book-page h-full font-sans" aria-hidden>
    <div className={PAGE_SHELL} />
  </div>
));
BlankPage.displayName = "BlankPage";

/**
 * 앞 면지(endpaper) — 리틀테일이 어린 작가에게 보내는 편지.
 * 데스크탑에서 책을 펼치면 좌측 절반이 순백이라 "로딩 실패"로 읽혔다(감사 P·1).
 * 실제 하드커버 책의 면지 자리이고, 하필 결제를 결정하는 화면이라 가장 비싼 공백이었다.
 * 테마 톤은 cardTone과 같은 매핑을 따른다 — 새 색 발명 없이 이미 있는 테마 정체성을 편지지로 확장.
 * 모바일(mobileSpread)에서는 렌더하지 않는다 — 단면 뷰라 읽기를 방해한다.
 */
const LetterPage = forwardRef<HTMLDivElement, { theme?: string; authorName: string }>(
  ({ theme, authorName }, ref) => {
    const letter = authorLetter(theme, authorName);
    const tone = cardTone(theme);
    return (
      <div ref={ref} className="book-page h-full font-sans">
        <div className={cn(PAGE_SHELL, "flex flex-col items-center justify-center px-10 py-12 text-center")}>
          {/* 테마 색 워시 — 종이 자체를 물들인다(면지 관습).
              ⚠️ tone.tile(15%)은 선택카드의 **흰 칩 위**를 전제한 값이라 종이 위에선 안 보였다(실측).
              면지는 지면 전체가 색지여야 테마가 읽히므로 band(25%)를 쓰고, 위아래로 짙게 깔아 깊이를 준다. */}
          <div className={cn("pointer-events-none absolute inset-0", tone.band)} aria-hidden />
          <div
            className={cn("pointer-events-none absolute inset-0 bg-gradient-to-b to-transparent opacity-70", tone.wash)}
            aria-hidden
          />
          <div className="pointer-events-none absolute inset-0 storybook-pattern" aria-hidden />

          <div className="relative flex w-full max-w-[17rem] flex-col items-center gap-5">
            <div className="h-px w-14 bg-gold/70" aria-hidden />
            <p className="text-[15px] font-bold text-ink break-keep">{letter.greeting}</p>
            <p className="text-[13.5px] leading-[1.9] text-ink/85 break-keep">{letter.body}</p>
            <p className="text-[13px] leading-[1.8] text-ink/70 break-keep">{letter.closing}</p>
            <div className="h-px w-14 bg-gold/70" aria-hidden />
            <p className="text-[12px] tracking-[0.12em] text-ink/60">{letter.signature}</p>
          </div>
        </div>
      </div>
    );
  },
);
LetterPage.displayName = "LetterPage";

const IMAGE_GEN_CONCURRENCY = 5; // 페이지 이미지 병렬 생성 수 (Gemini rate limit 안에서 속도↑)
/** 첫 시도 실패 후 최대 재시도 횟수(총 시도 = 1 + 이 값). Gemini 503 과부하 대비 여유 */
const IMAGE_GEN_MAX_RETRIES = 3;
/** 재시도 지수 백오프 기준(ms): 800 → 1600 → 3200. 일시 과부하 회복 시간 확보 */
const IMAGE_RETRY_DELAY_MS = 800;
/**
 * 해금 축하 컨페티 지속(ms) — **BookCelebration의 실제 최대 종료 시각 이상**이어야 한다.
 *
 * ⚠️ `.animate-confetti-fall` 클래스의 선언값(2.4s)을 근거로 삼으면 틀린다. BookCelebration은
 * 파티클마다 인라인 style로 delay·duration을 덮어쓰고(인라인이 항상 우선), 그 최댓값은
 * delay 0.63s(`(i%10)*0.07`) + duration 3.05s(`2+(i%4)*0.35`) = **3.68s**다.
 * 이보다 짧게 끄면 `i%4===3`인 파티클(28개 중 7개=25%)이 매번 낙하 중에 언마운트돼
 * 뚝 끊기는 팝 아티팩트가 된다. 여유 120ms를 더해 3800으로 둔다.
 * (비차단 오버레이라 이 시간이 사용자를 붙잡지는 않는다.)
 */
const UNLOCK_CELEBRATION_MS = 3800;

/**
 * 해금 차임 — 결제 완료 순간 1회. 챗의 `scene-complete`(장면 완성음)를 재사용한다.
 * 새 에셋 없이도 의미 계열이 맞고("완성됐다"), 아이 귀엔 이미 학습된 소리다.
 * ⚠️ useSfx 훅을 쓰지 않는다 — 이 페이지는 챗 헤더 같은 뮤트 토글 UI가 없어 훅의
 * muted state가 필요 없고, 훅을 들이면 상태 하나가 더 는다. 뮤트 판정은 **같은 키**를
 * 직접 읽어 챗에서 끈 소리가 여기서 되살아나지 않게 한다(감사 P1 B-1과 같은 사고 방지).
 * 실패는 무음 통과.
 */
function playUnlockChime(): void {
  if (readSfxMuted(localStorage)) return;
  try {
    const audio = new Audio(pickSfxSrc("scene-complete"));
    audio.volume = 0.55;
    audio.playbackRate = playbackRateForCue("scene-complete");
    void audio.play().catch(() => {});
  } catch {
    /* 무음 통과 */
  }
}

type StoryPageRow = {
  number: number;
  content: string;
  imagePrompt?: string;
  imageUrl?: string;
  isGeneratingImage?: boolean;
};

const PreviewStory = () => {
  const navigate = useNavigate();
  const { id: routeStoryId } = useParams();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  // react-pageflip has incomplete type definitions — minimal interface for the methods we use
  const flipBookRef = useRef<{ pageFlip: () => { flipPrev: () => void; flipNext: () => void; turnToPage: (page: number) => void; getCurrentPageIndex: () => number } } | null>(null);
  const isMountedRef = useRef(true);
  const imageRequestControllersRef = useRef<AbortController[]>([]);

  const [currentPage, setCurrentPage] = useState(0);
  /** 읽기 몰입 — 모바일(세로·가로)에서 하단 컨트롤을 접어 책을 키운다 (2026-07-18 사용자 요청) */
  const [controlsHidden, setControlsHidden] = useState(false);
  // 읽어주기: 페르소나(연속재생·페이지 인덱스는 ReadAloudPlayer가 내부 관리, onPageChange로 책장 넘김)
  const [persona, setPersona] = useState<Persona>("grandma");
  const [readAloudPlaying, setReadAloudPlaying] = useState(false);
  const [readAloudPageNumber, setReadAloudPageNumber] = useState<number | null>(null);
  // dev 전용 `?_popup=edit|pay-account|pay-checkout` — 실제 팝업을 그대로 연다(devPopupPreview.ts).
  // 제목·작가는 팝업 안에 그대로 찍히므로, 빈 문자열이면 줄바꿈·잘림을 검수할 수 없어 샘플을 넣는다.
  const devPopupKey = devPopup();
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(devPopupKey === "edit");
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [storyTitle, setStoryTitle] = useState(devPopupKey ? DEV_POPUP_SAMPLE.storyTitle : "");
  const [authorName, setAuthorName] = useState(
    devPopupKey ? DEV_POPUP_SAMPLE.authorName : FALLBACK_AUTHOR_NAME,
  );
  const [coverImageUrl, setCoverImageUrl] = useState<string | undefined>();
  const [storyPages, setStoryPages] = useState<StoryPageRow[]>([]);
  /** 삽화 배치 생성 진행 (병렬 풀 + 재시도) */
  const [imageGenStats, setImageGenStats] = useState<{
    status: "idle" | "running" | "done";
    total: number;
    succeeded: number;
    failed: number;
  }>({ status: "idle", total: 0, succeeded: 0, failed: 0 });
  const [characterName, setCharacterName] = useState("");
  /** 결제 게이트용 캐릭터 초상(표시 전용) — resolvePaywallPortrait가 채움 */
  const [paywallPortraitUrl, setPaywallPortraitUrl] = useState<string | undefined>();
  const [storyData, setStoryData] = useState<StoryCreationData | null>(null);
  /** 이미지 요청 시점에 React state(storyData)가 아직 비어 있을 수 있어, 파싱 직후 동기로 채움 */
  const storyPayloadRef = useRef<StoryCreationData | null>(null);
  /** [Track2 1b·증분2] 사이드(helper·helpee) 초상 — mount에 1회 병렬 시작, 등장 페이지만 await. 실패=null(현행 폴백). */
  const helperPortraitRef = useRef<Promise<HelperPortrait | null> | null>(null);
  const helperNameRef = useRef<string | null>(null);
  const helpeePortraitRef = useRef<Promise<HelperPortrait | null> | null>(null);
  const helpeeNameRef = useRef<string | null>(null);
  /** [SceneSpec] 페이지별 구조화 장면 — authored 경로에서 채움. 등장판정·요청 body의 단일 소스. */
  const sceneSpecsRef = useRef<Map<number, SceneSpecLite>>(new Map());
  const startHelperPortrait = (payload: StoryCreationData | null) => {
    if (helperPortraitRef.current || helpeePortraitRef.current) return; // 1회만
    const anchor = payload?.visualAnchorBible as { visualAnchor?: { artStyle?: string } } | undefined;
    const artStyle = anchor?.visualAnchor?.artStyle;
    // [주인공 세계관] helper·helpee가 공유한다 — customCharacter가 실제 type/characterType을 갖는
    // 필드다(character는 BuiltInCharacter라 이 필드가 없음).
    const custom = payload?.customCharacter;
    const worldType = custom?.characterType ?? (custom?.type ? worldMetaFromPreset(custom.type).characterType : undefined);
    // [helper 세계관 2026-07-18] 주인공 종 — kin 조력자를 "주인공과 같은 X"로 그리는 데 쓴다.
    const heroSpeciesKo = custom?.speciesKo ?? (custom?.type ? worldMetaFromPreset(custom.type).speciesKo : undefined);
    const helper = payload?.factPack?.keyCharacters?.find((c) => c.role === "helper");
    if (helper?.name) {
      helperNameRef.current = helper.name;
      // 사람 호칭 조력자(엄마·선생님)가 동물 세계에서 사람으로 그려지던 결함 차단 — humanForm 없으면 문구 무변경.
      // [초상 선생성 2026-07-20] 채팅 중(Q8) 미리 그려둔 게 있고 **입력이 정확히 일치**하면 재사용한다.
      //   없거나 어긋나면 여기서 직접 생성 = 현행 동작. 설계 §4-A.
      const helperInputs: PortraitInputs = {
        name: helper.name, trait: helper.trait ?? "", artStyle,
        world: worldType, heroSpeciesKo, humanForm: helper.humanForm,
      };
      helperPortraitRef.current =
        takePrefetchedPortrait<HelperPortrait>("helper", helperInputs)
        ?? generateHelperPortrait(helper.name, helper.trait ?? "", artStyle, {
          world: worldType, heroSpeciesKo, humanForm: helper.humanForm,
        });
    }
    const helpee = payload?.factPack?.keyCharacters?.find((c) => c.role === "helpee");
    if (helpee?.name) {
      // [traitByWorld] 주인공 세계관(동물/사람)에 맞는 정체 선택 — 없으면 기존 trait 폴백.
      const world: "human" | "animal" = worldType === "human" ? "human" : "animal";
      const helpeeTrait = helpee.traitByWorld?.[world] ?? helpee.trait ?? "";
      helpeeNameRef.current = helpee.name;
      // [초상 선생성] helpee는 world 컨텍스트를 넘기지 않는다 — StoryStudio 선생성도 동일해야 재사용된다.
      const helpeeInputs: PortraitInputs = { name: helpee.name, trait: helpeeTrait, artStyle };
      helpeePortraitRef.current =
        takePrefetchedPortrait<HelperPortrait>("helpee", helpeeInputs)
        ?? generateHelperPortrait(helpee.name, helpeeTrait, artStyle);
    }
  };
  /** 최신 storyPages 스냅샷 — async 결제 핸들러가 stale closure 대신 최신 imageUrl을 읽도록 */
  const storyPagesRef = useRef<StoryPageRow[]>([]);
  /** 이미지 생성 single-flight 가드 — 마운트 무료생성 vs 결제후 전체생성 동시실행(중복·진행률오염) 방지 */
  const genInFlightRef = useRef(false);
  const genPendingRef = useRef(false);
  /** Phase 3C: 영속화한 페이지 번호 (중복 업로드 방지) + 직렬화 가드 */
  const persistedRef = useRef<Set<number>>(new Set());
  const persistingRef = useRef(false);
  /** 실패 페이지 지연 재시도 횟수 제한 (일시 과부하 회복용, 무한루프 방지) */
  const retryPassRef = useRef(0);
  /** 미리보기 async split: 텍스트 생성 단계 표시(요정 대기 애니). flag OFF면 항상 'idle'. */
  const [previewTextGen, setPreviewTextGen] = useState<"idle" | "foreground" | "background" | "done" | "error">("idle");
  /** async 텍스트 생성 single-flight 가드 (StrictMode 이중 마운트·재실행 방지) */
  const textGenStartedRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      imageRequestControllersRef.current.forEach((controller) => controller.abort());
      imageRequestControllersRef.current = [];
    };
  }, []);

  useEffect(() => {
    storyPagesRef.current = storyPages;
  }, [storyPages]);

  /** 결제 게이트 초상 소스 확정 — https URL이면 그대로, data URL이면 표시용 320px 축소
      (HTMLFlipBook이 잠금 18페이지를 전부 DOM에 상주시키므로 원본 data URL 중복 렌더 방지) */
  const resolvePaywallPortrait = useCallback((payload: StoryCreationData | null | undefined) => {
    const p = payload as unknown as Record<string, unknown> | null | undefined;
    const httpsUrl = pickPortraitUrlFromPayload(p);
    if (httpsUrl) {
      // 만료·삭제된 URL이 게이트에 깨진 이미지로 노출되지 않도록 프리로드 성공 시에만 채택
      const probe = new Image();
      probe.onload = () => {
        if (isMountedRef.current) setPaywallPortraitUrl(httpsUrl);
      };
      probe.src = httpsUrl;
      return;
    }
    const dataUrl = pickPortraitDataUrlFromPayload(p);
    if (!dataUrl) return;
    void downscaleDataUrl(dataUrl, { maxDim: 320, quality: 0.8 }).then((u) => {
      if (isMountedRef.current) setPaywallPortraitUrl(u);
    });
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);

    // Phase 3C: 책장에서 /preview/:id로 들어오면 DB에서 저장된 책 로드 (저장된 URL이라 재생성 0).
    if (routeStoryId && routeStoryId !== 'current') {
      supabase.from('stories').select('*').eq('id', routeStoryId).maybeSingle().then(({ data, error }) => {
        /* 일시 오류는 내쫓지 않는다 — not-found(진짜 삭제)만 리다이렉트 */
        if (error) {
          // 트랜지언트 쿼리 오류(네트워크 지연, RLS/세션 경쟁): 사용자를 도서관으로 내쫓지 않고 피드백만
          toast({ title: "잠시 후 다시 시도해주세요", description: "동화책을 불러오지 못했어요", variant: "destructive" });
          return;
        }
        if (!data) {
          // [2026-07-08 감사 수정] 삭제/잘못된 id로 재방문 시 아무 것도 세팅 안 하면 storyTitle이 빈 문자열로
          // 남아 표지 제목이 비어 도달한다(점검③ 판정기준 3) — 책장으로 안내 + 빈 제목 방지.
          toast({ title: "동화책을 찾을 수 없습니다", description: "삭제되었거나 잘못된 링크예요.", variant: "destructive" });
          navigate("/my-library");
          return;
        }
        const dbPages = ((data.pages as unknown) as Array<{ pageNumber: number; content: string; imagePrompt?: string | null; imageUrl?: string | null }> | null) || [];
        setStoryTitle((data.final_title as string | null) || (data.title as string | null) || '나만의 동화책');
        if (typeof data.cover_image_url === "string" && data.cover_image_url.length > 10) {
          setCoverImageUrl(data.cover_image_url);
        }
        // 표지 바이라인 복원 — 이 분기에 setAuthorName이 없어 재열람 시 "어린 작가"로 떨어졌다.
        // ⚠️ authorName은 **UI 전용**이다. 바로 아래 storyPayloadRef(=Edge 페이로드)에서는
        //    반드시 빼둔다 — self-heal 재생성이 아이 실명을 프롬프트로 보내면 안 된다.
        const dbCharacter = (data.character_data ?? {}) as Record<string, unknown>;
        const dbAuthorName = typeof dbCharacter.authorName === "string" ? dbCharacter.authorName.trim() : "";
        if (dbAuthorName) setAuthorName(dbAuthorName);
        const { authorName: _omitAuthorName, ...characterForEdge } = dbCharacter;

        // self-heal용 앵커 복원 (DB의 character_data + story_bible) — 누락 페이지 재생성 시 같은 캐릭터로
        storyPayloadRef.current = {
          character: characterForEdge,
          theme: data.theme,
          language: data.language,
          storyBible: data.story_bible,
          visualAnchorBible: data.story_bible,
        } as unknown as StoryCreationData;
        resolvePaywallPortrait(storyPayloadRef.current);
        // 재열람 게이트 초상 캡션·alt 개인화 (character_data.name — toEdgeCharacterPayload가 저장)
        const dbCharacterName = (data.character_data as { name?: string } | null)?.name;
        if (typeof dbCharacterName === "string" && dbCharacterName.trim()) {
          setCharacterName(dbCharacterName.trim());
        }
        const loaded = dbPages.map((p) => ({
          number: p.pageNumber,
          content: p.content,
          imagePrompt: p.imagePrompt || undefined,
          imageUrl: p.imageUrl || undefined,
          isGeneratingImage: false,
        }));
        setStoryPages(loaded);
        // ③ 결제상태 정합(one-way door): 재열람 잠금해제는 flag 무관하게 payment_status='paid' 단일 기준으로 판정한다.
        // status='completed'는 결제 여부를 의미하지 않음(flag OFF 레거시 경로는 결제 전에 완성표시가 먼저 찍힘) —
        // status로 잠금해제하면 미결제 유저에게 완성책이 노출된다. payment_status 기록은 payment-success 경로(setPaid) 책임.
        setHasPaidDigital((data.payment_status as string) === 'paid'); /* [2026-07-08 결말노출 수정] 재열람도 결제 상태로만 판정 — 플래그 무관 */
        // self-heal로 재생성한 페이지를 이 책 row에 영속화하도록 dbStoryId를 현재 책 id로 (stale 방지)
        sessionStorage.setItem('dbStoryId', routeStoryId);
        // self-heal: 일시 실패로 imageUrl 없는데 prompt 있는 페이지만 재생성 (완성 페이지는 URL 로드, 재생성 X)
        const missing = loaded.filter((p) => p.imagePrompt && !p.imageUrl);
        if (missing.length > 0) generateAllImages(missing);
      });
      return;
    }

    const storedStorybook = sessionStorage.getItem('generatedStorybook');
    const storedCharacter = sessionStorage.getItem('selectedCharacter');
    const storedStoryData = sessionStorage.getItem('storyCreationData');
    const storedCover = sessionStorage.getItem('previewCoverImageUrl');

    let parsedStoryData: StoryCreationData | null = null;
    let parsedCharacter: { name?: string; authorName?: string } | null = null;

    if (storedStoryData) {
      try {
        parsedStoryData = JSON.parse(storedStoryData);
        storyPayloadRef.current = parsedStoryData;
        setStoryData(parsedStoryData);
        startHelperPortrait(parsedStoryData);
        resolvePaywallPortrait(parsedStoryData);
      } catch (error) {
        console.error("Error loading story data:", error);
      }
    }

    if (storedCharacter) {
      try {
        parsedCharacter = JSON.parse(storedCharacter);
        setCharacterName(parsedCharacter?.name || "");
      } catch (error) {
        console.error("Error loading character:", error);
      }
    }

    setAuthorName(resolveAuthorName(parsedCharacter, parsedStoryData));

    const coverFromSession =
      (typeof storedCover === "string" && storedCover.length > 10 ? storedCover : undefined) ??
      pickPreviewCoverUrl(parsedStoryData as { messages?: Array<{ previewImageUrl?: string }> } | null);
    if (coverFromSession) setCoverImageUrl(coverFromSession);
    
    // [진단 2026-07-14] 1,2페이지 이미지 자동생성 미작동 리포트 — 어느 분기가 타는지부터 확인
    console.info("[preview-img-diag] mount branch check", {
      hasStoredStorybook: !!storedStorybook,
      hasStoryGenRequestBase: !!sessionStorage.getItem("storyGenRequestBase"),
      dbStoryId: sessionStorage.getItem("dbStoryId"),
    });
    // 신규 생성: StoryStudio가 미리 생성한 책(generatedStorybook)이 없고 생성 바디
    // (storyGenRequestBase)만 넘긴 경우 → 여기서 첫N장 포그라운드 + 나머지 백그라운드 생성.
    // (storedStorybook이 있는 경우 = 완성 후 재열람 → 아래 블록에서 로드만.)
    if (!storedStorybook && sessionStorage.getItem("storyGenRequestBase")) {
      if (!textGenStartedRef.current) {
        textGenStartedRef.current = true;
        void generateTextPagesAsync();
      }
      return;
    }

    if (storedStorybook) {
      try {
        const storybook = JSON.parse(storedStorybook);
        setStoryTitle(storybook.title || "나만의 동화책");
        const pages = storybook.pages.map((page: { pageNumber: number; content: string; imagePrompt?: string }) => ({
          number: page.pageNumber,
          content: page.content,
          imagePrompt: page.imagePrompt,
          imageUrl: undefined,
          isGeneratingImage: false
        }));
        setStoryPages(pages);
        // Model C (Phase 3A): 무료 미리보기 구간(표지 + FREE_PREVIEW_PAGES장)만 즉시 생성. 나머지는 결제 후.
        const hasPaidNow = sessionStorage.getItem("hasPaid") === "true";
        const initialTargets = hasPaidNow ? pages : pages.slice(0, FREE_PREVIEW_PAGES);
        generateAllImages(initialTargets);
      } catch (error) {
        console.error("Error loading storybook:", error);
        setStoryTitle("용의 비밀 정원");
        setStoryPages(Array.from({ length: 20 }, (_, i) => ({
          number: i + 1,
          content: "옛날 옛적에, 아주 먼 마법의 땅에 작은 용이 살고 있었습니다. 이 용은 특별한 비밀을 간직한 정원을 지키고 있었어요.",
        })));
      }
    } else {
      toast({
        title: "동화책을 불러올 수 없습니다",
        description: "스토리 스튜디오에서 먼저 이야기를 완성해주세요.",
        variant: "destructive",
      });
      setStoryTitle("용의 비밀 정원");
      setStoryPages(Array.from({ length: 20 }, (_, i) => ({
        number: i + 1,
        content: "옛날 옛적에, 아주 먼 마법의 땅에 작은 용이 살고 있었습니다. 이 용은 특별한 비밀을 간직한 정원을 지키고 있었어요.",
      })));
    }
  }, [toast]);

  /**
   * 결제 게이트 증거 스트립 — 무료 구간에서 **생성이 끝난** 삽화만.
   * 생성 중(isGeneratingImage)·실패분은 제외한다. 게이트는 없는 걸 그리지 않는다.
   */
  const freeShotUrls = useMemo(
    () =>
      storyPages
        .filter((p) => p.number <= FREE_PREVIEW_PAGES && !!p.imageUrl)
        .map((p) => p.imageUrl as string),
    [storyPages],
  );

  /** 단일 API 호출 — 성공 시 imageUrl, 실패 시 throw (재시도는 호출 측) */
  const fetchPageImageOnce = useCallback(async (pageNumber: number, imagePrompt: string): Promise<string> => {
    const payload = storyPayloadRef.current ?? storyData;
    const bookSetting = payload?.factPack?.keyLocations?.[0];
    const anchor = payload?.visualAnchorBible;
    const summaryBible = payload?.storyBible;
    const rawImageBible = hasVisualAnchorDescription(anchor)
      ? anchor
      : hasVisualAnchorDescription(summaryBible)
        ? summaryBible
        : anchor ?? summaryBible;
    const imageStoryBible = rawImageBible != null
      ? stripDataUrlFromVisualBibleClone(rawImageBible)
      : undefined;
    const rawReferenceImageDataUrl = pickPortraitDataUrlFromPayload(payload);
    const referenceImageDataUrl = rawReferenceImageDataUrl
      ? await downscaleDataUrl(rawReferenceImageDataUrl)
      : rawReferenceImageDataUrl;
    const referenceImageUrl = pickPortraitUrlFromPayload(payload);

    // [SceneSpec] cast가 있으면 등장판정 단일 소스, 없으면 현행(이름 포함 OR pages 힌트) 폴백
    const spec = sceneSpecsRef.current.get(pageNumber);
    const castRefs = spec?.cast?.map((c) => c.ref) ?? null;
    // [Track2 1b·증분2] 사이드 등장 페이지만 참조·앵커 전달 (판정 = sceneDescription 이름 포함)
    const helperName = helperNameRef.current;
    const pageNeedsHelper = castRefs
      ? castRefs.includes("helper")
      : !!helperName && imagePrompt.includes(helperName);
    const helper = pageNeedsHelper && helperPortraitRef.current
      ? await helperPortraitRef.current.catch(() => null)
      : null;
    const helpeeName = helpeeNameRef.current;
    // [Step7② 2026-07-18] pages 힌트 폴백 제거 — **저작 경로엔 cast가 항상 있어 죽은 가지**였다
    //   (companionSceneSpec.test.ts 전수 가드가 6테마×시드×A/B 전 조합 sceneSpec 방출을 고정).
    //   폴백이 실제로 도는 곳은 LLM 생성 책뿐인데, 그 경로는 appearancePages를 만들지 않아
    //   (summary.ts 스키마에 없음) 이 항은 항상 false였다. 이름 포함 판정만 남긴다.
    const pageNeedsHelpee = castRefs
      ? castRefs.includes("helpee")
      : !!helpeeName && imagePrompt.includes(helpeeName);
    const helpee = pageNeedsHelpee && helpeePortraitRef.current
      ? await helpeePortraitRef.current.catch(() => null)
      : null;

    const controller = new AbortController();
    imageRequestControllersRef.current.push(controller);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-images`,
        {
          method: "POST",
          signal: controller.signal,
          // [보안 P1-1] 세션 JWT — 서버가 호출자를 식별해야 유료 페이지 소유권을 검증할 수 있다.
          headers: await buildEdgeHeaders(),
          body: JSON.stringify({
            type: "page",
            pageNumber,
            // 서버측 결제 게이트용 — 유료 페이지(3~)는 storyId로 paid 확인(재열람 self-heal 경로도 동일 dbStoryId).
            storyId: sessionStorage.getItem("dbStoryId") ?? undefined,
            pageSceneDescription: imagePrompt,
            character:
              toEdgeCharacterPayload(
                payload?.character,
                payload?.customCharacter,
              ) ?? payload?.character ?? undefined,
            theme: typeof payload?.theme === "string" ? payload.theme : "adventure",
            ...(typeof bookSetting === "string" && bookSetting ? { setting: bookSetting } : {}),
            ...(helper && helperName
              ? {
                  helperAnchor: { name: helperName, appearance: helper.appearance },
                  ...(helper.url.startsWith("data:")
                    ? { helperReferenceImageDataUrl: helper.url }
                    : { helperReferenceImageUrl: helper.url }),
                }
              : {}),
            ...(helpee && helpeeName
              ? {
                  helpeeAnchor: { name: helpeeName, appearance: helpee.appearance },
                  ...(helpee.url.startsWith("data:")
                    ? { helpeeReferenceImageDataUrl: helpee.url }
                    : { helpeeReferenceImageUrl: helpee.url }),
                }
              : {}),
            storyBible: imageStoryBible || undefined,
            visualAnchorBible: imageStoryBible || undefined,
            referenceImageDataUrl,
            referenceImageUrl,
            ...(spec ? { sceneSpec: spec } : {}),
          }),
        },
      );
      if (!response.ok) {
        let detail = "";
        try {
          const errBody = await response.json();
          detail = typeof errBody?.error === "string" ? errBody.error : "";
        } catch {
          /* ignore */
        }
        throw new Error(detail || `HTTP ${response.status}`);
      }

      const data = await response.json();
      const url = data?.imageUrl;
      if (typeof url !== "string" || url.length < 4) {
        throw new Error("이미지 URL이 올바르지 않아요");
      }
      return url;
    } finally {
      imageRequestControllersRef.current = imageRequestControllersRef.current.filter((c) => c !== controller);
    }
  }, [storyData]);

  // 단일 페이지 수동 재시도 — 일시적 생성 실패(Gemini 503 등)를 부모가 직접 회수 → 놓칠 결제 방지
  const retryPageImage = useCallback(async (pageNumber: number, imagePrompt?: string) => {
    if (!imagePrompt) return;
    setStoryPages((prev) =>
      prev.map((p) => (p.number === pageNumber ? { ...p, isGeneratingImage: true } : p)),
    );
    try {
      const imageUrl = await fetchPageImageOnce(pageNumber, imagePrompt);
      if (!isMountedRef.current) return;
      setStoryPages((prev) => {
        const next = prev.map((p) =>
          p.number === pageNumber ? { ...p, imageUrl, isGeneratingImage: false } : p,
        );
        storyPagesRef.current = next;
        return next;
      });
    } catch (error) {
      console.error(`Page ${pageNumber} manual retry failed:`, error);
      if (!isMountedRef.current) return;
      setStoryPages((prev) =>
        prev.map((p) => (p.number === pageNumber ? { ...p, isGeneratingImage: false } : p)),
      );
      toast({ variant: "warning",
        title: "다시 시도해 주세요",
        description: "그림 생성이 잠시 지연되고 있어요. 잠깐 후 한 번 더 눌러주세요.",
      });
    }
  }, [fetchPageImageOnce, toast]);

  const generateAllImages = async (pages: StoryPageRow[]) => {
    const targets = pages.filter((p) => p.imagePrompt && !p.imageUrl);
    // [진단 2026-07-14] 1,2페이지 이미지 자동생성 미작동 리포트 — 원인 후보 3개(빈 prompt·
    // 레이스·storyId 누락) 전부 반례가 있어 확정 못함. 재현 시 콘솔에서 원인 특정.
    console.info("[preview-img-diag] generateAllImages called", {
      inputPages: pages.map((p) => ({ number: p.number, hasPrompt: !!p.imagePrompt, hasUrl: !!p.imageUrl })),
      targetsCount: targets.length,
      genInFlight: genInFlightRef.current,
    });
    if (targets.length === 0) return;
    // single-flight: 이미 생성 풀이 도는 중이면 끝난 뒤 최신 스냅샷으로 한 번 더 (중복/진행률오염 방지)
    if (genInFlightRef.current) { genPendingRef.current = true; return; }
    genInFlightRef.current = true;

    setImageGenStats({
      status: "running",
      total: targets.length,
      succeeded: 0,
      failed: 0,
    });

    let nextIndex = 0;
    let succeeded = 0;
    let failed = 0;

    const processNext = async () => {
      // [진단 2026-07-14] processNext 진입 시점 isMountedRef 확인 — 트리거는 정상인데
      // 다운스트림에서 조용히 멈추는 문제라 while 진입 여부부터 확인.
      console.info("[preview-img-diag] processNext start", { isMounted: isMountedRef.current, nextIndex, targetsLen: targets.length });
      while (isMountedRef.current) {
        const i = nextIndex++;
        if (i >= targets.length) break;

        const page = targets[i]!;
        const { number: pageNumber, imagePrompt } = page;
        if (!imagePrompt) continue;

        console.info(`[preview-img-diag] page ${pageNumber} generation starting`, { imagePromptLen: imagePrompt.length });
        setStoryPages((prev) =>
          prev.map((p) => (p.number === pageNumber ? { ...p, isGeneratingImage: true } : p)),
        );

        let ok = false;
        for (let attempt = 0; attempt <= IMAGE_GEN_MAX_RETRIES; attempt++) {
          if (!isMountedRef.current) {
            console.info(`[preview-img-diag] page ${pageNumber} bailed — isMountedRef false at attempt ${attempt}`);
            return;
          }
          if (attempt > 0) {
            await new Promise((r) => setTimeout(r, IMAGE_RETRY_DELAY_MS * 2 ** (attempt - 1)));
          }
          try {
            const imageUrl = await fetchPageImageOnce(pageNumber, imagePrompt);
            if (!isMountedRef.current) return;
            setStoryPages((prev) => {
              const next = prev.map((p) =>
                p.number === pageNumber ? { ...p, imageUrl, isGeneratingImage: false } : p,
              );
              storyPagesRef.current = next; // 동기 갱신 — single-flight rerun이 최신 imageUrl을 즉시 보도록
              return next;
            });
            succeeded += 1;
            setImageGenStats((prev) => ({
              ...prev,
              succeeded: prev.succeeded + 1,
            }));
            ok = true;
            break;
          } catch (error) {
            console.error(`Page ${pageNumber} image attempt ${attempt + 1}:`, error);
          }
        }

        if (!ok && isMountedRef.current) {
          setStoryPages((prev) =>
            prev.map((p) => (p.number === pageNumber ? { ...p, isGeneratingImage: false } : p)),
          );
          failed += 1;
          setImageGenStats((prev) => ({
            ...prev,
            failed: prev.failed + 1,
          }));
        }
      }
    };

    console.info("[preview-img-diag] spawning workers", { concurrency: IMAGE_GEN_CONCURRENCY, isMounted: isMountedRef.current });
    await Promise.all(
      Array.from({ length: IMAGE_GEN_CONCURRENCY }, () => processNext()),
    );
    console.info("[preview-img-diag] all workers done", { succeeded, failed, isMounted: isMountedRef.current });

    if (!isMountedRef.current) { genInFlightRef.current = false; return; }

    setImageGenStats((prev) => ({ ...prev, status: "done" }));

    if (failed > 0) {
      toast({
        title: "일부 삽화를 건너뛰었어요",
        description: succeeded > 0
          ? `${failed}개 페이지는 이미지 없이 보여요. 나머지 ${succeeded}장은 그려졌어요.`
          : `${failed}개 페이지를 그리지 못했어요. 잠시 뒤 다시 열면 채워질 수 있어요.`,
        // 전부 실패 = 진짜 실패(빨강) / 일부만 실패 = 부분 성공이므로 안내(warning).
        // 구 코드의 "default"는 성공 토스트와 같은 모양이라 "일부 빠졌다"는 신호가 안 갔다.
        variant: failed === targets.length ? "destructive" : "warning",
      });
    }

    genInFlightRef.current = false;
    // 생성 중 결제 등으로 추가 요청이 들어왔으면 최신 스냅샷(무료 imageUrl 반영)으로 나머지 생성
    if (genPendingRef.current) {
      genPendingRef.current = false;
      void generateAllImages(storyPagesRef.current);
    } else if (failed > 0 && isMountedRef.current && retryPassRef.current < 2) {
      // 일시적 Gemini 과부하(503)로 실패한 페이지를 잠시 후 재시도 (세션 앵커 유지 → 같은 캐릭터로 일관).
      // 최대 2회 지연 재시도로 무한루프 방지.
      retryPassRef.current += 1;
      window.setTimeout(() => {
        if (isMountedRef.current) void generateAllImages(storyPagesRef.current);
      }, 8000);
    }
  };

  // ── 미리보기 async 2+18 split: 텍스트 생성 (flag ON 전용) ──────────────────────
  // StoryStudio가 storyGenRequestBase(생성 바디 - pageRange/priorPages)만 넘기고 navigate.
  // 여기서 첫N장 포그라운드(즉시 표시+이미지) → 나머지 텍스트 백그라운드(이미지는 결제 시).
  /** generate-story-pages 단일 호출 → StoryPageRow[] 매핑. 실패 시 throw. */
  const callGenerateStoryPages = useCallback(
    async (base: Record<string, unknown>, pageRange: PageRange, priorPages?: Array<{ pageNumber: number; storyText: string }>): Promise<StoryPageRow[]> => {
      const resp = await fetchWithTimeout(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-story-pages`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({ ...base, pageRange, ...(priorPages ? { priorPages } : {}) }),
        },
        150_000,
      );
      if (!resp.ok) throw new Error(`generate-story-pages ${resp.status}`);
      const data = await resp.json();
      const pages = (data.pages ?? data.storybook?.pages ?? []) as Array<{ pageNumber: number; storyText: string; sceneDescription?: string }>;
      return pages.map((p) => ({
        number: p.pageNumber,
        content: p.storyText,
        imagePrompt: p.sceneDescription,
        imageUrl: undefined,
        isGeneratingImage: false,
      }));
    },
    [],
  );

  /**
   * 백그라운드(3..N) 텍스트 1회 생성 → 포그라운드와 병합·영속·done. 실패 시 throw(호출자가 재시도/에러표시).
   * freeze 방어의 재사용 코어: async 최초 실행 · 사용자 재시도 · 결제 후 텍스트 복구가 모두 이걸 쓴다.
   * base=sessionStorage, priorPages=현재 포그라운드(첫N장) — stale closure 없이 최신 ref로.
   * ⚠️ single-flight: 동시 호출(예: 백그라운드 진행 중 결제 → 복구)이 겹치면 진행 중 promise를 공유한다.
   *    중복 GPT-4o 콜(이중 과금) + 비결정 응답의 last-write 덮어쓰기(다른 텍스트로 영속)를 막는다.
   */
  const bgTextPromiseRef = useRef<Promise<void> | null>(null);
  const runBackgroundText = useCallback((): Promise<void> => {
    if (bgTextPromiseRef.current) return bgTextPromiseRef.current; // 진행 중이면 dedupe
    const p = (async () => {
      const rawBase = sessionStorage.getItem("storyGenRequestBase");
      if (!rawBase) throw new Error("storyGenRequestBase 없음");
      const base = JSON.parse(rawBase) as Record<string, unknown>;
      const bookTitle = (typeof base.finalTitle === "string" && base.finalTitle) || storyTitle || "나만의 동화책";
      const fg = storyPagesRef.current.filter((pg) => pg.number <= FREE_PREVIEW_PAGES);
      const outline20 = Array.isArray((base as { outline20?: unknown }).outline20)
        ? (base as { outline20: Array<{ page: number; beat?: string; storyText?: string }> }).outline20
        : [];
      const bgAuthored = authoredPagesInRange(outline20, backgroundRange(FREE_PREVIEW_PAGES, STORYBOOK_PAGE_COUNT));
      const bg = bgAuthored
        ?? await callGenerateStoryPages(base, backgroundRange(FREE_PREVIEW_PAGES, STORYBOOK_PAGE_COUNT), toPriorPages(fg));
      if (!isMountedRef.current) return;
      // [SceneSpec] authored 경로에서만 채움 — LLM 폴백 경로는 sceneSpec 없음(현행 등장판정 폴백으로 자연히 처리)
      if (bgAuthored) for (const r of bgAuthored) if ((r as { sceneSpec?: SceneSpecLite }).sceneSpec) sceneSpecsRef.current.set(r.number, (r as { sceneSpec?: SceneSpecLite }).sceneSpec!);
      // ⚠️ 라이브 state(prev)에 백그라운드만 병합한다 — 스냅샷 fg는 storyPagesRef에서 읽은
      //   것인데, generateAllImages는 isGeneratingImage:true를 **state에만** 세팅(:974)하고
      //   ref는 fetch 성공 후(:994)에야 갱신한다. 그래서 stale fg로 병합하면 생성 중 페이지의
      //   isGeneratingImage:true가 지워져 로더 대신 "다시 그리기"가 뜬다(companion 저작은
      //   백그라운드가 즉시 끝나 이 덮어쓰기가 생성 내내 지속). generateAllImages(:990)와 같은
      //   함수형 업데이트 패턴으로 라이브 플래그를 보존한다 — 함수형 업데이트는 큐 순서로
      //   체이닝되므로 배치·지연 타이밍과 무관하게 prev가 974/990의 라이브 상태를 담는다.
      //   fg=1~FREE_PREVIEW_PAGES, bg=(FREE+1)~STORYBOOK_PAGE_COUNT라 번호 겹침 없음.
      setStoryPages((prev) => {
        const live = mergePagesByNumber(prev, bg);
        storyPagesRef.current = live;
        return live;
      });
      setPreviewTextGen("done");
      // sessionStorage 스냅샷은 content·imagePrompt만 쓴다(imageUrl·플래그 무관) → 스냅샷 fg로 충분.
      const mergedForStore = mergePagesByNumber(fg, bg);
      sessionStorage.setItem("generatedStorybook", JSON.stringify({
        title: bookTitle,
        pages: mergedForStore.map((pg) => ({ pageNumber: pg.number, content: pg.content, imagePrompt: pg.imagePrompt })),
      }));
    })().finally(() => { bgTextPromiseRef.current = null; });
    bgTextPromiseRef.current = p;
    return p;
  }, [callGenerateStoryPages, storyTitle]);

  const generateTextPagesAsync = useCallback(async () => {
    const rawBase = sessionStorage.getItem("storyGenRequestBase");
    if (!rawBase) return;
    let base: Record<string, unknown>;
    try {
      base = JSON.parse(rawBase);
    } catch {
      setPreviewTextGen("error");
      return;
    }
    const bookTitle = (typeof base.finalTitle === "string" && base.finalTitle) || "나만의 동화책";
    setStoryTitle(bookTitle);

    // 1) 포그라운드: 무료 미리보기 N장 (되는대로 표시 + 이미지 생성) — 여기 실패면 대기화면이 error로 표시.
    try {
      setPreviewTextGen("foreground");
      const outline20 = Array.isArray((base as { outline20?: unknown }).outline20)
        ? (base as { outline20: Array<{ page: number; beat?: string; storyText?: string }> }).outline20
        : [];
      const fgAuthored = authoredPagesInRange(outline20, foregroundRange(FREE_PREVIEW_PAGES));
      const fg = fgAuthored ?? await callGenerateStoryPages(base, foregroundRange(FREE_PREVIEW_PAGES));
      if (!isMountedRef.current) return;
      // [SceneSpec] authored 경로에서만 채움 — LLM 폴백 경로는 sceneSpec 없음(현행 등장판정 폴백으로 자연히 처리)
      if (fgAuthored) for (const r of fgAuthored) if ((r as { sceneSpec?: SceneSpecLite }).sceneSpec) sceneSpecsRef.current.set(r.number, (r as { sceneSpec?: SceneSpecLite }).sceneSpec!);
      setStoryPages(fg);
      storyPagesRef.current = fg;
      void generateAllImages(fg); // 무료 2장 이미지
      // 완성 화면 재열람(handleInlinePay·완료 CTA)이 쓰는 generatedStorybook 채움 — 첫N장부터.
      sessionStorage.setItem("generatedStorybook", JSON.stringify({
        title: bookTitle,
        pages: fg.map((p) => ({ pageNumber: p.number, content: p.content, imagePrompt: p.imagePrompt })),
      }));
    } catch (e) {
      console.error("[preview-async] 포그라운드 생성 실패:", e);
      if (isMountedRef.current) {
        setPreviewTextGen("error");
        toast({ title: "동화책 생성에 실패했어요", description: "잠시 후 다시 시도해주세요.", variant: "destructive" });
      }
      return;
    }

    // 2) 백그라운드: 나머지 텍스트. 저렴한 재시도 1회 후, 실패해도 **침묵하지 않는다**.
    //   (과거 버그: catch가 length===0에서만 에러 → 첫2장 있으면 침묵 삼킴 → freeze. 이제 length 무관 error 노출.)
    setPreviewTextGen("background");
    try {
      await runBackgroundText();
    } catch (e1) {
      console.warn("[preview-async] 백그라운드 1차 실패 — 재시도:", e1);
      try {
        if (!isMountedRef.current) return;
        await runBackgroundText();
      } catch (e2) {
        console.error("[preview-async] 백그라운드 재시도 실패:", e2);
        if (isMountedRef.current) setPreviewTextGen("error");
      }
    }
  }, [callGenerateStoryPages, runBackgroundText, toast]);

  /** 사용자 수동 재시도(에러 배너) — 백그라운드 텍스트만 다시. */
  const retryBackgroundText = useCallback(async () => {
    setPreviewTextGen("background");
    try {
      await runBackgroundText();
      // 이미 결제한 유저가 배너로 복구한 경우, 새로 온 3장~ 페이지의 이미지도 생성(텍스트만 오고 그림 없는 상태 방지).
      // (미결제 유저는 결제 시 생성되므로 여기서 안 만든다 — "이미지는 결제 시" 설계.)
      if (typeof sessionStorage !== "undefined" && sessionStorage.getItem("hasPaid") === "true") {
        void generateAllImages(storyPagesRef.current);
      }
    } catch (e) {
      console.error("[preview-async] 수동 재시도 실패:", e);
      if (isMountedRef.current) setPreviewTextGen("error");
    }
  }, [runBackgroundText]);

  /** 포그라운드 실패(페이지 0장) 대기화면의 "다시 만들기" — 전체 생성 재시작(감사 P0-2①).
   *  generateTextPagesAsync가 시작 즉시 phase를 foreground로 바꿔 버튼이 사라지지만,
   *  같은 프레임 연타에 대비해 in-flight 가드를 둔다(중복 LLM 콜 방지). */
  const fgRetryInFlightRef = useRef(false);
  const retryForegroundText = useCallback(() => {
    if (fgRetryInFlightRef.current) return;
    fgRetryInFlightRef.current = true;
    void generateTextPagesAsync().finally(() => { fgRetryInFlightRef.current = false; });
  }, [generateTextPagesAsync]);

  const handleSaveChanges = () => {
    toast({ title: "저장 완료!", description: "제목과 작가명이 성공적으로 변경되었습니다." });
    const storedStorybook = sessionStorage.getItem('generatedStorybook');
    if (storedStorybook) {
      try {
        const storybook = JSON.parse(storedStorybook);
        storybook.title = storyTitle;
        sessionStorage.setItem('generatedStorybook', JSON.stringify(storybook));
      } catch (error) {
        console.error("Error updating storybook:", error);
      }
    }
    setIsEditDialogOpen(false);
  };


  /** 회전 remount 시 이어볼 위치 — 모드 무관 좌표인 "스토리 페이지"로 보관 (갱신은 아래 effect) */
  const lastStoryPageRef = useRef(0);

  /** 넘김음의 방향 판정용 — 직전 페이지. onFlip은 결과 인덱스만 주고 방향은 안 준다. */
  const lastFlipIndexRef = useRef(0);
  const handleFlip = useCallback((e: { data: number }) => {
    // [감사 P0-1 ③] 미리보기 구간이 전 구간 무음이라 챗에서 넘어오는 순간 소리 절벽이었다.
    // 넘김은 아이가 이 화면에서 가장 많이 하는 행동이라 여기에 촉감을 준다(챗 뮤트와 연동).
    // onFlip은 버튼·스와이프·코너 클릭 어느 경로로 넘겨도 오는 단일 지점이라 여기 한 곳이면 된다.
    playPaperFlip(e.data >= lastFlipIndexRef.current ? "next" : "prev");
    lastFlipIndexRef.current = e.data;
    setCurrentPage(e.data);
  }, []);

  const goToPrev = useCallback(() => {
    if (currentPage <= 0) return;
    const target = currentPage - 1;
    const pf = flipBookRef.current?.pageFlip();
    if (!pf) return;
    // 이전도 넘김 애니메이션(goToNext와 대칭). 예전엔 turnToPage로 즉시 점프였음.
    // flipPrev() 동작에는 HTMLFlipBook disableFlipByClick={false}가 필요(그 prop 주석 참조).
    pf.flipPrev();
    setCurrentPage(target);
  }, [currentPage]);

  const goToNext = useCallback(() => {
    const pf = flipBookRef.current?.pageFlip();
    if (!pf) return;
    pf.flipNext();
    // goToPrev와 대칭 동기화 — flipNext()는 onFlip 콜백에만 의존해서 뒤로갔다 다시
    // 앞으로갈 때 currentPage가 실제 페이지와 어긋나 CTA 게이트(handleGoToNext)가
    // 다시는 안 맞는 버그가 있었음. 낙관적 갱신 후 onFlip이 도착하면 실제값으로 보정.
    setCurrentPage((p) => p + 1);
  }, []);

  // Total pages = cover + story pages + back cover
  // 데스크톱: 스토리 페이지당 그림+글 2장. 모바일 spread: 스토리 페이지당 1장.
  const mobileSpread = isMobile;

  const [hasPaidDigital, setHasPaidDigital] = useState(
    () => typeof sessionStorage !== "undefined" && sessionStorage.getItem("hasPaid") === "true",
  );

  // freeze 방어: 텍스트가 미완(20장 미만)이면 **결제 여부와 무관하게** total 길이로 패딩한다.
  //  (a) 미결제: 빠진 3장~ = 잠금 플레이스홀더 → 결제 후크(잠금 페이지)가 항상 렌더.
  //  (b) 결제했는데 복구가 아직/실패: 책이 2장으로 붕괴하지 않도록 유지 → 플립 인덱스 desync·유료 유저 stranding 방지
  //      (미완 유료 페이지는 잠금 해제된 빈 페이지로 뜨고, 위 에러 배너의 '다시 시도'로 복구). 완성(20장)이면 실제 페이지 그대로.
  //  ⚠️ 플립 페이지 수·인덱스는 반드시 displayPages 기준(storyPages.length면 렌더된 페이지와 어긋남).
  const displayPages = useMemo(
    () => (storyPages.length >= STORYBOOK_PAGE_COUNT
      ? storyPages
      : padWithLockedPlaceholders(storyPages, STORYBOOK_PAGE_COUNT)),
    [storyPages],
  );
  const totalBookPages = computeTotalFlipPages(displayPages.length, mobileSpread);

  useEffect(() => {
    // 단조(monotonic): 결제됨으로 올리기만 한다. 책장에서 연 완성책은 DB 로드가 hasPaidDigital=true로
    // 세팅하는데(아래 routeStoryId 분기), 세션 플래그가 없어서 focus/storage 때마다 false로 덮어쓰면
    // "이미 산 책에 결제박스가 갑자기 뜨는" 버그가 난다. 세션 도중 유료→무료로 떨어질 정당한 경우는 없다.
    const sync = () => {
      if (sessionStorage.getItem("hasPaid") === "true") setHasPaidDigital(true);
    };
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("focus", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", sync);
    };
  }, []);

  // Model C (Phase 3A): 인라인 mock 결제. /checkout으로 navigate 안 함 → PreviewStory 마운트 유지 →
  // 무료 페이지 이미지 보존, 결제 후 나머지만 생성. (Toss 실결제는 Phase 3D)
  const { isAnonymous } = useAuth();
  const [showPayModal, setShowPayModal] = useState(devPopupKey?.startsWith("pay") ?? false);
  // 2단계 결제: 익명='account'(계정 생성)→'checkout'(결제 시트), 로그인은 'checkout'부터.
  // 두 단계가 서로 다른 화면이라 검수도 각각 필요 → dev 키를 pay-account / pay-checkout으로 나눴다.
  const [payStep, setPayStep] = useState<"account" | "checkout">(
    devPopupKey === "pay-account" ? "account" : "checkout",
  );
  /**
   * [감사 P0-3] 어른 확인(parental gate) 통과 여부 — 결제 시트 앞의 아동 오결제 방지.
   * 로그인-재방문 유저는 CTA→"결제하기" 원탭이라(동의 이력 있으면 체크박스도 생략)
   * 아이 혼자 결제가 가능했다. 계정 생성 경로는 4필드 타이핑이 어른 확인을 겸하므로
   * handleAccountSubmit 성공 시 통과 처리. dev 키 "pay-checkout"은 결제 시트 자체를
   * 검수하는 키라 통과 상태로 시작한다(게이트 화면 검수는 "pay-gate").
   */
  const [adultVerified, setAdultVerified] = useState(devPopupKey === "pay-checkout");
  const [payEmail, setPayEmail] = useState("");
  const [payPassword, setPayPassword] = useState("");
  const [payPasswordConfirm, setPayPasswordConfirm] = useState("");
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [payEmailError, setPayEmailError] = useState("");
  const [isPaying, setIsPaying] = useState(false);
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
  /** [감사 P0-1] 결제 해금 축하 오버레이 — 결제 confirm 직후 1회. */
  const [unlockCelebration, setUnlockCelebration] = useState(false);
  const unlockCelebrationTimerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (unlockCelebrationTimerRef.current !== null) window.clearTimeout(unlockCelebrationTimerRef.current);
  }, []);
  /**
   * 이 결제에서 약관 동의를 받아야 하는가.
   * 기본 true(fail-closed) — 조회가 끝나기 전이나 실패했을 때 동의를 건너뛰면
   * 동의 없는 결제가 생긴다. 반대 비용은 이미 동의한 유저의 체크 한 번뿐이다.
   */
  const [requiresConsent, setRequiresConsent] = useState(true);

  /** 구매 CTA 진입점 — 익명은 계정 단계부터, 로그인은 결제 시트부터. */
  const openPayModal = () => {
    setPayEmailError("");
    setPayStep(isAnonymous ? "account" : "checkout");
    // 시트를 열 때마다 어른 확인을 다시 받는다 — 세션에 남기면 아이가 나중에 혼자
    // 다시 열었을 때 게이트가 사라진다(억지력 목적상 열림 단위가 맞다).
    setAdultVerified(false);
    setShowPayModal(true);

    // 익명은 계정이 지금 생기므로 항상 신규 동의 대상.
    // 로그인 유저만 이력을 조회해 이미 동의했으면 체크박스를 생략한다(재동의 강요 = 전환율 손실).
    if (isAnonymous) {
      setRequiresConsent(true);
      return;
    }
    setRequiresConsent(true); // 조회 완료 전까지 fail-closed
    void hasAgreedToCurrentTerms().then((agreed) => setRequiresConsent(!agreed));
  };

  const handleDownloadPdf = async () => {
    setIsDownloadingPdf(true);
    try {
      const { generateStoryPdf } = await import("@/lib/generateStoryPdf");
      await generateStoryPdf(storyPagesRef.current, storyTitle, storyPagesRef.current[0]?.imageUrl);
    } catch (e) {
      console.error("PDF 생성 실패:", e);
      toast({ title: "PDF 생성 실패", description: "잠시 후 다시 시도해주세요.", variant: "destructive" });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // 익명 유저 계정 생성(1단계) — 성공 시 결제 시트로 전환. 스토리 소유권 유지를 위해
  // 새 세션 로그인이 아니라 upgradeToEmailAccount(updateUser)로 익명 user.id를 보존한다.
  const handleAccountSubmit = async () => {
    const v = validatePaymentAccountForm({
      isAnonymous,
      email: payEmail,
      password: payPassword,
      passwordConfirm: payPasswordConfirm,
      agreedTerms,
      requiresConsent,
    });
    if (!v.ok) {
      setPayEmailError(v.error ?? "입력을 확인해주세요");
      return;
    }
    setPayEmailError("");
    setIsCreatingAccount(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (user?.is_anonymous) {
      const up = await upgradeToEmailAccount(payEmail, payPassword);
      if (!up.ok) {
        setPayEmailError(/already|registered|exists/i.test(up.error || "")
          ? "이미 가입된 이메일이에요. 로그인 후 결제해주세요."
          : (up.error || "가입에 실패했어요"));
        setIsCreatingAccount(false);
        return;
      }
    }

    // 동의 이력 기록 — **계정이 실제로 생긴 뒤**에만 남긴다(설계 §3-4).
    // 폼 검증 통과 시점에 기록하면 업그레이드가 실패했을 때 존재하지 않는 계정의 동의가 남는다.
    // 기록 실패는 결제를 막지 않는다 — 유저는 실제로 동의했고, 장부 문제로 구매를 되돌릴 순 없다.
    if (requiresConsent) {
      const rec = await recordTermsAgreement();
      if (!rec.ok) console.error("[legal] 동의 이력 기록 실패(결제는 계속):", rec.error);
      else setRequiresConsent(false); // 기록 성공 → 결제 시트에서 다시 묻지 않는다
    }

    setIsCreatingAccount(false);
    setAdultVerified(true); // 계정 생성 = 이메일+비밀번호 4필드 타이핑 — 어른 확인을 겸한다(P0-3)
    setPayStep("checkout"); // 계정 준비 완료 → 결제 시트
  };

  /**
   * [감사 P0-2③] 결제 confirm 후처리 — (미완이면) 텍스트 복구 → 완성 영속 → 잠금 페이지 이미지 착수.
   * handlePayment에서 분리한 이유: 이 체인은 최악 수 분(runBackgroundText 150s 타임아웃 ×2)이라
   * 결제 모달이 이걸 기다리면 "결제 처리 중..."이 돈 낸 직후에 수 분 고정된다 — 화면 멈춤으로 읽히는
   * 최악의 타이밍. 순서·실패 처리는 분리 전과 동일(회귀 없음) — 모달이 기다리지 않게 됐을 뿐이고,
   * 실패는 침묵하지 않고 error 상태 + 재시도 배너(유료도 표시)가 복구 경로를 보장한다.
   */
  const completePaidBookInBackground = async () => {
    // freeze 복구: 백그라운드 텍스트가 미완(=포그라운드 N장만)인 채 결제하면 나머지 텍스트를 먼저 채운다.
    // (과거 버그: 결제 후 generateAllImages만 → 미완 유저는 결제해도 3장~ 텍스트가 영영 안 옴. 이미지뿐 아니라 텍스트도 복구.)
    if (storyPagesRef.current.length < STORYBOOK_PAGE_COUNT) {
      // 결제 *이전부터* 남아 있던 stale "error"(재시도 배너 떠 있는 채 결제하는, 명시적으로 지원되는
      // 경로)가 persist effect의 완성표시 가드를 통과시키지 않도록, 이번 결제 건의 복구가 "진행 중"임을
      // 먼저 선언한다 — 이로써 가드의 "error"는 항상 "이 복구 시도가 끝나고 포기됨"만 뜻한다.
      if (isMountedRef.current) setPreviewTextGen("background");
      // 저렴한 재시도 1회 — 단발 실패(이 버그의 원인인 150s 타임아웃)에도 유료 유저가 2장에 갇히지 않도록.
      try {
        await runBackgroundText();
      } catch (e1) {
        console.warn("[preview-async] 결제 후 텍스트 복구 1차 실패 — 재시도:", e1);
        try {
          await runBackgroundText();
        } catch (e2) {
          console.error("[preview-async] 결제 후 텍스트 복구 재시도 실패:", e2);
          if (isMountedRef.current) setPreviewTextGen("error");
          toast({ title: "뒷부분을 불러오지 못했어요", description: "‘다시 시도’를 눌러 주세요.", variant: "destructive" });
        }
      }
    }
    // ③ one-way door: 완성표시(status=completed)는 결제 후로 미룬다.
    // → 미결제 무료 미리보기 row는 in-progress(책장/reopen 미노출)로 남아 미결제 노출을 원천 차단.
    const dbStoryId = sessionStorage.getItem("dbStoryId");
    if (dbStoryId) {
      const pagesForDb = storyPagesRef.current.map((p) => ({
        pageNumber: p.number,
        content: p.content,
        imagePrompt: p.imagePrompt ?? null,
        imageUrl: p.imageUrl && !p.imageUrl.startsWith("data:") ? p.imageUrl : null,
      }));
      // [P0-6] 전량이 있을 때만 완성표시. 위 복구가 실패했는데도 completed를 찍으면
      // **4페이지 + 백지 16페이지가 "완성책"으로 영구 확정**된다(새로고침하면 복구 배너도
      // 사라지고, 재열람 self-heal은 이미지만 고쳐서 영영 못 채운다 — 환불 사유 1순위).
      // 미완이면 in-progress로 남긴다: payment_status='paid'와의 조합으로 이미 식별되므로
      // 새 status 값(=마이그레이션)이 필요 없다.
      if (canMarkCompleted(pagesForDb.length, STORYBOOK_PAGE_COUNT)) {
        await dbCompleteStory(dbStoryId, storyTitle, pagesForDb as unknown as Json, pagesForDb[0]?.imageUrl ?? null);
      } else {
        console.warn(
          `[preview-async] 미완(${pagesForDb.length}/${STORYBOOK_PAGE_COUNT}) — 완성표시 보류. ` +
          `결제상태는 유지되므로 재열람 시 self-heal이 채운다.`,
        );
      }
    }
    // 잠금 해제된 나머지 페이지 이미지 생성. 최신 스냅샷(storyPagesRef)으로 stale 방지 +
    // 무료생성이 아직 진행 중이면 single-flight 가드가 끝난 뒤 자동 재실행.
    generateAllImages(storyPagesRef.current);
  };

  // 결제(2단계 / 로그인 유저는 유일 단계) — 게이트웨이는 payments.requestPayment 단일 진입점 경유.
  const handlePayment = async () => {
    setPayEmailError("");

    // [감사 P0-3] 이중 방어 — 게이트 화면이 렌더 분기로 결제 버튼을 가리지만,
    // 상태 꼬임·미래 리팩터로 버튼이 노출돼도 requestPayment까지는 못 간다.
    if (!adultVerified) {
      setPayEmailError("부모님 확인이 필요해요.");
      return;
    }

    // 🔴 동의 게이트 — 로그인 유저는 계정 만들기 단계를 건너뛰므로 이 경로가 **유일한** 관문이다.
    // 과거엔 이 검사가 없어 로그인 유저가 동의 없이 결제했다(설계 §1-5 결함 3).
    const consent = validateTermsConsent({ agreedTerms, requiresConsent });
    if (!consent.ok) {
      setPayEmailError(consent.error ?? "약관에 동의해주세요");
      return;
    }

    // ⚠️ 중복 제출 가드는 **첫 await보다 앞**에 둔다. 아래 동의 기록이 네트워크 왕복이라,
    // 이 줄이 그 뒤로 가면 왕복하는 동안 결제 버튼이 살아 있어 더블클릭에 이중 결제가 난다
    // (mock 단계에선 무해하지만 Toss 실결제가 붙는 순간 실제 이중 과금이 된다).
    setIsPaying(true);

    // 계정은 이미 존재하므로(로그인 상태) 유령 기록 위험이 없다 — 동의한 그 시점에 남긴다.
    // 결제 성공 여부와 무관하다: 동의는 결제의 결과가 아니라 결제의 전제다.
    if (requiresConsent) {
      const rec = await recordTermsAgreement();
      if (!rec.ok) console.error("[legal] 동의 이력 기록 실패(결제는 계속):", rec.error);
      else setRequiresConsent(false);
    }

    // ── Toss 실결제(키 주입 시) — 서버 주문 발급 → 결제창 리다이렉트 ──
    // 승인은 /payment/success 착지가 confirm-payment로 마친다(이 함수는 여기서 끝).
    // 키 미주입(현 프로덕션)이면 이 블록은 통째로 건너뛰어 아래 mock 경로 그대로다.
    const tossClientKey = import.meta.env?.VITE_TOSS_CLIENT_KEY as string | undefined;
    if (tossClientKey) {
      const order = await createPaymentOrder(sessionStorage.getItem("dbStoryId") ?? undefined);
      if (!order.ok) {
        setPayEmailError("주문을 만들지 못했어요. 잠시 후 다시 시도해주세요.");
        setIsPaying(false);
        return;
      }
      // 리다이렉트 착지(/payment/success·fail)가 이 값으로 이야기를 복원한다 —
      // 서버가 해석한 row id라 legacy(no-dbStoryId) 세션에서도 안전하다.
      sessionStorage.setItem("dbStoryId", order.storyId);
      const pay = await requestPayment({
        storyId: order.storyId,
        amount: order.amount, // 서버 원장 금액 — 표시가와 어긋나면 pricingSync 가드가 CI에서 잡는다
        orderName: checkoutOrderName(storyTitle),
        order: { orderId: order.orderId, amount: order.amount },
      });
      if (pay.redirected) return; // 결제창으로 떠나는 중 — 페이지 언로드까지 상태 유지
      setPayEmailError(pay.error || "결제창을 열지 못했어요. 잠시 후 다시 시도해주세요.");
      setIsPaying(false);
      return;
    }

    const paidStoryIdForPayment = sessionStorage.getItem("dbStoryId");
    const pay = await requestPayment({
      storyId: paidStoryIdForPayment,
      amount: DIGITAL_STORY_PRODUCT.price,
      // [F8] 주문명 개인화는 제목까지만 — 아이 이름은 제3자(토스) 결제 기록에
      // 전파되므로 넣지 않는다(checkoutOrderName 주석 참조). 화면 표기와 의도적으로 다르다.
      orderName: checkoutOrderName(storyTitle),
    });
    if (!pay.ok) {
      setPayEmailError(pay.error || "결제에 실패했어요. 잠시 후 다시 시도해주세요.");
      setIsPaying(false);
      return;
    }

    // 결제 표시(payment_status=paid) — 서버측 confirm-payment(service role)가 유일 경로.
    // dbStoryId 있으면 그 row, 없으면 서버가 유저의 in-progress row를 해석해 마킹한다.
    // ⚠️ 서버 confirm이 성공하기 전엔 클라를 "결제됨"으로 올리지 않는다 — 먼저 올리면 confirm 실패 시
    // 유저는 "결제 완료"를 보는데 유료 이미지가 전부 서버 게이트 402로 막히는 침묵 고장이 된다.
    // (TODO Toss: 실결제 붙이면 requestPayment 성공 = 과금 완료라 여기 실패는 환불/재승인 플로우 필요.)
    let confirmed = await confirmPayment(paidStoryIdForPayment ?? undefined);
    if (!confirmed.ok) confirmed = await confirmPayment(paidStoryIdForPayment ?? undefined); // 일시 오류 재시도 1회
    if (!confirmed.ok) {
      setPayEmailError("결제 확인에 실패했어요. 잠시 후 '결제하기'를 다시 눌러주세요.");
      setIsPaying(false);
      return; // 모달 유지 — hasPaid 미설정으로 서버·클라 상태 일관(양쪽 다 미결제)
    }
    // 레거시(no-dbStoryId) 결제: 서버가 마킹한 row id를 회수해 저장 — 이게 없으면 이후
    // 유료 페이지 이미지 요청(storyId 필수)이 서버 게이트 402에 막혀 결제하고도 그림을 못 받는다.
    if (!paidStoryIdForPayment && confirmed.storyId) {
      sessionStorage.setItem("dbStoryId", confirmed.storyId);
    }
    sessionStorage.setItem("hasPaid", "true");

    // [감사 P0-2③] 해금은 즉시, 복구는 백그라운드 — confirm 성공 시점에 모달을 닫는다.
    // 과거엔 텍스트 복구·완성 영속을 이 자리에서 await해 "결제 처리 중..."이 최악 수 분 고정됐다.
    setHasPaidDigital(true);
    setIsPaying(false);
    setShowPayModal(false);
    // [감사 P0-1] 해금의 환희 — 여정 최대 전환점(부모가 돈을 내고 아이의 책이 전부 열리는
    // 순간)의 피드백이 toast 한 줄이라, 챗 중간의 장면 완성(컨페티 더블 버스트)보다 감정
    // 설계가 역전돼 있었다. 만들어두고 소비처가 0건이던 BookCelebration을 여기에 쓴다
    // (신규 에셋 0). 비차단 오버레이(pointer-events-none)라 그동안 책을 계속 읽을 수 있다.
    setUnlockCelebration(true);
    // 차임 — 컨페티(시각)와 짝. 새 에셋을 만들지 않고 `scene-complete`를 재사용한다:
    // 챗에서 "한 장면이 완성됐다"에 쓰는 소리라 "책이 다 열렸다"와 의미 계열이 같고,
    // 아이 귀엔 이미 학습된 완성음이다. 뮤트는 챗과 같은 키를 읽어 존중한다.
    playUnlockChime();
    unlockCelebrationTimerRef.current = window.setTimeout(
      () => setUnlockCelebration(false),
      UNLOCK_CELEBRATION_MS,
    );
    toast({ title: "결제 완료!", description: "전체 동화책 삽화를 만들고 있어요." });
    void completePaidBookInBackground();
  };

  // Phase 3C: 완성 DB row에 현재 pages(URL) 동기화 (incremental — 업로드된 만큼 반영, 떠나도 보존)
  const syncPagesToDb = async (storyId: string) => {
    const pages = storyPagesRef.current.map((p) => ({
      pageNumber: p.number,
      content: p.content,
      imagePrompt: p.imagePrompt ?? null, // 재방문 self-heal용 (누락 페이지 재생성)
      imageUrl: p.imageUrl && !p.imageUrl.startsWith("data:") ? p.imageUrl : null,
    }));
    const coverUrl =
      pages[0]?.imageUrl ??
      (typeof sessionStorage !== "undefined" ? sessionStorage.getItem("previewCoverImageUrl") : null);
    const { error } = await supabase
      .from("stories")
      .update({ pages: pages as unknown as Json, cover_image_url: coverUrl, status: "completed" })
      .eq("id", storyId);
    if (error) console.error("syncPagesToDb failed", error);
  };

  // Phase 3C: 결제 후, base64 페이지가 생기는 족족 Storage 업로드 → URL 치환 → DB sync.
  // 완성된 페이지는 즉시 영속화되어, 떠나도 재생성되지 않는다.
  useEffect(() => {
    if (!hasPaidDigital || persistingRef.current) return;
    // [감사 P0-2③ 후속] 완성표시 불변식 — hasPaidDigital이 이제 텍스트 복구 *전에* true가 되므로
    // (confirm 즉시 모달 닫기), 여기서 바로 동기화하면 복구가 끝나기 전의 부분 페이지(무료 N장)로
    // stories.pages를 덮어쓰고 status='completed'가 찍히는 레이스가 생긴다(그 창에서 탭이 닫히면
    // 유료 책이 부분 페이지로 고정). 전체 텍스트 확보(정상) 또는 복구 포기(error — 분리 전에도
    // 존재하던 부분-완성 경로)일 때만 영속을 진행해 "영속은 항상 최종 텍스트 이후" 순서를 유지한다.
    if (storyPagesRef.current.length < STORYBOOK_PAGE_COUNT && previewTextGen !== "error") return;
    const storyId = sessionStorage.getItem("dbStoryId");
    if (!storyId) return;
    const hasPending = storyPagesRef.current.some(
      (p) => p.imageUrl?.startsWith("data:") && !persistedRef.current.has(p.number),
    );
    if (!hasPending) return;

    persistingRef.current = true;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        // 업로드 중 새로 생성된 base64 페이지까지 흡수 (trailing 누락 방지).
        // 업로드 실패 시 while 중단 → 다음 이미지 도착(effect 재트리거)에 재시도 (무한루프 방지).
        while (isMountedRef.current) {
          const pending = storyPagesRef.current.filter(
            (p) => p.imageUrl?.startsWith("data:") && !persistedRef.current.has(p.number),
          );
          if (pending.length === 0) break;
          let failed = false;
          for (const p of pending) {
            if (!isMountedRef.current) break;
            const r = await uploadStoryImage(p.imageUrl!, user.id, storyId, p.number);
            if (r.ok) {
              persistedRef.current.add(p.number);
              setStoryPages((prev) =>
                prev.map((pg) => (pg.number === p.number ? { ...pg, imageUrl: r.publicUrl } : pg)),
              );
            } else {
              failed = true;
              break;
            }
          }
          await syncPagesToDb(storyId);
          if (failed) break;
        }
      }
      persistingRef.current = false;
    })();
  }, [storyPages, hasPaidDigital, previewTextGen]);

  /** 펼침 너비 95vw·최대 1200px. 모바일 spread 높이는 첫 측정만(vh 재계산 시 주소창으로 책이 흔들림) */
  const mobileFlipDimsRef = useRef<{ pageW: number; pageH: number } | null>(null);
  const mobileFlipVwRef = useRef(0);

  const [flipDims, setFlipDims] = useState(() => {
    if (typeof window === "undefined") return { pageW: 400, pageH: 400 };
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const mobile = vw < 768;
    if (mobile) {
      const { spreadW, spreadH } = computeMobileSpreadDims(vw, vh);
      const dims = { pageW: spreadW, pageH: spreadH };
      mobileFlipDimsRef.current = dims;
      mobileFlipVwRef.current = vw;
      return dims;
    }
    return computeSquareFlipDims(vw, vh, false);
  });

  useEffect(() => {
    // 컨트롤을 숨기면 그만큼 예산이 남아 책이 커진다 (읽기 몰입 모드)
    const hiddenChromePx = 44; // 토글 버튼 + 최소 여백만
    const measureMobile = (vw: number, vh: number, force = false) => {
      const widthChanged = Math.abs(vw - mobileFlipVwRef.current) >= 40;
      if (!force && mobileFlipDimsRef.current && !widthChanged) return;
      const { spreadW, spreadH } = computeMobileSpreadDims(
        vw,
        vh,
        controlsHidden ? { bottomBarPx: hiddenChromePx } : undefined,
      );
      const next = { pageW: spreadW, pageH: spreadH };
      mobileFlipDimsRef.current = next;
      mobileFlipVwRef.current = vw;
      setFlipDims(next);
    };

    const measure = (force = false) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (isMobile) {
        measureMobile(vw, vh, force);
      } else {
        mobileFlipDimsRef.current = null;
        mobileFlipVwRef.current = 0;
        setFlipDims(
          computeSquareFlipDims(vw, vh, false, controlsHidden ? { shortChromePx: hiddenChromePx } : undefined),
        );
      }
    };

    measure(true);
    const onResize = () => measure(false);
    const onOrientation = () => measure(true);
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onOrientation);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onOrientation);
    };
  }, [isMobile, controlsHidden]);

  const bookWidth = isMobile ? flipDims.pageW : Math.round(flipDims.pageW * DESKTOP_BOOK_SCALE);
  const bookHeight = isMobile ? flipDims.pageH : Math.round(flipDims.pageH * DESKTOP_BOOK_SCALE);

  const lastFreeFlipPage = computeLastFreeFlipIndex(FREE_PREVIEW_PAGES, mobileSpread);
  // 🔒 힌트 — '다음'이 결제 유도(모달)를 열 때만. 정책상 CTA 페이지(lastFreeFlipPage 초과)에서 발화.
  const showLockOnNext = shouldOpenPaywallOnNext(currentPage, lastFreeFlipPage, hasPaidDigital);
  const readStoryPage = flipIndexToStoryPage(currentPage, totalBookPages, mobileSpread);
  const lockedPageCount = STORYBOOK_PAGE_COUNT - FREE_PREVIEW_PAGES;

  // 읽던 위치를 모드 무관 좌표로 보관. deps에 mobileSpread를 넣지 않는 게 핵심 —
  // 회전(모드 전환) 렌더에서는 갱신하지 않아야 "회전 직전" 위치가 남는다.
  useEffect(() => {
    lastStoryPageRef.current = readStoryPage;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage]);

  // remount(모드 전환·컨트롤 토글) 순간에만 재계산 → 그 위치부터 이어 읽기.
  // react-pageflip은 init 시점 치수만 쓰므로 크기를 바꾸려면 remount가 필수다.
  const remountStartPage = useMemo(
    () => Math.max(0, storyPageToFlipIndex(lastStoryPageRef.current, mobileSpread)),
    [mobileSpread, controlsHidden],
  );

  const imageProgress = useMemo(
    () =>
      computePreviewImageProgress({
        pages: storyPages,
        hasPaidDigital,
        freePreviewPages: FREE_PREVIEW_PAGES,
        totalPages: STORYBOOK_PAGE_COUNT,
        imageGenBatchStatus: imageGenStats.status,
      }),
    [storyPages, hasPaidDigital, imageGenStats.status],
  );

  const readAloudPages = useMemo(
    () =>
      (hasPaidDigital ? storyPages : storyPages.slice(0, FREE_PREVIEW_PAGES)).map((p) => ({
        number: p.number,
        content: p.content,
      })),
    [storyPages, hasPaidDigital],
  );

  const handleGoToNext = () => {
    // 게이트 판정은 엔진의 실측 페이지(getCurrentPageIndex)로 — 낙관적 미러 currentPage는
    // 연타·왕복 시 desync돼 게이트가 엉뚱한 페이지에서 발화하던 버그의 원인이었다.
    const actualPage = flipBookRef.current?.pageFlip()?.getCurrentPageIndex() ?? currentPage;
    if (shouldOpenPaywallOnNext(actualPage, lastFreeFlipPage, hasPaidDigital)) {
      openPayModal();
      return;
    }
    goToNext();
  };

  return (
    <div className={cn("relative bg-background", isMobile ? "h-[100dvh] overflow-hidden" : "min-h-screen")}>
      {/* 가로 읽기 유도 오버레이 제거(2026-07-22 사용자 결정): 가로 전환 시 모바일 브라우저
          크롬(주소창 등)이 드러나 "우리 제품만 안 보이는" 지저분한 화면으로 유도돼 역효과.
          웹페이지가 브라우저 UI를 못 지우고 iOS Safari는 임의 요소 Fullscreen 미지원이라 싼 개선책 없음.
          컴포넌트(RotateHintOverlay.tsx)는 보존 — 복원하려면 import + <RotateHintOverlay /> 한 줄. */}
      {/* Header — simplified.
          가로 폰(short)에서는 "동화책만 깨끗하게" 위해 바를 띄워서 접는다:
          흐름에서 빼(absolute) 세로 공간 0, 배경·테두리·제목 제거하고 아이콘만 남김. */}
      <header className="bg-card/90 backdrop-blur-xl border-b border-border/50 sticky top-0 z-10 short:absolute short:inset-x-0 short:bg-transparent short:backdrop-blur-none short:border-0 short:z-20 short:pointer-events-none">
        <div className="max-w-4xl mx-auto px-4 h-14 short:h-10 flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="h-9 w-9 p-0 rounded-xl short:pointer-events-auto short:bg-card/70 short:backdrop-blur-sm">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <h1 className="text-base font-bold text-foreground short:hidden">{storyTitle}</h1>
          <div className="flex items-center gap-1.5">
            <Button variant="ghost" size="sm" className="h-9 w-9 p-0 rounded-xl short:pointer-events-auto short:bg-card/70 short:backdrop-blur-sm" onClick={() => setIsEditDialogOpen(true)}>
              <Edit className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Story Preview — 홈과 동일 밝은 코랄·피치 톤 */}
      <main className="relative w-full max-w-[min(100%,1280px)] mx-auto overflow-hidden">
        <div className="pointer-events-none absolute inset-0 storybook-pattern" aria-hidden />
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-primary/6 to-transparent"
          aria-hidden
        />
        <div className="relative px-[2.5vw] sm:px-4 py-3 sm:py-10 short:py-2">
          <div className="flex flex-col items-center w-full">
            {/* [감사 P0-1] 책 착지 — 첫 공개 1회. 지금까지는 조건 렌더가 참이 되는 순간 책이
                그냥 나타나, 여정 최대 감정("내 책이 태어났다")에 연출이 0이었다.
                이 컨테이너는 key가 없어 크게보기 토글·회전에도 remount되지 않는다(자식
                HTMLFlipBook만 key로 재생성) → 착지 모션이 재발화하지 않는다.

                ⚠️ 클래스를 **렌더에서 직접 파생**한다(state+useEffect 금지). effect는 페인트
                *이후*에 돌기 때문에, 상태를 거치면 ① 책이 연출 없이 한 번 그려지고 ② 그 다음
                렌더에 클래스가 붙으며 keyframe 0%(opacity 0)로 스냅 → **나타났다 사라졌다 다시
                착지하는 깜빡임**이 된다. 이 파일의 다른 등장 애니(animate-pop)도 전부 같은
                렌더에서 무조건 적용하는 패턴이다.
                length가 2→20으로 늘어도 boolean은 true 그대로라 클래스 문자열이 안 바뀐다
                → 재발화 없음(요구사항 유지). 타이머도 쓰지 않는다: CSS 1회 애니(fill:both)라
                켜둔 채로 두면 끝난 자리에 머문다. 끄는 타이머는 (a)애니보다 짧아 잘리거나
                (b)고아 타이머가 되는 함정을 만든다(S5a·S5b에서 둘 다 겪음).

                💡 fill:both라 착지 후에도 transform이 항등행렬로 남아 이 컨테이너는 영구
                stacking context다. 지금 자손엔 position:fixed가 없어 무해하지만, 나중에
                fixed 요소를 여기 넣으면 뷰포트가 아니라 이 상자에 갇힌다. */}
            <div
              className={cn("relative mx-auto", storyPages.length > 0 && "animate-book-landing")}
              style={{
                width: isMobile ? bookWidth + 8 : bookWidth * 2 + 8,
                maxWidth: "95vw",
              }}
            >
              {/* [감사 P0-1] 해금 축하 — 책 위에 컨페티. 오펀이던 BookCelebration의 소비처.
                  pointer-events-none이라 축하 중에도 책장을 넘길 수 있다(대기 강제 없음). */}
              <BookCelebration active={unlockCelebration} />
              {/* 하드커버 보드 */}
              {storyPages.length > 0 && (
                <>
                  <div
                    className="absolute -inset-x-4 -top-3.5 -bottom-5 rounded-2xl
                      bg-gradient-to-br from-primary/25 to-peach/30
                      shadow-[0_20px_40px_hsl(var(--primary)/.15),inset_0_1px_0_hsl(var(--primary-foreground)/.35)]"
                    aria-hidden
                  />
                  <div
                    className="absolute -inset-x-2 -top-1.5 -bottom-2.5 rounded-xl border-[1.5px] border-gold/40"
                    aria-hidden
                  />
                </>
              )}
              <div
                className="relative rounded-xl drop-shadow-[0_16px_32px_hsl(var(--primary)/.12)] drop-shadow-[0_6px_12px_hsl(220_15%_20%/.06)]"
              >
              {/* 미리보기 async split: 첫 페이지 준비 전엔 요정 대기 화면 */}
              {storyPages.length === 0 && previewTextGen !== "idle" && previewTextGen !== "done" && (
                <FairyWaiting
                  childName={authorName}
                  phase={previewTextGen === "background" ? "background" : previewTextGen === "error" ? "error" : "foreground"}
                  onRetry={previewTextGen === "error" ? retryForegroundText : undefined}
                />
              )}
              {/* freeze 방어: 첫2장은 있는데 뒷이야기 생성이 실패한 경우 — 침묵하지 않고 에러+재시도를 노출한다.
                  미결제(결제 후크 옆 재시도)·유료(결제 후 복구 실패 stranding 방지) 양쪽에 노출한다. */}
              {previewTextGen === "error" && storyPages.length > 0 && storyPages.length < STORYBOOK_PAGE_COUNT && (
                <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
                  <span className="text-muted-foreground">뒷이야기를 불러오지 못했어요. 다시 시도해 볼까요?</span>
                  <Button size="sm" variant="outline" onClick={retryBackgroundText}>
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5" aria-hidden />
                    다시 시도
                  </Button>
                </div>
              )}
              {storyPages.length > 0 && (
                <HTMLFlipBook
                  /* [회전 크래시 수정 2026-07-18] 세로↔가로 회전은 mobileSpread를 뒤집어
                     자식 구성(SpreadPage ↔ ImagePage/TextPage)을 통째로 교체한다. react-pageflip은
                     DOM을 직접 조작해 React 재조정과 충돌 → removeChild/insertBefore NotFoundError로
                     뷰어가 백지가 됐다(origin/main 재현 확인). key로 깨끗이 remount하고,
                     startPage로 읽던 위치를 이어준다. */
                  key={`${mobileSpread ? "spread" : "double"}-${controlsHidden ? "clean" : "full"}`}
                  ref={flipBookRef}
                  width={bookWidth}
                  height={bookHeight}
                  size="fixed"
                  minWidth={isMobile ? 260 : 260}
                  maxWidth={bookWidth}
                  minHeight={Math.min(bookHeight, 440)}
                  maxHeight={bookHeight}
                  /* false — 표지·뒤표지를 본문과 동일한 soft 페이지-컬로 넘긴다. true면 라이브러리가
                     createSpread에서 표지(pages[0])·마지막 낱장을 hard로 강제해 뻣뻣하게 넘어간다.
                     데스크톱 짝 맞춤은 자식의 앞/뒤 BlankPage가 담당(그 자식 주석 참조). */
                  showCover={false}
                  mobileScrollSupport={true}
                  onFlip={handleFlip}
                  className="rounded-xl"
                  style={{}}
                  startPage={remountStartPage}
                  drawShadow={true}
                  flippingTime={780}
                  usePortrait={isMobile}
                  startZIndex={0}
                  autoSize={false}
                  maxShadowOpacity={0.45}
                  useMouseEvents={!isMobile}
                  swipeDistance={28}
                  clickEventForward={true}
                  showPageCorners={!isMobile}
                  /* false여야 이전 버튼(flipPrev)·표지 넘김이 애니메이션한다. true면 세로모드에서
                     flipPrev의 좌측 코너가 isPointOnCorners를 통과 못 해 무반응(→ 예전엔 이전이 즉시 점프였음).
                     모바일은 useMouseEvents=false라 탭/스와이프 핸들러 자체가 없어 탭 오작동 위험은 없다. */
                  disableFlipByClick={false}
                >
                  {/* ⚠️ react-pageflip은 자식을 Children.map→cloneElement 하므로 falsy 자식({cond && …})이
                      cloneElement(null)로 크래시한다. 조건부는 반드시 배열 스프레드(...[])로 — bare false 금지. */}
                  {[
                    /* 데스크톱 전용 앞 엔드페이퍼 — 표지가 hard 낱장이 안 되게 짝 맞춤(showCover 주석 참조) */
                    ...(mobileSpread ? [] : [<LetterPage key="lead-letter" theme={storyData?.theme} authorName={authorName} />]),

                    /* Cover */
                    <CoverPage key="cover" title={storyTitle} author={authorName} coverImageUrl={coverImageUrl} />,

                    /* Story Pages — 데스크톱: 그림+글 펼침 / 모바일: spread 한 장 */
                    ...(mobileSpread
                      ? displayPages.map((page) => (
                          <SpreadPage
                            key={`spread-${page.number}`}
                            page={page}
                            isImageLocked={page.number > FREE_PREVIEW_PAGES && !hasPaidDigital}
                            /* [2026-07-08 결말노출 수정] 텍스트 잠금은 플래그 무관 상시 — 무료범위 밖·미결제면 잠금 */
                            isTextLocked={isTextLocked(page.number, FREE_PREVIEW_PAGES, hasPaidDigital)}
                            isReadAloudHighlight={readAloudPlaying && readAloudPageNumber === page.number}
                            authorName={authorName}
                            storyTitle={storyTitle}
                            portraitUrl={paywallPortraitUrl}
                            characterName={characterName}
                            freeShotUrls={freeShotUrls}
                            onPayClick={openPayModal}
                            onRetry={() => retryPageImage(page.number, page.imagePrompt)}
                          />
                        ))
                      : displayPages.flatMap((page) => [
                          <ImagePage
                            key={`img-${page.number}`}
                            page={page}
                            isLocked={page.number > FREE_PREVIEW_PAGES && !hasPaidDigital}
                            portraitUrl={paywallPortraitUrl}
                            characterName={characterName}
                            onRetry={() => retryPageImage(page.number, page.imagePrompt)}
                          />,
                          <TextPage
                            key={`txt-${page.number}`}
                            page={page}
                            /* [2026-07-08 결말노출 수정] 텍스트 잠금은 플래그 무관 상시 — 무료범위 밖·미결제면 잠금 */
                            isLocked={isTextLocked(page.number, FREE_PREVIEW_PAGES, hasPaidDigital)}
                            isReadAloudHighlight={readAloudPlaying && readAloudPageNumber === page.number}
                            authorName={authorName}
                            storyTitle={storyTitle}
                            freeShotUrls={freeShotUrls}
                            onPayClick={openPayModal}
                          />,
                        ])),

                    <BackCover key="backcover" title={storyTitle} author={authorName} />,

                    /* 데스크톱 전용 뒤 엔드페이퍼 — 뒤표지 짝 맞춤 */
                    ...(mobileSpread ? [] : [<BlankPage key="trail-blank" />]),
                  ]}
                </HTMLFlipBook>
              )}
              </div>
            </div>

            {/* 모바일 "새 이야기 만들기" CTA 제거(2026-07-18 사용자 결정) — 세로·가로 모두 불필요.
                읽는 화면을 깨끗하게 두고, 새 이야기는 홈/책장에서 시작한다. */}

            {/* 읽기 몰입(크게 보기) — 하단 바를 숨기는 대신, 책 위에 떠 있는 반투명 미니 컨트롤을 남긴다.
                이전/다음(넘김) + 작게보기(복귀). 작은 크기라 책을 거의 안 가린다. 모바일·가로(short) 공통. */}
            {storyPages.length > 0 && controlsHidden && (
              <div className="flex md:hidden short:flex fixed bottom-3 left-1/2 -translate-x-1/2 z-30 items-center gap-1.5 rounded-full bg-card/80 backdrop-blur-md border border-border/50 shadow-lg px-2 py-1.5">
                <button
                  type="button"
                  onClick={goToPrev}
                  disabled={currentPage === 0}
                  aria-label="이전 페이지"
                  className="grid place-items-center h-9 w-9 rounded-full text-foreground disabled:opacity-30 active:scale-95 transition touch-target"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => setControlsHidden(false)}
                  aria-label="읽기 도구 보기 (작게 보기)"
                  className="grid place-items-center h-9 w-9 rounded-full bg-primary/90 text-primary-foreground active:scale-95 transition touch-target"
                >
                  <Minimize2 className="w-4 h-4" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={handleGoToNext}
                  disabled={currentPage >= totalBookPages - 1}
                  aria-label="다음 페이지"
                  className="relative grid place-items-center h-9 w-9 rounded-full text-foreground disabled:opacity-30 active:scale-95 transition touch-target"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden />
                  {showLockOnNext && (
                    <Lock className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 text-primary" aria-hidden />
                  )}
                </button>
              </div>
            )}

            {/* 삽화 완성 리본 + 읽기 컨트롤 클러스터 */}
            {storyPages.length > 0 && (
              <div
                className={cn(
                  "w-full max-w-lg mx-auto",
                  // 가로 폰(short)은 스크롤 0이 요구사항 — 간격을 최소로 접는다
                  !isMobile && "mt-5 sm:mt-7 space-y-5 border-t border-border/20 pt-4 short:mt-2 short:space-y-2 short:pt-2",
                  isMobile && "fixed bottom-0 inset-x-0 z-20 px-3 pb-safe bg-card/95 backdrop-blur-xl border-t border-border/50 pt-2.5 safe-bottom space-y-2",
                  // 숨김 모드 — 책을 키우기 위해 컨트롤을 접는다
                  controlsHidden && "hidden",
                )}
              >
                {isMobile ? (
                  <>
                    {(imageProgress.isActive || !hasPaidDigital) && (
                      <p className="text-[11px] text-center text-muted-foreground leading-snug inline-flex items-center justify-center gap-1 w-full">
                        {imageProgress.isActive ? (
                          <>
                            <Palette className="w-3 h-3 shrink-0" aria-hidden />
                            {imageProgress.badgeText}
                          </>
                        ) : (
                          <>
                            {`무료 미리보기 ${FREE_PREVIEW_PAGES}장 · `}
                            <Lock className="w-3 h-3 shrink-0" aria-hidden />
                            {`${lockedPageCount}장 더`}
                          </>
                        )}
                      </p>
                    )}
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={goToPrev}
                        disabled={currentPage === 0}
                        className="rounded-full bg-card shadow-md shrink-0 h-11 w-11 touch-target-lg"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </Button>
                      <PersonaPicker
                        selected={persona}
                        onSelect={setPersona}
                        locked={!hasPaidDigital && readStoryPage > FREE_PREVIEW_PAGES}
                        variant="carousel"
                      />
                      <ReadAloudPlayer
                        storyId={sessionStorage.getItem("dbStoryId") ?? "preview"}
                        pages={readAloudPages}
                        persona={persona}
                        onPageChange={(n) => {
                          setReadAloudPageNumber(n);
                          flipBookRef.current?.pageFlip()?.turnToPage(storyPageToFlipIndex(n, true));
                        }}
                        onPlayingChange={(playing) => {
                          setReadAloudPlaying(playing);
                          if (!playing) setReadAloudPageNumber(null);
                        }}
                        variant="hero"
                        size="default"
                        fullWidth
                        playLabel="읽어줄게"
                        pauseLabel="멈출게"
                        loadingLabel="준비 중…"
                        className="flex-1 min-w-0 rounded-full h-11 text-sm shadow-[0_4px_12px_hsl(var(--primary)/.35)]"
                      />
                      <Button
                        size="icon"
                        onClick={handleGoToNext}
                        disabled={currentPage >= totalBookPages - 1}
                        className={cn(
                          "rounded-full shrink-0 touch-target-lg relative h-11 w-11",
                          showLockOnNext
                            ? "bg-muted text-muted-foreground shadow-md"
                            : "bg-primary text-primary-foreground shadow-[0_4px_12px_hsl(var(--primary)/.45)]",
                        )}
                      >
                        <ChevronRight className="w-5 h-5" />
                        {showLockOnNext && (
                          <span className="absolute -top-0.5 -right-0.5 text-[9px]" aria-hidden>
                            <Lock className="w-2.5 h-2.5" aria-hidden />
                          </span>
                        )}
                      </Button>
                      {/* 같은 라인 — 별도 줄을 안 만들어 책 높이를 뺏지 않는다 */}
                      <button
                        type="button"
                        onClick={() => setControlsHidden(true)}
                        aria-pressed={false}
                        aria-label="읽기 도구 숨기고 크게 보기"
                        className="shrink-0 h-11 w-11 rounded-full bg-card shadow-md border border-border/50 grid place-items-center text-foreground active:scale-[0.97] transition-all duration-150 touch-target"
                      >
                        <Maximize2 className="w-5 h-5" aria-hidden />
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                {/* 삽화 완성 리본 — storyPages.imageUrl 기준 (읽기 쪽수와 분리) */}
                <div className="space-y-3">
                  <div className="flex items-center gap-3.5">
                    <div className="relative flex-1 min-w-0">
                      <div
                        className="relative block w-full h-3 rounded-full bg-primary/10 shadow-[inset_0_1px_2px_hsl(var(--primary)/.08)]"
                        role="progressbar"
                        aria-valuenow={imageProgress.imagesDone}
                        aria-valuemin={0}
                        aria-valuemax={imageProgress.badgeDenom}
                        aria-label={
                          imageProgress.isActive
                            ? `삽화 완성 ${imageProgress.imagesDone}/${imageProgress.badgeDenom}`
                            : "삽화 완성 진행"
                        }
                      >
                        <div className="absolute inset-0 rounded-full overflow-hidden">
                          <div
                            className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-primary to-peach transition-[width] duration-500 ease-out shadow-[inset_0_1px_0_hsl(var(--primary-foreground)/.35)]"
                            style={{ width: `${imageProgress.barPct}%` }}
                          />
                          {!hasPaidDigital && (
                            <div
                              className="absolute inset-y-0 rounded-r-full bg-lilac/15 border-l border-dashed border-primary/25"
                              style={{ left: `${imageProgress.lockZonePct}%`, right: 0 }}
                              aria-hidden
                            />
                          )}
                        </div>
                      </div>
                      {!hasPaidDigital && (
                        <div
                          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-6 h-6 rounded-full bg-card border border-primary/20 shadow-md grid place-items-center text-[10px] leading-none pointer-events-none"
                          style={{ left: `${imageProgress.lockZonePct}%` }}
                          aria-hidden
                        >
                          <Lock className="w-2.5 h-2.5" aria-hidden />
                        </div>
                      )}
                    </div>
                    {imageProgress.showUnlockCta ? (
                      <Button
                        variant="hero"
                        className="shrink-0 h-9 px-3.5 sm:px-4 rounded-full text-[13px] sm:text-sm font-extrabold leading-tight whitespace-nowrap shadow-[0_4px_12px_hsl(var(--primary)/.35)]"
                        onClick={openPayModal}
                      >
                        끝까지 읽어주기 · {PRICE_LABEL}
                      </Button>
                    ) : (
                      imageProgress.showBadge &&
                      imageProgress.badgeText && (
                        <span className="shrink-0 text-[11px] font-semibold text-muted-foreground leading-snug">
                          {imageProgress.badgeText}
                        </span>
                      )
                    )}
                  </div>
                  {!hasPaidDigital && (
                    <p className="text-xs text-center text-muted-foreground">
                      무료 미리보기 {FREE_PREVIEW_PAGES}장 · <Lock className="inline w-3 h-3 -mt-0.5" aria-hidden /> {lockedPageCount}장 더
                    </p>
                  )}
                </div>

                {/* 내비 + 읽어주기 */}
                <div className="flex items-center gap-2.5 sm:gap-3">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={goToPrev}
                    disabled={currentPage === 0}
                    className="rounded-full bg-card shadow-md shrink-0 touch-target-lg h-[52px] w-[52px]"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </Button>
                  <div className="flex items-center gap-2 min-w-0 flex-[2]">
                    <ReadAloudPlayer
                      storyId={sessionStorage.getItem("dbStoryId") ?? "preview"}
                      pages={readAloudPages}
                      persona={persona}
                      onPageChange={(n) => {
                        setReadAloudPageNumber(n);
                        flipBookRef.current?.pageFlip()?.turnToPage(storyPageToFlipIndex(n, false));
                      }}
                      onPlayingChange={(playing) => {
                        setReadAloudPlaying(playing);
                        if (!playing) setReadAloudPageNumber(null);
                      }}
                      variant="hero"
                      size="lg"
                      fullWidth
                      playLabel="읽어줄게"
                      pauseLabel="잠깐 멈출게"
                      loadingLabel="준비 중…"
                      className="rounded-full h-[52px] shadow-[0_6px_16px_hsl(var(--primary)/.4)]"
                    />
                    <PersonaPicker
                      selected={persona}
                      onSelect={setPersona}
                      locked={!hasPaidDigital && readStoryPage > FREE_PREVIEW_PAGES}
                    />
                  </div>
                  <Button
                    size="icon"
                    onClick={handleGoToNext}
                    disabled={currentPage >= totalBookPages - 1}
                    className={cn(
                      "rounded-full shrink-0 touch-target-lg relative h-[52px] w-[52px]",
                      showLockOnNext
                        ? "bg-muted text-muted-foreground shadow-md"
                        : "bg-primary text-primary-foreground shadow-[0_6px_16px_hsl(var(--primary)/.5)]",
                    )}
                  >
                    <ChevronRight className="w-5 h-5" />
                    {showLockOnNext && (
                      <span className="absolute -top-1 -right-1 text-[10px]" aria-hidden>
                        <Lock className="w-2.5 h-2.5" aria-hidden />
                      </span>
                    )}
                  </Button>
                  {/* 가로 폰 전용 — 같은 라인에 둬서 별도 줄을 안 만든다 (데스크탑은 미노출) */}
                  <button
                    type="button"
                    onClick={() => setControlsHidden(true)}
                    aria-label="읽기 도구 숨기고 크게 보기"
                    className="hidden short:grid shrink-0 h-11 w-11 rounded-full bg-card shadow-md border border-border/50 place-items-center text-foreground active:scale-[0.97] transition-all duration-150 touch-target"
                  >
                    <Maximize2 className="w-5 h-5" aria-hidden />
                  </button>
                </div>
                  </>
                )}
              </div>
            )}

            {isMobile && storyPages.length > 0 && <div className="h-[4.75rem]" aria-hidden />}
          </div>

          {/* Completion Section — 데스크탑/모바일 공통 (결제 완료 화면) */}
          {/* short(가로 폰)에서는 숨김 — 읽기 화면은 스크롤 0으로 책+읽어주기만 남긴다.
              가로 폰은 폭이 넓어 !isMobile로 잡히므로 이 가드가 없으면 완료 섹션이 끼어든다. */}
          {/* pb-24: 모바일 고정 읽기 툴바(h-[4.75rem])가 마지막 카드(다음 모험 훅)를 덮지 않게
              섹션 자체에 클리어런스를 준다. 데스크탑은 고정 툴바가 없어 pb-8이면 충분. */}
          {(hasPaidDigital || !isMobile) && (
          <div className="mt-10 space-y-5 short:hidden pb-24 md:pb-8">
            {hasPaidDigital && imageGenStats.status !== "running" && (
              <div className="bg-gradient-to-br from-primary/8 to-peach/8 rounded-xl border border-primary/20 p-5 text-center space-y-3">
                <h3 className="font-medium text-foreground text-lg">
                  다 읽었어요!
                </h3>
                <p className="text-sm text-muted-foreground break-keep">
                  {authorName}의 동화책이 완성됐어요. 전체 {STORYBOOK_PAGE_COUNT}페이지가 내 책장에 저장됐어요.
                </p>
                {/* 이미지가 아직 생성 중이어도 강제 이동 없음 — 책장에서 나중에 봐도 됨을 안내 */}
                <p className="text-xs text-muted-foreground break-keep">
                  그림은 계속 만들어지고 있어요. 지금 나가도 <strong>내 책장에서 나중에 봐도 돼요</strong>.
                </p>
                <Button
                  variant="hero"
                  size="lg"
                  onClick={() => navigate("/my-library")}
                  className="w-full rounded-full touch-target-lg"
                >
                  <BookOpen className="w-4 h-4 mr-1.5" />
                  내 책장에서 보기
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  onClick={handleDownloadPdf}
                  disabled={isDownloadingPdf}
                  className="w-full rounded-full"
                >
                  {/* PDF는 이미지 20장을 받아 합치므로 가장 오래 걸리는 버튼이다 — 아이콘을
                      스피너로 바꿔 "돌고 있음"을 아이콘으로도 말한다(라벨만 바뀌면 멈춘 걸로 읽힌다). */}
                  {isDownloadingPdf ? (
                    <Loader2 className="w-4 h-4 mr-1.5 animate-spin" aria-hidden />
                  ) : (
                    <Download className="w-4 h-4 mr-1.5" />
                  )}
                  {isDownloadingPdf ? "PDF 만드는 중…" : "PDF 다운로드"}
                </Button>
              </div>
            )}

            {/* [F10] 결제 후 3문항 익명 서베이 — 완성 카드와 달리 이미지 생성 진행 여부와
                무관하게 렌더한다(만족도는 이야기·경험에 대한 질문). 제출·닫기 상태는 컴포넌트가
                로컬 저장소로 자체 관리 — 같은 책에 두 번 묻지 않는다. */}
            {hasPaidDigital && (
              <PostPaySurvey storyId={sessionStorage.getItem("dbStoryId")} />
            )}

            {/* Goods upsell — v2(굿즈)는 MVP 비노출 (절대룰 #1). ENABLE_PHYSICAL_GOODS로 게이트 */}
            {ENABLE_PHYSICAL_GOODS && (
            <div className="bg-card rounded-xl border border-border/60  p-5">
              <h3 className="font-bold text-foreground text-sm mb-1">
                {characterName || '주인공'}의 굿즈도 만들어보세요
              </h3>
              <p className="text-xs text-muted-foreground mb-3">
                스티커, 컬러링북, 퍼즐 등 다양한 굿즈
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate("/goods-shop")}
                className="rounded-xl"
              >
                <ShoppingBag className="w-3.5 h-3.5 mr-1.5" />
                굿즈 구경하기
              </Button>
            </div>
            )}

            {/* [F10] 다음 책 훅 — 완독(결제) 유저에겐 익명 ghost 버튼 대신 캐릭터를 앞세운
                제안 카드로. 재구매 루프의 진입점이라 감정 정점(완독 직후)에 놓는다. */}
            {hasPaidDigital && (
              <div className="bg-gradient-to-br from-sky/15 to-primary/10 rounded-xl border border-border/60 p-5 text-center space-y-2">
                <h3 className="font-bold text-foreground text-base break-keep">
                  {characterName?.trim() || "주인공"}의 다음 모험, 만들어 볼까요?
                </h3>
                {/* 🔴 "같은 주인공으로 이어서" 같은 기능 클레임 금지 — 캐릭터 재사용 기능은
                    없다(새 이야기는 캐릭터 만들기부터 시작). 실제 흐름만 말한다(F3 교훈). */}
                <p className="text-xs text-muted-foreground break-keep">
                  오늘처럼 아이가 대답하며 새로운 이야기를 만들어요.
                </p>
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => navigate("/")}
                  className="w-full rounded-full touch-target-lg font-bold"
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  다음 모험 만들기
                </Button>
              </div>
            )}

            {/* New story CTA — 미결제(데스크탑 무료 구간)에서만. 결제 유저는 위 제안 카드가 대체 */}
            {!hasPaidDigital && (
            <div className="text-center pt-2 pb-8">
              <Button
                variant="ghost"
                onClick={() => navigate("/")}
                className="text-muted-foreground hover:text-foreground rounded-full"
              >
                <Plus className="w-4 h-4 mr-1.5" />
                새 이야기 만들기
              </Button>
            </div>
            )}
          </div>
          )}
        </div>
      </main>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>제목 / 작가 수정</DialogTitle>
            <DialogDescription>
              이야기의 제목과 작가 이름을 변경할 수 있습니다.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="title">이야기 제목</Label>
              <Input id="title" value={storyTitle} onChange={(e) => setStoryTitle(e.target.value)} placeholder="이야기 제목을 입력하세요" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="author">작가 이름</Label>
              <Input id="author" value={authorName} onChange={(e) => setAuthorName(e.target.value)} placeholder="작가 이름을 입력하세요" />
            </div>
          </div>
          {/* [버튼 계층 통일] 팝업 7종 공통 규칙 — 위=hero 채움=주 동작, 아래=ghost 텍스트=물러나기.
              여기만 단색 코랄 + 흰 아웃라인이라 다른 팝업과 한 벌로 안 읽혔다. */}
          <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
            <Button onClick={handleSaveChanges} size="lg" variant="hero" className="w-full font-bold">
              저장
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsEditDialogOpen(false)}
              className="w-full text-muted-foreground"
            >
              취소
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Inline Payment Dialog (Model C) — 익명: 계정(step 1)→결제(step 2), 로그인: 결제만. 결제는 mock, Toss는 Phase 3D */}
      <Dialog open={showPayModal} onOpenChange={(o) => { if (!isPaying && !isCreatingAccount) setShowPayModal(o); }}>
        <DialogContent
          className="sm:max-w-[360px]"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          {payStep === "account" ? (
            /* ── STEP 1 · 계정 생성 (익명 전용) ── */
            <>
              <DialogHeader>
                <DialogTitle>이 책을 책장에 저장하려면 3초면 돼요</DialogTitle>
                <DialogDescription>
                  {authorName}의 동화책을 <strong>내 책장에 안전하게 보관</strong>해요. 이메일로 로그인해서 언제든 다시 볼 수 있어요.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-2 py-2">
                {/* 소셜 로그인 provider 배열 — 이메일만 활성. 카카오는 비즈심사 통과 후 배선(seam). */}
                {([
                  { id: "email", label: "이메일로 계속하기", enabled: true },
                  // { id: "kakao", label: "카카오로 계속하기", enabled: false }, // TODO(kakao): 비즈심사 통과 후 supabase OAuth 배선
                ] as const)
                  .filter((p) => !p.enabled)
                  .map((p) => (
                    <Button key={p.id} variant="outline" size="lg" disabled className="rounded-full">
                      {p.label} (준비 중)
                    </Button>
                  ))}

                {/* "PDF 발송용" 금지 — 이메일 발송 기능이 없다(2026-07-29 마케팅 감사 F3 형제 인스턴스, PR#536 검수 지적).
                    구현 전까지 이메일의 실제 용도(내 책장 로그인)만 적는다. */}
                <Label htmlFor="pay-email">이메일 <span className="text-xs text-muted-foreground">(내 책장 로그인용)</span></Label>
                <Input
                  id="pay-email"
                  type="email"
                  inputMode="email"
                  placeholder="example@email.com"
                  value={payEmail}
                  onChange={(e) => { setPayEmail(e.target.value); if (payEmailError) setPayEmailError(""); }}
                  className={payEmailError ? "border-destructive focus-visible:ring-destructive/30" : ""}
                  maxLength={255}
                  autoComplete="email"
                />
                <Label htmlFor="pay-password" className="mt-1">비밀번호 <span className="text-xs text-muted-foreground">(6자 이상)</span></Label>
                <Input
                  id="pay-password"
                  type="password"
                  placeholder="내 책장 로그인용 비밀번호"
                  value={payPassword}
                  onChange={(e) => { setPayPassword(e.target.value); if (payEmailError) setPayEmailError(""); }}
                  autoComplete="new-password"
                />
                {/* 라벨 필수 — placeholder만 두면 "비밀번호" 라벨 아래 입력이 2개 연달아 놓여
                    어느 칸이 확인란인지 화면으로 구분되지 않는다(결제 직전 단계). */}
                <Label htmlFor="pay-password-confirm" className="mt-1">비밀번호 확인</Label>
                <Input
                  id="pay-password-confirm"
                  type="password"
                  placeholder="위와 같은 비밀번호를 한 번 더"
                  value={payPasswordConfirm}
                  onChange={(e) => { setPayPasswordConfirm(e.target.value); if (payEmailError) setPayEmailError(""); }}
                  autoComplete="new-password"
                />
                {requiresConsent && (
                  <TermsAgreementCheckbox
                    checked={agreedTerms}
                    onChange={(checked) => { setAgreedTerms(checked); if (payEmailError) setPayEmailError(""); }}
                  />
                )}
                {payEmailError && <p className="text-xs text-destructive">{payEmailError}</p>}
                {/* 링크로 보여야 한다 — 회색 평문이면 본문 안내와 구분이 안 돼, 이미 가입한
                    사용자가 이 경로를 못 찾고 중복가입 시도 → 실패 → 이탈한다. */}
                <p className="text-xs text-muted-foreground text-left mt-0.5">
                  이미 계정이 있으세요?{" "}
                  {/* returnTo: 로그인 후 이 미리보기로 복귀 — 없으면 /my-library 착지로
                      결제 의사 유저가 3화면 밖으로 밀려나 길을 잃는다(감사 P0-2②).
                      미리보기 상태는 sessionStorage(generatedStorybook 등) 기반이라 같은 탭 복귀 시 보존. */}
                  <button
                    onClick={() => navigate(`/login?returnTo=${encodeURIComponent("/story-studio/preview")}`)}
                    className="text-primary font-semibold underline underline-offset-2 hover:text-primary/80"
                  >
                    로그인 후 결제하기
                  </button>
                </p>
              </div>
              <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
                <Button
                  variant="hero"
                  size="lg"
                  onClick={handleAccountSubmit}
                  disabled={isCreatingAccount}
                  className="w-full font-sans font-bold"
                >
                  {/* 계정 생성도 네트워크 왕복이라 같은 이유로 스피너를 준다(결제 버튼과 동일 문법). */}
                  {isCreatingAccount ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
                      계정 만드는 중...
                    </>
                  ) : (
                    "다음"
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowPayModal(false)}
                  disabled={isCreatingAccount}
                  className="w-full text-muted-foreground"
                >
                  취소
                </Button>
              </DialogFooter>
            </>
          ) : !adultVerified ? (
            /* ── STEP 1.5 · 어른 확인 (로그인 fast-path 전용 — 감사 P0-3) ──
                계정 생성 경로는 4필드 타이핑이 어른 확인을 겸하므로 이 화면을 안 거친다. */
            <>
              <DialogHeader>
                <DialogTitle>전체 동화책 받기</DialogTitle>
                {/* [2026-07-30] 부제는 화면에서 뺀다 — 바로 아래 상품 카드가 같은 내용을
                    체크리스트로 이미 말하고 있어 중복이었다. a11y용으로만 남긴다
                    (Radix Dialog는 Description이 없으면 aria-describedby 경고를 낸다). */}
                <DialogDescription className="sr-only">
                  전체 {STORYBOOK_PAGE_COUNT}페이지 삽화와 PDF를 완성해 내 책장에 저장합니다.
                </DialogDescription>
              </DialogHeader>
              <ParentalGate onVerified={() => setAdultVerified(true)} />
              <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowPayModal(false)}
                  className="w-full text-muted-foreground"
                >
                  취소
                </Button>
              </DialogFooter>
            </>
          ) : (
            /* ── STEP 2 · 결제 시트 (로그인 유저는 이 단계만 — 이메일 재입력 없음) ── */
            <>
              <DialogHeader>
                <DialogTitle>전체 동화책 받기</DialogTitle>
                {/* [2026-07-30] 부제는 화면에서 뺀다 — 바로 아래 상품 카드가 같은 내용을
                    체크리스트로 이미 말하고 있어 중복이었다. a11y용으로만 남긴다
                    (Radix Dialog는 Description이 없으면 aria-describedby 경고를 낸다). */}
                <DialogDescription className="sr-only">
                  전체 {STORYBOOK_PAGE_COUNT}페이지 삽화와 PDF를 완성해 내 책장에 저장합니다.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-2 py-3">
                {/* [정렬] 이전에는 좌(이름+설명) ↔ 우(가격) 좌우 배치라, 390px에서 설명이 2줄로
                    감기면 가격이 두 줄 사이에 어정쩡하게 걸렸다. 가격을 제품명과 같은 baseline에
                    두고 설명은 아래 전폭으로 내린다 — 감기든 말든 가격 정렬이 흔들리지 않는다. */}
                <div className="rounded-xl border border-border/60 bg-card px-4 py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    {/* [F8] 일반 상품명 대신 아이의 작품명 — "《제목》 — {이름} 작가의 동화책".
                        truncate 유지: 제목이 길어도 가격 정렬이 안 흔들린다. */}
                    <p className="font-medium text-foreground text-sm truncate">
                      {checkoutDisplayName(storyTitle, authorName)}
                    </p>
                    <p className="font-bold text-foreground whitespace-nowrap">
                      ₩{DIGITAL_STORY_PRODUCT.price.toLocaleString()}
                    </p>
                  </div>
                  {/* [F8] 한 줄 설명 → 수량화 가치 스택. 문구 단일 소스 = checkoutProduct */}
                  <div className="mt-2">
                    <CheckoutValueStack />
                  </div>
                </div>

                {/* [F8] 부모 대상 설득 문단(발달 근거) — 보증은 아래 RefundNotice가 담당(중복 금지) */}
                <CheckoutParentNote />

                {/* 전상법 17조 6항 요건 ① — 결제 버튼 근처의 환불 제한 고지. 고지가 없으면 제한이 무효다. */}
                <RefundNotice />

                {/* 로그인 유저는 계정 만들기 단계를 건너뛰므로 동의 체크박스가 여기에 있어야 한다.
                    이미 현재 버전에 동의한 유저에게는 표시하지 않는다(재동의 강요 방지). */}
                {requiresConsent && (
                  <TermsAgreementCheckbox
                    checked={agreedTerms}
                    onChange={(checked) => { setAgreedTerms(checked); if (payEmailError) setPayEmailError(""); }}
                  />
                )}

                {payEmailError && <p className="text-xs text-destructive">{payEmailError}</p>}
              </div>
              <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
                <Button
                  variant="hero"
                  size="lg"
                  onClick={handlePayment}
                  disabled={isPaying}
                  className="w-full font-sans font-bold"
                >
                  {/* [감사 P2] 진행 표시가 텍스트 교체뿐이라 "멈춘 화면"으로 읽혔다. 지금은 mock이라
                      짧지만 Toss 실결제가 붙으면 수 초 정적이 된다 — 돈을 낸 직후라 가장 비싼 정적이다.
                      스피너는 기능성 모션이라 reduced-motion에서도 유지된다(index.css 정책). */}
                  {isPaying ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
                      결제 처리 중...
                    </>
                  ) : (
                    `₩${DIGITAL_STORY_PRODUCT.price.toLocaleString()} 결제하기`
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowPayModal(false)}
                  disabled={isPaying}
                  className="w-full text-muted-foreground"
                >
                  취소
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PreviewStory;
