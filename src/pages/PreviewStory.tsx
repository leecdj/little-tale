import { Button } from "@/components/ui/button";
import { IllustrationPlaceholder } from "@/components/ui/IllustrationPlaceholder";
import { Mascot } from "@/components/ui/Mascot";
import { ImageGenLoader } from "@/components/ImageGenLoader";
import { ArrowLeft, Edit, ChevronLeft, ChevronRight, Download, Lock, BookOpen, RefreshCw, Plus, ShoppingBag } from "lucide-react";
import { DIGITAL_STORY_PRODUCT } from "@/lib/checkoutProduct";
import { useNavigate, useParams } from "react-router-dom";
import { useState, useEffect, useRef, useCallback, forwardRef, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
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
import { toEdgeCharacterPayload, type StoryCreationData } from "@/lib/bookTypes";
import { useIsMobile } from "@/hooks/use-mobile";
import { FREE_PREVIEW_PAGES, STORYBOOK_PAGE_COUNT, ENABLE_PHYSICAL_GOODS } from "@/lib/storyConstants";
import { PersonaPicker } from "@/components/PersonaPicker";
import { ReadAloudPlayer } from "@/components/ReadAloudPlayer";
import type { Persona } from "@/lib/voicePersonas";
import { markInProgressPaid, completeStory as dbCompleteStory } from "@/lib/storyPersistence";
import { fetchWithTimeout } from "@/lib/fetchWithTimeout";
import {
  isPreviewAsyncFlowEnabled,
  foregroundRange,
  backgroundRange,
  isTextLocked,
  toPriorPages,
  type PageRange,
} from "@/lib/previewAsync";
import { upgradeToEmailAccount } from "@/lib/auth";
import { useAuth } from "@/hooks/useAuth";
import { uploadStoryImage } from "@/lib/uploadStoryImage";
import { computeSquareFlipDims } from "@/lib/flipbookDims";
import type { Json } from "@/integrations/supabase/types";
import { cn } from "@/lib/utils";

const PRICE_LABEL = `₩${DIGITAL_STORY_PRODUCT.price.toLocaleString("ko-KR")}`;

/** flip 인덱스 → 스토리 페이지 번호 (표지=0, 본문 1..N) */
function flipIndexToStoryPage(flipIndex: number, totalFlipPages: number): number {
  if (flipIndex <= 0) return 0;
  if (flipIndex >= totalFlipPages - 1) return STORYBOOK_PAGE_COUNT;
  return Math.ceil(flipIndex / 2);
}

// react-pageflip 페이지는 forwardRef 필수.
// Model C 펼침(spread): 왼쪽=그림 페이지(ImagePage), 오른쪽=글 페이지(TextPage).
const PAGE_SHELL =
  "h-full relative overflow-hidden rounded-lg border border-black/[0.06] " +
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
  onRetry?: () => void;
}>(({ page, isLocked, onRetry }, ref) => (
  <div ref={ref} className="book-page h-full">
    <div className={`${PAGE_SHELL_LEFT} flex items-center justify-center overflow-hidden`}>
      <div className="absolute left-0 top-0 bottom-0 w-2.5 z-10 bg-gradient-to-r from-amber-200/35 to-transparent pointer-events-none" />
      <div className="w-full h-full overflow-hidden bg-gradient-to-br from-lilac/12 via-sky/10 to-mint/12 flex items-center justify-center">
        {isLocked ? (
          <div className="flex flex-col items-center justify-center gap-2.5 text-muted-foreground/70 px-4 text-center">
            <div className="w-14 h-14 rounded-full bg-white/80 shadow-md grid place-items-center">
              <Lock className="w-7 h-7" aria-hidden />
            </div>
            <p className="text-sm font-serif leading-snug break-keep">
              이 장면도 곧 예쁜 그림이 돼요
            </p>
            <p className="text-[11px] font-serif text-muted-foreground/50">
              전체 {STORYBOOK_PAGE_COUNT}장 중 {page.number}장째
            </p>
          </div>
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
            <p className="text-sm font-serif text-muted-foreground leading-snug break-keep">
              그림이 잠깐 쉬어가고 있어요
            </p>
            {onRetry && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetry}
                className="rounded-full font-serif"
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
  childName?: string;
  onPayClick?: () => void;
}>(({ page, isLocked, isReadAloudHighlight, childName, onPayClick }, ref) => {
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
          <div className="flex flex-col items-center gap-4 text-center max-w-sm mx-auto">
            <h3 className="font-serif text-lg sm:text-xl text-ink break-keep leading-snug">
              {childName || "우리 아이"}의 이야기, 끝까지 읽어줄까요?
            </h3>
            <p className="text-sm text-muted-foreground break-keep leading-relaxed">
              지금 {FREE_PREVIEW_PAGES}장을 미리 읽었어요. 나머지 {STORYBOOK_PAGE_COUNT - FREE_PREVIEW_PAGES}장을 열면 그림과 읽어주기까지 모두 완성돼요.
            </p>
            <ul className="text-left text-sm space-y-1.5 w-full text-foreground/85">
              <li>✓ {STORYBOOK_PAGE_COUNT}장 완결 이야기와 삽화 전부</li>
              <li>✓ 5가지 목소리로 읽어주기</li>
              <li>✓ 내 책장에 저장 · 언제든 다시 읽기</li>
            </ul>
            <Button
              variant="hero"
              className="w-full h-12 rounded-full touch-target-lg"
              onClick={onPayClick}
            >
              끝까지 읽어주기 · {PRICE_LABEL}
            </Button>
            <p className="text-[10.5px] font-semibold text-muted-foreground">
              한 번 결제로 평생 소장
            </p>
          </div>
        ) : (
          <p
            className={cn(
              "text-[22px] sm:text-[25px] leading-[1.85] text-foreground/90 font-serif text-center break-keep transition-colors duration-300",
              isReadAloudHighlight && "bg-primary/10 rounded-lg px-2 py-1",
            )}
          >
            {firstChar && <span className="drop-cap">{firstChar}</span>}
            {restContent}
          </p>
        )}
      </div>
      <div className="flex-shrink-0 text-center pb-4">
        <span className="text-[11px] sm:text-xs text-muted-foreground/55 font-serif tracking-wide">
          {page.number} / {STORYBOOK_PAGE_COUNT}
        </span>
      </div>
    </div>
  </div>
  );
});
TextPage.displayName = "TextPage";

/**
 * 요정 대기 화면 — 미리보기 async split에서 첫 페이지가 준비되기 전(포그라운드 생성 중) 표시.
 * ⚠️ Lottie placeholder(CSS 애니). 화려한 bespoke 요정 비주얼은 §8.3 디자인 패스에서 교체 예정.
 */
const FairyWaiting = ({ childName, phase }: { childName?: string; phase: "foreground" | "background" | "error" }) => {
  const who = childName?.trim() ? childName.trim() : "우리 아이";
  if (phase === "error") {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
        <div className="text-5xl">😢</div>
        <p className="text-base font-semibold text-foreground">동화책을 만들지 못했어요</p>
        <p className="text-sm text-muted-foreground">잠시 후 다시 시도해주세요.</p>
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
  return fromCustom || fromStored || "어린 작가";
}

function pickPreviewCoverUrl(storyData: { messages?: Array<{ previewImageUrl?: string }> } | null): string | undefined {
  const fromMsg = storyData?.messages?.find((m) => typeof m.previewImageUrl === "string" && m.previewImageUrl.length > 10);
  return fromMsg?.previewImageUrl;
}

// Cover page — Q3 미리보기 삽화(있으면) + 기존 따뜻한 표지 톤
const CoverPage = forwardRef<HTMLDivElement, { title: string; author: string; coverImageUrl?: string }>(
  ({ title, author, coverImageUrl }, ref) => (
    <div ref={ref} className="book-page h-full" data-density="hard">
      <div
        className="h-full flex flex-col items-center justify-center bg-gradient-to-br from-primary/20 via-lilac/20 to-peach/20 p-6 sm:p-10 relative rounded-lg border border-black/[0.06]
        shadow-[inset_0_1px_0_rgba(255,255,255,0.5),4px_0_28px_-8px_rgba(0,0,0,0.15),0_14px_36px_-10px_rgba(0,0,0,0.2)] overflow-hidden"
      >
        {coverImageUrl ? (
          <>
            <img src={coverImageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent pointer-events-none" />
            <div className="relative text-center space-y-3 px-2 mt-auto w-full pb-2">
              <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-white font-serif leading-snug drop-shadow-md break-keep">
                {title}
              </h2>
              <p className="text-sm text-white/85 font-serif">{author} 작가</p>
            </div>
          </>
        ) : (
          <div
            className="relative h-full w-full grid place-items-center text-center p-8
              bg-[linear-gradient(160deg,hsl(var(--primary)/.18),hsl(var(--sky)/.2)_55%,hsl(var(--peach)/.2))]"
          >
            <div>
              <div className="w-11 h-0.5 bg-gold mx-auto mb-5" />
              <h2 className="font-serif text-2xl sm:text-3xl leading-[1.25] text-ink break-keep">
                {title}
              </h2>
              <div className="w-11 h-0.5 bg-gold mx-auto my-5" />
              <p className="font-serif text-sm text-muted-foreground">{author} 작가</p>
            </div>
          </div>
        )}
      </div>
    </div>
  ),
);
CoverPage.displayName = "CoverPage";

// Back cover — 시각 축하만 (CTA는 완성 섹션)
const BackCover = forwardRef<HTMLDivElement, { title: string; author: string }>(
  ({ title, author }, ref) => (
    <div ref={ref} className="book-page h-full" data-density="hard">
      <div
        className="h-full grid place-items-center rounded-lg overflow-hidden text-center text-white relative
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
          <div className="w-[72px] h-[72px] mx-auto mb-4 rounded-full bg-white/20 grid place-items-center text-4xl animate-bob">
            🎉
          </div>
          <p className="font-serif text-2xl mb-1.5">다 읽었어요!</p>
          <p className="text-sm font-semibold opacity-95 break-keep leading-relaxed">
            {author}의 첫 동화책이 완성됐어요.
          </p>
          <p className="text-xs opacity-80 mt-3 font-serif">{title}</p>
        </div>
      </div>
    </div>
  ),
);
BackCover.displayName = "BackCover";

const IMAGE_GEN_CONCURRENCY = 5; // 페이지 이미지 병렬 생성 수 (Gemini rate limit 안에서 속도↑)
/** 첫 시도 실패 후 최대 재시도 횟수(총 시도 = 1 + 이 값). Gemini 503 과부하 대비 여유 */
const IMAGE_GEN_MAX_RETRIES = 3;
/** 재시도 지수 백오프 기준(ms): 800 → 1600 → 3200. 일시 과부하 회복 시간 확보 */
const IMAGE_RETRY_DELAY_MS = 800;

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
  const flipBookRef = useRef<{ pageFlip: () => { flipPrev: () => void; flipNext: () => void; turnToPage: (page: number) => void } } | null>(null);
  const isMountedRef = useRef(true);
  const imageRequestControllersRef = useRef<AbortController[]>([]);

  const [currentPage, setCurrentPage] = useState(0);
  // 읽어주기: 페르소나(연속재생·페이지 인덱스는 ReadAloudPlayer가 내부 관리, onPageChange로 책장 넘김)
  const [persona, setPersona] = useState<Persona>("grandma");
  const [readAloudPlaying, setReadAloudPlaying] = useState(false);
  const [readAloudPageNumber, setReadAloudPageNumber] = useState<number | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [storyTitle, setStoryTitle] = useState("");
  const [authorName, setAuthorName] = useState("어린 작가");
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
  const [storyData, setStoryData] = useState<StoryCreationData | null>(null);
  /** 이미지 요청 시점에 React state(storyData)가 아직 비어 있을 수 있어, 파싱 직후 동기로 채움 */
  const storyPayloadRef = useRef<StoryCreationData | null>(null);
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

  useEffect(() => {
    window.scrollTo(0, 0);

    // Phase 3C: 책장에서 /preview/:id로 들어오면 DB에서 저장된 책 로드 (저장된 URL이라 재생성 0).
    if (routeStoryId && routeStoryId !== 'current') {
      supabase.from('stories').select('*').eq('id', routeStoryId).maybeSingle().then(({ data }) => {
        if (!data) return;
        const dbPages = ((data.pages as unknown) as Array<{ pageNumber: number; content: string; imagePrompt?: string | null; imageUrl?: string | null }> | null) || [];
        setStoryTitle((data.final_title as string | null) || (data.title as string | null) || '나만의 동화책');
        if (typeof data.cover_image_url === "string" && data.cover_image_url.length > 10) {
          setCoverImageUrl(data.cover_image_url);
        }
        // self-heal용 앵커 복원 (DB의 character_data + story_bible) — 누락 페이지 재생성 시 같은 캐릭터로
        storyPayloadRef.current = {
          character: data.character_data,
          theme: data.theme,
          language: data.language,
          storyBible: data.story_bible,
          visualAnchorBible: data.story_bible,
        } as unknown as StoryCreationData;
        const loaded = dbPages.map((p) => ({
          number: p.pageNumber,
          content: p.content,
          imagePrompt: p.imagePrompt || undefined,
          imageUrl: p.imageUrl || undefined,
          isGeneratingImage: false,
        }));
        setStoryPages(loaded);
        // ③ 결제상태 정합(one-way door): 미리보기 async flow ON에선 완성 = 결제완료(완성을 결제 후로 미룸)이므로
        // payment_status='paid'만 잠금해제. flag OFF에선 현행(완성책=해제) 유지 — OFF 플로우 회귀 방지.
        setHasPaidDigital(isPreviewAsyncFlowEnabled() ? (data.payment_status as string) === 'paid' : true);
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
    
    // 미리보기 async split(flag ON): StoryStudio가 미리 생성한 책(generatedStorybook)이 없고
    // 생성 바디(storyGenRequestBase)만 넘긴 경우 → 여기서 첫N장 포그라운드 + 나머지 백그라운드 생성.
    if (isPreviewAsyncFlowEnabled() && !storedStorybook && sessionStorage.getItem("storyGenRequestBase")) {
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
        // Model C (Phase 3A): 무료 미리보기 페이지(표지+2p)만 즉시 생성. 나머지는 결제 후(handleInlinePay).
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

  /** 단일 API 호출 — 성공 시 imageUrl, 실패 시 throw (재시도는 호출 측) */
  const fetchPageImageOnce = useCallback(async (pageNumber: number, imagePrompt: string): Promise<string> => {
    const payload = storyPayloadRef.current ?? storyData;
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
    const referenceImageDataUrl = pickPortraitDataUrlFromPayload(payload);
    const referenceImageUrl = pickPortraitUrlFromPayload(payload);

    const controller = new AbortController();
    imageRequestControllersRef.current.push(controller);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-images`,
        {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            type: "page",
            pageNumber,
            pageSceneDescription: imagePrompt,
            character:
              toEdgeCharacterPayload(
                payload?.character,
                payload?.customCharacter,
              ) ?? payload?.character ?? undefined,
            theme: typeof payload?.theme === "string" ? payload.theme : "adventure",
            storyBible: imageStoryBible || undefined,
            visualAnchorBible: imageStoryBible || undefined,
            referenceImageDataUrl,
            referenceImageUrl,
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
      toast({
        title: "다시 시도해 주세요",
        description: "그림 생성이 잠시 지연되고 있어요. 잠깐 후 한 번 더 눌러주세요.",
      });
    }
  }, [fetchPageImageOnce, toast]);

  const generateAllImages = async (pages: StoryPageRow[]) => {
    const targets = pages.filter((p) => p.imagePrompt && !p.imageUrl);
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
      while (isMountedRef.current) {
        const i = nextIndex++;
        if (i >= targets.length) break;

        const page = targets[i]!;
        const { number: pageNumber, imagePrompt } = page;
        if (!imagePrompt) continue;

        setStoryPages((prev) =>
          prev.map((p) => (p.number === pageNumber ? { ...p, isGeneratingImage: true } : p)),
        );

        let ok = false;
        for (let attempt = 0; attempt <= IMAGE_GEN_MAX_RETRIES; attempt++) {
          if (!isMountedRef.current) return;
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

    await Promise.all(
      Array.from({ length: IMAGE_GEN_CONCURRENCY }, () => processNext()),
    );

    if (!isMountedRef.current) { genInFlightRef.current = false; return; }

    setImageGenStats((prev) => ({ ...prev, status: "done" }));

    if (failed > 0) {
      toast({
        title: "일부 삽화를 건너뛰었어요",
        description: `${failed}개 페이지는 이미지 없이 보여요. 나머지 ${succeeded}장은 생성됐어요.`,
        variant: failed === targets.length ? "destructive" : "default",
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

    try {
      // 1) 포그라운드: 무료 미리보기 N장 (되는대로 표시 + 이미지 생성)
      setPreviewTextGen("foreground");
      const fg = await callGenerateStoryPages(base, foregroundRange(FREE_PREVIEW_PAGES));
      if (!isMountedRef.current) return;
      setStoryPages(fg);
      storyPagesRef.current = fg;
      void generateAllImages(fg); // 무료 2장 이미지
      // 완성 화면 재열람(handleInlinePay·완료 CTA)이 쓰는 generatedStorybook 채움 — 첫N장부터.
      sessionStorage.setItem("generatedStorybook", JSON.stringify({
        title: bookTitle,
        pages: fg.map((p) => ({ pageNumber: p.number, content: p.content, imagePrompt: p.imagePrompt })),
      }));

      // 2) 백그라운드: 나머지 텍스트 (priorPages=첫N장 → 문체 연속). 이미지는 결제 시(비용).
      setPreviewTextGen("background");
      const bg = await callGenerateStoryPages(
        base,
        backgroundRange(FREE_PREVIEW_PAGES, STORYBOOK_PAGE_COUNT),
        toPriorPages(fg),
      );
      if (!isMountedRef.current) return;
      const merged = [...fg, ...bg].sort((a, b) => a.number - b.number);
      setStoryPages(merged);
      storyPagesRef.current = merged;
      setPreviewTextGen("done");
      sessionStorage.setItem("generatedStorybook", JSON.stringify({
        title: bookTitle,
        pages: merged.map((p) => ({ pageNumber: p.number, content: p.content, imagePrompt: p.imagePrompt })),
      }));
    } catch (e) {
      console.error("[preview-async] 텍스트 생성 실패:", e);
      if (isMountedRef.current && storyPagesRef.current.length === 0) {
        setPreviewTextGen("error");
        toast({ title: "동화책 생성에 실패했어요", description: "잠시 후 다시 시도해주세요.", variant: "destructive" });
      }
    }
  }, [callGenerateStoryPages, toast]);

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


  const handleFlip = useCallback((e: { data: number }) => {
    setCurrentPage(e.data);
  }, []);

  const goToPrev = () => flipBookRef.current?.pageFlip()?.flipPrev();
  const goToNext = () => flipBookRef.current?.pageFlip()?.flipNext();

  // Total pages = cover + story pages + back cover
  // 펼침 구조: 스토리 페이지당 그림+글 2장 + 표지 + 뒷표지
  const totalBookPages = storyPages.length * 2 + 2;

  const [hasPaidDigital, setHasPaidDigital] = useState(
    () => typeof sessionStorage !== "undefined" && sessionStorage.getItem("hasPaid") === "true",
  );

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
  const [showPayModal, setShowPayModal] = useState(false);
  const [payEmail, setPayEmail] = useState("");
  const [payPassword, setPayPassword] = useState("");
  const [payPasswordConfirm, setPayPasswordConfirm] = useState("");
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [payEmailError, setPayEmailError] = useState("");
  const [isPaying, setIsPaying] = useState(false);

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

  const handleInlinePay = async () => {
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payEmail.trim());
    if (!emailOk) {
      setPayEmailError("올바른 이메일 주소를 입력해주세요");
      return;
    }
    // 익명(=가입) 시에만 비번/약관 검증. 이미 로그인 상태면 결제만.
    if (isAnonymous) {
      if (payPassword.length < 6) {
        setPayEmailError("비밀번호는 6자 이상이어야 해요");
        return;
      }
      if (payPassword !== payPasswordConfirm) {
        setPayEmailError("비밀번호가 일치하지 않아요");
        return;
      }
      if (!agreedTerms) {
        setPayEmailError("약관에 동의해주세요");
        return;
      }
    }
    setPayEmailError("");
    setIsPaying(true);

    // Model C: 익명일 때만 정식 계정으로 업그레이드 (이미 로그인 상태면 스킵 — updateUser가 이메일변경이 돼버림).
    // 이메일 중복 등 실패 시 mock 결제 전에 빠져나감.
    const { data: { user } } = await supabase.auth.getUser();
    if (user?.is_anonymous) {
      const up = await upgradeToEmailAccount(payEmail, payPassword);
      if (!up.ok) {
        setPayEmailError(/already|registered|exists/i.test(up.error || "")
          ? "이미 가입된 이메일이에요. 로그인 후 결제해주세요."
          : (up.error || "가입에 실패했어요"));
        setIsPaying(false);
        return;
      }
    }

    await new Promise((r) => setTimeout(r, 1500)); // mock (Toss는 Phase 3D)
    sessionStorage.setItem("hasPaid", "true");
    // 결제 표시(payment_status=paid)는 row가 아직 in-progress일 때 매칭돼야 하므로 완성표시보다 먼저.
    await markInProgressPaid();
    // ③ one-way door: 미리보기 async flow에선 완성표시(status=completed)를 결제 후로 미룬다.
    // → 미결제 2장 row는 in-progress(책장/reopen 미노출)로 남아 미결제 노출을 원천 차단.
    if (isPreviewAsyncFlowEnabled()) {
      const dbStoryId = sessionStorage.getItem("dbStoryId");
      if (dbStoryId) {
        const pagesForDb = storyPagesRef.current.map((p) => ({
          pageNumber: p.number,
          content: p.content,
          imagePrompt: p.imagePrompt ?? null,
          imageUrl: p.imageUrl && !p.imageUrl.startsWith("data:") ? p.imageUrl : null,
        }));
        await dbCompleteStory(dbStoryId, storyTitle, pagesForDb as unknown as Json, pagesForDb[0]?.imageUrl ?? null);
      }
    }
    setHasPaidDigital(true);
    setIsPaying(false);
    setShowPayModal(false);
    toast({ title: "결제 완료! 🎉", description: "전체 동화책 삽화를 만들고 있어요." });
    // 잠금 해제된 나머지 페이지 이미지 생성. 최신 스냅샷(storyPagesRef)으로 stale 방지 +
    // 무료생성이 아직 진행 중이면 single-flight 가드가 끝난 뒤 자동 재실행.
    generateAllImages(storyPagesRef.current);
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
  }, [storyPages, hasPaidDigital]);

  /** 펼침 너비 95vw·최대 1200px, 정사각 페이지 (모바일은 한 장씩) */
  const [flipDims, setFlipDims] = useState(() => {
    if (typeof window === "undefined") return { pageW: 400, pageH: 400 };
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    return computeSquareFlipDims(vw, vh, vw < 768);
  });

  useEffect(() => {
    const measure = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setFlipDims(computeSquareFlipDims(vw, vh, isMobile));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [isMobile]);

  const bookWidth = flipDims.pageW;
  const bookHeight = flipDims.pageH;

  const lastFreeFlipPage = FREE_PREVIEW_PAGES * 2;
  const showLockOnNext = !hasPaidDigital && currentPage === lastFreeFlipPage;
  const readStoryPage = flipIndexToStoryPage(currentPage, totalBookPages);
  const ribbonPct =
    readStoryPage > 0
      ? (Math.min(readStoryPage, STORYBOOK_PAGE_COUNT) / STORYBOOK_PAGE_COUNT) * 100
      : 0;
  const lockZonePct = (FREE_PREVIEW_PAGES / STORYBOOK_PAGE_COUNT) * 100;
  const lockedPageCount = STORYBOOK_PAGE_COUNT - FREE_PREVIEW_PAGES;

  const readAloudPages = useMemo(
    () =>
      (hasPaidDigital ? storyPages : storyPages.slice(0, FREE_PREVIEW_PAGES)).map((p) => ({
        number: p.number,
        content: p.content,
      })),
    [storyPages, hasPaidDigital],
  );

  const handleGoToNext = () => {
    if (!hasPaidDigital && currentPage === lastFreeFlipPage) {
      setShowPayModal(true);
      return;
    }
    goToNext();
  };

  const gateChildName = characterName || authorName;

  return (
    <div className="min-h-screen relative bg-background">
      {/* Header — simplified */}
      <header className="bg-card/90 backdrop-blur-xl border-b border-border/50 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="h-9 w-9 p-0 rounded-xl">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <h1 className="text-base font-bold text-foreground">{storyTitle}</h1>
          <div className="flex items-center gap-1.5">
            <Button variant="ghost" size="sm" className="h-9 w-9 p-0 rounded-xl" onClick={() => setIsEditDialogOpen(true)}>
              <Edit className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Story Preview — 웜 무대 */}
      <main className="relative w-full max-w-[min(100%,1280px)] mx-auto">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[340px]
            bg-[radial-gradient(520px_300px_at_50%_-40px,hsl(45_90%_90%/.85),transparent)]"
          aria-hidden
        />
        <div
          className="relative px-[2.5vw] sm:px-4 py-6 sm:py-10
            bg-[radial-gradient(120%_90%_at_50%_8%,hsl(var(--stage-top)),hsl(28_40%_82%)_62%,hsl(var(--stage-bottom)))]"
        >
          <div className="text-center mb-6 sm:mb-8">
            <p className="text-sm sm:text-base text-muted-foreground font-serif">
              {authorName} 작가의 이야기
            </p>
          </div>

          <div className="flex flex-col items-center w-full">
            <div
              className="relative mx-auto"
              style={{
                width: isMobile ? bookWidth + 8 : bookWidth * 2 + 8,
                maxWidth: "min(95vw, 1200px)",
              }}
            >
              {/* 하드커버 보드 */}
              {storyPages.length > 0 && (
                <>
                  <div
                    className="absolute -inset-x-4 -top-3.5 -bottom-5 rounded-2xl
                      bg-gradient-to-br from-hardcover-hi to-hardcover
                      shadow-[0_26px_54px_rgba(40,20,10,.4),inset_0_1px_0_rgba(255,255,255,.14)]"
                    aria-hidden
                  />
                  <div
                    className="absolute -inset-x-2 -top-1.5 -bottom-2.5 rounded-xl border-[1.5px] border-gold/50"
                    aria-hidden
                  />
                  <div
                    className="absolute -left-1.5 inset-y-1.5 w-1.5 rounded-l
                      bg-[repeating-linear-gradient(180deg,hsl(40_30%_90%)_0_2px,hsl(40_22%_82%)_2px_4px)]"
                    aria-hidden
                  />
                  <div
                    className="absolute -right-1.5 inset-y-1.5 w-1.5 rounded-r
                      bg-[repeating-linear-gradient(180deg,hsl(40_30%_90%)_0_2px,hsl(40_22%_82%)_2px_4px)]"
                    aria-hidden
                  />
                </>
              )}
              <div
                className="relative rounded-xl"
                style={{
                  filter: "drop-shadow(0 22px 40px rgba(0,0,0,0.18)) drop-shadow(0 8px 16px rgba(0,0,0,0.08))",
                }}
              >
              {/* 미리보기 async split: 첫 페이지 준비 전엔 요정 대기 화면 */}
              {storyPages.length === 0 && previewTextGen !== "idle" && previewTextGen !== "done" && (
                <FairyWaiting childName={authorName} phase={previewTextGen === "background" ? "background" : previewTextGen === "error" ? "error" : "foreground"} />
              )}
              {storyPages.length > 0 && (
                <HTMLFlipBook
                  ref={flipBookRef}
                  width={bookWidth}
                  height={bookHeight}
                  size="fixed"
                  minWidth={isMobile ? 260 : 260}
                  maxWidth={bookWidth}
                  minHeight={Math.min(bookHeight, 440)}
                  maxHeight={bookHeight}
                  showCover={true}
                  mobileScrollSupport={true}
                  onFlip={handleFlip}
                  className="rounded-xl"
                  style={{}}
                  startPage={0}
                  drawShadow={true}
                  flippingTime={780}
                  usePortrait={isMobile}
                  startZIndex={0}
                  autoSize={false}
                  maxShadowOpacity={0.45}
                  useMouseEvents={true}
                  swipeDistance={28}
                  clickEventForward={true}
                  showPageCorners={true}
                  disableFlipByClick={false}
                >
                  {/* Cover */}
                  <CoverPage title={storyTitle} author={authorName} coverImageUrl={coverImageUrl} />

                  {/* Story Pages — 펼침: 왼쪽 그림(ImagePage) + 오른쪽 글(TextPage) */}
                  {storyPages.flatMap((page) => [
                    <ImagePage
                      key={`img-${page.number}`}
                      page={page}
                      isLocked={page.number > FREE_PREVIEW_PAGES && !hasPaidDigital}
                      onRetry={() => retryPageImage(page.number, page.imagePrompt)}
                    />,
                    <TextPage
                      key={`txt-${page.number}`}
                      page={page}
                      isLocked={isPreviewAsyncFlowEnabled() && isTextLocked(page.number, FREE_PREVIEW_PAGES, hasPaidDigital)}
                      isReadAloudHighlight={readAloudPlaying && readAloudPageNumber === page.number}
                      childName={gateChildName}
                      onPayClick={() => setShowPayModal(true)}
                    />,
                  ])}

                  <BackCover title={storyTitle} author={authorName} />
                </HTMLFlipBook>
              )}
              </div>
            </div>

            {/* 리딩 리본 + 읽기 컨트롤 클러스터 */}
            {storyPages.length > 0 && (
              <div
                className={cn(
                  "w-full max-w-lg mx-auto mt-6 space-y-3.5",
                  isMobile && "fixed bottom-0 inset-x-0 z-20 px-4 pb-safe bg-card/95 backdrop-blur-xl border-t border-border/50 pt-3 safe-bottom",
                )}
              >
                {/* 리딩 리본 */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-3.5">
                    <button
                      type="button"
                      className="relative h-2.5 flex-1 rounded-full bg-white/28 shadow-[inset_0_1px_3px_rgba(0,0,0,.18)] overflow-hidden text-left"
                      onClick={() => !hasPaidDigital && setShowPayModal(true)}
                      aria-label={!hasPaidDigital ? "나머지 페이지 열기" : "읽기 진행"}
                    >
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-primary to-peach reading-ribbon-fill shadow-[inset_0_1px_0_rgba(255,255,255,.5)]"
                        style={{ width: `${ribbonPct}%` }}
                      />
                      {!hasPaidDigital && (
                        <>
                          <div
                            className="absolute inset-y-0 rounded-r-full flex items-center justify-end pr-2.5
                              bg-[repeating-linear-gradient(45deg,rgba(0,0,0,.12)_0_5px,rgba(0,0,0,.03)_5px_10px)]"
                            style={{ left: `${lockZonePct}%`, right: 0 }}
                          >
                            <span className="text-[8.5px] font-bold text-ink/70 whitespace-nowrap">
                              🔒 {lockedPageCount}장 더
                            </span>
                          </div>
                          <div
                            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white shadow-md grid place-items-center text-[9px]"
                            style={{ left: `${lockZonePct}%` }}
                            aria-hidden
                          >
                            🔒
                          </div>
                        </>
                      )}
                    </button>
                    <span className="shrink-0 rounded-full bg-white/70 px-3 py-1 text-xs font-bold text-ink/80 shadow-sm">
                      {currentPage === 0
                        ? "표지"
                        : currentPage >= totalBookPages - 1
                          ? `${STORYBOOK_PAGE_COUNT}`
                          : readStoryPage}
                      <span className="opacity-50"> / {STORYBOOK_PAGE_COUNT}쪽</span>
                    </span>
                  </div>
                  {!hasPaidDigital && (
                    <p className="text-[11px] text-center text-ink/60 font-semibold">
                      무료 미리보기 {FREE_PREVIEW_PAGES}장 · 나머지는 열어서 계속 읽어요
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
                    className={cn(
                      "rounded-full bg-card shadow-md shrink-0 touch-target-lg",
                      isMobile ? "h-[50px] w-[50px]" : "h-[52px] w-[52px]",
                    )}
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </Button>
                  <div className={cn("flex items-center gap-2 min-w-0", isMobile ? "flex-1" : "flex-[2]")}>
                    <ReadAloudPlayer
                      storyId={sessionStorage.getItem("dbStoryId") ?? "preview"}
                      pages={readAloudPages}
                      persona={persona}
                      onPageChange={(n) => {
                        setReadAloudPageNumber(n);
                        flipBookRef.current?.pageFlip()?.turnToPage(n * 2 - 1);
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
                    {!isMobile && (
                      <PersonaPicker
                        selected={persona}
                        onSelect={setPersona}
                        locked={!hasPaidDigital && readStoryPage > FREE_PREVIEW_PAGES}
                      />
                    )}
                  </div>
                  {isMobile && (
                    <PersonaPicker
                      selected={persona}
                      onSelect={setPersona}
                      locked={!hasPaidDigital && readStoryPage > FREE_PREVIEW_PAGES}
                      compact
                    />
                  )}
                  {!isMobile && (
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
                          🔒
                        </span>
                      )}
                    </Button>
                  )}
                </div>
              </div>
            )}

            {isMobile && storyPages.length > 0 && <div className="h-36" aria-hidden />}

            {/* 삽화 배치 진행 — mint/sky 톤 (읽기 리본과 분리) */}
            {(imageGenStats.status === "running" || imageGenStats.status === "done") &&
              imageGenStats.total > 0 && (
                <div className="w-full max-w-md mx-auto mt-5 px-1 space-y-2">
                  <div className="relative h-2.5 w-full rounded-full bg-white/28 shadow-[inset_0_1px_3px_rgba(0,0,0,.18)] overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-mint to-sky transition-all"
                      style={{
                        width: `${
                          imageGenStats.total > 0
                            ? Math.round(
                                ((imageGenStats.succeeded + imageGenStats.failed) / imageGenStats.total) * 100,
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                  <p className="text-xs text-center text-muted-foreground">
                    {imageGenStats.status === "running" ? (
                      <>
                        🎨 그림 그리는 중{" "}
                        <span className="font-medium text-foreground">
                          {imageGenStats.succeeded + imageGenStats.failed} / {imageGenStats.total}
                        </span>
                        {imageGenStats.failed > 0 && (
                          <> · 건너뜀 {imageGenStats.failed}장</>
                        )}
                      </>
                    ) : (
                      <>
                        🎨 그림 완료 ·{" "}
                        <span className="font-medium text-foreground">{imageGenStats.succeeded}</span>/
                        {imageGenStats.total}장
                        {imageGenStats.failed > 0 && (
                          <span className="text-muted-foreground">
                            {" "}
                            ({imageGenStats.failed}장 건너뜀)
                          </span>
                        )}
                      </>
                    )}
                  </p>
                  {imageGenStats.status === "running" && hasPaidDigital && (
                    <p className="text-[11px] text-center text-muted-foreground/70">
                      완성되면 내 책장에 자동 저장돼요 — 잠시 기다려 주세요
                    </p>
                  )}
                </div>
              )}

            {/* Mobile hint */}
            {isMobile && (
              <p className="text-xs text-muted-foreground/50 mt-2 animate-fade-in">
                👆 좌우로 스와이프해서 넘겨보세요
              </p>
            )}
          </div>

          {/* Completion Section — CTA는 여기 (BackCover는 시각만) */}
          <div className="mt-10 space-y-5">
            {hasPaidDigital && imageGenStats.status !== "running" && (
              <div className="bg-gradient-to-br from-primary/8 to-peach/8 rounded-xl border border-primary/20 p-5 text-center space-y-3">
                <h3 className="font-serif font-medium text-foreground text-lg">
                  다 읽었어요!
                </h3>
                <p className="text-sm text-muted-foreground break-keep">
                  {authorName}의 첫 동화책이 완성됐어요. 전체 {STORYBOOK_PAGE_COUNT}페이지가 내 책장에 저장됐어요.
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
                  <Download className="w-4 h-4 mr-1.5" />
                  {isDownloadingPdf ? "PDF 만드는 중…" : "PDF 다운로드"}
                </Button>
              </div>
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

            {/* New story CTA */}
            <div className="text-center pt-2 pb-8">
              <Button
                variant="ghost"
                onClick={() => navigate("/")}
                className="text-muted-foreground hover:text-foreground rounded-full"
              >
                <Plus className="w-4 h-4 mr-1.5" />
                ✨ 새 이야기 만들기
              </Button>
            </div>
          </div>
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
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>취소</Button>
            <Button onClick={handleSaveChanges}>저장</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Inline Payment Dialog (Model C — mock, Toss는 Phase 3D) */}
      <Dialog open={showPayModal} onOpenChange={(o) => { if (!isPaying) setShowPayModal(o); }}>
        <DialogContent className="sm:max-w-[360px]">
          <DialogHeader>
            <DialogTitle>전체 동화책 받기</DialogTitle>
            <DialogDescription>
              전체 {STORYBOOK_PAGE_COUNT}페이지 삽화 + PDF를 완성하고, <strong>내 책장에 저장</strong>하기 위해 계정을 만들어요.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 py-2">
            <Label htmlFor="pay-email">이메일 <span className="text-xs text-muted-foreground">(PDF 발송 + 로그인용)</span></Label>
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
            {isAnonymous && (
              <>
                <Label htmlFor="pay-password" className="mt-1">비밀번호 <span className="text-xs text-muted-foreground">(6자 이상)</span></Label>
                <Input
                  id="pay-password"
                  type="password"
                  placeholder="내 책장 로그인용 비밀번호"
                  value={payPassword}
                  onChange={(e) => { setPayPassword(e.target.value); if (payEmailError) setPayEmailError(""); }}
                  autoComplete="new-password"
                />
                <Input
                  id="pay-password-confirm"
                  type="password"
                  placeholder="비밀번호 확인"
                  value={payPasswordConfirm}
                  onChange={(e) => { setPayPasswordConfirm(e.target.value); if (payEmailError) setPayEmailError(""); }}
                  autoComplete="new-password"
                  className="mt-1.5"
                />
                <label className="flex items-start gap-2 mt-2 text-xs text-muted-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreedTerms}
                    onChange={(e) => { setAgreedTerms(e.target.checked); if (payEmailError) setPayEmailError(""); }}
                    className="mt-0.5"
                  />
                  <span>이용약관 및 개인정보 처리방침에 동의합니다.</span>
                </label>
              </>
            )}
            {payEmailError && <p className="text-xs text-destructive">{payEmailError}</p>}
            {isAnonymous && (
              <button
                onClick={() => navigate("/login")}
                className="text-xs text-muted-foreground hover:text-foreground text-left mt-0.5"
              >
                이미 계정이 있으세요? 로그인 후 결제하기
              </button>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPayModal(false)} disabled={isPaying}>취소</Button>
            <Button
              variant="hero"
              size="lg"
              onClick={handleInlinePay}
              disabled={isPaying}
              className="font-display"
            >
              {isPaying ? "결제 처리 중..." : `₩${DIGITAL_STORY_PRODUCT.price.toLocaleString()} 결제하기`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PreviewStory;
