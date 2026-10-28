import { Button } from "@/components/ui/button";
import { bookShellCopy } from "@/lib/bookShellCopy";
import { BrandFace } from "@/components/ui/BrandFace";
import { Edit, ChevronLeft, ChevronRight, Maximize2, Minimize2, Lock, X, BookOpen, RefreshCw, Plus, ShoppingBag, Loader2, Share2, Music, Sparkles, LayoutGrid, Play, Pause, MessageCircleHeart } from "lucide-react";
import { GameGlyph } from "@/components/GameGlyph";
import { FairyWaiting } from "@/components/FairyWaiting";
import { DIGITAL_PRICE_LABEL, FREE_BOOK_CTA, FREE_BOOK_LOCKED_CTA, FREE_BOOK_OPENED_TITLE, FREE_BOOK_OPENED_DESC } from "@/lib/checkoutProduct";
import { CheckoutSheet, type PaidHow } from "@/components/CheckoutSheet";
import { PostPaySurvey } from "@/components/PostPaySurvey";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { readQuickDraft, clearQuickDraft, saveQuickDraft, isQuickParentBook, markQuickParentBook, QUICK_RESUME_PAY_PARAM } from "@/lib/quickBookDraft";
import { startKakaoForQuickPay } from "@/lib/quickPayLogin";
import { saveQuickPayAuto, takeQuickPayAuto, hasQuickPayAuto } from "@/lib/quickPayAuto";
import type { CheckoutProductKey } from "@/lib/checkoutProduct";
import { persistQuickDraft } from "@/lib/quickBookPersist";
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
import { useSinglePageBook, readSinglePageBook, TABLET_LEAF_MAX_W } from "@/hooks/use-single-page-book";
import { useBgm } from "@/hooks/useBgm";
import { BGM_READING_SCALE } from "@/lib/bgmCore";
import { shouldCelebrateBookComplete } from "@/lib/bookCompleteCelebration";
import { pickJustArrivedPages, pagesWithImage } from "@/lib/imageArrival";
import { useSfx } from "@/hooks/useSfx";
import { FREE_PREVIEW_PAGES, PREVIEW_EAGER_PAGES, STORYBOOK_PAGE_COUNT, APPENDIX_PAGE_COUNT, WORDPLAY_SLOTS_WITH_TALK, ENABLE_PHYSICAL_GOODS, COVER_SOURCE_PAGE } from "@/lib/storyConstants";
import { PageStrip } from "@/components/book/PageStrip";
import { BookClosing, type BookClosingPhase } from "@/components/book/BookClosing";
import { BigScreenHintOverlay } from "@/components/BigScreenHintOverlay";
import { BookMakingSteps } from "@/components/BookMakingSteps";
import { buildAppendixLeaves } from "@/components/appendix/appendixPages";
import { appendixWordLanguage } from "@/lib/appendix/selectAppendixWords";
import { selectAppendixWords, backgroundFromFactPack } from "@/lib/appendix/selectAppendixWords";
import { appendixEntryPage, FREE_APPENDIX_SLOT } from "@/lib/appendix/appendixAccess";
import { restoreAppendixProgress, useAppendixProgress } from "@/lib/appendix/appendixBus";
import { isBookTalkEnabled } from "@/lib/bookTalkFlag";
import { TALK_LABEL, TALK_LABEL_EN } from "@/lib/backMatterCopy";
import { resolveTalkBook } from "@/lib/talk/resolveTalkBook";
import { TALK_BOOKS_EN } from "@/content/talk/en";
import { buildTalkLeaves } from "@/components/talk/talkPages";
import { lazyFreeTargets, freeImagePageCap, scopeTargetsForFree } from "@/lib/previewLazyImages";
import { theaterPiecesFromMessages, selectTheaterPieces, theaterArtUrls } from "@/lib/pieceTheater";
import { loadTheaterPieces, saveTheaterPieces } from "@/lib/theaterPieceStore";
import { PersonaPicker } from "@/components/PersonaPicker";
import { ReadAloudPlayer, type ReadAloudHandle } from "@/components/ReadAloudPlayer";
import { DEFAULT_PERSONA, type Persona } from "@/lib/voicePersonas";
import { completeStory as dbCompleteStory, mergePagesToDb } from "@/lib/storyPersistence";
import { fetchWithTimeout } from "@/lib/fetchWithTimeout";
import { downscaleDataUrl } from "@/lib/downscaleImage";
import { saveFreePageImage, loadFreePageImages } from "@/lib/freePageImageCache";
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
  paidBookIsEmpty,
  canRestoreFromSession,
  paidDeliveryBase,
} from "@/lib/previewAsync";
import { cameFromLibrary } from "@/lib/previewEntry";
import { tabPaid, clearTabPaid } from "@/lib/tabPaid";
import { trackFunnel, QUICK_PAYWALL_DEDUP } from "@/lib/funnelClient";
import { trackLatency, perfNow } from "@/lib/perfTrack";
import { resolvePayGate } from "@/lib/payStepGate";
import { useAuth } from "@/hooks/useAuth";
import { useFreeBookOffer } from "@/hooks/useFreeBookOffer";
import { FREE_BOOK_OFFERED } from "@/lib/freeBookOffered";
import { useReopenKey } from "@/hooks/useReopenKey";
import { uploadStoryImage } from "@/lib/uploadStoryImage";
import { preloadDecoded } from "@/lib/imageSwap";
import { mergeCastPortrait, readCastPortrait, type CastRef } from "@/lib/castPortraits";
import { resolvePageImagePrompt } from "@/lib/pageImagePrompt";
import { computeSquareFlipDims, computeMobileSpreadDims, DESKTOP_BOOK_SCALE, leafShortSide } from "@/lib/flipbookDims";
import {
  computeLastFreeFlipIndex,
  computeTotalFlipPages,
  flipIndexToStoryPage,
  freeAppendixFlipRange,
  shouldOpenPaywallOnNext,
  storyPageToFlipIndex,
} from "@/lib/previewFlipIndex";
import type { Json } from "@/integrations/supabase/types";
import { computePreviewImageProgress, computeCompletionCard } from "@/lib/previewImageProgress";
import { previewShellLayoutClass } from "@/lib/previewShellLayout";
import { serializePagesForDb as serializePages } from "@/lib/previewPageSerialize";
import { BookCelebration } from "@/components/BookCelebration";
// [사운드 팔레트 · DESIGN §12] 책 구간 3종 — 넘김 하프 ⑤·대기 앰비언트 ⑦·책 완성 ⑨.
// 종이 넘김(paperFlipSfx)과 그림 완성 ⑥은 2026-08-03 폐지 — 편집장 청취 판정.
import { sfxPageFlip } from "@/lib/uxSfx";
import { FALLBACK_AUTHOR_NAME, coverByline, PAYWALL_CTA_ACTION } from "@/lib/paywallCopy";
import { createShareLink, revokeShareLink, getActiveShareUrl, shareOrCopy } from "@/lib/shareLink";
import { shareButtonLabel, canNativeShare } from "@/lib/shareButtonLabel";
import { cn } from "@/lib/utils";
import { useNightChrome } from "@/hooks/useNightChrome";
import { devLang, devPopup, devPreviewState, devPreviewPages, isPaidDevState, DEV_POPUP_SAMPLE, DEV_PREVIEW_STORY_META } from "@/lib/devPopupPreview";
import { buildEdgeHeaders } from "@/lib/edgeHeaders";
import { cropFullBleed } from "@/lib/fullBleedCrop";
import { coverUrlForPersist } from "@/lib/coverPersist";
import { objectShotSrc } from "@/lib/objectShotArt";

const PRICE_LABEL = DIGITAL_PRICE_LABEL;

// 책 페이지 렌더러는 공유 뷰어(/s/:token)와 공용이라 @/components/book/BookPages로 분리했다
// (F9 설계 §9-10 — 복제하면 조판 수정이 한쪽만 적용되는 영구 포크가 된다).
import { useHiddenMilli } from "@/components/book/useHiddenMilli";
import {
  ImagePage,
  TextPage,
  SpreadPage,
  CoverPage,
  BackCover,
  BlankPage,
  LetterPage,
} from "@/components/book/BookPages";

/* 요정 대기 화면은 `components/FairyWaiting.tsx`로 옮겼다(2026-08-03) — 문구 세트를 갈아
   끼우며 비교해야 해서다(`/lab`). 여기서의 렌더 결과는 이전과 동일하다(기본 세트 = 현행). */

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

const IMAGE_GEN_CONCURRENCY = 5; // 페이지 이미지 병렬 생성 수 (Gemini rate limit 안에서 속도↑)
/** 첫 시도 실패 후 최대 재시도 횟수(총 시도 = 1 + 이 값). Gemini 503 과부하 대비 여유 */
const IMAGE_GEN_MAX_RETRIES = 3;
/**
 * 크게 보기(읽기 몰입)에서 책 위아래에 남기는 여백 예산(px) — 평상시 40px을 8px로 조인다.
 * **DOM의 `py-1`(4+4)과 한 쌍**이다. 둘이 어긋나면 책이 뷰포트를 넘거나(작으면) 남긴다(크면).
 */
const IMMERSIVE_PADDING_PX = 8;
/**
 * 크게 보기에서 책 아래에 비워 두는 높이(px) = **떠 있는 알약의 실측 발자국**.
 * 알약 58px(버튼 `touch-target` 44 + `py-1.5` 12 + 테두리 2) + `bottom-3` 12 = 70.
 *
 * 🔴 종전 값 44는 **처음부터 과소 계상이었다**. 그동안 안 터진 이유는 여백 예산 40px이 실제
 *    DOM 여백(`py-3` = 24px)보다 16px 컸고 그 여유가 차이를 흡수했기 때문이다. 이번에 여백을
 *    8px로 조여 그 여유를 없애자 **알약이 책 하단 22px(쪽번호 자리)을 덮었다**(390×844 브라우저
 *    실측 2026-08-15). 예산을 발자국과 같게 만들어 책 바닥과 알약 사이에 4px가 남는다.
 * ⚠️ 알약의 크기·`bottom-3`을 바꾸면 이 숫자도 같이 바꾼다 — 아래 렌더의 클래스와 한 쌍이다.
 */
const IMMERSIVE_PILL_PX = 70;
/**
 * [2026-10-08 편집장 «실제 동화책도 폰에서 팝업처럼, X 누르면 리뷰·다음 모험»] 크게 보기(폰) 맨 위의
 * **제목 + X 바** 높이(px)였다(52). 2026-10-11에 바를 걷고 X만 모서리에 띄워 0이 됐다 —
 * X는 36px·위 8px라 밀리 오른쪽 위 숨는 자리(y≈19%)와 겹치지 않는다(reviewer 지적).
 */
/* [2026-10-11 편집장 «아이폰 사파리 바 때문에 글이 잘린다 — 그림 크기는 절대 그대로»] 제목 줄을 걷고 X만 책 모서리에 띄운다 →
   바 몫 0. 모든 쪽에 똑같이 적용되는 여유라 그림 크기는 쪽마다 같고(오히려 짧은 화면에선 조금 커진다) 글 칸이 넓어진다. */
const IMMERSIVE_BAR_PX = 0;
/** 재시도 지수 백오프 기준(ms): 800 → 1600 → 3200. 일시 과부하 회복 시간 확보 */
const IMAGE_RETRY_DELAY_MS = 800;
/**
 * 서버가 안전 차단으로 거절한 것을 가리키는 에러 접두어. (CS-P0-001)
 *
 * ⚠️ 값은 Edge의 `_shared/geminiSafety.ts` `SAFETY_BLOCKED_PREFIX`와 **한 쌍**이다.
 * 그쪽이 던진 메시지가 HTTP 본문 `error`로 나와 `fetchPageImageOnce`가 그대로 재던지므로
 * 여기서 접두어로 읽을 수 있다. 한쪽만 바꾸면 이 가드가 조용히 무력화된다.
 *
 * 안전 차단을 재시도에서 빼는 이유: 모델이 "이건 위험하다"고 판정한 신호를 4회 × 3패스로
 * 다시 쏘면 ① 신호를 무시하는 것이고 ② 생성이 확률적이라 재시도가 많을수록 언젠가 통과할 수
 * 있다(차단 우회 구조가 된다) ③ 순수 중복 과금이다.
 */
const SAFETY_BLOCKED_PREFIX = "SAFETY_BLOCKED";

function isSafetyBlocked(error: unknown): boolean {
  return error instanceof Error && error.message.startsWith(SAFETY_BLOCKED_PREFIX);
}
/**
 * [T4] 결제창을 열기 **전에** 남은 무료 삽화를 Storage로 밀어 올릴 때의 총 상한(ms).
 * 이 창을 넘기면 업로드를 포기하고 결제를 진행한다 — 삽화 유실은 재생성으로 회수되지만
 * 결제 이탈은 회수되지 않는다. 대개 0장이라 실사용에서 이 타임아웃은 걸리지 않는다.
 */
const CHECKOUT_IMAGE_FLUSH_TIMEOUT_MS = 6_000;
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
 * [B] "방금 도착했다"로 치는 창(ms). `develop-in` 0.5s보다 **길어야** 한다 —
 * 재생 도중에 클래스가 떨어지면 그림이 중간 상태(반투명)에서 튀어 최종 상태로 점프한다.
 */
const IMAGE_ARRIVAL_WINDOW_MS = 700;

/**
 * 책장 한 장이 넘어가는 시간(ms) — `HTMLFlipBook`의 `flippingTime`과 **같은 값이어야 한다**.
 *
 * 상수로 뺀 이유: 읽기 위치 바 점프가 "넘김이 끝났는가"를 이 값으로 기다린다
 * (`handleBarJump`의 도착 확인). 두 곳에 숫자를 따로 적으면 하나를 바꿨을 때 확인 타이머가
 * 넘김 도중에 터져 **멀쩡한 넘김을 순간이동으로 덮어쓴다.**
 */
const FLIPPING_TIME_MS = 780;

/*
 * 해금 차임(사운드 팔레트 ⑨) — **폐지**(편집장 판정 2026-08-05).
 * 이 화면의 소리 층은 **배경음악 하나**로 정리했다. 해금 순간은 컨페티(BookCelebration)와
 * 토스트가 이미 말하고, 부모 쪽에선 결제 성공음 ⑧이 직전에 울린다 — 팡파레는 세 번째 화자였다.
 * 시각 연출(setUnlockCelebration)은 그대로 남는다. 사라진 것은 소리뿐이다.
 */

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
  /** 책장에서 열었는가 — 완독 카드의 "내 책장에서 보기"를 숨길지 판정(previewEntry.ts 계약). */
  const openedFromLibrary = cameFromLibrary(useLocation().state);
  const { toast } = useToast();
  const isMobile = useIsMobile();
  // react-pageflip has incomplete type definitions — minimal interface for the methods we use
  const flipBookRef = useRef<{ pageFlip: () => { flipPrev: () => void; flipNext: () => void; flip: (page: number) => void; turnToPage: (page: number) => void; getCurrentPageIndex: () => number } } | null>(null);
  /** 읽기 위치 바 점프의 도착 확인 타이머 — 연속 탭에서 옛 타이머가 남으면 엉뚱한 쪽으로 앉힌다. */
  const barJumpSettleRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const isMountedRef = useRef(true);
  /**
   * [지연 SLI 2026-08-15] 이 화면에 들어온 시각. 책이 그려질 수 있게 된 시점(`preview_reached`)까지의
   * 간격이 **아이가 자기 그림을 보기까지 기다린 시간**이고, 그게 결제 앞 구간의 체감 전부다.
   *
   * `useRef(perfNow())`인 이유: 마운트 시점에 한 번만 굳는다. state로 두면 리렌더마다 갱신돼
   * 항상 0에 가까운 값이 나오고, effect 안에서 찍으면 그 effect의 실행 순서에 값이 휘둘린다.
   */
  const screenEnteredAtRef = useRef(perfNow());
  const imageRequestControllersRef = useRef<AbortController[]>([]);

  const [currentPage, setCurrentPage] = useState(0);
  /**
   * 읽기 몰입 — 모바일(세로·가로)에서 하단 컨트롤을 접어 책을 키운다 (2026-07-18 사용자 요청)
   *
   * 🔴 **모바일에서는 기본값이 켜짐이다** [편집장 결정 2026-09-03 · D5 ④].
   *    이유는 취향이 아니라 판면 예산이다: 이 모드가 아니면 본문 상자가 193px이고(그림 4:3
   *    적용 후에도) 한국어 쪽의 21.7%가 넘친다. 켜면 319px이 되어 **넘침 0%**가 된다
   *    (480쪽 전수 실측). 즉 종전 기본값은 「읽기」가 아니라 「도구 보기」가 기본이었다.
   *    ⇒ 읽기가 기본, 도구가 선택.
   * ⚠️ 데스크톱·가로에는 걸지 않는다 — 그쪽은 리프 비례 조판으로 이미 넘침 0%이고,
   *    `computeSquareFlipDims`의 `shortChromePx` 분기까지 같이 켜져 책 크기가 바뀐다.
   */
  const [controlsHidden, setControlsHidden] = useState(isMobile);
  /**
   * 🔴 위 기본값은 **최초 마운트 1회 시드**일 뿐이라 `isMobile`을 따라가지 않는다
   *    (2026-09-03 reviewer [경고]). 모바일 폭으로 열었다가 창을 768px 이상으로 늘리면
   *    `controlsHidden`이 true로 굳어, 데스크톱 경로의 `computeSquareFlipDims`가 잘못된
   *    `shortChromePx` 예산으로 돈다 — 알약은 `md:hidden`이라 안 보이지만 **치수 계산은 샌다.**
   *    「데스크톱에는 걸지 않는다」는 위 주석의 의도를 코드가 실제로 지키게 한다.
   */
  useEffect(() => {
    if (!isMobile) setControlsHidden(false);
  }, [isMobile]);
  /** 알약이 하단 바의 낭독 인스턴스를 원격으로 누른다 — 인스턴스를 둘로 만들지 않기 위해. */
  const readAloudRef = useRef<ReadAloudHandle>(null);
  /**
   * 덮기 예약 — 마지막 펼침에 **착지하기 전에** 켠다(근거는 아래 `armCloseIfLast` 주석).
   *
   * 🔴 여기 위에 선언하는 이유: 되돌아가는 경로(`goToPrev`·`handleBarJump`)가 이 예약을 풀어야
   *    하는데 그 함수들이 파일에서 먼저 나온다.
   * 🔴 **`atBookEnd`가 false면 끄는 effect로 풀지 말 것**(2026-08-15 실측으로 되돌린 설계):
   *    예약이 켜지는 시점은 넘김이 끝나기 전, 즉 `atBookEnd`가 아직 false인 순간이라
   *    그 effect가 **자기가 켠 예약을 같은 프레임에 도로 끈다.** 그래서 예약이 무력해지고
   *    오버레이는 결국 도착 후(818ms)에야 떴다 — 고치려던 "표지가 두 번 보인다"가 그대로 남았다.
   *    끄는 것은 **뒤로 가는 행위**에서만 한다.
   */
  const [closeArmed, setCloseArmed] = useState(false);
  const closeArmRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const disarmClose = useCallback(() => {
    clearTimeout(closeArmRef.current);
    setCloseArmed(false);
  }, []);
  useEffect(() => () => clearTimeout(closeArmRef.current), []);
  // 읽어주기: 페르소나(연속재생·페이지 인덱스는 ReadAloudPlayer가 내부 관리, onPageChange로 책장 넘김)
  // 기본값은 노출 순서의 첫 항목을 따른다(voicePersonas.DEFAULT_PERSONA) — 목록 첫 칸과
  // 처음 들리는 목소리가 갈리지 않게. 하드코딩("grandma")으로 되돌리지 말 것.
  const [persona, setPersona] = useState<Persona>(DEFAULT_PERSONA);
  const [readAloudPlaying, setReadAloudPlaying] = useState(false);
  const [readAloudPageNumber, setReadAloudPageNumber] = useState<number | null>(null);

  /**
   * 읽는 화면 BGM의 테마 — **한 번 정해지면 바꾸지 않는다.**
   * `useBgm`의 effect 의존성은 `[active, theme]`라, 로드 도중 undefined→"nature"로 바뀌면
   * 그 순간 트랙이 통째로 재생성된다(adventure 폴백이 잠깐 났다가 갈아끼워지는 소리).
   * 두 로드 경로(DB 재열람 / 챗 직후 세션)가 각자 테마를 확정한 시점에 1회씩만 넣는다.
   */
  const [bgmTheme, setBgmTheme] = useState<string | null>(null);
  /**
   * 소리 끄기 — 챗 헤더와 **같은 키**(`lt-sfx-muted`)를 쓰는 공유 상태다.
   *
   * 🔴 이 화면에 BGM을 깔면서 **끌 방법이 없던 것**을 편집장이 지적했다(2026-08-01).
   * 종전 주석은 "이 페이지엔 토글 UI가 없어 마운트 1회 판정으로 충분"이었는데, 그건 소리가
   * 넘김음·차임뿐이던 시절의 전제다. 배경음악이 계속 나는 화면에서 끄는 수단이 없는 건
   * 아이가 자는 옆에서 책을 보는 부모에게 그냥 결함이다.
   * `useSfx`를 쓰는 이유 = 챗과 같은 훅·같은 키라 한쪽에서 끄면 양쪽이 꺼진다.
   */
  const sfx = useSfx();
  const bgmMuted = sfx.muted;
  /** 부록 낱말 목소리가 나는 중인가 — BGM 더킹의 두 번째 신호(아래 `useBgm` 주석). */
  const appendixVoicePlaying = useAppendixProgress().voicePlaying;

  /**
   * [S1] 읽는 화면 앰비언트 BGM — 챗의 무대 BGM을 책까지 이어 붙인다.
   *
   * 왜: 챗은 `useBgm`으로 테마곡이 깔리는데 미리보기는 넘김음·해금차임뿐이라
   * **음악 층이 통째로 비어 있었다**(2026-07-26 경험감사 ③ "챗→미리보기 BGM 하드컷,
   * 이후 미리보기 전 구간 무음"). 그 감사의 개선방향 (c)는 "미리보기 잔잔한 BGM **또는**
   * 최소 넘김 SFX"였고 S5가 뒤쪽만 실행했다 — 이건 남은 앞쪽이다. 결제 결정이 서는 화면에서
   * 음악이 끊기면 챗의 몰입이 거기서 리셋된다.
   *
   * 에셋·볼륨·페이드 계약은 전부 기존 것을 그대로 쓴다(신규 에셋 0, `bgmCore` 무수정).
   * - `active`: 테마 확정 후에만 — 위 `bgmTheme` 주석의 재생성 문제 때문.
   * - `audible`: 이 화면엔 게임 같은 "물러날 이유"가 없어 상시 true(챗의 게임 브리지와 다름).
   * - `ducked`: **실제 목소리가 나는 동안만** 낮춘다. 챗의 `shouldDuckBgm`은
   *   "버블 시퀀스 진행 중"을 보는데 이 화면엔 버블이 없고, 재생 플래그가 그 자체로
   *   "지금 목소리가 난다"의 진실이라 그 판정을 대신할 게 없다.
   *   🔴 목소리는 **둘**이다 — 읽어주기(`readAloudPlaying`)와 **부록 낱말**(`appendixVoice`).
   *      종전엔 앞쪽만 봐서 낱말 소리가 배경음악과 그대로 겹쳤다(사용자 보고 2026-08-05).
   */
  useBgm({
    active: bgmTheme !== null,
    audible: true,
    theme: bgmTheme ?? undefined,
    ducked: readAloudPlaying || appendixVoicePlaying,
    muted: bgmMuted,
    isMobile,
    // 챗보다 낮게 — 책은 20분을 이 아래에서 읽는다(bgmCore의 BGM_READING_SCALE 주석)
    volumeScale: BGM_READING_SCALE,
  });
  // dev 전용 `?_popup=edit|pay-gate|pay-checkout` — 실제 팝업을 그대로 연다(devPopupPreview.ts).
  // 제목·작가는 팝업 안에 그대로 찍히므로, 빈 문자열이면 줄바꿈·잘림을 검수할 수 없어 샘플을 넣는다.
  const devPopupKey = devPopup();
  /** dev 전용 `?_state=paid-complete|paid-partial` — 결제 후 완독 화면 시각 검수(devPopupPreview.ts) */
  const devStateKey = devPreviewState();
  const devPaid = isPaidDevState(devStateKey);
  /** 이 검수 상태에서 몇 장이 그려져 있나. `free-*`는 무료 경계 안에서만 논다(실코드와 같은 범위). */
  const devDoneImages =
    devStateKey === "paid-complete" ? STORYBOOK_PAGE_COUNT
    : devStateKey === "paid-partial" ? STORYBOOK_PAGE_COUNT - 2
    : devStateKey === "free-done" ? FREE_PREVIEW_PAGES
    : FREE_PREVIEW_PAGES - 2; // free-drawing — 굽는 중

  const [isEditDialogOpen, setIsEditDialogOpen] = useState(devPopupKey === "edit");
  /**
   * 🔴 **폰에서 쪽 썸네일 스트립은 접어 둔다** [2026-08-24 · 미감 헌장 배치3-F5 · 편집장 안 A].
   * 하단 조작이 무료 10개 · 결제 후 **22개**였고, 그중 7개(결제 후 19개)가 "쪽을 옮긴다"는
   * **한 가지 일**이었다 — 썸네일 스트립과 좌우 화살표가 같은 일을 두 방식으로 한다.
   * 결제 후 스트립은 16칸 **가로 795px**라 390px 화면 밖까지 이어졌다(실측).
   * 접으면 하단이 결제 전후 모두 **6개**로 고정된다. 잃는 것은 "쪽 건너뛰기에 한 번 더 누름"이다.
   * ⚠️ **데스크탑은 접지 않는다** — 폭이 남는 자리에서 감추면 어포던스만 잃는다(배치2가 `sm:`로
   * 폰만 정사각을 푼 것과 같은 판단).
   */
  const [pageNavOpen, setPageNavOpen] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  /** 취소 진행 상태 — 공유와 분리한다(같이 쓰면 취소 중에 "링크 만드는 중…"이 뜬다, 검수 지적). */
  const [isRevoking, setIsRevoking] = useState(false);
  /** 현재 살아있는 공유 링크 — 있으면 "공유 끄기"를 보여준다(편집장 결정 §7-3: 무기한 + 수동 취소). */
  const [activeShareUrl, setActiveShareUrl] = useState<string | null>(null);
  const [storyTitle, setStoryTitle] = useState(
    devPopupKey || devStateKey
      ? (devLang() === "en" ? DEV_POPUP_SAMPLE.en.storyTitle : DEV_POPUP_SAMPLE.storyTitle)
      : "",
  );
  /**
   * storyTitle의 ref 미러 — DB-load effect(마운트 1회)가 캡처한 stale closure가
   * `completePaidBookInBackground`를 부를 때도 **최신 제목**을 읽게 한다.
   * 검수 발견(2026-07-30): 재열람 paid·pages<20 경로에서 첫 렌더의 storyTitle=""가 캡처돼
   * dbCompleteStory가 final_title을 빈 문자열로 덮어썼다(제목 소실). storyPagesRef와 같은 패턴.
   */
  const storyTitleRef = useRef(storyTitle);
  useEffect(() => { storyTitleRef.current = storyTitle; }, [storyTitle]);
  const [authorName, setAuthorName] = useState(
    devPopupKey || devStateKey ? DEV_POPUP_SAMPLE.authorName : FALLBACK_AUTHOR_NAME,
  );
  /**
   * [ADR-0045] dev 검수 상태에서도 **표지를 미리 채우지 않는다.**
   * 옛 주석은 "표지는 본문보다 먼저 굽는다"였는데 그 전제가 사라졌다 — 표지는 본문 1쪽
   * 그림이다. 여기서 씨앗을 심으면 dev 화면만 실제와 다른 순서를 보여주고, 정작 검수해야 할
   * "1쪽이 준비되면 표지가 채워지는가"를 못 본다. 아래 effect가 실경로 그대로 채운다.
   */
  const [coverImageUrl, setCoverImageUrl] = useState<string | undefined>(undefined);
  /*
   * 🔴 저장 표지 규칙은 **`src/lib/coverPersist.ts` 하나**다 [이관 2026-09-04 · reviewer FAIL].
   *
   * 여기 클로저로 있던 동안 **테스트가 0건**이었고, 그래서 표지 쪽을 1 → 3으로 올렸을 때
   * «화면은 3쪽인데 DB에는 1쪽이 저장되는» 회귀가 `npm test` 초록인 채 통과했다. 결제 직후
   * 새로고침·책장 재열람·공유 링크가 전부 아이가 본 것과 다른 표지를 보여주는 상태였다.
   * 이관하면서 «쪽을 고르는 일»까지 그 함수 안으로 넣었다 — 호출부가 쪽 번호를 들고 있으면
   * 저장 지점 셋(결제 전 백업·결제 후 sync·완성 저장)이 다시 어긋난다(2026-08-13 사고).
   * ⚠️ 여기에 규칙 사본을 되살리지 말 것. 게이트 = `src/lib/coverPersist.test.ts`.
   */
  const [storyPages, setStoryPages] = useState<StoryPageRow[]>(
    () => (devStateKey ? devPreviewPages(devDoneImages, STORYBOOK_PAGE_COUNT, devLang() ?? "ko") : []),
  );
  /**
   * 삽화 배치 생성 진행 (병렬 풀 + 재시도)
   *
   * `paidScope`/`exhausted`는 완성 카드 게이트 전용 표식이다(computeCompletionCard).
   * - `paidScope`: 이 배치가 **유료 스코프**에서 시작됐나. 없으면 무료 4장 배치의 종료 상태를
   *   결제 직후 화면이 물려받아 "이미지 0장인데 완성됐어요"를 띄운다(2026-07-30 실사고).
   * - `exhausted`: 재시도 예약 없이 끝났나 = **더 만들 계획이 없다.** 영구 실패 시에도
   *   책장·공유 진입로를 열어주기 위한 정직한 폴백의 근거.
   */
  const [imageGenStats, setImageGenStats] = useState<{
    status: "idle" | "running" | "done";
    total: number;
    succeeded: number;
    failed: number;
    paidScope: boolean;
    exhausted: boolean;
  }>(() =>
    devStateKey
      // paid = "유료 배치가 재시도까지 소진하고 끝난 직후"(partial 폴백이 실제로 열리는 조건).
      // free-drawing = 아직 굽는 중이라 status:"running" — 스트립의 "그리는 중" 표현이 여기서 갈린다.
      ? {
          status: devStateKey === "free-drawing" ? "running" : "done",
          total: devPaid ? STORYBOOK_PAGE_COUNT : FREE_PREVIEW_PAGES,
          succeeded: devDoneImages,
          failed: devPaid ? STORYBOOK_PAGE_COUNT - devDoneImages : 0,
          paidScope: devPaid,
          exhausted: devStateKey !== "free-drawing",
        }
      : { status: "idle", total: 0, succeeded: 0, failed: 0, paidScope: false, exhausted: false },
  );
  const [characterName, setCharacterName] = useState("");
  /** 결제 게이트용 캐릭터 초상(표시 전용) — resolvePaywallPortrait가 채움 */
  const [paywallPortraitUrl, setPaywallPortraitUrl] = useState<string | undefined>();
  // dev 검수 상태는 이야기 메타(테마·배경)도 채운다 — 이게 없으면 `hasAppendix`가 false라
  // 스트립의 낱말놀이·잠긴 부록 칸을 브라우저로 볼 수 없다(devPopupPreview.ts 주석).
  const [storyData, setStoryData] = useState<StoryCreationData | null>(
    /* `?_lang=en`이면 **영어 책**으로 연다 — 챗의 `?_popup`과 같은 이유다(ADR-0052).
       이게 없으면 영어 책 화면을 눈으로 볼 길이 없다: 실제로 영어로 10문항을 완주하고
       결제까지 해야 도달한다. 프로덕션에서는 `devLang()`이 항상 null이다. */
    () => (devStateKey ? { ...DEV_PREVIEW_STORY_META, language: devLang() ?? "ko" } : null),
  );
  /** 이미지 요청 시점에 React state(storyData)가 아직 비어 있을 수 있어, 파싱 직후 동기로 채움 */
  const storyPayloadRef = useRef<StoryCreationData | null>(null);
  /** [Track2 1b·증분2] 사이드(helper·helpee) 초상 — mount에 1회 병렬 시작, 등장 페이지만 await. 실패=null(현행 폴백). */
  const helperPortraitRef = useRef<Promise<HelperPortrait | null> | null>(null);
  const helperNameRef = useRef<string | null>(null);
  const helpeePortraitRef = useRef<Promise<HelperPortrait | null> | null>(null);
  const helpeeNameRef = useRef<string | null>(null);
  /** [SceneSpec] 페이지별 구조화 장면 — authored 경로에서 채움. 등장판정·요청 body의 단일 소스. */
  const sceneSpecsRef = useRef<Map<number, SceneSpecLite>>(new Map());
  /**
   * [helper lazy 2026-08-02] helper 초상 생성 입력 — 마운트에서 **생성하지 않고** 여기 보관만 한다.
   * 근거: 48조합 전수 실측에서 helper의 무료 구간(표지·p1~p4) 등장 = 0건. 전부 p5 이후라
   * 마운트 생성은 미전환 무료 유저에게 초상 1장(≈51원) 전액 손실이었다.
   * 생성은 helper 등장 페이지를 그리기 직전 `ensureHelperPortraitStarted()`가 시작한다 —
   * 결제 후 본문 생성은 병렬 배치라 초상 1장 선행이 벽시계에 거의 안 얹힌다.
   */
  const helperLazyCtxRef = useRef<
    | ({ name: string; trait: string; artStyle?: string }
        // 세계관 컨텍스트 타입은 생성 함수 시그니처에서 파생 — 좁은 타입("kin"|"peer" 등)을 잃지 않는다.
        & NonNullable<Parameters<typeof generateHelperPortrait>[3]>)
    | null
  >(null);
  /**
   * [ADR-0034 1단] 조연 초상을 **책에 남긴다**. 지금까지 ref에만 있어서 세션이 끝나면 사라졌고,
   * 그래서 재열람 self-heal이 조연을 **참조 없이** 그렸다(같은 책에서 얼굴이 바뀐다).
   *
   * fire-and-forget · 실패해도 그림 생성을 막지 않는다. 저장할 값이 아니면(dataURL·중복)
   * `mergeCastPortrait`가 null을 주고 여기서 조용히 끝난다 — 의미 없는 write를 안 만든다.
   */
  const persistCastPortrait = (ref: CastRef, name: string, portrait: { url: string; appearance?: unknown } | null) => {
    const storyId = sessionStorage.getItem("dbStoryId");
    if (!storyId || !portrait?.url) return;
    const bible = (storyPayloadRef.current?.visualAnchorBible ?? storyPayloadRef.current?.storyBible) as
      | unknown as Record<string, unknown> | undefined;
    const next = mergeCastPortrait(bible, { ref, name, imageUrl: portrait.url, appearance: portrait.appearance });
    if (!next) return;
    // 메모리 사본도 같이 갱신 — 이 세션의 다음 페이지가 DB 왕복 없이 같은 값을 본다.
    if (storyPayloadRef.current) {
      (storyPayloadRef.current as unknown as Record<string, unknown>).visualAnchorBible = next;
      (storyPayloadRef.current as unknown as Record<string, unknown>).storyBible = next;
    }
    void supabase
      .from("stories")
      .update({ story_bible: next as unknown as Json })
      .eq("id", storyId)
      .then(({ error }) => {
        if (error) console.warn("[cast] 조연 초상 영속 실패(무해):", error.message);
      });
  };

  /** 저장된 조연 초상을 이번 세션의 ref로 되살린다 — 있으면 재생성 0회로 참조가 붙는다. */
  const seedCastPortraitsFromBible = (bible: Record<string, unknown> | undefined) => {
    const helper = readCastPortrait(bible, "helper");
    if (helper && !helperPortraitRef.current) {
      helperNameRef.current = helper.name;
      helperPortraitRef.current = Promise.resolve({
        url: helper.imageUrl,
        appearance: helper.appearance as HelperPortrait["appearance"],
      });
    }
    const helpee = readCastPortrait(bible, "helpee");
    if (helpee && !helpeePortraitRef.current) {
      helpeeNameRef.current = helpee.name;
      helpeePortraitRef.current = Promise.resolve({
        url: helpee.imageUrl,
        appearance: helpee.appearance as HelperPortrait["appearance"],
      });
    }
  };

  const startHelperPortrait = (payload: StoryCreationData | null) => {
    if (helperLazyCtxRef.current || helpeePortraitRef.current) return; // 1회만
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
      // 이름은 지금 기록(등장 판정의 이름-포함 폴백이 쓴다) — 생성은 lazy.
      helperNameRef.current = helper.name;
      helperLazyCtxRef.current = {
        name: helper.name, trait: helper.trait ?? "", artStyle,
        world: worldType, heroSpeciesKo, humanForm: helper.humanForm,
      };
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
      // [ADR-0034 1단] 초상이 도착하면 책에 남긴다 — 다음 열람·서버가 참조로 쓴다.
      void helpeePortraitRef.current.then((p) => persistCastPortrait("helpee", helpee.name, p)).catch(() => undefined);
    }
  };
  /**
   * [helper lazy 2026-08-02] helper 초상 생성을 실제로 시작한다 — helper 등장 페이지(전수 실측상
   * 전부 p5+ 유료 구간)를 그리기 직전에만 호출된다. Q8 선생성 재사용 시도는 유지한다
   * (구버전 챗 세션이 남긴 프리페치가 있으면 공짜로 얻는다 — 없으면 null이라 무해).
   * 멱등: 이미 시작했으면 재진입 없음.
   */
  const ensureHelperPortraitStarted = () => {
    if (helperPortraitRef.current) return;
    const ctx = helperLazyCtxRef.current;
    if (!ctx) return;
    const helperInputs: PortraitInputs = {
      name: ctx.name, trait: ctx.trait, artStyle: ctx.artStyle,
      world: ctx.world, heroSpeciesKo: ctx.heroSpeciesKo, humanForm: ctx.humanForm,
    };
    helperPortraitRef.current =
      takePrefetchedPortrait<HelperPortrait>("helper", helperInputs)
      ?? generateHelperPortrait(ctx.name, ctx.trait, ctx.artStyle, {
        world: ctx.world, heroSpeciesKo: ctx.heroSpeciesKo, humanForm: ctx.humanForm,
      });
    // [ADR-0034 1단] 초상이 도착하면 책에 남긴다 — 다음 열람·서버가 참조로 쓴다.
    void helperPortraitRef.current.then((p) => persistCastPortrait("helper", ctx.name, p)).catch(() => undefined);
  };
  /** 최신 storyPages 스냅샷 — async 결제 핸들러가 stale closure 대신 최신 imageUrl을 읽도록 */
  const storyPagesRef = useRef<StoryPageRow[]>([]);
  /** 이미지 생성 single-flight 가드 — 마운트 무료생성 vs 결제후 전체생성 동시실행(중복·진행률오염) 방지 */
  const genInFlightRef = useRef(false);
  const genPendingRef = useRef(false);
  /**
   * [재시도 디덥 2026-07-30] **페이지 단위** in-flight 집합 — 3층 재시도(자동 풀 worker ·
   * 8초 전체 재패스 · 수동 "다시 그리기" 버튼)가 서로의 진행을 몰라 같은 페이지에 동시 2콜이
   * 나가던 경로를 막는다(비용 실사 진단 ③ 재현 시나리오 A). `genInFlightRef`는 **풀 전체**의
   * single-flight라 수동 버튼을 못 잡는다 — 층위가 다르므로 별도 집합이 필요하다.
   * ⚠️ 반드시 finally에서 지운다 — 남으면 그 페이지가 이 마운트 내내 재시도 불능이 된다
   * (최종 안전망 = 재열람 self-heal이 새 마운트에서 다시 시도).
   */
  const inFlightPagesRef = useRef<Set<number>>(new Set());
  /** Phase 3C: 영속화한 페이지 번호 (중복 업로드 방지) + 직렬화 가드 */
  const persistedRef = useRef<Set<number>>(new Set());
  const persistingRef = useRef(false);
  /** [무료 4장 영속화 2026-07-30] 무료 구간 업로드 루프의 재진입 방지 — 유료 persistingRef와 분리
   *  (유료 effect의 "전체 텍스트 이후" 불변식을 공유하지 않으므로 플래그도 공유하지 않는다). */
  const freePersistingRef = useRef(false);
  /** 실패 페이지 지연 재시도 횟수 제한 (일시 과부하 회복용, 무한루프 방지) */
  const retryPassRef = useRef(0);
  /**
   * [CS-P0-001] 서버가 **안전 차단**으로 거절한 페이지 번호.
   *
   * 일시 과부하(503)와 달리 이건 다시 물어도 답이 같다. 이 집합에 들어간 페이지는
   * 지연 재시도 패스의 카운트에서 빼서, 안전 차단 1건이 남았다는 이유로 **성공한 페이지들까지
   * 전부 다시 그리는** 일이 없게 한다(재시도 패스는 페이지 단위가 아니라 배치 단위다).
   */
  const safetyBlockedPagesRef = useRef<Set<number>>(new Set());
  /** 미리보기 async split: 텍스트 생성 단계 표시(요정 대기 애니). flag OFF면 항상 'idle'. */
  const [previewTextGen, setPreviewTextGen] = useState<"idle" | "foreground" | "background" | "done" | "error">("idle");
  /** async 텍스트 생성 single-flight 가드 (StrictMode 이중 마운트·재실행 방지) */
  const textGenStartedRef = useRef(false);
  /**
   * [2026-10-09 세 걸음 대기] 이번 진입이 **방금 만든 책**인가(챗·1분 모드 핸드오프로 본문을 지금 조립) —
   * 그때만 «③ 표지 그리기» 화면을 표지가 올 때까지 덮는다. 재열람·공유·결제 복귀엔 띄우지 않는다.
   */
  const [freshBuild, setFreshBuild] = useState(false);
  const [makingTimedOut, setMakingTimedOut] = useState(false);
  const coverDrawStartedRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      imageRequestControllersRef.current.forEach((controller) => controller.abort());
      imageRequestControllersRef.current = [];
      // 점프 도착 확인 타이머 — 남으면 언마운트된 플립북을 만진다.
      clearTimeout(barJumpSettleRef.current);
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

    // dev 시각 검수(`?_state=`)는 이미 주입된 상태가 진실 — DB·세션 로드가 덮어쓰면 검수가 불가능해진다.
    if (devStateKey) {
      setDbBookLoaded(true);
      // ⚠️ 단 `storyCreationData`는 **읽는다**. 그건 DB가 아니라 이미 주입된 세션 상태이고,
      //    이게 없으면 거기서 파생되는 것(테마·factPack → 부록 낱말)이 dev 검수에서 영영 안 보인다.
      //    (2026-08-04 실측: 부록이 dev 상태로 렌더되지 않던 원인이 이 조기 반환이었다.)
      const devStoryData = sessionStorage.getItem("storyCreationData");
      if (devStoryData) {
        try { setStoryData(JSON.parse(devStoryData)); } catch { /* 깨진 주입은 무시 — 검수 화면을 막지 않는다 */ }
      }
      return;
    }

    // Phase 3C: 책장에서 /preview/:id로 들어오면 DB에서 저장된 책 로드 (저장된 URL이라 재생성 0).
    if (routeStoryId && routeStoryId !== 'current') {
      // [ADR-0019 / 설계검토 v1 위험 12] 컬럼 명시 — select('*')는 outline_20·messages(아이 발화
      // 원문) 등 화면에 불필요한 필드를 소유자 브라우저로 흘린다. 미래에 본문을 담는 컬럼이
      // 생겨도 자동 유출되지 않도록 화이트리스트로 좁힌다(shared-story Edge와 같은 패턴).
      supabase.from('stories')
        /* `fact_pack`은 **부록의 생명줄**이다 — `selectAppendixWords`의 배경 입력이
           `factPack.keyLocations[0]`이라, 안 읽어 오면 낱말이 null이 되고 부록 4장이
           책에서 통째로 빠진다(2026-08-05 결제 후 실종 사고 · 아래 setStoryData 주석). */
        .select('pages, final_title, title, cover_image_url, character_data, theme, language, story_bible, fact_pack, payment_status')
        .eq('id', routeStoryId).maybeSingle().then(({ data, error }) => {
        /* 일시 오류는 내쫓지 않는다 — not-found(진짜 삭제)만 리다이렉트 */
        if (error) {
          // 트랜지언트 쿼리 오류(네트워크 지연, RLS/세션 경쟁): 사용자를 도서관으로 내쫓지 않고 피드백만.
          // [S20 · 리뷰] 여기서 그냥 return하면 dbBookLoaded가 영원히 false로 남아
          //   "불러오는 중" 자리표시가 **영구 고착**된다(토스트는 몇 초 뒤 사라져 막다른 길).
          //   에러를 상태로 올려 재시도 버튼이 있는 화면을 준다.
          setDbLoadError(true);
          // [계측 2026-08-04] 사용자에게 **보인** 실패. 3rd-party 에러 트래킹이 0건이라
          // 이게 "사람이 겪었나"의 유일한 신호다(launchCriticalGuards 위험6).
          // 원래 이 화면의 발화점은 PDF 저장 실패였는데, 그 기능을 걷어내며 함께 사라졌다 —
          // 책이 안 열리는 것은 그보다 훨씬 무거운 실패라 여기가 제자리다.
          trackFunnel("error_shown");
          trackFunnel("err_book");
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
        const dbPages = ((data.pages as unknown) as Array<{ pageNumber: number; content: string; imagePrompt?: string | null; imageUrl?: string | null; sceneSpec?: SceneSpecLite }> | null) || [];
        // [ADR-0019] 서버 배달이 영속한 sceneSpec 복원 — 재열람 self-heal 이미지도 CAST MANIFEST를
        // 유지한다(종전엔 DB 왕복에서 소실돼 산문 폴백으로 떨어졌다).
        for (const p of dbPages) if (p.sceneSpec) sceneSpecsRef.current.set(p.pageNumber, p.sceneSpec);
        setStoryTitle((data.final_title as string | null) || (data.title as string | null) || shell.myStorybook);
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
        // [ADR-0034 1단] 저장된 조연 초상을 되살린다 — 이게 없으면 재열람 self-heal이
        // 조연을 **참조 없이** 그려 같은 책 안에서 얼굴이 바뀐다(절대룰 #8).
        seedCastPortraitsFromBible(data.story_bible as Record<string, unknown> | undefined);
        // 재열람 게이트 초상 캡션·alt 개인화 (character_data.name — toEdgeCharacterPayload가 저장)
        const dbCharacterName = (data.character_data as { name?: string } | null)?.name;
        if (typeof dbCharacterName === "string" && dbCharacterName.trim()) {
          setCharacterName(dbCharacterName.trim());
        }
        // [P0 2026-08-04] 지시문이 null이면 **본문으로 폴백**한다 — 없으면 그 페이지는 자동 복구
        // 필터에서도, 수동 재시도에서도 빠져 영구히 안 그려진다(그 책은 공유 자격도 못 채운다).
        // 읽는 쪽에서 채우므로 이미 null로 저장된 기존 책도 그 자리에서 되살아난다.
        // [대기 ≠ 실패 2026-08-06] 그릴 예정인 페이지(지시문 있고 그림 없음)는 **처음부터 대기**로
        // 세운다. false로 두면 생성 착수 전까지 — 특히 결제 후 본문 배달(deliverPaidText, 최대 수 분)을
        // 기다리는 동안 — BookPages 마지막 분기(실패 화면 + "다시 그리기")가 새어 나온다.
        // 착수 못 한 채 끝나는 경우의 플래그 회수는 generateAllImages 배치 종료 정리가 맡는다.
        let loaded = dbPages.map((p) => {
          const imagePrompt = resolvePageImagePrompt(p);
          return {
            number: p.pageNumber,
            content: p.content,
            imagePrompt,
            imageUrl: p.imageUrl || undefined,
            isGeneratingImage: !!imagePrompt && !p.imageUrl,
          };
        });
        // 🔴 2겹 안전장치 — DB가 비었는데 이 탭에 사본이 남아 있으면 그걸 쓴다.
        // ⚠️ ADR-0019(C안: 본문은 서버가 보관·결제 후 배달)로 이관하면 sessionStorage 본문
        //    자체가 사라지므로 **이 폴백은 제거 대상**이다. 지금은 결제 유실을 막는 핫픽스.
        // 결제 전 백업(backupPagesBeforeCheckout)이 1겹이고, 그게 실패했거나 구버전 세션이면
        // 여기가 마지막 방어선이다. 사본조차 없으면 아래 완성 카드가 "복구 중"으로 정직하게 바뀐다.
        if (loaded.length === 0) {
          try {
            const cached = JSON.parse(sessionStorage.getItem("generatedStorybook") || "null") as
              | { storyId?: string | null; title?: string; pages?: Array<{ pageNumber: number; content: string; imagePrompt?: string }> }
              | null;
            // ⚠️ **같은 책인지 반드시 대조한다.** generatedStorybook은 탭 전역 키라 표식이 없으면
            // A책 사본이 B책 화면에 복원된다(검수 지적 2026-07-31). 표식이 없는 구버전 사본도
            // 신뢰하지 않는다 — **틀린 책을 보여주느니 빈 책(정직한 복구 화면)이 낫다.**
            const sameBook = canRestoreFromSession(cached?.storyId, routeStoryId);
            if (cached?.pages?.length && sameBook) {
              console.warn("[preview] DB pages 비어 있음 — 세션 사본으로 복구", cached.pages.length);
              loaded = cached.pages.map((p) => {
                const imagePrompt = resolvePageImagePrompt(p);
                return {
                  number: p.pageNumber,
                  content: p.content,
                  imagePrompt,
                  imageUrl: undefined,
                  // 위 DB 매핑과 같은 계약(대기 ≠ 실패) — 사본 복구 직후도 실패 화면이 새면 안 된다.
                  isGeneratingImage: !!imagePrompt,
                };
              });
              if (cached.title) setStoryTitle(cached.title);
            }
          } catch {
            /* 사본이 깨졌으면 그냥 빈 상태로 — 아래 정직한 안내가 받는다 */
          }
        }
        setStoryPages(loaded);
        storyPagesRef.current = loaded; // 아래 배달·이미지 경로가 최신 스냅샷을 읽도록 동기 반영
        setDbBookLoaded(true); // 이 시점부터 빈 책 판정이 유효하다
        // [S1] 재열람 경로의 BGM 테마 — 챗에서 울리던 그 트랙을 그대로 이어받는다.
        if (typeof data.theme === "string" && data.theme) setBgmTheme(data.theme);
        /**
         * 🔴 **재열람 경로도 `storyData`를 채운다**(2026-08-05 · 편집장 "결제했는데 부록이 안 보여").
         *
         * 이 분기는 `storyPayloadRef`(ref)만 채우고 state는 건드리지 않았다. ref는 렌더가
         * 못 읽으므로, **렌더에서 파생되는 것**이 이 경로에서 전부 죽어 있었다:
         *   - `appendixWords`(→ `hasAppendix`)가 `storyData.theme` + `factPack`을 읽는다
         *     → 둘 다 null → 부록이 통째로 책에 **끼워지지도 않았다**.
         *   - 표지 앞 편지(`LetterPage theme`)도 테마를 잃고 기본값으로 떨어졌다.
         *
         * 왜 결제 직후에 터졌나 — 결제 전 미리보기는 세션 경로(아래)라 `storyCreationData`로
         * state가 차 있었다. `/payment/success`가 `/preview/:id`로 보내는 순간 **이 분기**로
         * 갈아타면서 부록이 사라진다. 즉 "결제하면 없어진다"로 보였지만 축은 결제가 아니라
         * **재열람 경로**다(책장에서 다시 열어도 같았다).
         *
         * ⚠️ 덮어쓰지 않고 **채운다**(`prev` 우선) — 세션 경로가 이미 채운 값이 더 두껍다
         *    (messages·character 등). 여기 있는 건 DB 화이트리스트 두 조각뿐이다.
         */
        /* Json(넓은 타입) → FactPack. `backgroundFromFactPack`은 `keyLocations`가 문자열
           배열인지 **런타임에** 확인하므로, 모양이 다른 값이 와도 부록이 조용히 꺼질 뿐이다. */
        const dbFactPack = (data.fact_pack ?? null) as unknown as StoryCreationData["factPack"] | null;
        if ((typeof data.theme === "string" && data.theme) || dbFactPack) {
          setStoryData((prev) => ({
            ...(prev ?? {}),
            ...(typeof data.theme === "string" && data.theme && !prev?.theme ? { theme: data.theme } : {}),
            ...(dbFactPack && !prev?.factPack ? { factPack: dbFactPack } : {}),
          }));
        }
        // ③ 결제상태 정합(one-way door): 재열람 잠금해제는 flag 무관하게 payment_status='paid' 단일 기준으로 판정한다.
        // status='completed'는 결제 여부를 의미하지 않음(flag OFF 레거시 경로는 결제 전에 완성표시가 먼저 찍힘) —
        // status로 잠금해제하면 미결제 유저에게 완성책이 노출된다. payment_status 기록은 payment-success 경로(setPaid) 책임.
        const dbPaid = (data.payment_status as string) === 'paid';
        setHasPaidDigital(dbPaid); /* [2026-07-08 결말노출 수정] 재열람도 결제 상태로만 판정 — 플래그 무관 */
        // [②-0 hasPaid 스코프] 세션 hasPaid는 탭 전역이라 **다른 책**의 결제가 이 책에 전염된다 —
        // 아래 단조 sync effect가 focus마다 true로 끌어올리므로, DB가 미결제라 말하는 지금
        // 그 원천(stale 플래그)을 지운다. 이 책이 진짜 결제되면 confirm 경로가 다시 쓴다.
        if (!dbPaid) {
          clearTabPaid(); // 저장소 접근 실패는 그 안에서 접힌다
        }
        // self-heal로 재생성한 페이지를 이 책 row에 영속화하도록 dbStoryId를 현재 책 id로 (stale 방지)
        sessionStorage.setItem('dbStoryId', routeStoryId);
        // [ADR-0019] 결제됐는데 본문이 미완이면(Toss 복귀·과거 유실분) 서버 배달로 채운다 —
        // 저작은 재유도(즉시), 레거시는 LLM. needsTextSelfHeal이 하려던 일의 실배선이자
        // PR#614 복구 카드보다 앞서는 자동 복구다(카드는 이마저 실패한 최종 폴백으로 유지).
        if (dbPaid && loaded.length < STORYBOOK_PAGE_COUNT) {
          void completePaidBookInBackground();
          return; // 이미지 생성은 배달 완료 후 completePaidBookInBackground가 전량 대상으로 착수
        }
        // self-heal: 일시 실패로 imageUrl 없는데 prompt 있는 페이지만 재생성 (완성 페이지는 URL 로드, 재생성 X)
        const missing = loaded.filter((p) => p.imagePrompt && !p.imageUrl);
        if (missing.length > 0) generateAllImages(missing);
      });
      return;
    }

    // 세션 경로(routeStoryId 없음)는 DB를 기다리지 않는다 — 여기부터는 빈 책 판정이 유효하다.
    setDbBookLoaded(true);

    const storedStorybook = sessionStorage.getItem('generatedStorybook');
    const storedCharacter = sessionStorage.getItem('selectedCharacter');
    const storedStoryData = sessionStorage.getItem('storyCreationData');

    let parsedStoryData: StoryCreationData | null = null;
    let parsedCharacter: { name?: string; authorName?: string } | null = null;

    if (storedStoryData) {
      try {
        parsedStoryData = JSON.parse(storedStoryData);
        storyPayloadRef.current = parsedStoryData;
        setStoryData(parsedStoryData);
        // [S1] 챗 직후 경로의 BGM 테마 — 챗에서 울리던 그 트랙을 그대로 이어받는다.
        if (typeof parsedStoryData?.theme === "string" && parsedStoryData.theme) {
          setBgmTheme(parsedStoryData.theme);
        }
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

    // [ADR-0045] 세션에서 표지를 읽던 자리 — 챗이 표지를 굽지 않으므로 읽을 것이 없다.
    //   표지는 본문 1쪽 그림이 준비되면 아래 effect가 채운다.
    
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
        setFreshBuild(true);
        void generateTextPagesAsync();
      }
      return;
    }

    if (storedStorybook) {
      try {
        const storybook = JSON.parse(storedStorybook);
        setStoryTitle(storybook.title || shell.myStorybook);
        /* [2026-10-10 편집장 «앞서 그린 3장이 바뀌었다 — 새로 그린다»] 다시 열린 화면이면 이미 그린 무료 쪽을 그대로 꽂는다
           (`freePageImageCache`) — `generateAllImages`는 그림 있는 쪽을 건너뛴다. */
        const keptImages = loadFreePageImages(
          sessionStorage, storybook.title || "",
          (storybook.pages as Array<{ pageNumber: number; imagePrompt?: string }>).map((pg) => ({ number: pg.pageNumber, imagePrompt: pg.imagePrompt })),
        );
        const pages = storybook.pages.map((page: { pageNumber: number; content: string; imagePrompt?: string }) => ({
          number: page.pageNumber,
          content: page.content,
          imagePrompt: page.imagePrompt,
          imageUrl: keptImages.get(page.pageNumber),
          isGeneratingImage: false
        }));
        setStoryPages(pages);
        // Model C (Phase 3A): 무료 구간만 즉시 생성. [lazy 2026-08-02] 그중에서도 진입 즉시는
        // eager 몫(1·2쪽)만 — 3·4쪽은 도달 기반 effect가 굽는다(previewLazyImages.ts 계약).
        // 표지·1쪽 이탈자 몫의 3·4쪽(≈102원) 낭비 제거. 보여주는 장수는 불변.
        const hasPaidNow = tabPaid();
        const initialTargets = hasPaidNow ? pages : pages.slice(0, PREVIEW_EAGER_PAGES);
        generateAllImages(initialTargets);
      } catch (error) {
        // [P0-1 감사 2026-08-02] 플레이스홀더 책을 렌더하면 안 된다 — 이 화면은 결제 모달이
        // 살아 있어, 체크아웃 직전 백업(backupPagesBeforeCheckout → mergePagesToDb)이 진짜
        // 책의 본문·제목을 가짜 문단으로 **덮어쓴다**. 세션 사본이 깨졌으면 책장으로 보낸다.
        console.error("Error loading storybook:", error);
        // [2026-08-05] 빨간 토스트 없이 조용히 책장으로 — 도착지가 곧 안내다(아래 else와 동일 방침).
        navigate("/my-library", { replace: true });
      }
    } else {
      /**
       * [P0-1] 세션 소실(탭 종료·결제 실패 폴백·북마크 직행) — 위 catch와 같은 이유로
       * 가짜 책 대신 책장으로. replace라 뒤로가기가 깨진 미리보기로 되돌아오지 않는다.
       *
       * 🔴 **빨간 토스트는 띄우지 않는다**(편집장 2026-08-05). 폰이 꺼졌다 켜져 세션이 날아간
       * 사람에게 실패를 통보하는 자리가 아니다 — 책장은 그 사람의 책이 실제로 있는 곳이고,
       * 화면 자체가 "여기서 이어 열면 된다"를 말한다. 이동(=회복 경로)은 그대로다.
       */
      navigate("/my-library", { replace: true });
    }
  }, [toast]);

  /**
   * 결제 게이트 증거 스트립 — 무료 구간에서 **생성이 끝난** 삽화만.
   * 생성 중(isGeneratingImage)·실패분은 제외한다. 게이트는 없는 걸 그리지 않는다.
   */
  const freeShots = useMemo(
    () =>
      storyPages
        .filter((p) => p.number <= FREE_PREVIEW_PAGES && !!p.imageUrl)
        // 쪽번호를 같이 넘긴다 — 목록은 **도착한 쪽만** 담아서 인덱스가 쪽번호가 아니다.
        // (무료 3·4쪽은 도달 기반 생성이라 순서가 뒤집힐 수 있다, previewLazyImages.ts)
        .map((p) => ({ page: p.number, url: p.imageUrl as string })),
    [storyPages],
  );

  /**
   * [숨은 밀리 2026-09-16] 이 책의 밀리 — 다섯 쪽에 숨고, 아이가 누르면 찾은 것이 된다.
   *
   * 씨앗은 «이 책을 가리키는 안정된 문자열»이면 된다. DB id가 가장 좋지만 무료 구간에서는
   * 아직 없을 수 있어 제목으로 떨어진다(저작 제목은 그 책에서 안 바뀐다). 훅이 **처음 생긴
   * 값으로 굳히므로**, 읽는 도중 id가 생겨도 밀리는 이사하지 않는다.
   */
  const milli = useHiddenMilli(
    /* 🔴 **씨앗은 제목 «하나»다. 스토리 id로 떨어지지 않는다.**
       공유 뷰어(`/s/:token`)와 자리가 맞아야 하는데, 공유 페이로드는 설계상 스토리 id를
       **안 준다**(`shared-story/index.ts` — 토큰으로만 연다). 두 화면이 나눠 갖는 안정된
       문자열은 제목뿐이다.

       ⚠️ **한때 id를 폴백으로 뒀다가 검수에서 잡혔다**(2026-09-16). 「제목이 먼저니까
          괜찮다」고 적어 뒀는데 실행 순서가 그 반대였다 — `storyTitle`은 첫 렌더에 언제나
          `""`이고(`:412`) 실제 제목은 effect/`.then()`에서 **나중에** 온다. 반면
          `dbStoryId`는 `StoryStudio`가 이 화면으로 오기 **전에** 이미 심어 둔다. 그래서
          OR 체인은 매번 id로 떨어졌고, 훅의 «첫 값으로 굳히기»가 그 id를 박아 버려
          제목은 영영 기회를 못 얻었다 ⇒ 공유 링크에서 밀리가 다른 쪽에 있었다.
          폴백을 되살리려면 그 순서를 먼저 뒤집어야 한다.

       제목이 늦게 와도 실사용에 지장이 없다 — 밀리는 `page.imageUrl`이 있는 쪽에만 그려지고,
       그림은 제목보다 늦게 도착한다. */
    (storyTitle && storyTitle.trim()) || null,
    STORYBOOK_PAGE_COUNT,
  );

  /**
   * [조각 극장] 아이가 챗에서 고른 카드 → 이미지 대기 무대의 조각(≤5장, 뼈대 선별).
   *
   * 소스는 **둘**이다:
   *   ⑴ `storyCreationData.messages`(hintCard 마킹) — 챗 직후 경로.
   *   ⑵ `theaterPieceStore`(localStorage, 책 id 키) — 결제 후/재열람 경로. `/preview/:id`
   *      분기는 `storyData`를 채우지 않으므로(아래 DB 로드 주석) ⑴만 보면 **삽화가 가장
   *      오래 도는 구간에서 조각이 0장**이 된다(편집장 보고 2026-08-05: "결제 후엔 예전
   *      로더가 나온다"). 그 구간을 ⑵가 받는다.
   * 둘 다 없으면 빈 배열 → BookPages가 기존 `ImageGenLoader`로 폴백(회귀 0).
   */
  const theaterPieces = useMemo(() => {
    /* [2026-10-12 편집장] 1분 책(부모가 바로 받기)엔 조각 무대를 세우지 않는다 — 표지·쪽 대기에 정체 모를 조각이 돌았다. */
    if (isQuickParentBook(sessionStorage, routeStoryId)) return [];
    const fromChat = selectTheaterPieces(theaterPiecesFromMessages(storyData?.messages ?? []));
    if (fromChat.length > 0) return fromChat;
    const storedId =
      routeStoryId && routeStoryId !== "current" ? routeStoryId : sessionStorage.getItem("dbStoryId");
    return loadTheaterPieces(storedId);
  }, [storyData, routeStoryId]);
  /**
   * 챗 경로에서 온 조각을 이 책의 키로 남긴다 — 결제 복귀·재열람이 위 ⑵로 되살린다.
   * 저장은 id만(개인정보 최소화 근거는 `theaterPieceStore` 주석), 빈 목록은 덮어쓰지 않는다.
   */
  useEffect(() => {
    if (theaterPieces.length === 0) return;
    saveTheaterPieces(routeStoryId && routeStoryId !== "current" ? routeStoryId : sessionStorage.getItem("dbStoryId"), theaterPieces);
  }, [theaterPieces, routeStoryId]);
  /**
   * [조각 극장] 카드 아트 **사전 디코드** (편집장 지시 2026-08-06 — "사전에 저장해서 바로 뜨게").
   * 무대가 뜨고 나서야 webp를 받기 시작하면 첫 열람에서 조각이 한 장씩 늦게 도착한다
   * (동시 공개 게이트 1.5s 상한 초과 시 순차 팝인 — `useSetReveal` 주석). 조각이 확정되는
   * 즉시 디코드까지 마쳐 두면 무대 첫 프레임부터 5장이 함께 선다. 실패는 무해(기존
   * onError 재시도·글리프 폴백이 그대로 받는다) — 그래서 결과를 기다리지 않는다.
   */
  useEffect(() => {
    for (const url of theaterArtUrls(theaterPieces)) void preloadDecoded(url);
  }, [theaterPieces]);
  /**
   * 무대 색·글리프 폴백용 테마.
   *
   * ⚠️ `bgmTheme` 폴백을 **남겨 둔다**. 2026-08-05부터는 DB 재열람 분기도 `storyData`를
   *    채우지만(위 `setStoryData` 주석), 그건 DB 응답 **이후**다 — 그 사이 렌더가 반드시
   *    한 번 있고, 폴백이 없으면 그 창에서 무대 색이 기본값으로 번쩍인다.
   *    `setBgmTheme(data.theme)`은 같은 분기에서 더 일찍 확정된다.
   */
  const theaterTheme =
    (typeof storyData?.theme === "string" ? storyData.theme : undefined) ?? bgmTheme ?? undefined;

  /** 단일 API 호출 — 성공 시 imageUrl, 실패 시 throw (재시도는 호출 측) */
  const fetchPageImageOnce = useCallback(async (pageNumber: number, imagePrompt: string): Promise<string> => {
    const payload = storyPayloadRef.current ?? storyData;
    /**
     * 🔴 [사물 샷 사전 생성 2026-09-02] **인물이 없는 쪽은 굽지 않고 미리 구운 것을 쓴다.**
     *
     * 그 쪽엔 아이 것이 하나도 없다(캐릭터·이름·선택의 결과 어느 것도 화면에 없다) — 그래서
     * (테마·시드·분기·쪽·화풍)만으로 그림이 정해진다. 지금까지는 아이마다 그 자리에서 구웠고,
     * 그래서 **아이마다 주사위를 던졌다**(같은 프롬프트로도 어떤 롤은 여름 배경·사진 같은 그림이
     * 나온다 — 실측). 미리 구운 것은 사람이 보고 확정한 것이라 그 편차가 없다.
     *
     * 🔴 **없으면 아래로 그냥 내려간다**(`objectShotSrc`가 `null`). 저작이 늘었는데 아직 안 구운
     *    쪽, 파일이 지워진 쪽 — 어디서도 404가 안 나고 최악이 «전과 같음»이다.
     *    그래서 플래그를 두지 않았다. 폴백 자체가 안전장치다.
     */
    const prebaked = objectShotSrc(
      sceneSpecsRef.current.get(pageNumber),
      pageNumber,
      (payload?.visualAnchorBible as { visualAnchor?: { artStyle?: string } } | undefined)?.visualAnchor?.artStyle,
    );
    if (prebaked) {
      console.info("[preview-img] 미리 구운 사물 샷 사용 — 생성 호출 없음", { pageNumber, src: prebaked });
      return prebaked;
    }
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
    // [helper lazy 2026-08-02] 필요 페이지에서 처음으로 생성 시작 — 무료 구간엔 helper 페이지가
    // 없으므로(0/48 실측) 이 줄은 결제 후에만 실행된다.
    if (pageNeedsHelper) ensureHelperPortraitStarted();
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
      // Gemini가 프롬프트를 무시하고 그린 흰 액자를 여기서 지운다. 서버(imagescript)에서 하던 일을
      // 브라우저로 옮긴 것 — 사유는 `lib/fullBleedCrop.ts` 주석. 실패하면 원본이 그대로 온다.
      return await cropFullBleed(url);
    } finally {
      imageRequestControllersRef.current = imageRequestControllersRef.current.filter((c) => c !== controller);
    }
  }, [storyData]);

  // 단일 페이지 수동 재시도 — 일시적 생성 실패(Gemini 503 등)를 부모가 직접 회수 → 놓칠 결제 방지
  /**
   * [계측] 미리보기 **도달**. 표지 URL이 실제로 세팅된 시점에만 발화한다.
   *
   * 왜 별도 effect인가 — 표지는 두 경로로 온다(DB 복원 `:466` / 세션 `:587`).
   * 호출부마다 심으면 한쪽을 빠뜨리거나 중복으로 센다. 상태를 보는 쪽에 한 번만 둔다.
   * 기존 `preview_cover_requested`(요청)와 달리 이건 **도달**이라 페이월 앞의 진짜 분모다.
   */
  /**
   * [ADR-0045] 표지 = **본문 그림 한 장**. 챗이 표지를 굽지 않으므로 여기서 잇는다.
   *
   * 🔴 **어느 쪽인가: 1쪽 → 3쪽** [편집장 결정 2026-09-04]. 1쪽은 «아이가 놀고 있다»(도입)이고
   *    3쪽은 «곤경이 드러난 자리»다 — 주인공과 도움받는 인물이 처음 한 화면에 서고, 표지가
   *    이야기를 묻는 얼굴이 된다(곤경 표지 ADR-0033과 같은 방향). 샘플북 3권으로 육안 확인했다.
   *    상수는 `COVER_SOURCE_PAGE` 하나다 — 여기와 샘플북 생성기가 같은 수를 본다.
   *
   * ⚠️ **대가: 표지가 늦게 채워진다.** 무료 배치가 `FREE_PREVIEW_PAGES`장이라 3쪽도 그 안에
   *    들어오지만(현재 3), 1쪽보다 뒤에 도착한다. 그 전까지 `CoverPage`는 제목·저자만 있는
   *    글자 표지로 서 있다 — 빈 액자가 아니라 **완성된 다른 얼굴**이라 기다림이 결손으로 안 읽힌다.
   *    🔴 `FREE_PREVIEW_PAGES`를 3보다 줄이면 **무료 유저의 표지가 영영 글자 표지로 남는다.**
   *
   * 한 번 정해지면 바꾸지 않는다(재생성으로 URL이 바뀌어도 아이가 본 표지를 유지).
   * 이미 저장된 책(`cover_image_url`)은 그대로 1쪽이다 — 아이가 본 표지를 뒤늦게 바꾸지 않는다.
   */
  useEffect(() => {
    if (coverImageUrl) return;
    const source = storyPages.find((pg) => pg.number === COVER_SOURCE_PAGE)?.imageUrl;
    if (typeof source === "string" && source.length > 10) setCoverImageUrl(source);
  }, [storyPages, coverImageUrl]);

  /**
   * 🔴 **표지가 「오는 중」인가** — `CoverPage`가 대기 화면을 돌릴지의 단 하나의 신호
   * (편집장 2026-10-07 「표지책도 빈 모양으로 두지 말고 … 원 circle 그거 넣자」).
   *
   * 위 effect가 말하듯 표지는 `COVER_SOURCE_PAGE`쪽 그림을 **물려받는다**. 그러므로
   * 「표지가 오는 중」 = 「그 쪽이 생성 중」이고, 새 상태를 만들면 두 진실이 생긴다.
   *
   * 🔴 **`!coverImageUrl`을 조건으로 쓰지 않는다.** 그림이 영영 안 오는 경로가 많다 —
   *    표지 생성 실패 · 공유 뷰어 · 오래된 책. 거기서 「URL이 없다」만 보고 로더를 돌리면
   *    **영원히 도는 화면**이 된다(fail-silent). `isGeneratingImage`는 성공·실패 양쪽에서
   *    꺼지므로(위 `fetchPageImage` 분기들), 실패하면 로더가 멈추고 글자 표지로 내려앉는다.
   */
  const coverIsGenerating =
    !coverImageUrl && storyPages.some((pg) => pg.number === COVER_SOURCE_PAGE && pg.isGeneratingImage === true);

  /**
   * [2026-10-09 세 걸음 대기 ③] 방금 만든 책이면 **표지가 올 때까지** 책을 열지 않는다(편집장 «표지까지 생성되고 나서
   * 동화가 열렸으면»). 표지 = 3쪽 그림이라 1·2쪽과 같이 그려진다.
   * 🔴 영영 덮이지 않게 — 위 `coverIsGenerating`과 같은 이유로 «URL 없음»만 보지 않는다: 본문이 아직이거나
   *    표지 쪽이 그리는 중일 때만 덮고, 실패(생성 플래그 꺼짐)·본문 오류·90초 초과면 걷고 책(조각 무대)을 보인다.
   */
  /* [2026-10-10 편집장 «②→③에서 하얀 화면이 딱 떴다가 끝난 것 같더니 다시 돌아간다»]
     원인: 본문이 막 들어온 순간 ~ 표지 쪽 그리기가 큐에 들어가기 전 **틈**에는 «본문 없음»도 «표지 그리는 중»도 아니라
     덮개가 300ms 걷혔다가(책 껍데기가 비침) 다시 덮였다. → 표지 그리기가 **시작된 뒤 끝났는데 그림이 없을 때만**(실패)
     걷고, 그 전의 틈은 덮어 둔다. 영영 덮이지 않게 하는 문은 그대로(90초 · 본문 오류 · 표지 쪽이 아예 없음). */
  const coverPageRow = storyPages.find((pg) => pg.number === COVER_SOURCE_PAGE);
  if (coverPageRow?.isGeneratingImage) coverDrawStartedRef.current = true;
  const coverDrawFailed = coverDrawStartedRef.current && !!coverPageRow && !coverPageRow.isGeneratingImage && !coverPageRow.imageUrl;
  const coverPageMissing = storyPages.length > 0 && !coverPageRow;
  /* [2026-10-10 편집장 «표지 스텝을 없애자 — 주인공만 생성되면 2초 보여 주고 바로 동화책으로. 표지 그림이 없어도 글은 볼 수 있으니까.
     표지를 제일 먼저 생성하는 것은 유지»] 덮개는 **본문(글)이 올 때까지만**. 표지 그림은 책을 연 뒤 1순위로 그려져 채워진다
     (표지 칸은 그리는 동안 «그리는 중» 연출 — `isGeneratingCover`). 위 실패·누락 판정은 표지 칸 연출이 쓴다. */
  void coverDrawFailed; void coverPageMissing;
  const bookMakingOpen =
    freshBuild && !makingTimedOut && previewTextGen !== "error" && storyPages.length === 0;
  useEffect(() => {
    if (!freshBuild) return;
    const id = window.setTimeout(() => setMakingTimedOut(true), 90_000);
    return () => window.clearTimeout(id);
  }, [freshBuild]);

  /**
   * [ADR-0045] 미리보기 **도달** 계측 — 표지가 아니라 **책이 그려질 수 있게 된 시점**에 센다.
   *
   * 왜 옮겼나: 종전엔 `coverImageUrl`이 신호였고, 그때 표지는 챗에서 미리 구워 세션에 있었으므로
   * 사실상 화면 진입과 같은 순간이었다. 표지가 1쪽 그림이 된 뒤로 그 신호는 **삽화 생성이
   * 끝나야** 오므로, 그대로 두면 그림이 뜨기 전에 나간 아이가 분모에서 통째로 빠진다
   * (페이월 앞 분모가 조용히 줄어든다 = 전환율이 실제보다 좋아 보인다).
   */
  useEffect(() => {
    if (storyPages.length === 0) return;
    trackFunnel("preview_reached");
    /**
     * [지연 SLI 2026-08-15] 도달 **여부**만 세던 자리에서 도달 **시간**도 함께 센다.
     * 같은 조건·같은 effect에 두는 이유는 위 주석과 같다 — 책은 두 경로로 오므로
     * (DB 복원 / 세션) 호출부마다 심으면 한쪽을 빠뜨리거나 중복으로 센다.
     */
    trackLatency("preview", screenEnteredAtRef.current);
    /**
     * [계측 2026-08-13] 같은 사건을 **다음 이야기 시작 시점에도 읽을 수 있게** 마커로 남긴다.
     * `trackFunnel`의 세션 플래그는 `funnelClient`의 사적 접두사라 밖에서 못 읽고,
     * 이 마커는 `PER_STORY_SESSION_KEYS`에 있어 새 이야기 시작 때 함께 지워진다.
     * 소비처: `clearPerStorySession` → `new_chat_after_preview`(미리보기만 보고 새 챗으로 간 세션).
     */
    try { sessionStorage.setItem("previewReached", "1"); } catch { /* 계측은 본 흐름을 죽이지 않는다 */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 첫 도달 1회만(trackFunnel이 세션 1회 가드)
  }, [storyPages.length]);

  useEffect(() => {
    if (!coverImageUrl) return;
    /**
     * 🔴 [2026-08-13] 지금 화면에 뜬 이 표지를 **책 row에 남긴다.**
     *
     * ## 증상 (편집장 보고)
     * 결제 전에 미리보기만 보고 나갔다가 책장에서 그 책을 다시 열면 **표지가 사라져 있다**
     * (제목·저자만 있는 글자 표지로 떨어진다 — `CoverPage`의 삽화 없는 분기).
     *
     * ## 왜 (DB 실측 2026-08-13: 미결제 진행중 8행 전부 `cover_image_url IS NULL`)
     * `stories.cover_image_url`에 쓰는 코드는 셋 다 **결제 시점**이다 —
     * `backupPagesBeforeCheckout`(결제 직전) · `syncPagesToDb`(결제 후) · `completeStory`.
     * 그래서 결제 전에 나간 책은 컬럼이 빈 채로 남고, 책장에서 여는 `/preview/:id` 경로는
     * 표지를 **DB 컬럼에서만** 읽는다 ⇒ 결제 전 재열람 = 표지 영구 부재.
     * 파일은 Storage에 멀쩡히 남아 있으니 **잃어버린 것은 그림이 아니라 주소**다(고아 객체).
     *
     * [ADR-0045] 표지가 1쪽 그림이 된 뒤로 이 백필이 **더 중요해졌다** — 옛 티저 표지는
     * 세션에 폴백 키가 하나 더 있었지만, 이제 이 컬럼이 유일한 기록이다.
     *
     * ## 왜 여기인가
     * 표지는 두 경로로 온다(DB 복원 / 1쪽 삽화). 이 effect가 그 둘이 합류하는 **유일한 지점**이라
     * 호출부에 흩어 놓으면 한쪽을 빠뜨린다.
     *
     * ## 안전
     * - `.is('cover_image_url', null)`로 **비어 있을 때만** 채운다. DB에서 복원된 경우 0행 매칭
     *   (무해한 no-op)이고, 결제 경로가 나중에 1페이지 삽화로 덮어쓰는 현행 동작도 그대로다.
     * - 실패해도 화면은 이미 표지를 그리고 있다 — 조용히 로그만 남기고 흐름을 막지 않는다.
     */
    const coverStoryId = sessionStorage.getItem("dbStoryId");
    if (coverStoryId && coverImageUrl.startsWith("http")) {
      void supabase
        .from("stories")
        .update({ cover_image_url: coverImageUrl })
        .eq("id", coverStoryId)
        .is("cover_image_url", null)
        .then(({ error }) => {
          if (error) console.error("[preview] 표지 영속 실패(화면은 정상):", error.message);
        });
    }
  }, [coverImageUrl]);

  const retryPageImage = useCallback(async (pageNumber: number, imagePrompt?: string) => {
    if (!imagePrompt) return;
    // [계측 AIQ-P0-003] 사용자가 **직접 누른** 재시도만 센다 — 자동 self-heal은 이 함수를
    // 안 거치므로 여기가 유일한 사람-주도 지점이다. 세션 1회 가드는 trackFunnel이 한다.
    trackFunnel("image_retry_clicked");
    // [재시도 디덥] 자동 재패스가 이미 이 페이지를 만들고 있으면 중복 발사하지 않는다.
    // 버튼이 죽은 것처럼 보이지 않도록 로더는 켜 준다(진행 중이라는 사실은 참이다).
    if (inFlightPagesRef.current.has(pageNumber)) {
      setStoryPages((prev) =>
        prev.map((p) => (p.number === pageNumber ? { ...p, isGeneratingImage: true } : p)),
      );
      return;
    }
    inFlightPagesRef.current.add(pageNumber);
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
    } finally {
      inFlightPagesRef.current.delete(pageNumber); // 성공·실패·언마운트 전부 해제(플래그 누수 = 재시도 불능)
    }
  }, [fetchPageImageOnce, toast]);

  /** 그림 한도 초과(429) 대기 패스 수 · 예약된 타이머 — `generateAllImages`의 `rateLimited` 분기. */
  const rateLimitPassRef = useRef(0);
  const rateLimitTimerRef = useRef<number | null>(null);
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
      // 이 배치가 유료 스코프에서 시작됐는지 **시작 시점에** 못박는다 — 완성 카드가
      // 무료 배치의 종료 상태를 물려받지 않게 하는 표식(선언부 주석 참조).
      paidScope: hasPaidDigitalRef.current,
      exhausted: false,
    });

    /**
     * [대기열 표시 2026-08-05] 배치가 맡은 페이지 **전부**를 시작 시점에 "생성 중"으로 세운다.
     *
     * 종전엔 워커가 실제로 집어간 페이지에만 `isGeneratingImage:true`가 붙었다(:1077).
     * 워커는 `IMAGE_GEN_CONCURRENCY`(5)개뿐이라, 결제 후 12장을 굽는 동안 **줄 서 있는
     * 7장은 `false` + `imageUrl` 없음** → BookPages의 마지막 분기(= "그림이 잠깐 쉬어가고
     * 있어요" + "다시 그리기")로 떨어졌다. 아직 시작도 안 한 페이지가 **실패 화면**을 띄운
     * 것이다(편집장 보고: "10페이지부터 다시 생성하기 버튼이 나온다").
     * 줄 서 있음과 실패는 다른 상태이므로 화면도 달라야 한다 — 대기열은 대기 화면을 쓴다.
     *
     * 개별 해제는 종전과 같다(성공 :1095 / 전패 :1118). 아래 배치 종료 뒤 남은 플래그를
     * 한 번 정리해, 조기 이탈·스킵으로 켜진 채 남는 경우를 막는다.
     */
    const queuedNumbers = new Set(targets.map((p) => p.number));
    setStoryPages((prev) =>
      prev.map((p) => (queuedNumbers.has(p.number) && !p.imageUrl ? { ...p, isGeneratingImage: true } : p)),
    );

    let nextIndex = 0;
    let succeeded = 0;
    let failed = 0;
    /** 이 패스에서 서버가 «요청 한도 초과»를 줬다 — 남은 쪽은 보내지 않고 1분 뒤 다시(아래). */
    let rateLimited = false;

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
        // [2026-10-10 편집장 실기 «그림이 안 나온다»] 서버가 «요청 한도 초과»(429 RATE_LIMITED)를 주면 이 패스의 남은 쪽은
        // 보내지 않는다 — 계속 보내면 그 거절마다 한도 카운터가 올라 막힌 상태가 스스로 이어졌다(10분 창 123회 실측).
        if (rateLimited) {
          failed += 1;
          setImageGenStats((prev) => ({ ...prev, failed: prev.failed + 1 }));
          continue;
        }

        // [재시도 디덥 2026-07-30] targets는 패스 진입 시 고정된 스냅샷이라, 대기열에 서 있는 동안
        // 수동 버튼이 그 페이지를 성공시켰거나(시나리오 B) 다른 층이 지금 만들고 있을 수 있다(A).
        // 처리 **직전**에 최신 상태를 다시 본다 — 이미 있거나 진행 중이면 건너뛴다.
        if (inFlightPagesRef.current.has(pageNumber)) {
          // [검수 반영] 아래 "이미 완료" 스킵과 **같은 낙관 처리**로 succeeded에 넣는다 —
          // 카운트에서 빼면 succeeded+failed < total이 돼 `failed === targets.length`(토스트 분기)와
          // `failed > 0`(8초 재패스 예약) 판정이 둘 다 흔들린다. 실제로 그 층에서 실패하면
          // 기존 폴백(실패 플레이스홀더 + 수동 버튼 + 재열람 self-heal)이 받는다.
          console.info(`[preview-img-diag] page ${pageNumber} skip — 다른 층이 생성 중`);
          succeeded += 1;
          setImageGenStats((prev) => ({ ...prev, succeeded: prev.succeeded + 1 }));
          continue;
        }
        if (storyPagesRef.current.find((p) => p.number === pageNumber)?.imageUrl) {
          console.info(`[preview-img-diag] page ${pageNumber} skip — 이미 완료(스냅샷 stale)`);
          succeeded += 1;
          setImageGenStats((prev) => ({ ...prev, succeeded: prev.succeeded + 1 }));
          continue;
        }
        inFlightPagesRef.current.add(pageNumber);

        console.info(`[preview-img-diag] page ${pageNumber} generation starting`, { imagePromptLen: imagePrompt.length });
        setStoryPages((prev) =>
          prev.map((p) => (p.number === pageNumber ? { ...p, isGeneratingImage: true } : p)),
        );

        let ok = false;
        try {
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
              // [CS-P0-001] 안전 차단은 재시도 금지 클래스 — 다시 물어도 답은 같다.
              if (isSafetyBlocked(error)) {
                safetyBlockedPagesRef.current.add(pageNumber);
                console.warn(`[preview-img-diag] page ${pageNumber} 안전 차단 — 재시도하지 않는다`);
                break;
              }
              // 한도 초과는 바로 다시 묻지 않는다 — 1분 쉬었다가 패스 단위로 한 번(아래 `rateLimited` 분기).
              if (error instanceof Error && error.message === "RATE_LIMITED") {
                rateLimited = true;
                break;
              }
            }
          }
        } finally {
          // 성공·전패·언마운트 return 전부 통과 — 플래그가 남으면 그 페이지가 이 마운트 내내 잠긴다.
          inFlightPagesRef.current.delete(pageNumber);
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

    // 아래 정리·토스트·재시도 분기가 전부 **같은 술어**를 본다 — 갈라지면 "끝났다"고 말해 놓고
    // 8초 뒤 다시 그리는(또는 그 반대) 모순이 생긴다. isMountedRef는 바로 위에서 확정됨.
    // [CS-P0-001] 안전 차단으로 실패한 페이지는 재시도 대상에서 뺀다 — 다시 물어도 답이 같고,
    // 재시도 패스는 배치 단위라 1건 때문에 성공분까지 다시 그리게 된다.
    const safetyBlockedFailed = targets.reduce(
      (n, t) => n + (safetyBlockedPagesRef.current.has(t.number) ? 1 : 0),
      0,
    );
    const retriableFailed = Math.max(0, failed - safetyBlockedFailed);
    // 한도 초과 대기는 최대 3번(검수 지적) — 책당·하루 전체 한도처럼 안 풀리는 429면 끝없이 돌았다. 넘으면 보통 실패 길(안내·다시 그리기).
    const rateLimitWait = rateLimited && rateLimitPassRef.current < 3;
    const willRetry = rateLimitWait || genPendingRef.current || (retriableFailed > 0 && retryPassRef.current < 2);

    // [대기열 표시] 배치가 세운 플래그 정리 — 그림도 못 받았고 아직 켜져 있는 페이지를 내린다.
    // ⚠️ `inFlightPagesRef`에 남은 번호는 건드리지 않는다: 수동 재시도·다른 배치가 **지금
    //    그리고 있는** 페이지라, 여기서 끄면 진행 중인 그림이 실패 화면으로 뒤집힌다.
    // ⚠️ [대기 ≠ 실패 2026-08-06] 재시도 패스가 예약돼 있으면(`willRetry`) 내리지 **않는다** —
    //    내리면 8초 창 동안 실패 화면("다시 그리기")이 떴다가 다음 패스 시작에 대기로 되돌아가는
    //    깜빡임이 생긴다. 예약된 재시도는 실패가 아니라 대기다. 다음 패스가 같은 스코프
    //    (scopeTargetsForFree)로 다시 세우므로 잔여 플래그는 그 배치의 정리가 회수한다.
    if (!willRetry) {
      setStoryPages((prev) =>
        prev.map((p) =>
          queuedNumbers.has(p.number) &&
          p.isGeneratingImage &&
          !p.imageUrl &&
          !inFlightPagesRef.current.has(p.number)
            ? { ...p, isGeneratingImage: false }
            : p,
        ),
      );
    }

    setImageGenStats((prev) => ({ ...prev, status: "done", exhausted: !willRetry }));

    // [대기 ≠ 실패 2026-08-06] 실패 토스트도 재시도 소진 후에만 — 자동 재시도로 곧 채워질 것을
    // "건너뛰었어요"라고 알리면 대기 화면과 모순된 신호가 된다(아래 err_image 게이트와 같은 근거).
    if (failed > 0 && !willRetry) {
      toast({
        title: "일부 삽화를 건너뛰었어요",
        description: succeeded > 0
          ? `${failed}개 페이지는 이미지 없이 보여요. 나머지 ${succeeded}장은 그려졌어요.`
          : `${failed}개 페이지를 그리지 못했어요. 잠시 뒤 다시 열면 채워질 수 있어요.`,
        // 전부 실패 = 진짜 실패(빨강) / 일부만 실패 = 부분 성공이므로 안내(warning).
        // 구 코드의 "default"는 성공 토스트와 같은 모양이라 "일부 빠졌다"는 신호가 안 갔다.
        variant: failed === targets.length ? "destructive" : "warning",
      });
      /**
       * [운영 계기판 2026-08-04] 그림 실패 경보.
       *
       * ⚠️ **자동 재시도가 남아 있으면 세지 않는다**(`willRetry`). 여기서 세면 self-heal로
       * 곧 채워질 일시적 실패까지 경보가 되어, 정작 Gemini 지갑이 말라 전면 429가 된 날과
       * 구분이 안 된다. 재시도를 다 쓰고도 실패한 것 = 사용자가 끝내 못 본 그림이다.
       */
      trackFunnel("err_image");
    }

    genInFlightRef.current = false;
    if (rateLimitWait) {
      // 한도 초과 — 1분 뒤 한 번만 다시(대기 중 들어온 요청도 그때 함께). 그 사이엔 아무것도 보내지 않는다. 타이머는 하나만.
      genPendingRef.current = false;
      rateLimitPassRef.current += 1;
      if (rateLimitTimerRef.current) window.clearTimeout(rateLimitTimerRef.current);
      rateLimitTimerRef.current = window.setTimeout(() => {
        rateLimitTimerRef.current = null;
        if (isMountedRef.current) void generateAllImages(scopeTargetsForFree(storyPagesRef.current, hasPaidDigitalRef.current));
      }, 60_000);
      return;
    }
    // 생성 중 결제 등으로 추가 요청이 들어왔으면 최신 스냅샷(무료 imageUrl 반영)으로 나머지 생성
    if (genPendingRef.current) {
      genPendingRef.current = false;
      // [lazy 2026-08-02] 무료 스코프 안전벽 — 이 재실행은 원래 "결제 후 나머지 생성"용인데,
      // lazy가 무료 중에도 pending을 세우므로 전체(20장)를 그대로 넘기면 유료 페이지로
      // 402를 쏜다(선재 결함이 lazy로 상시화되는 것을 차단).
      void generateAllImages(scopeTargetsForFree(storyPagesRef.current, hasPaidDigitalRef.current));
    } else if (willRetry) {
      // 일시적 Gemini 과부하(503)로 실패한 페이지를 잠시 후 재시도 (세션 앵커 유지 → 같은 캐릭터로 일관).
      // 최대 2회 지연 재시도로 무한루프 방지.
      retryPassRef.current += 1;
      window.setTimeout(() => {
        if (isMountedRef.current) void generateAllImages(scopeTargetsForFree(storyPagesRef.current, hasPaidDigitalRef.current));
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
          // [ADR-0019] 세션 JWT 필수 — 유료 범위(5장~)는 서버가 호출자 신원으로 소유권·결제를
          // 대조한다(publishable 키는 전 방문자 공유라 신원이 없다 — 설계검토 v1 위험 2).
          // 익명 로그인도 정상 세션이라 토큰이 있고, 무료 범위는 무인증도 동작한다(절대룰 #6).
          headers: await buildEdgeHeaders(),
          body: JSON.stringify({
            ...base,
            // 게이트 대상 story — base에 없으면(레거시 세션·Toss 복귀 최소 바디) 현재 세션 값으로.
            storyId: (base.storyId as string | undefined) ?? sessionStorage.getItem("dbStoryId") ?? undefined,
            pageRange,
            ...(priorPages ? { priorPages } : {}),
          }),
        },
        150_000,
      );
      if (!resp.ok) throw new Error(`generate-story-pages ${resp.status}`);
      const data = await resp.json();
      const pages = (data.pages ?? data.storybook?.pages ?? []) as Array<{ pageNumber: number; storyText: string; sceneDescription?: string; sceneSpec?: SceneSpecLite }>;
      // [ADR-0019] 재유도 배달은 sceneSpec을 함께 준다 — 유료 페이지 이미지의 캐릭터 일관성
      // (CAST MANIFEST) 유지(설계검토 v1 위험 6: 배선 끊기면 절대룰 #8 저하가 결제 후에만 드러난다).
      for (const p of pages) if (p.sceneSpec) sceneSpecsRef.current.set(p.pageNumber, p.sceneSpec);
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
   * [ADR-0019] 결제 후 유료 본문(5..N) **배달** — 서버가 재유도(저작, 즉시) 또는 LLM(레거시)으로
   * 만들어 반환+DB 영속한 것을 받아 병합한다. 실패 시 throw(호출자가 재시도/에러표시).
   * 미결제 선생성 경로는 제거됐다 — 이 함수는 결제 후(confirm 직후·Toss 복귀·재열람 미완)에만 불린다.
   * base=sessionStorage(없으면 최소 바디 — 서버가 stories row에서 재료를 백필한다: Toss 복귀
   * 새 탭엔 sessionStorage가 없다), priorPages=현재 무료 구간(첫N장).
   * ⚠️ single-flight: 동시 호출(예: confirm 직후 + 재열람 복구)이 겹치면 진행 중 promise를 공유한다.
   *    중복 GPT-4o 콜(이중 과금) + 비결정 응답의 last-write 덮어쓰기(다른 텍스트로 영속)를 막는다.
   */
  const bgTextPromiseRef = useRef<Promise<void> | null>(null);
  const deliverPaidText = useCallback((): Promise<void> => {
    if (bgTextPromiseRef.current) return bgTextPromiseRef.current; // 진행 중이면 dedupe
    const p = (async () => {
      const rawBase = sessionStorage.getItem("storyGenRequestBase");
      // 🔴 탭 전역 base가 **이 책의 것일 때만** 쓴다 — 다른 책 base면 그 책 본문이 이 책에 저장된다
      //    (실사고 2026-10-07 · `paidDeliveryBase` 주석).
      const base = paidDeliveryBase(
        rawBase ? (JSON.parse(rawBase) as Record<string, unknown>) : {},
        sessionStorage.getItem("dbStoryId"),
      );
      const bookTitle = (typeof base.finalTitle === "string" && base.finalTitle) || storyTitleRef.current || shell.myStorybook;
      const fg = storyPagesRef.current.filter((pg) => pg.number <= FREE_PREVIEW_PAGES);
      const outline20 = Array.isArray((base as { outline20?: unknown }).outline20)
        ? (base as { outline20: Array<{ page: number; beat?: string; storyText?: string }> }).outline20
        : [];
      // 과도기 호환: 구세션의 outline엔 유료 storyText가 남아 있을 수 있다(strip 이전 요약) —
      // 그 경우만 클라 조립이 성립하고, 신세션(strip됨)은 null → 서버 배달로 간다.
      const bgAuthored = authoredPagesInRange(outline20, backgroundRange(FREE_PREVIEW_PAGES, STORYBOOK_PAGE_COUNT));
      const bg = bgAuthored
        ?? await callGenerateStoryPages(base, backgroundRange(FREE_PREVIEW_PAGES, STORYBOOK_PAGE_COUNT), toPriorPages(fg));
      if (!isMountedRef.current) return;
      // [SceneSpec] authored 경로에서만 채움 — 서버 배달 경로는 callGenerateStoryPages가 응답에서 등록.
      if (bgAuthored) for (const r of bgAuthored) if ((r as { sceneSpec?: SceneSpecLite }).sceneSpec) sceneSpecsRef.current.set(r.number, (r as { sceneSpec?: SceneSpecLite }).sceneSpec!);
      // ⚠️ 라이브 state(prev)에 백그라운드만 병합한다 — 스냅샷 fg는 storyPagesRef에서 읽은
      //   것인데, generateAllImages는 isGeneratingImage:true를 **state에만** 세팅(:974)하고
      //   ref는 fetch 성공 후(:994)에야 갱신한다. 그래서 stale fg로 병합하면 생성 중 페이지의
      //   isGeneratingImage:true가 지워져 로더 대신 "다시 그리기"가 뜬다(companion 저작은
      //   백그라운드가 즉시 끝나 이 덮어쓰기가 생성 내내 지속). generateAllImages(:990)와 같은
      //   함수형 업데이트 패턴으로 라이브 플래그를 보존한다 — 함수형 업데이트는 큐 순서로
      //   체이닝되므로 배치·지연 타이밍과 무관하게 prev가 974/990의 라이브 상태를 담는다.
      //   fg=1~FREE_PREVIEW_PAGES, bg=(FREE+1)~STORYBOOK_PAGE_COUNT라 번호 겹침 없음.
      // [대기 ≠ 실패 2026-08-06] 배달된 유료 페이지는 삽화 착수 전까지 **대기**로 세운다 — 이 함수는
      // 결제 후 전용이라 전부 곧 generateAllImages 대상이다. false로 병합하면 dbCompleteStory 왕복
      // 등 착수까지의 틈에 실패 화면("다시 그리기")이 샌다(DB 로드 매핑과 같은 계약).
      const bgPending = bg.map((r) => (r.imagePrompt && !r.imageUrl ? { ...r, isGeneratingImage: true } : r));
      setStoryPages((prev) => {
        const live = mergePagesByNumber(prev, bgPending);
        storyPagesRef.current = live;
        return live;
      });
      setPreviewTextGen("done");
      // sessionStorage 스냅샷은 content·imagePrompt만 쓴다(imageUrl·플래그 무관) → 스냅샷 fg로 충분.
      // [ADR-0019] 전문 스냅샷은 **결제 후에만** 쓰인다(이 함수 자체가 결제 후 전용) — 성공기준 ②
      // (미결제 sessionStorage에 5장 이상 텍스트 0건)와 충돌하지 않는다.
      const mergedForStore = mergePagesByNumber(fg, bg);
      try { sessionStorage.setItem("generatedStorybook", JSON.stringify({
        // storyId 표식 — 복구 폴백이 **이 책의 사본인지** 대조한다(없으면 다른 책 내용을 복원한다)
        storyId: sessionStorage.getItem("dbStoryId"),
        title: bookTitle,
        pages: mergedForStore.map((pg) => ({ pageNumber: pg.number, content: pg.content, imagePrompt: pg.imagePrompt })),
      })); } catch (e) { console.warn("[preview] 세션 책 사본 저장 실패(용량):", e); }
    })().finally(() => { bgTextPromiseRef.current = null; });
    bgTextPromiseRef.current = p;
    return p;
  }, [callGenerateStoryPages]);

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
    const bookTitle = (typeof base.finalTitle === "string" && base.finalTitle) || shell.myStorybook;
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
      try { sessionStorage.setItem("generatedStorybook", JSON.stringify({
        storyId: sessionStorage.getItem("dbStoryId"), // 폴백 대조용 표식(위 주석 참조)
        title: bookTitle,
        pages: fg.map((p) => ({ pageNumber: p.number, content: p.content, imagePrompt: p.imagePrompt })),
      })); } catch (e) { console.warn("[preview] 세션 책 사본 저장 실패(용량):", e); }
      // [②-2 미리보기 영속] 무료 N장 텍스트+확정 제목을 **삽화와 무관하게 지금** DB에 남긴다.
      // 이전엔 영속이 "삽화 업로드 성공"과 체크아웃 백업뿐이라, 삽화 전량 실패(이미지 지갑 429 등)
      // 후 탭이 죽으면 무료 4장이 어디에도 없었다(감사 P1-3) — 그 결과가 "책장에서 미리보기
      // 재진입 불가". 책장 preview-ready 카드(libraryCardKind: pages ≥ 1)가 이 write에 기댄다.
      // merge_story_pages는 pageNumber 단위 병합이라 이후 삽화 URL·서버 배달분을 지우지 않는다.
      // 제목은 title·final_title **동시** — 한쪽만 쓰면 카드와 뷰어가 같은 책을 두 이름으로 부른다.
      const persistStoryId =
        (typeof base.storyId === "string" && base.storyId) || sessionStorage.getItem("dbStoryId");
      if (persistStoryId) {
        void mergePagesToDb(
          persistStoryId,
          fg.map((p) => ({ pageNumber: p.number, content: p.content, imagePrompt: p.imagePrompt ?? null })),
        ).then((ok) => {
          if (!ok) console.error("[preview-persist] 무료 텍스트 병합 실패 — 치명 아님(카드만 못 뜬다)");
        });
        void supabase
          .from("stories")
          .update({ title: bookTitle, final_title: bookTitle })
          .eq("id", persistStoryId)
          .then(({ error }) => {
            if (error) console.error("[preview-persist] 제목 저장 실패:", error.message);
          });
      }
    } catch (e) {
      console.error("[preview-async] 포그라운드 생성 실패:", e);
      if (isMountedRef.current) {
        setPreviewTextGen("error");
        toast({ title: "동화책 생성에 실패했어요", description: "잠시 후 다시 시도해주세요.", variant: "destructive" });
        // [운영 계기판 2026-08-04] 20분을 쓴 아이가 책을 못 받은 순간. 퍼널에서 가장 비싼 실패다.
        trackFunnel("err_book");
      }
      return;
    }

    // 2) [ADR-0019] 백그라운드 **선생성 제거** — 유료 본문(5~20)은 결제 전 어디에도 만들지 않는다
    //    (성공기준 ②③의 본체). 미결제 화면은 잠금 placeholder가 받는다(padWithLockedPlaceholders —
    //    content를 안 쓰므로 렌더 변화 0). 결제된 상태로 이 경로에 오는 드문 경우(결제 후 재생성)만
    //    즉시 배달을 돌린다.
    setPreviewTextGen("done");
    if (tabPaid()) {
      setPreviewTextGen("background");
      try {
        await deliverPaidText();
      } catch (e1) {
        console.warn("[paywall] 결제 후 배달 1차 실패 — 재시도:", e1);
        try {
          if (!isMountedRef.current) return;
          await deliverPaidText();
        } catch (e2) {
          console.error("[paywall] 결제 후 배달 재시도 실패:", e2);
          if (isMountedRef.current) setPreviewTextGen("error");
        }
      }
      // 🔴 [검수 2026-08-06] 배달분 이미지 생성 트리거 — deliverPaidText는 새 페이지를
      // "대기(isGeneratingImage:true)"로 병합하므로, 이 호출이 없으면 그 페이지들은 어떤
      // 배치에도 안 걸린 채 영구 로더가 된다(수동 "다시 그리기" 버튼은 실패 분기에만 있다).
      // deliverPaidText의 다른 두 호출부(retryBackgroundText·completePaidBookInBackground)와
      // 같은 후속 계약. 부분 배달(1차 성공분)도 이미지가 이어지도록 catch 밖에서 무조건 실행.
      if (isMountedRef.current) void generateAllImages(storyPagesRef.current);
    }
  }, [callGenerateStoryPages, deliverPaidText, toast]);

  /** 사용자 수동 재시도(에러 배너) — 유료 본문 배달만 다시(결제 후 전용 — 미결제엔 이 배너가 안 뜬다). */
  const retryBackgroundText = useCallback(async () => {
    setPreviewTextGen("background");
    try {
      await deliverPaidText();
      // 배너로 복구한 경우, 새로 온 5장~ 페이지의 이미지도 생성(텍스트만 오고 그림 없는 상태 방지).
      if (tabPaid()) {
        void generateAllImages(storyPagesRef.current);
      }
    } catch (e) {
      console.error("[paywall] 수동 재시도 실패:", e);
      if (isMountedRef.current) setPreviewTextGen("error");
    }
  }, [deliverPaidText]);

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
    toast({ title: "저장 완료!", description: "제목이 바뀌었어요." });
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

  const handleFlip = useCallback((e: { data: number }) => {
    // [사운드 팔레트 ⑤ · DESIGN §12] 넘김음 = **하프 이슬만**(편집장 판정 2026-08-03).
    // 종이 3겹 합성(paperFlipSfx)은 폐지했다 — 한 권에 스무 번 넘게 나는 마찰음이라
    // 읽는 흐름을 계속 긁었다. 대신 하프를 2.4배 올려 그 자리를 혼자 채운다.
    // onFlip은 버튼·스와이프·코너 클릭 어느 경로로 넘겨도 오는 단일 지점이라 여기 한 곳이면 된다.
    sfxPageFlip();
    setCurrentPage(e.data);
  }, []);

  const goToPrev = useCallback(() => {
    if (currentPage <= 0) return;
    const target = currentPage - 1;
    const pf = flipBookRef.current?.pageFlip();
    if (!pf) return;
    // 뒤로 가면 덮기를 푼다 — 예약/완료 어느 쪽이든(그쪽 주석: effect로 풀면 자기가 자기를 끈다).
    disarmClose();
    // 이전도 넘김 애니메이션(goToNext와 대칭). 예전엔 turnToPage로 즉시 점프였음.
    // flipPrev() 동작에는 HTMLFlipBook disableFlipByClick={false}가 필요(그 prop 주석 참조).
    pf.flipPrev();
    setCurrentPage(target);
  }, [currentPage, disarmClose]);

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
  /**
   * 🔴 판형은 **폭이 아니라 방향**이 정한다 [편집장 판정 2026-09-04] — `useSinglePageBook` 주석.
   *    종전 `isMobile`(폭 768) 하나였을 때 아이패드 세로가 펼침으로 가서, 화면 세로의 33%만 쓰고
   *    글자가 폰보다 작아졌다(16.04 vs 17px). `tablet`은 같은 단면 안에서 폰과 치수를 가른다.
   */
  const { singlePage: mobileSpread, tablet: tabletSingle } = useSinglePageBook();
  /* [2026-10-09 편집장 «실제 책도 데모랑 똑같이»] 책 보기 화면 = 밤 틀(`theme-night`) + 밤 종이(`book-night`).
     html 바탕·폰 상단바 색을 밤으로 맞추고 화면을 떠나면 되돌린다(DESIGN.md §3-N 적용법 2). */
  useNightChrome();
  /** 폰 스와이프 시작점 — 데모(`SampleBookViewer`)와 같은 규칙: 가로 40px+ 이고 세로보다 1.5배 크면 넘긴다. */
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  /**
   * 부록 낱말 — 미저작 테마면 null이고, 그때는 부록을 **아예 안 끼운다**.
   * 빈 부록을 그리면 낱말 0개 화면이 떠서 무엇이 잘못됐는지 안 보인다.
   *
   * ⚠️ `branch: 0` 고정은 이번 범위(2b)의 알려진 한계다 — 분기 값이 factPack에
   *    실려 오는지 미확인. 2c에서 배선한다.
   * ⚠️ 부록은 유료 구간이다. 무료 티저·CTA는 2d 범위라 지금은 결제자에게만 보인다.
   */
  /**
   * 🔴 **새 책에 들어오면 부록 진행을 비운다**(감사 FLOW-P0-001 · 2026-08-06).
   *
   * `appendixBus`의 상태는 **모듈 전역**이고(`appendixBus.ts:50`) SPA라 라우트를 옮겨도 살아
   * 남는다. 비우는 함수는 처음부터 있었는데 **제품 코드가 아무도 부르지 않았다** — QA
   * 하네스(`DesignPreview`)만 썼다. 그래서 한 세션에서 A책 부록을 끝내고 B책을 열면
   * A의 `solvedSlots`가 그대로 남고, `SlotActivity`가 그걸 보고 **활동 대신 완료 지도**를
   * 그린다(`appendixPages.tsx:131`). 즉 **두 번째 책의 부록은 열자마자 "다 했어요"** 였다.
   *
   * 책장 → 다른 책 열기가 정확히 이 경로라, 산 사람이 두 번째 책에서 유료 기능을 못 썼다.
   * 회귀는 `appendixCrossBook.test.tsx`가 A책 완주 → B책 렌더로 잡는다.
   *
   * ⚠️ deps는 **보고 있는 책의 id**다. `routeStoryId`가 없는 세션 경로(방금 만든 책)에서는
   *    `'current'`로 고정되므로 그 안에서는 안 비운다 — 같은 책을 읽는 동안 진행이 날아가면
   *    그게 더 큰 사고다.
   */
  useEffect(() => {
    /*
      🔴 비우고 **되살린다**(감사 EXP-P1-005 · 2026-08-06). `restoreAppendixProgress`는
         안에서 먼저 리셋하므로 위의 두 목적이 한 호출로 만족된다:
           ① 책이 바뀌면 이전 책 진행이 안 남는다(FLOW-P0-001)
           ② 새로고침이면 그 책의 진행이 돌아온다(스무 번의 상호작용이 안 사라진다)
      ⚠️ 세션 경로(방금 만든 책)는 `routeStoryId`가 없어 `dbStoryId`로 떨어진다 —
         그쪽이 저장 키의 진실이다(`StoryStudio`가 미리보기 이동 직전에 넘긴다).
    */
    const bookId = routeStoryId && routeStoryId !== "current"
      ? routeStoryId
      : sessionStorage.getItem("dbStoryId");
    restoreAppendixProgress(bookId);
  }, [routeStoryId]);

  const appendixWords = useMemo(() => {
    const theme = typeof storyData?.theme === "string" ? storyData.theme : "";
    const background = backgroundFromFactPack(storyData?.factPack);
    if (!theme || !background) return null;
    /* 책 언어를 함께 넘긴다 — 그 언어 사전이 있으면 그 언어 낱말이, 없으면 한국어가 나온다
       (본문 폴백과 같은 규칙). 어느 쪽으로 떨어졌는지는 아래 appendixLang이 말해 준다. */
    /* 🔴 **이 책의 본문도 함께 넘긴다**(2026-09-01). `branch: 0` 고정은 스키마에 분기가 없어서인데,
       분기 B 책에 A 낱말이 실려 «네 책에서 나온 낱말»이 24권 전부에서 거짓이었다. 분기를 역판정하는
       대신 선택기가 **책을 직접 읽고** 그 책에 있는 낱말만 쓴다(`selectAppendixWords`의 prose 주석).

       ⚠️ **다 오기 전엔 넘기지 않는다.** 본문은 앞 2쪽이 먼저 오고 나머지가 배경으로 채워진다.
          앞부분만 넘기면 «그 책에 있는 낱말»이 실제보다 적게 잡혀 필터가 폴백하고, 폴백은 분기를
          안 가리므로 결국 그 책에 없는 낱말이 실린다 — 필터를 안 쓴 것보다 나을 게 없으면서
          낱말이 로딩 도중에 한 번 바뀐다. 다 왔을 때만 쓴다(검수 지적 2026-09-01). */
    const whole = storyPages.length >= STORYBOOK_PAGE_COUNT
      ? storyPages.map((pg) => pg.content ?? "").join(" ")
      : undefined;
    return selectAppendixWords({ theme, background, branch: 0, language: storyData?.language, prose: whole });
  }, [storyData?.theme, storyData?.factPack, storyData?.language, storyPages]);

  /**
   * 부록이 **실제로** 어느 언어로 나가는가. 3장 놀이가 이 값으로 갈린다
   * (한국어 = 글자 쌓기 · 영어 = 운 모으기 — ADR 없이 편집장 확정 2026-08-23).
   * ⚠️ `storyData.language`를 직접 보면 안 된다 — 미저작 테마는 영어 책이어도 한국어 낱말이
   *    나오므로, 그때 운 놀이를 세우면 한국어 낱말로 운을 맞추라는 판이 된다.
   */
  /**
   * 이 책의 **틀** 언어 (ADR-0052). 본문·요약·제목이 이미 그 언어로 나오므로 틀도 따라간다.
   *
   * 🔴 아래 `appendixLang`과 **다른 판정이다.** 부록 낱말은 「그 테마의 영어 사전이 실제로
   *    있는가」를 보지만(없으면 부록이 통째로 사라진다), 책 본문은 **권 단위로 전부거나
   *    전무**라 `language` 하나로 정해진다(48/48 번역 완료 · `②-en 정합` 게이트가 지킨다).
   */
  const bookLang = storyData?.language === "en" ? "en" : "ko";
  const shell = bookShellCopy(bookLang);

  const appendixLang = useMemo(() => {
    const theme = typeof storyData?.theme === "string" ? storyData.theme : "";
    const background = backgroundFromFactPack(storyData?.factPack);
    if (!theme || !background) return "ko" as const;
    return appendixWordLanguage({ theme, background, branch: 0, language: storyData?.language });
  }, [storyData?.theme, storyData?.factPack, storyData?.language]);

  /**
   * 속마음 질문 2문항 — 「속마음 질문 2 + 낱말놀이 2」(`VITE_BOOK_TALK`, 기본 OFF · 스펙 §13.1). 한국어 책에서만.
   *
   * 48권 중 **어느 권인가**를 FE는 모른다(스키마에 분기 A/B가 없다 — `appendixWords`가 같은
   * 사정이다). 그래서 `resolveTalkBook`이 테마·배경이 맞는 후보들의 인용문을 **이 책의 산문에서
   * 역판정**하고, 맞는 것이 **정확히 하나일 때만** 돌려준다. 못 맞추면 `null` → 뒤장은 종전
   * 낱말놀이 4슬롯 그대로다(책 길이·플립 인덱스가 안 바뀐다).
   *
   * ⚠️ **본문이 다 오기 전엔 판정하지 않는다** — `appendixWords`의 `whole`과 같은 규칙이다
   *    (앞 2쪽만 와 있으면 인용문이 안 잡혀 분기를 잘못 고르거나 로딩 중에 뒤장이 바뀐다).
   *    이 길이 게이트가 **무료 경로의 방어선**도 겸한다: 무료 미리보기는 본문이 `STORYBOOK_PAGE_COUNT`
   *    미만이라 언제나 `null`이다. `hasPaid`를 따로 보지 않는 이유가 그것이다(정직한 조건이
   *    하나면 충분하고, 두 개면 어긋난다).
   *
   * 🔴 **뒤장은 낱말놀이·토론이 함께 선다**(§12 — 앞 2장 낱말놀이 + 뒤 2장 속마음 질문).
   *    그래서 토론 리프 조립 조건은 `hasAppendix && talkBook`이다 — 낱말이 없어 부록이 아예 안
   *    서는 책에서는 뒤장의 기하(쪽수·플립 인덱스·스트립 진입)가 서지 않으므로 토론만 끼우면
   *    리프는 섰는데 책 길이는 안 늘어난다. 실제로 둘이 갈릴 일은 거의 없다: `talkBook`이 서려면
   *    배경이 **팔레트 배경**이어야 하고(게이트 `proseFor`가 `appendixBackgroundsFor`로 시드를
   *    찾는다), 팔레트 48경로는 전부 낱말 5개 이상을 준다(`wordDictionary.test.ts` "모든 경로가
   *    낱말 5개 이상을 준다") — 즉 `talkBook ≠ null`이면 한국어 책의 `appendixWords`도 null이
   *    아니다. 그래도 조건을 쌍으로 두는 이유는 그 추론이 **다른 파일의 테스트**에 기대기 때문이다.
   */
  const talkBook = useMemo(() => {
    /* 🔴 **영어도 연다**(2026-10-07). 종전엔 `bookLang !== "ko"`로 막혀 있었고, 그동안
       영어를 고른 부모는 결제창에서 「속마음 질문 2장」을 약속받고 **낱말놀이 4장**을 받았다
       (결제 문구는 언어를 안 본다). 여는 선행조건은 한국어 때와 같다 — `talk-content-en`이
       **48/48권**을 찍는 것이고, 지금 찍는다. 저작이 없는 언어는 코퍼스가 비어 `resolveTalkBook`이
       null을 내므로 **조용히 종전 낱말놀이 4장**으로 돌아간다(fail-closed). */
    if (!isBookTalkEnabled()) return null;
    const theme = typeof storyData?.theme === "string" ? storyData.theme : "";
    const background = backgroundFromFactPack(storyData?.factPack);
    if (!theme || !background || storyPages.length < STORYBOOK_PAGE_COUNT) return null;
    return resolveTalkBook({ theme, background, pages: storyPages }, bookLang === "en" ? TALK_BOOKS_EN : undefined);
  }, [storyData?.theme, storyData?.factPack, storyPages, bookLang]);
  /**
   * 뒤장의 **총수는 안 바뀐다**(`APPENDIX_PAGE_COUNT`). 속마음 질문 2장이 뒤장 **1·2**를 받고
   * (스펙 §13.1 — 순서 역전) 낱말놀이가 **3·4**로 접힌다(`appendixSlotsFor`가 앞 2종을 자른다 —
   * 자르는 쪽은 «활동 종류»이고 바뀐 것은 «쪽 자리»다). 합이 그 상수가 아니면 플립 인덱스가
   * 밀려 책 전체가 어긋난다.
   *
   * ⚠️ **OFF 값은 상수에서 읽는다** — 종전 스트립이 `APPENDIX_PAGE_COUNT`를 읽고 있었으므로
   *    여기 `4`를 박으면 그 상수가 바뀌는 날 OFF 경로만 조용히 어긋난다(같은 커밋이 퍼널
   *    문턱엔 "장수를 숫자로 박지 말라"는 가드를 세웠다 — 두 자가 같아야 한다).
   *    ON 값은 **숫자를 여기 박지 않는다**(fix round 1) — `WORDPLAY_SLOTS_WITH_TALK`가
   *    소비자 문구(`backMatterCopy`)·랜딩 시연(`AppendixDemo`)과 같은 숫자를 보증한다.
   *    그 값과 아래 `talkCount`의 **합이 `APPENDIX_PAGE_COUNT`**라는 쌍으로만 전체가 성립한다.
   *    쌍을 잠그는 것은 `buildAppendixLeaves`의 `slotCount?: 2 | 4` 타입과 `TalkBook.items`의
   *    2-튜플 타입이고, 실행 가능한 자는 `storyConstants.ts`의 로드 시점 가드와
   *    `backMatterLeafCount.test.tsx`(두 빌더 리프 수의 **합** = 부록 통짜 4슬롯)다.
   */
  const appendixSlotCount: 2 | 4 = talkBook ? WORDPLAY_SLOTS_WITH_TALK : APPENDIX_PAGE_COUNT;
  /** 토론 리프 수 — `items`가 2-튜플 타입이라 항상 2다(숫자를 박지 않고 데이터에서 읽는다). */
  const talkCount = talkBook ? talkBook.items.length : 0;
  /**
   * 🔴 **낱말놀이 1장이 서는 스토리 쪽** — 뒤장 진입 쪽과 **다른 값이다**(스펙 §13.1).
   *
   * 뒤장 첫 쪽(`appendixEntryPage(STORYBOOK_PAGE_COUNT)`)은 이제 **속마음 질문 1장**이고,
   * 낱말놀이는 그 뒤로 `talkCount`장 밀린다. 두 뜻이 한 이름을 쓰던 동안은 둘이 같은 값이라
   * 아무도 안 틀렸지만, 순서가 뒤집히면서 **갈렸다** — 그래서 이름을 따로 둔다. 호출부에서
   * `+ talkCount`를 하면 그게 「산술 깜짝」이고, 그 깜짝이 틀리면 부모가 레일에서 누른 칸이
   * 아닌 쪽으로 간다(편집장이 쪽 번호를 눈으로 읽는다).
   *
   * ⚠️ 플래그 OFF·영어 책·미결제는 `talkCount`가 0이라 **뒤장 첫 쪽과 같은 값**이다 —
   *    OFF 경로가 한 쪽도 안 움직이는 이유다(숫자를 박지 않고 식으로 두는 것이 그 보증).
   * 유일한 소비자 = `buildAppendixLeaves`의 `appendixEntry`(레일·「N쪽 보기」의 슬롯→쪽 환산).
   * 퍼널·낭독 잠금·스트립 진입·플립 경계는 전부 **뒤장 첫 쪽**을 쓰므로 그대로 둔다.
   */
  const wordplayEntryPage = appendixEntryPage(STORYBOOK_PAGE_COUNT) + talkCount;

  /**
   * 읽기 위치 바 → 임의 페이지 점프.
   *
   * `setCurrentPage`를 낙관적으로 함께 갱신하는 이유는 `goToNext`(위)와 같다 —
   * flipbook 콜백만 믿으면 currentPage 미러가 어긋나 CTA 게이트 판정이 틀어진다.
   * onFlip이 도착하면 실제값으로 보정된다.
   */
  const handleBarJump = useCallback((storyPage: number) => {
    const pf = flipBookRef.current?.pageFlip();
    if (!pf) return;
    // 스트립 칸으로 뛰면 덮기를 푼다(뒤표지는 스트립의 목적지가 아니므로 여기 도착 = 책 안으로 복귀).
    disarmClose();
    const flipIndex = storyPageToFlipIndex(storyPage, mobileSpread);
    /*
      🔴 **칸을 눌러도 책은 "넘어간다"**(편집장 보고 2026-08-14 "플로우가 일정하지 않다" · 실측).
         같은 이동인데 문법이 둘이었다 — 프레임 단위 측정:
           하단 화살표 → 리프에 transform이 걸리고 **785ms**에 걸쳐 넘어간다
           읽기 위치 바 탭 → **첫 프레임(17ms)에 이미 도착**. 컷이다.
         아이 눈에는 "책장을 넘겼다"와 "책이 갑자기 다른 데가 됐다"가 섞인다.

      ⚠️ **라이브러리 `flip(page)`는 쓰지 않는다 — 먼 거리에서 엉뚱한 쪽에 앉는다.**
         브라우저 실측(표지 → 14쪽): 애니메이션은 목표 리프(28·29)를 보여주는데 넘김이 끝나면
         **이웃 펼침(2·3)으로 앉았다.** `Flip.flipToPage`가 `setCurrentSpreadIndex(next-1)`로
         내부 인덱스만 옮기고 렌더 상태는 안 따라오기 때문이다(게다가 예외를 빈 catch로 삼킨다).
         그대로 두면 780ms 넘김 뒤 **161ms 동안 틀린 쪽**이 보였다가 스냅한다 — 컷보다 나쁘다.

      → 우리가 직접 조립한다: **목표 바로 앞 펼침으로 즉시 앉힌 뒤 한 장 넘긴다.**
         즉시 이동은 넘김이 시작되기 전 한 프레임이라 눈에 남지 않고, 착지는 `flipNext`가
         책임지므로 라이브러리의 정상 경로만 탄다(화살표와 **같은 경로** = 같은 문법).
         목적지가 멀어도 넘김은 한 번이다 — 17장을 17번 넘기지 않는다.
    */
    const step = mobileSpread ? 1 : 2;              // 한 펼침이 몇 리프인가
    const current = pf.getCurrentPageIndex();
    if (flipIndex > current) {
      pf.turnToPage(Math.max(0, flipIndex - step));
      pf.flipNext();
    } else if (flipIndex < current) {
      pf.turnToPage(flipIndex + step);
      pf.flipPrev();
    } else {
      pf.turnToPage(flipIndex);                     // 같은 쪽 = 넘길 것이 없다
    }
    setCurrentPage(flipIndex);
    /*
      도착 확인 — 넘김이 어떤 이유로든(라이브러리 예외·중간에 다른 탭) 목표에 못 닿으면
      조용히 앉힌다. 탭이 아무 일도 안 한 것처럼 보이는 쪽이 순간이동보다 나쁘다.
    */
    clearTimeout(barJumpSettleRef.current);
    barJumpSettleRef.current = setTimeout(() => {
      const now = flipBookRef.current?.pageFlip();
      if (!now) return;
      if (now.getCurrentPageIndex() !== flipIndex) now.turnToPage(flipIndex);
    }, FLIPPING_TIME_MS + 140);
  }, [mobileSpread, disarmClose]);

  /**
   * DB 조회가 끝났는가 — **복구 화면 판정을 로드 완료 이후로 미루는 게이트**.
   *
   * `hasPaidDigital` 초기값은 sessionStorage에서 **동기적으로** 오는데(/payment/success가
   * navigate 직전에 세팅), `storyPages`는 DB 응답을 기다린다. 그 사이 렌더가 반드시 한 번
   * 존재하고, 게이트가 없으면 그 창에서 "책이 비어요" 복구 카드가 **정상 결제에도** 번쩍인다
   * (검수 지적 2026-07-31 — 느린 회선일수록 오래 보인다).
   */
  const [dbBookLoaded, setDbBookLoaded] = useState(false);
  /**
   * [S20 · 감사 P2 + 리뷰] DB 조회 실패 — 자리표시를 무한히 띄우지 않고 재시도 경로를 준다.
   * 토스트는 몇 초 뒤 사라져서, 그것만으로는 화면이 "영원히 불러오는 중"인 막다른 길이 된다.
   */
  const [dbLoadError, setDbLoadError] = useState(false);
  const [hasPaidDigital, setHasPaidDigital] = useState(
    // ⚠️ `devPaid`지 `devStateKey`가 아니다 — free-* 키는 결제 플래그를 세우면 안 된다(그러면
    //    미결제 화면을 띄우려던 키가 결제 화면을 띄운다).
    () => devPaid || tabPaid(),
  );
  /**
   * generateAllImages가 "이 배치가 유료 스코프인가"를 판정할 때 쓴다. state를 직접 읽으면
   * 지연 재시도(8초 setTimeout)·single-flight 재호출이 **결제 이전 렌더의 클로저**를 붙들어
   * 유료 배치를 무료로 오판한다. storyPagesRef·storyTitleRef와 같은 패턴.
   * ⚠️ sessionStorage("hasPaid")로 대체 불가 — DB 재열람 경로는 payment_status만 보고
   *    setHasPaidDigital(dbPaid)를 하며 sessionStorage에 쓰지 않는다.
   */
  /**
   * 부록은 **결제자 전용이 아니다** — 슬롯 1은 무료 티저다(스펙 D8).
   *
   * 2c까지는 `&& hasPaidDigital`이었는데, 그러면 본문 잠금에 막혀 무료 유저가
   * 티저에 **도달할 경로가 0**이었다(실측 2026-08-04). 잠금은 슬롯 단위로 건다
   * (`isSlotUnlocked`) — 부록의 존재 자체를 숨기지 않는다.
   */
  /*
   * 🔴 [2026-10-09 편집장 «실제 책에서도 낱말 부록 2장은 없애 — 안전하게»] 플래그 ON(`VITE_BOOK_TALK`)의 뒤장 규칙:
   *   ① 속마음 질문이 서는 책(`talkBook`) → 뒤장 = **속마음 질문 2장뿐**(낱말놀이 0) → n/12
   *   ② 결제했고 본문이 다 왔는데 속마음 질문이 안 서는 책(옛 책 — 재저작 전 산문이라 인용 열쇠가 안 맞음)
   *      → **종전 낱말놀이 4장 그대로**(편집장: 이미 산 책의 쪽을 줄이지 않는다) → n/14
   *   ③ 미결제(무료 미리보기) → **뒤장 없음**. 무료 낱말놀이 미끼도 함께 걷혀(편집장 결정) 무료 쪽 끝에서
   *      바로 결제 팝업 — 부록 없는 책의 기존 경로(`appendixEntryFlip === null`)를 그대로 탄다.
   * 플래그 OFF는 종전 그대로(`!!appendixWords` · 낱말놀이 4장) — 롤백 경로가 한 글자도 안 바뀐다.
   */
  /* 🔴 [reviewer 2026-10-09 #3] ON에선 **결제가 먼저**다 — 미결제 세션은 본문이 무료 쪽까지만 와서 `talkBook`이 늘 null이지만
     (ADR-0019), 본문 10쪽을 다 가진 미결제 행(옛 책·dev 상태)이 있으면 속마음 질문이 미결제 독자에게 섰다. 결제를 직접 본다. */
  const hasAppendix = !!appendixWords && (
    !isBookTalkEnabled() || (hasPaidDigital && (!!talkBook || storyPages.length >= STORYBOOK_PAGE_COUNT))
  );
  /** ① 속마음 질문만 서는 뒤장인가 — 낱말놀이 리프·스트립 칸을 0으로. */
  const talkOnlyBack = hasAppendix && !!talkBook;
  /** 이 책의 뒤장 장수 — 총 쪽 수·쪽 번호 분모(n/12 · n/14 · n/10)의 단일 원본. */
  const backPageCount = !hasAppendix ? 0 : talkOnlyBack ? talkCount : appendixSlotCount + talkCount;
  /** 쪽 번호 분모 — ON에서만 뒤장까지 센다. OFF(롤백)는 prop을 안 넘겨 종전 «n / 10» 그대로(reviewer #2). */
  const pageTotalProp = isBookTalkEnabled() ? STORYBOOK_PAGE_COUNT + backPageCount : undefined;

  /*
   * 🔴 [2026-08-14 편집장 지시] 잠긴 낱말놀이 안내 **팝업(Dialog)을 폐지했다.**
   *    결정 A-1(2026-08-04)은 "잠긴 곳으로 밀어넣지 말고 그 자리에서 무엇이 잠겼는지
   *    먼저 말한다"였는데, 그 뒤 잠긴 쪽 자체가 낱말 다섯 + 장별 데모 + 결제 버튼을 가진
   *    **완성된 CTA 화면**(`AppendixLockedCard`)이 되면서 전제가 사라졌다. 팝업은 같은 말을
   *    두 번 하면서, 아이가 누른 칸으로 **가지 못하게** 막고 있었다.
   *    이제 잠긴 칸은 그 쪽으로 데려간다(`buildStrip`의 `locked-appendix.page`).
   */

  /* [2026-08-04 재설계] 낱말놀이로 들어가는 문(`goToAppendix`)은 삭제했다 — 리본 초대장이
     유일한 소비자였고, 이제 스트립의 낱말놀이 칸 자체가 그 문이다. 칸은 `onJump`를 직접
     부르므로 별도 진입 함수가 소비자 없는 orphan이 된다. */

  const hasPaidDigitalRef = useRef(hasPaidDigital);

  /** 책 덮기(크게 보기 X) — 위 바 주석. 결제한 책은 완독 블록으로 내려간다. */
  const closeBook = useCallback(() => {
    setControlsHidden(false);
    if (!hasPaidDigital) return;
    window.setTimeout(() => {
      document.getElementById("book-done")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }, [hasPaidDigital]);
  /** 책 다시 펼치기 — 덮인 책을 탭하거나 완독 블록 맨 위 버튼. 크게 보기로 돌아가 맨 위에서 다시 읽는다. */
  const openBook = useCallback(() => {
    setControlsHidden(true);
    window.scrollTo({ top: 0 });
  }, []);


  // [lazy 2026-08-02] 도달 기반 무료 이미지 생성 — 3·4쪽은 독자가 가까워질 때 굽는다
  //   (previewLazyImages.ts 계약: 도달 쪽수 +1 선행, 무료 경계 절대 불침범).
  //   flip 인덱스는 시트 단위(데스크톱 = 쪽당 그림·글 2장)라 쪽수로 환산해 판정한다.
  //   generateAllImages는 페이지 단위 디덥 + single-flight(pending)라 중복 호출에 안전하고,
  //   그 pending 재실행은 scopeTargetsForFree가 무료 경계 안에 가둔다.
  useEffect(() => {
    if (hasPaidDigital) return; // 유료는 전량 생성 경로 그대로
    const storyPageNow = flipIndexToStoryPage(
      currentPage,
      computeTotalFlipPages(STORYBOOK_PAGE_COUNT + backPageCount, mobileSpread),
      mobileSpread,
    );
    if (freeImagePageCap(storyPageNow) <= PREVIEW_EAGER_PAGES) return; // eager 몫은 마운트가 이미 처리
    const targets = lazyFreeTargets(storyPagesRef.current, storyPageNow);
    if (targets.length) void generateAllImages(targets);
    // generateAllImages는 비메모이즈 함수라 deps에서 뺀다(파일 관례) — 트리거는 도달·결제 상태다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, hasPaidDigital, mobileSpread]);
  useEffect(() => { hasPaidDigitalRef.current = hasPaidDigital; }, [hasPaidDigital]);

  /** 무료 쪽 그림을 세션 보관함에 줄여 둔다 — 화면이 다시 열려도 새로 그리지 않게(`freePageImageCache` 머리말). */
  const keptFreeImagesRef = useRef(new Set<string>());
  useEffect(() => {
    const title = storyTitleRef.current;
    if (!title || hasPaidDigital) return;
    for (const p of storyPages) {
      if (p.number > FREE_PREVIEW_PAGES || !p.imageUrl || p.isGeneratingImage) continue;
      const key = `${p.number}|${p.imageUrl.length}|${p.imageUrl.slice(-24)}`;
      if (keptFreeImagesRef.current.has(key)) continue;
      keptFreeImagesRef.current.add(key);
      const url = p.imageUrl;
      void (url.startsWith("data:") ? downscaleDataUrl(url, { maxDim: 768, quality: 0.8 }) : Promise.resolve(url))
        .then((small) => saveFreePageImage(sessionStorage, title, p.number, p.imagePrompt, small));
    }
  }, [storyPages, hasPaidDigital]);


  // [F9] 재방문 시 공유 상태 복원 — 이게 없으면 이미 공유 중인 책에서도 "공유 끄기"가
  // 안 보여 취소 수단이 사라진다(무기한 결정의 안전장치가 세션에 갇히면 안 된다).
  useEffect(() => {
    if (!hasPaidDigital) return;
    let alive = true;
    void getActiveShareUrl(sessionStorage.getItem("dbStoryId")).then((url) => {
      if (alive && url) setActiveShareUrl(url);
    });
    return () => { alive = false; };
  }, [hasPaidDigital]);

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
  /**
   * 🔴 **부록 리프도 세어야 한다**(2026-08-05 · 실측 3증상의 단일 뿌리).
   *
   * 종전은 `displayPages.length`(본문 15장)만 넘겨 17리프라고 답했는데, 실제 플립북은
   * 표지+본문15+**부록**+뒤표지다(사고 당시 부록 5장 = 22리프 · 지금은 4장 = 21리프,
   * 데스크탑은 ×2). 그 부록 장수만큼의 차이가 부록에서만
   * 셋을 한꺼번에 깨뜨렸다 — 브라우저 실측(390×844 · 미결제):
   *   ① `다음` 버튼이 부록 진입 즉시 `disabled` — `currentPage >= totalBookPages-1`이 16>=16
   *   ② `readStoryPage`가 15로 클램프돼(`flipIndexToStoryPage`의 마지막-리프 분기) 스트립이
   *      **"잠긴 12장" 칸을 선택 표시** — 아이는 낱말놀이를 열었는데 자물쇠가 눌려 있었다
   *   ③ 같은 클램프로 PersonaPicker가 `locked`(15 > 무료 3) — 부록에서 목소리를 못 바꿨다
   *
   * 같은 파일 위쪽(lazy 이미지 effect)은 이미 올바른 총수를 쓰고 있었다 — 한 파일에 진실이
   * 둘이었던 것이 사고의 형태다. 여기를 고쳐 **총수의 원본을 하나로** 만든다.
   */
  const totalBookPages = computeTotalFlipPages(
    displayPages.length + backPageCount,
    mobileSpread,
  );

  /**
   * 마지막 펼침에 닿았나 — **책을 덮는 신호**(`BookClosing`).
   *
   * 데스크탑 리프는 (0,1)(2,3)… 짝으로 묶이므로 마지막 펼침의 **왼쪽** 리프가 `total-2`다
   * (뒤 엔드페이퍼 + 뒤표지). 폰은 한 장씩이라 `total-1`.
   * `>=`인 이유: 넘김 중 낙관적 갱신이 잠깐 끝값을 넘을 수 있다(`goToNext` 주석).
   */
  const atBookEnd =
    storyPages.length > 0 && currentPage >= totalBookPages - (mobileSpread ? 1 : 2);

  /** 덮기 진행 단계 — 아래 플립북·보드를 감추고, 읽기 컨트롤을 물리는 데 쓴다. */
  const [closingPhase, setClosingPhase] = useState<BookClosingPhase>("open");
  /**
   * 덮기를 **넘김이 끝나기 전에** 미리 켠다 — 편집장 실측 지적(2026-08-15):
   * "부록 4에서 넘기면 왼쪽 흰배경 오른쪽 마지막 표지가 **보인 다음** 애니메이션이 와서
   *  가운데에 마지막 표지가 있네" = 뒤표지가 두 번 보인다.
   *
   * 원인: 덮기 신호가 `currentPage`에서 오는데 그 값은 `onFlip`, 즉 **넘김이 끝난 뒤**에 온다.
   * 그래서 순서가 [넘김 780ms] → [펼쳐진 마지막 장 노출] → [접힘]이 됐다. 가운데 노출이
   * 곧 "표지 2개"다. 프레임 계측: 넘김 종료 818ms → 접힘 시작 897ms.
   *
   * 고침: 마지막 펼침으로 가는 그 누름을 **미리 알아채고** 넘김이 끝나기 직전에 오버레이를
   * 켠다. 접힘은 마운트 첫 프레임에 시작하므로(`.ww-book-fold`), 뒤표지가 오른쪽에 정지해
   * 있는 프레임이 아예 없다 — 넘김의 끝과 접힘의 시작이 겹친다.
   * ⚠️ `-160`은 넘김(780ms)의 마지막 구간에 걸치게 하는 값이다. 더 키우면 아직 넘어가는 중인
   *    페이지를 오버레이가 덮어 넘김이 잘려 보이고, 0에 가까우면 원래의 노출이 되돌아온다.
   */
  /** 이번 '다음'이 마지막 펼침에 착지하는가 — 착지 전에 덮기를 예약한다. */
  const armCloseIfLast = useCallback(() => {
    const pf = flipBookRef.current?.pageFlip();
    const actual = pf?.getCurrentPageIndex() ?? currentPage;
    const step = mobileSpread ? 1 : 2;
    const lastSpread = totalBookPages - (mobileSpread ? 1 : 2);
    if (actual + step < lastSpread) return;
    clearTimeout(closeArmRef.current);
    closeArmRef.current = setTimeout(
      () => setCloseArmed(true),
      Math.max(0, FLIPPING_TIME_MS - 160),
    );
  }, [currentPage, mobileSpread, totalBookPages]);

  /** 덮여서 끝난 상태(편집장 결정 2026-08-15 "닫힌 채로 끝") — 폰은 접기 연출이 없어도 이 상태에 든다. */
  const bookClosed = (atBookEnd || closeArmed) && (mobileSpread || closingPhase === "closed");


  useEffect(() => {
    // 단조(monotonic): 결제됨으로 올리기만 한다. 책장에서 연 완성책은 DB 로드가 hasPaidDigital=true로
    // 세팅하는데(아래 routeStoryId 분기), 세션 플래그가 없어서 focus/storage 때마다 false로 덮어쓰면
    // "이미 산 책에 결제박스가 갑자기 뜨는" 버그가 난다. 세션 도중 유료→무료로 떨어질 정당한 경우는 없다.
    const sync = () => {
      if (tabPaid()) setHasPaidDigital(true);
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
  // loading을 함께 받는다 — 이걸 안 보면 세션 해석 전 창에 결제 시트가 잘못된 단계로 열린다(P0-5).
  // [Task 8 추출] `user`는 더 이상 여기서 안 읽는다 — 계정 주소 고지(ADR-0031 오타 방어)는
  // `CheckoutSheet`가 같은 `useAuth`로 직접 읽는다.
  // 🔴 [Fix round 1 — Minor 2, 정정] "같은 컨텍스트라 값도 같다"는 틀렸다 — `useAuth`는
  //    React context가 아니라 **컴포넌트마다 자기 state를 갖는 평범한 훅**이다(`useAuth.ts`:
  //    `useState` + 자체 `getSession()` + 자체 `onAuthStateChange` 구독). 즉 이 화면과
  //    `CheckoutSheet`는 **서로 다른 두 구독**을 각자 연다 — "같은 컨텍스트"가 아니라
  //    "같은 소스(supabase session)를 각자 조회해 같은 값에 수렴"이다. SIGNED_IN 시
  //    `ensureChildProfileForCurrentUser()`가 두 번 불리는 게 그 증거인데, 그 함수 자체가
  //    in-flight 중복을 합치는 가드(`auth.ts`의 `ensureInFlight`)를 갖고 있어 오늘은 무해하다.
  //    무해함이 이 구조를 정당화하지는 않는다 — 진짜 context로 옮기는 건 별도 리팩터.
  const { isLoggedIn, loading: authLoading } = useAuth();
  /** 세션 확정 전에 눌린 결제 CTA를 기억해 두는 자리 — 확정되면 아래 effect가 대신 연다. */
  const payModalPendingRef = useRef(false);
  const [showPayModal, setShowPayModal] = useState(devPopupKey?.startsWith("pay") ?? false);
  /**
   * [Fix round 2 — "also fix", CheckoutSheet 공용] 재오픈에서만 `CheckoutSheet`를 강제
   * 리마운트하는 key — `useReopenKey` 상단 주석 참조. `showPayModal`이 true→false로
   * 바뀌는 유일한 경로는 `handleCheckoutPaid`(mock 성공)뿐이고 Toss 위젯 경로는 성공/취소
   * 모두 `open`을 그대로 둔다(`handlePayment` 안 `paymentWidgetMode` 분기 — 언로드되거나
   * `isPaying`만 내린다) — 즉 결제창이 떠 있는 동안은 이 값이 리마운트를 유발할 리엔트리
   * 자체가 없다. `showPayModal`이 false→true로 바뀌는 곳은 `openPayModal` 한 곳뿐이라
   * (아래) 이 훅이 만드는 리마운트도 그 지점 하나로 좁혀진다.
   */
  const checkoutRemountKey = useReopenKey(showPayModal);
  /**
   * 🔴 [Fix round 3 — 2026-08-31] **결제 시트를 열어 본 적이 있는가** — 마운트 래치.
   *
   * merge-base에서는 시트가 이 화면 안에 **인라인**이라 `useAuth` 구독이 페이지 하나뿐이었다.
   * Task 8의 컴포넌트 추출로 `CheckoutSheet`가 자기 `useAuth()`를 갖게 됐는데(그 훅은 컨텍스트가
   * 아니라 **컴포넌트마다 자기 state**다 — 위 주석), 시트를 무조건 마운트해 두면 **미리보기를
   * 여는 모든 세션**이 결제와 무관하게 `getSession()` 한 번 + `onAuthStateChange` 구독 하나를
   * 더 연다. 결제 시트를 한 번도 안 여는 세션이 다수라 그 비용이 기본값이 된다.
   * `StoryStudio`는 같은 이유로 `(chatPaywallOpen || checkoutOpen)` 조건부 마운트를 쓴다.
   *
   * 🔴 **`{showPayModal && …}`로 하지 않는 이유** — 닫는 순간 언마운트되어 `DialogContent`의
   *    닫힘 전환(`data-[state=closed]:animate-out …`, duration-200)이 재생 기회 없이 잘린다.
   *    `useReopenKey`가 «닫힐 때는 리마운트하지 않는다»로 지켜 낸 바로 그 성질이다. 그래서
   *    래치는 **한 번 켜지면 안 꺼진다** — `StoryStudio`에서 `chatPaywallOpen`이 시트가 닫힌
   *    뒤에도 참으로 남아 같은 역할을 하는 것과 같은 모양이다.
   *
   * 렌더 중에 올리는 이유: effect로 미루면 시트가 열리는 그 커밋에 아직 마운트되지 않아
   * 한 프레임 늦게 뜬다. `useReopenKey`와 같은 react.dev 패턴("Adjusting some state when a
   * prop changes")이라 같은 렌더 안에서 반영된다.
   */
  const [checkoutEverOpened, setCheckoutEverOpened] = useState(showPayModal);
  if (showPayModal && !checkoutEverOpened) setCheckoutEverOpened(true);
  // [③-B 2026-08-14] 결제는 이제 **한 단계**다 — 계정 생성 단계(`account`)가 사라졌기 때문.
  // 익명 가입이 API 422로 막혀 있고 `signInAnonymously` 호출부가 0건이라 그 단계에 도달할
  // 세션이 생기지 않는다(근거 = `payStepGate.ts` 헤더). 결제 시트에 오는 사람은 항상 로그인
  // 상태이고, 아니면 `resolvePayGate`가 `login`으로 돌려보낸다.
  // 🚫 `payStep` 상태를 되살리지 마라 — 갈래가 하나면 상태가 아니라 착각의 원천이다.
  /** "이미 가입된 이메일" 감지 후 그 자리에서 비밀번호를 받는 인라인 승계 모드 (P0-1).
      내보내지 않는 것이 핵심 — 나가면 20분 만든 이야기가 남의 것이 되어 결제가 404로 끝난다. */
  /** [감사 P0-1] 결제 해금 축하 오버레이 — 결제 confirm 직후 1회. */
  const [unlockCelebration, setUnlockCelebration] = useState(false);
  const unlockCelebrationTimerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (unlockCelebrationTimerRef.current !== null) window.clearTimeout(unlockCelebrationTimerRef.current);
  }, []);

  /** 구매 CTA 진입점 — 로그인 상태면 결제 시트, 아니면 로그인으로 보낸다. */
  /**
   * [2026-10-10 «결제 3단계 이내»] 1분 책(부모가 만든 책)의 결제 — 곱셈 문제(어른 확인)를 건너뛰고,
   * 로그인 안 했으면 시트에서 바로 카카오로 떠난다. 종전 «로그인 필요» 창은 걷었다.
   */
  /* 화면이 새로 열려도(결제창 취소·로그인 복귀) 1분 책이면 그대로 — 표시는 세션에 있다(`isQuickParentBook`).
     책장에서 연 다른 책(/preview/:id)은 이 탭의 1분 책과 같은 id일 때만. */
  const [quickPayFlow, setQuickPayFlow] = useState(() => isQuickParentBook(sessionStorage, routeStoryId));
  /**
   * [2026-10-10 편집장 실기 «로그인되고 나서 이상한 표지에 그림 없는 화면으로 갔다가 멈춘 것 같다»]
   * 카카오에서 돌아온 직후 몇 초(책 저장 → 주문 → 토스 창)는 그림 없는 표지만 보여 «멈춤»으로 읽혔다.
   * 그동안 밤하늘 «결제 창을 여는 중» 화면을 덮는다 — 토스 창이 뜨거나, 이용권이 있어 묻거나, 실패하면 걷는다.
   */
  const [quickResuming, setQuickResuming] = useState(() =>
    new URLSearchParams(window.location.search).has(QUICK_RESUME_PAY_PARAM) && hasQuickPayAuto(sessionStorage));
  useEffect(() => {
    if (!quickResuming) return;
    const t = window.setTimeout(() => setQuickResuming(false), 25_000); // 무슨 일이 있어도 화면을 가두지 않는다
    return () => window.clearTimeout(t);
  }, [quickResuming]);
  useEffect(() => {
    if (quickResuming && !authLoading && !isLoggedIn) setQuickResuming(false); // 로그인 없이 돌아왔다(취소)
  }, [quickResuming, authLoading, isLoggedIn]);
  /** 카카오에서 돌아왔다 — 시트가 이 상품으로 묻지 않고 결제창을 연다. */
  const [quickAutoPayKey, setQuickAutoPayKey] = useState<CheckoutProductKey | null>(null);
  /** 초안 → DB 책 만들기가 진행 중인가(중복 생성 방지 — 아래 openPayModal의 A 분기 주석). */
  const quickPersistingRef = useRef(false);
  /**
   * 초안 책(DB 없음) → 로그인한 사람의 DB 책으로. 결제(«sheet» — 끝나면 결제 시트), 결제 없이 책장에 저장(«toast»),
   * 로그인한 사람의 자동 저장(«quiet») 세 길이 같은 한 곳을 쓴다.
   * 🔴 한 번만 — 업로드+DB 쓰기에 몇 초가 걸리는 동안 두 번째 탭이나 다른 effect가 겹치면 DB 책이 둘 생긴다(검수 지적).
   *    그래서 진행 중 표식 + 초안을 **먼저 차지**한다(실패하면 되돌려 놓는다). 진행 중에 결제를 누르면 끝난 뒤 시트를 연다.
   */
  const payAfterPersistRef = useRef(false);
  const persistDraftNow = async (quickDraft: NonNullable<ReturnType<typeof readQuickDraft>>, then: "sheet" | "toast" | "quiet"): Promise<boolean> => {
    if (quickPersistingRef.current) { if (then === "sheet") payAfterPersistRef.current = true; return false; }
    quickPersistingRef.current = true;
    clearQuickDraft(sessionStorage);
    let made: Awaited<ReturnType<typeof persistQuickDraft>> = null;
    try {
    made = await persistQuickDraft(
      quickDraft,
      (storyPayloadRef.current as { visualAnchorBible?: unknown } | null)?.visualAnchorBible as Parameters<typeof persistQuickDraft>[1],
    );
    } catch (e) {
      console.error("[quick] 초안 저장 중 예외:", e); // 아래 !made 경로로 — 표식을 풀고 초안을 되돌린다
    }
    if (!made) {
      saveQuickDraft(sessionStorage, quickDraft); // 다시 누르면 다시 시도할 수 있게 되돌린다
      quickPersistingRef.current = false;
      setQuickResuming(false);
      const queuedBuy = payAfterPersistRef.current;
      payAfterPersistRef.current = false; // 실패한 저장 뒤에 «나중에 저장 성공 → 묻지도 않은 결제 시트»가 열리지 않게
      if (then !== "quiet" || queuedBuy) toast({ title: shell.saveBeforePayFailedTitle, description: shell.saveBeforePayFailedDesc, variant: "destructive" });
      return false;
    }
    sessionStorage.setItem("dbStoryId", made.storyId);
    markQuickParentBook(sessionStorage, made.storyId); // 이제 이 id의 책만 1분 책이다
    /* 🔴 이 화면이 들고 있는 비블도 업로드한 주소로 바꾼다 — 안 바꾸면 뒤이은 비블 영속(`persistCastPortrait` 등)이
       dataURL 초상으로 DB `story_bible`을 덮어쓴다(브라우저 실측 2026-10-09). */
    const vab = (storyPayloadRef.current as { visualAnchorBible?: { visualAnchor?: { selectedImageUrl?: string } } } | null)?.visualAnchorBible;
    if (made.portraitUrl && vab?.visualAnchor) vab.visualAnchor.selectedImageUrl = made.portraitUrl;
    quickPersistingRef.current = false;
    setQuickPayFlow(true);
    /* 결제 없는 저장(«toast»·«quiet»)은 이미 받은 무료 장 글·그림을 지금 DB에 싣는다 — 안 실으면 책장에 «글 0장» 책이 서고
       카드가 «챗 이어하기»로 오인된다(검수 지적). 결제 길은 결제 직전에 같은 함수가 돈다. */
    if (then !== "sheet" && storyPages.some((p) => !!p.content?.trim())) void backupPagesBeforeCheckout(made.storyId) /* 글이 아직 없으면(카카오 복귀 직후) 뒤이은 장 저장 effect가 싣는다 — 제목이 서기 전 «내 동화책»으로 덮지 않게 */.catch((e) => console.warn("[quick] 무료 장 저장 실패:", e));
    if (then === "sheet") {
      setShowPayModal(true);
      trackFunnel("paywall_shown", QUICK_PAYWALL_DEDUP);
    } else if (then === "toast") {
      toast({ title: shell.savedToLibraryTitle, description: shell.savedToLibraryDesc });
    }
    if (payAfterPersistRef.current) { payAfterPersistRef.current = false; if (then !== "sheet") { setShowPayModal(true); trackFunnel("paywall_shown", QUICK_PAYWALL_DEDUP); } }
    return true;
  };

  const openPayModal = () => {
    // 🔴 [감사 P0-5] 세션 해석이 끝나기 전에는 열지 않는다. `useAuth`는 loading 동안 user가
    // null이라 로그인 여부를 false로 계산하는데, 그 false를 믿고 열면 판정이 뒤집힌다.
    // 죽은 버튼으로 만들지 않고 **예약**한다 — 확정되는 즉시 아래 effect가 연다(체감 지연 없음).
    const gate = resolvePayGate({ authLoading, isLoggedIn });
    if (gate === "wait") {
      payModalPendingRef.current = true;
      return;
    }
    // [③-A 2026-08-03] 무세션은 시트를 열지 않고 로그인으로 보낸다. 옛 판정은 익명 여부만 보고
    // 갈라서, user=null인 방문자를 checkout으로 통과시켰다(fail-open). 결제 후 돌아올 자리를
    // returnTo로 넘겨 흐름을 끊지 않는다 — 책 id가 없으면 책장으로.
    /* [2026-10-09 부모 1분 모드(A)] 초안 책(DB 없음)이면 로그인 뒤 **이 책 화면으로** 돌아와 결제를 이어 연다 —
       세션 핸드오프·초안은 같은 탭의 OAuth 왕복을 넘어 살아 있다(`quickBookDraft` 머리말). 종전엔 책장으로 보냈다. */
    if (quickPersistingRef.current) { payAfterPersistRef.current = true; return; } // 초안 저장 중 — 끝나면 시트를 연다
    const quickDraft = !routeStoryId && !sessionStorage.getItem("dbStoryId") ? readQuickDraft(sessionStorage, Date.now()) : null;
    if (quickDraft) setQuickPayFlow(true);
    if (gate === "login" && quickDraft) {
      trackFunnel("quick_lock_shown", QUICK_PAYWALL_DEDUP);
      setShowPayModal(true); // 무세션 — 시트가 «카카오로 계속하고 결제»를 보인다(`loginFirst`)
      return;
    }
    if (gate === "login") {
      const back = routeStoryId
        ? `/preview/${routeStoryId}`
        : quickDraft ? `/story-studio/preview?${QUICK_RESUME_PAY_PARAM}=1` : "/my-library";
      navigate(`/login?returnTo=${encodeURIComponent(back)}`);
      return;
    }
    if (quickDraft) {
      /* 로그인은 됐는데 아직 DB 책이 없다 — 만들고 나서 시트를 연다(시트는 누르는 순간 dbStoryId를 읽는다).
         🔴 한 번만 — 업로드+DB 쓰기에 몇 초가 걸리는 동안 두 번째 탭(잠금 카드·하단 CTA)이나 «대기 중 결제» effect와
         «로그인 복귀» effect가 겹치면 DB 책이 둘 생기고, 늦게 끝난 쪽이 dbStoryId를 덮어 주문이 다른 책에 붙는다(검수 지적).
         그래서 진행 중 표식 + 초안을 **먼저 차지**한다(실패하면 되돌려 놓는다). */
      void persistDraftNow(quickDraft, "sheet");
      return;
    }
    setShowPayModal(true);
    // 가입 벽 손실의 분모 — 여기까지 온 사람 중 몇 명이 결제로 가는지가 재설계의 유일한 근거다.
    trackFunnel("paywall_shown", QUICK_PAYWALL_DEDUP);
  };

  // [P0-5] 세션 확정 전에 눌린 CTA를 여기서 이어받는다. 사용자에게는 "눌렀더니 조금 뒤 열렸다"로
  // 보이고(대개 수백 ms), 잘못된 단계로 열리는 일은 없다. ref라 리렌더를 유발하지 않는다.
  useEffect(() => {
    if (authLoading || !payModalPendingRef.current) return;
    payModalPendingRef.current = false;
    openPayModal();
    // openPayModal은 매 렌더 새로 만들어지는 클로저라 deps에 넣으면 매번 재실행된다.
    // 이 effect가 반응해야 하는 것은 "세션 해석이 끝났다" 하나뿐이다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading]);

  /**
   * [2026-10-09 부모 1분 모드(A)] 결제를 누른 채 로그인하러 갔다 돌아왔다(`?quickPay=1`) — 결제를 **이어서** 연다.
   * 한 번만(주소에서 표식을 걷는다). 로그인이 안 된 채 돌아왔으면(취소) 아무것도 안 한다 — 다시 누르면 된다.
   */
  /**
   * [2026-10-11 편집장 «결제 없이 책장에 저장»] 로그인 안 한 부모의 초안 책 — 잠금 카드의 «카카오로 책장에 저장(무료)».
   * 카카오로 로그인만 하고 돌아오면(`?quickSave=1`) 아래 effect가 초안을 DB 책으로 만들어 책장에 넣는다(결제 없음).
   */
  const QUICK_SAVE_PARAM = "quickSave";
  const canSaveFree = !authLoading && !isLoggedIn && !routeStoryId && !!readQuickDraft(sessionStorage, Date.now());

  /**
   * 🔴 [2026-10-16 편집장 · Aside 로그아웃 실화면] **잠긴 화면의 큰 버튼이 무엇을 약속하나.**
   *
   * 무엇이 문제였나 — 잠긴 화면 버튼이 「○○의 전체 동화책 받기 · ₩9,900」 하나뿐이라 **첫 권
   * 무료 약속이 안 보였다.** 무료는 그 버튼을 눌러 결제 시트까지 들어가야 맨 아래에서만 보였다.
   * 자격을 묻는 훅(`useFreeBookOffer`)이 **시트 안**에만 있었기 때문이다. 여기서 한 번 묻는다.
   *
   * 세 얼굴로 가르는 이유 — 부모마다 **참인 말이 다르다**:
   *  · 비로그인 → `'login'`. 🔴 **자격을 알 수 없다**(축이 계정이라 서버가 익명에게 403). 그래서
   *    **낙관적으로** 약속한다 — 제품이 이미 같은 결정을 했다(ADR-0068 · 시트의 카카오 버튼).
   *    못 받는 계정이면 로그인 뒤 402 로 결제 화면으로 되돌아간다.
   *  · 로그인 + 서버가 **명시로** 자격 인정 → `'free'`.
   *  · 그 밖(이미 썼다 · 조회 실패 · 아직 모른다 · 이용권 보유) → `'none'`, 지금 그대로 결제를 말한다.
   *    🔴 **못 지킬 약속을 안 한다** — 누르면 402 로 되돌려야 하는 자리를 애초에 만들지 않는다.
   *    (10-15 검수가 「돈 새는 경로」로 잡은 것과 같은 종류다.)
   *
   * ⚠️ `authLoading` 동안도 `'none'` 이다. 모르는 동안은 약속하지 않는다 — 랜딩의
   *    `priceFace === 'pending'` 과 같은 규율이고, 이미 결제한 부모에게는 이 패널이 안 뜬다.
   * ⚠️ 판정을 **여기서 한 번** 하고 내려보낸다 — 패널이 두 번 그려지므로(`BookPages` 의 두 자리)
   *    패널 안에서 훅을 부르면 자격 조회가 두 번 나간다. 같은 얼굴을 `showUnlockCta` 상시 버튼에도
   *    쓴다(`:4431` 부근) — 한 화면에서 무료와 ₩9,900 이 같이 뜨던 것이 1차 검수의 [심각]이었다.
   *
   * 🔴 **이용권 보유자를 따로 안 본다**(`CheckoutSheet` 는 `creditCount === 0` 으로 가린다).
   *    서버 불변식 때문에 안 봐도 된다 — 묶음을 사면 그 자리에서 한 권이 `payment_status='paid'`
   *    로 열리고(`confirm-payment`), `free_book_blocker` 의 `has_paid_book` 이 즉시 걸려
   *    `eligible` 이 참이 될 수 없다. 즉 「이용권 보유 ⇒ paid 책 존재」다(1차 검수 확인).
   *    그래서 `useCreditBalance` 를 여기 더해 조회·구독을 또 늘리지 않는다.
   *
   * ⚠️ **알고 받는 값 셋**(1차 검수 [경고], 감수한다):
   *    ⑴ 로그인한 사람이 **이미 결제한 책**을 볼 때도 이 훅이 한 번 돈다(잠금이 없어 쓰이지 않는데도).
   *    ⑵ `freeBook.ts` 에 캐시·in-flight 합치기가 없어, 시트를 처음 열 때 같은 조회가 한 번 더 난다.
   *    ⑶ 이 훅이 안에서 `useAuth` 를 써서 구독이 하나 는다 — 위 2398~2430 주석의 「시트를 안 여는
   *       세션에 구독을 얹지 않는다」 규율을 **시트와 무관하게** 깬다. `ensureInFlight` 가 합쳐
   *       오늘은 무해하지만, 무해함이 정당화는 아니다. 셋 다 BACKLOG.
   *
   * 🔴 **402 뒤에는 낡은 값이 남는다**(1차 검수 [경고]). 시트의 `useFreeBookOffer` 는 **별개
   *    state** 라, `claimFree` 가 402 로 되돌려도 여기 값은 안 바뀐다 — 시트를 닫으면 큰 버튼이
   *    계속 「끝까지 무료로 보기」다. 좁은 창이다: 서버가 자격을 인정한 뒤 발급에서 거절한 경우뿐이고
   *    (비로그인 경로는 카카오 왕복에서 페이지가 새로 뜬다) 새로고침하면 사라진다.
   *    광고 직전이라 시트→부모 콜백을 새로 내는 쪽이 더 위험해 **문서로 못박고 BACKLOG** 로 넘긴다.
   */
  const { offer: lockedFreeOffer } = useFreeBookOffer();
  const lockedFreeFace: 'none' | 'login' | 'free' =
    /* 🪦 [ADR-0072] 무료 한 권 은퇴 — 잠긴 화면은 늘 값을 말한다(「○○의 전체 동화책 받기 · ₩…」). */
    !FREE_BOOK_OFFERED ? 'none'
    : authLoading ? 'none'
    : !isLoggedIn ? 'login'
    : (typeof lockedFreeOffer === 'object' && lockedFreeOffer.eligible === true) ? 'free'
    : 'none';
  const saveToLibraryFree = () => {
    void startKakaoForQuickPay(`/story-studio/preview?${QUICK_SAVE_PARAM}=1`).then((ok) => {
      if (!ok) toast({ title: shell.kakaoStartFailedTitle, description: shell.kakaoStartFailedDesc, variant: "destructive" });
    });
  };
  /**
   * 로그인한 사람의 초안 책은 **결제를 기다리지 않고** 책장에 넣는다(종전엔 «결제하기»를 눌러야 DB 책이 생겨, 무료 장만 보고 나가면 사라졌다).
   * 무료 장 글이 선 뒤에 한 번 — 생성 중간에 dbStoryId가 바뀌어 흐름이 갈리지 않게. 결제 복귀(`?quickPay=1`)는 결제 쪽이 맡는다.
   */
  const autoSaveDoneRef = useRef(false);
  const freeTextReady = storyPages.some((p) => !!p.content?.trim());
  useEffect(() => {
    if (autoSaveDoneRef.current || authLoading || !isLoggedIn || routeStoryId) return;
    const params = new URLSearchParams(window.location.search);
    if (params.has(QUICK_RESUME_PAY_PARAM)) return;
    const fromSaveButton = params.has(QUICK_SAVE_PARAM);
    if (!fromSaveButton && !freeTextReady) return;
    if (sessionStorage.getItem("dbStoryId")) return;
    const draft = readQuickDraft(sessionStorage, Date.now());
    if (!draft) return;
    autoSaveDoneRef.current = true;
    if (fromSaveButton) navigate(window.location.pathname, { replace: true });
    void persistDraftNow(draft, fromSaveButton ? "toast" : "quiet");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, isLoggedIn, freeTextReady]);

  const quickResumeDoneRef = useRef(false);
  useEffect(() => {
    if (quickResumeDoneRef.current || authLoading || !isLoggedIn) return;
    if (!new URLSearchParams(window.location.search).has(QUICK_RESUME_PAY_PARAM)) return;
    quickResumeDoneRef.current = true;
    navigate(window.location.pathname, { replace: true });
    const autoKey = takeQuickPayAuto(sessionStorage, Date.now());
    setQuickAutoPayKey(autoKey);
    if (!autoKey) setQuickResuming(false); // 표식이 오래됐다 — 자동 결제가 없으니 덮개도 없다(검수 지적)
    openPayModal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, isLoggedIn]);

  /**
   * [F9] 공유 — 발급(멱등: 살아있는 링크가 있으면 서버가 같은 토큰을 준다) → OS 공유 시트 또는
   * 클립보드. 모바일은 시트에서 카톡을 고를 수 있어 별도 SDK가 필요 없다.
   */
  /** OS 공유 시트 보유 여부 — 렌더마다 navigator를 훑지 않도록 한 번만 잡는다. */
  const hasNativeShare = useMemo(() => canNativeShare(), []);

  const handleShare = async () => {
    if (isSharing) return;
    setIsSharing(true);
    try {
      const res = await createShareLink(sessionStorage.getItem("dbStoryId"));
      if (!res.ok || !res.url) {
        toast({ title: "공유하지 못했어요", description: res.error, variant: "destructive" });
        return;
      }
      setActiveShareUrl(res.url);
      // [계측] 결제 후 가치 실현 + 유일한 무료 유입 채널의 분자. 실패는 위에서 이미 return했으므로
      // 여기 도달 = 링크가 실제로 만들어졌다.
      trackFunnel("share_created");
      const how = await shareOrCopy(res.url, `${storyTitle} — ${coverByline(authorName)}`);
      // [TRU-P0-005 ⑤] 공유 직전은 부모의 불안 피크인데 신뢰 신호가 0개였다. 링크는
      // **무기한 공개**(편집장 결정 §7-3)이고 표지엔 아이 이름이 작가로 박혀 있다 — 그 사실이
      // 처리방침에만 있고 공유하는 화면엔 없었다. 취소 수단까지 같은 줄에서 말한다.
      if (how === "copied") {
        toast({
          title: "링크를 복사했어요",
          description: "링크를 아는 사람은 누구나 볼 수 있어요. 언제든 '공유 끄기'로 막을 수 있어요.",
        });
      } else if (how === "failed") {
        // 클립보드 권한이 없으면 링크 자체를 보여준다 — 손으로라도 복사할 수 있게.
        toast({ title: "링크를 복사하지 못했어요", description: res.url });
      }
    } finally {
      // ⚠️ finally 필수 — navigator.share()가 응답 없이 멈추거나 예외를 던지면 버튼이
      // "링크 만드는 중…"으로 **영구 잠금**된다(자동화 환경에서 실제로 재현됨).
      setIsSharing(false);
    }
  };

  /** 공유 끄기 — 살아있는 링크를 무효화한다(멱등). 재공유하면 새 토큰이 발급된다. */
  const handleRevokeShare = async () => {
    if (isSharing || isRevoking) return;
    setIsRevoking(true);
    try {
      const r = await revokeShareLink(sessionStorage.getItem("dbStoryId"));
      if (r.ok) {
        setActiveShareUrl(null);
        toast({ title: "공유를 껐어요", description: "이제 이 링크로는 열리지 않아요." });
      } else {
        toast({ title: "공유를 끄지 못했어요", description: "잠시 후 다시 시도해 주세요.", variant: "destructive" });
      }
    } finally {
      setIsRevoking(false);
    }
  };

  // [③-B 2026-08-14] **결제 시트의 카카오 "연결" 플로우를 제거했다.**
  //
  // 그 플로우는 오직 익명 사용자를 위한 것이었다 — 익명 세션에 카카오 신원을
  // `linkIdentity`로 붙여 uid를 보존한 채 계정을 만드는 장치(그래서 승계가 불필요했다).
  // 익명이 사라지자 시작점(계정 단계의 카카오 버튼)이 없어졌고, 그 결과
  // `KAKAO_RESUME_KEY`를 **쓰는 곳이 0곳**이 되어 복귀 effect도 영원히 안 도는 코드가 됐다.
  // 절반만 지우면 "아무도 안 쓰는 키를 기다리는 effect"가 남아 다음 사람을 헷갈리게 한다.
  //
  // 🚫 카카오 **로그인**은 이것과 다른 것이다 — `Login.tsx`에 그대로 있고 건드리지 않았다.
  //    `kakaoAccount.ts` 라이브러리와 그 테스트도 유지한다(⏳카카오 3B-2에서 쓴다).


  const completePaidBookInBackground = async () => {
    // [ADR-0019] 결제 전엔 유료 본문이 클라에 없다(선생성 제거) — 결제 확인 후 여기서 배달받는다.
    if (storyPagesRef.current.length < STORYBOOK_PAGE_COUNT) {
      // 결제 *이전부터* 남아 있던 stale "error"(재시도 배너 떠 있는 채 결제하는, 명시적으로 지원되는
      // 경로)가 persist effect의 완성표시 가드를 통과시키지 않도록, 이번 결제 건의 복구가 "진행 중"임을
      // 먼저 선언한다 — 이로써 가드의 "error"는 항상 "이 복구 시도가 끝나고 포기됨"만 뜻한다.
      if (isMountedRef.current) setPreviewTextGen("background");
      // 저렴한 재시도 1회 — 단발 실패(LLM 폴백 타임아웃 등)에도 유료 유저가 무료 구간에 갇히지 않도록.
      try {
        await deliverPaidText();
      } catch (e1) {
        console.warn("[paywall] 결제 후 배달 1차 실패 — 재시도:", e1);
        try {
          await deliverPaidText();
        } catch (e2) {
          console.error("[paywall] 결제 후 배달 재시도 실패:", e2);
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
        // storyTitleRef: DB-load effect의 stale closure에서 불려도 최신 제목(선언부 주석 참조)
        // 표지 쪽은 `coverUrlForPersist`가 고른다 — 완성 저장도 아이가 본 표지를 유지한다
        await dbCompleteStory(dbStoryId, storyTitleRef.current, pagesForDb as unknown as Json, coverUrlForPersist(pagesForDb));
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

  /**
   * [Task 8 · 결제 시트 추출 2026-08-30] 종전 `handlePayment`의 본문(어른 확인 → 동의 게이트 →
   * 중복 제출 가드 → 주문 발급 → 토스/mock → confirm)은 **한 줄도 바뀌지 않고**
   * `CheckoutSheet.tsx`로 옮겨갔다. 여기 남은 둘은 "이 화면에서만 다른 후속"이다.
   * 🚫 결제 순서를 여기로 되가져오지 말 것 — 그 순간 챗 페이월과 경로가 갈린다.
   */

  /**
   * 서버 409 already_paid — 결제창은 열리지 않았고 세션 상태(dbStoryId·hasPaid)는 시트가
   * 이미 세웠다. 이 화면의 몫은 잠금을 풀고 산 책으로 보내는 것이다.
   * 🔴 이 경로가 실제로 도달하는 이유: 결제 후 빈 책 착지(R4)·오래 켜둔 탭·다른 기기에서
   *    화면이 "미결제"로 보이면 결제 버튼이 다시 뜬다. "책이 안 보여서 다시 결제"가 가장 흔한
   *    이중과금 시나리오다 — 라이브 키에선 실제 이중 청구가 된다.
   */
  const handleAlreadyPaidOrder = (paidStoryId: string | null) => {
    setHasPaidDigital(true); // 이 화면의 잠금도 즉시 풀어 "산 책인데 잠겨 있음"을 없앤다
    toast({
      title: "이미 구매하신 책이에요",
      description: "결제는 다시 하지 않으셔도 돼요. 책을 열어 드릴게요.",
    });
    navigate(paidStoryId ? `/preview/${paidStoryId}` : "/my-library", {
      replace: true,
    });
  };

  /**
   * mock 경로(토스 키 미주입) 결제 완료 후속.
   * [감사 P0-2③] 해금은 즉시, 복구는 백그라운드 — confirm 성공 시점에 모달을 닫는다.
   * 과거엔 텍스트 복구·완성 영속을 이 자리에서 await해 "결제 처리 중..."이 최악 수 분 고정됐다.
   */
  /**
   * 책이 열렸다 — **결제든 무료든 뒤는 전부 같다.** (ADR-0068)
   *
   * 🔴 「무료 책은 그림을 덜 굽는다」를 ADR 이 기각했다 — 「끝까지」가 그 결정의 전부다.
   *    그래서 축하·배경 완성·결제 플래그를 **갈라 두지 않는다.** 갈리면 무료 책이 반쪽이 되고,
   *    그건 지금 상태(결제벽 너머를 못 봄)가 이름만 바뀐 채 남는 것이다.
   *
   * 갈리는 것은 **사람에게 하는 말 한 줄**뿐이다. 무료로 열린 책에 「결제 완료!」를 띄우면
   * 돈을 안 낸 부모에게 거짓말이 된다(그리고 「내가 결제했나?」를 의심하게 만든다).
   */
  /* ⚠️ 기본값을 **주지 않는다.** `= "paid"` 는 보내는 쪽 타입이 필수라 도달 불가인 죽은
     코드인데(검수 지적), 「빼먹으면 조용히 결제 문구」를 막자던 이 변경의 취지와 어긋나는
     모양이기도 하다 — 나중에 누가 그 기본값을 보고 인자를 빼도 된다고 읽는다. */
  const handleCheckoutPaid = (how: PaidHow) => {
    setHasPaidDigital(true);
    setShowPayModal(false);
    // [감사 P0-1] 해금의 환희 — 여정 최대 전환점(부모가 돈을 내고 아이의 책이 전부 열리는
    // 순간)의 피드백이 toast 한 줄이라, 챗 중간의 장면 완성(컨페티 더블 버스트)보다 감정
    // 설계가 역전돼 있었다. 만들어두고 소비처가 0건이던 BookCelebration을 여기에 쓴다
    // (신규 에셋 0). 비차단 오버레이(pointer-events-none)라 그동안 책을 계속 읽을 수 있다.
    // 축하는 **시각만**이다 — 해금 차임은 2026-08-05 폐지(위 모듈 주석). 뮤트 여부와 무관하게
    // 이 화면에서 나는 소리는 배경음악뿐이다.
    setUnlockCelebration(true);
    unlockCelebrationTimerRef.current = window.setTimeout(
      () => setUnlockCelebration(false),
      UNLOCK_CELEBRATION_MS,
    );
    /* 무료 경로의 문구는 `checkoutProduct.ts` 가 단일 소스다(순번 금칙 자[尺]가 그 파일을 훑는다).
       「끝까지 열렸어요」 뒤의 둘째 문장을 지우지 말 것 — 그림은 **병렬로 뒤따라** 도착하고,
       빈 그림 자리를 「덜 열렸다」로 읽는 것을 그 문장이 막는다.

       🔴 **`if/else` 가 아니라 한 문장(삼항)인 것이 의도다.** 블록이 있으면 그 안으로
          축하·배경 완성이 **옮겨 들어갈 수 있고**, 그러면 무료 책이 반쪽이 된다
          (ADR-0068 이 「무료 책은 그림을 덜 굽는다」를 기각한 이유). 검수가 그 미끼 둘을
          실제로 통과시켰다 — 정규식으로 블록 구조를 지키려던 내 자[尺]가 못 봤다.
          **갈라질 블록을 없애는 것이 재는 자를 고치는 것보다 싸다.** 되돌리지 말 것. */
    toast(
      how === "free"
        ? { title: FREE_BOOK_OPENED_TITLE, description: FREE_BOOK_OPENED_DESC }
        : { title: "결제 완료!", description: "전체 동화책 삽화를 만들고 있어요." },
    );
    void completePaidBookInBackground();
  };

  // Phase 3C: 완성 DB row에 현재 pages(URL) 동기화 (incremental — 업로드된 만큼 반영, 떠나도 보존)
  /**
   * 현재 메모리의 페이지를 DB 저장 형태로 직렬화 — 결제 전 백업과 결제 후 sync가 공유.
   * [T4] 규칙 본체는 순수 lib(previewPageSerialize.ts)로 이관해 테스트를 붙였다 —
   * "data:는 null로 떨어진다"가 결제 전 백업을 무력화한 결함의 현장이라 규칙을 눈에 보이게 뒀다.
   * `uploadedUrls`는 "방금 Storage에 올려 확보했지만 state 반영 전"인 URL을 이기게 하는 통로다.
   */
  const serializePagesForDb = (uploadedUrls?: ReadonlyMap<number, string>) =>
    serializePages(storyPagesRef.current, uploadedUrls);

  /**
   * 🔴 삽화 URL 교체(`data:` → Storage https)는 **새 그림을 디코드한 뒤에만** 한다.
   *
   * 왜 (브라우저 실측 2026-08-04, `/_design?flash=raw|decoded` 하네스):
   * 같은 `<img>`의 src를 바꾸는 순간 브라우저는 옛 그림을 **즉시 버린다**
   * (`complete && naturalWidth>0`가 true→false로 떨어진다 — 스펙의 pending-request 보존이
   * 여기선 일어나지 않는다). 새 URL은 브라우저가 한 번도 받은 적이 없어 항상 왕복이 생기고,
   * 교체는 react-pageflip이 `display:none`으로 둔 페이지에서 일어나므로 로드가 미뤄진다
   * → 그 페이지로 **돌아올 때** 받기 시작하고 그 동안 뒤에 깔린 연한 워시가 드러난다.
   * 대조 실험(교체만 빼고 동일): 왕복해도 빈 프레임 0 / 교체하면 24프레임(199ms).
   *
   * 계약: 디코드가 끝난 다음에 state를 바꾼다. 실패·지연(3s)이면 그냥 바꾼다(현행 동작 폴백).
   * ⚠️ **await하지 않는다** — 영속화 루프(업로드·DB sync)를 이 대기로 늦추면 안 된다.
   * 중복 업로드 방지는 URL이 아니라 `persistedRef` 선점이 맡으므로(세 호출부 모두 그렇다)
   * 교체가 늦어도 같은 장을 두 번 올리지 않는다.
   */
  const commitPersistedImageUrl = useCallback((pageNumber: number, url: string) => {
    void preloadDecoded(url).then(() => {
      if (!isMountedRef.current) return;
      setStoryPages((prev) => {
        const next = prev.map((pg) => (pg.number === pageNumber ? { ...pg, imageUrl: url } : pg));
        storyPagesRef.current = next; // 동기 갱신 — 영속화 루프가 최신 스냅샷을 보도록
        return next;
      });
    });
  }, []);

  /**
   * 🔴 결제창으로 **떠나기 전에** 책을 DB에 넣어둔다.
   *
   * Toss는 리다이렉트라 앱이 언마운트되고, 돌아온 `/preview/:id`는 **DB의 pages만** 읽는다
   * (`:391`). 그런데 페이지를 DB에 쓰는 두 경로(`dbCompleteStory`·`syncPagesToDb`)는 전부
   * **결제 성공 이후**에 돈다 — 즉 복귀 시점엔 DB가 비어 있어 **돈 낸 사람이 빈 책에 착지**한다.
   * mock 결제는 화면을 안 떠나 메모리가 살아 있었기에 이 구멍이 드러나지 않았다
   * (2026-07-31 실결제 첫 시도에서 재현. 설계검토 R4).
   *
   * ⚠️ `status`는 건드리지 않는다 — 결제 전에 'completed'를 찍으면 미결제 책이 책장
   * '완성됨' 탭에 들어간다. 잠금해제 판정은 `payment_status` 단일 기준이라 여기선 본문만 맡는다.
   */
  /**
   * 🔴 [T4] 결제창으로 떠나기 전, 아직 `data:`인 무료 삽화를 Storage로 **밀어 올린다.**
   *
   * ## 왜 필요한가 (증상: 결제 취소하고 돌아오면 4장을 처음부터 다시 그린다 — CEO 실측)
   * 무료 4장 조기 영속화 effect가 이미 있지만 그건 **best-effort 백그라운드**다:
   * Toss는 리다이렉트라 탭이 언로드되고, 그 루프는 `isMountedRef`가 false가 되는 순간
   * 중단된다. 그리고 바로 아래 백업이 쓰는 `serializePagesForDb`는 `data:`를 **null로**
   * 직렬화하므로(base64를 DB row에 실을 수 없다) 이미지에 대해선 백업이 무력했다.
   * 결과: 복귀한 `/preview/:id`의 DB pages에 imageUrl이 없다 → `missing` 재생성
   * (장당 ~55원 × 4 × 취소 횟수, 게다가 아이가 보고 결제한 그림과 다른 그림이 나온다).
   *
   * ## 비용·안전
   * - 대개 0장이다(조기 영속화가 이미 끝냈으면 pending 없음) — 정상 경로에 지연 없음.
   * - 남아 있을 때만 병렬 업로드하고, **전체를 하드 타임아웃으로 묶는다.**
   *   삽화 유실은 회수 가능하지만(재생성) **결제 이탈은 회수 불가**다 — 늦으면 포기하고 진행.
   * - 업로드 전에 `persistedRef`로 **선점**한다. 두 영속화 effect가 같은 페이지를 동시에
   *   올려 고아 Storage 객체를 남기는 경합을 막는다(실패 시 선점 해제 → 재시도 가능).
   */
  const flushPendingImagesBeforeCheckout = async (storyId: string): Promise<Map<number, string>> => {
    const out = new Map<number, string>();
    const pending = storyPagesRef.current.filter(
      (p) => p.imageUrl?.startsWith("data:") && !persistedRef.current.has(p.number),
    );
    if (pending.length === 0) return out;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return out; // 익명 세션 미확립 — 기존 graceful 규칙과 동일하게 조용히 건너뛴다

    for (const p of pending) persistedRef.current.add(p.number); // 선점
    const work = Promise.all(
      pending.map(async (p) => {
        const r = await uploadStoryImage(p.imageUrl!, user.id, storyId, p.number);
        if (r.ok) return { number: p.number, url: r.publicUrl };
        persistedRef.current.delete(p.number); // 선점 해제 — 결제 후 effect가 다시 시도한다
        return null;
      }),
    );
    const done = await Promise.race([
      work,
      new Promise<null>((r) => setTimeout(() => r(null), CHECKOUT_IMAGE_FLUSH_TIMEOUT_MS)),
    ]);
    if (!done) {
      console.warn("[payment] 결제 전 삽화 업로드 타임아웃 — 결제를 우선한다(복귀 시 재생성될 수 있음)");
      return out;
    }
    for (const r of done) if (r) out.set(r.number, r.url);
    // 메모리도 URL로 치환 — 결제 후 effect가 같은 data:를 또 올리지 않게(중복 업로드 방지).
    // 교체 자체는 디코드 후에 일어난다(commitPersistedImageUrl 주석). 중복 업로드는 위 `persistedRef`
    // 선점이 이미 막고 있으므로 교체가 몇백 ms 늦어도 이 목적은 그대로 지켜진다.
    for (const [pageNumber, url] of out) commitPersistedImageUrl(pageNumber, url);
    return out;
  };

  const backupPagesBeforeCheckout = async (storyId: string) => {
    // [T4] 직렬화 **전에** 업로드한다 — serializePagesForDb는 data:를 null로 떨어뜨리므로
    // 업로드 결과를 직렬화에 직접 주입해야 백업에 삽화가 실린다.
    const uploaded = await flushPendingImagesBeforeCheckout(storyId);
    const pages = serializePagesForDb(uploaded);
    if (pages.length === 0) return; // 저장할 게 없으면 굳이 덮어쓰지 않는다
    // 표지 쪽은 `coverUrlForPersist`가 고른다 — 결제 버튼이 표지를 바꾸던 자리다
    const coverUrl = coverUrlForPersist(pages);
    // [ADR-0019] pages는 원자 병합(merge_story_pages) — 전체 치환 UPDATE는 서버 배달분과
    // 경합 시 본문 16장을 지울 수 있다(설계검토 v2 위험 2-A). 병합은 부분 배열로도 안전.
    const merged = await mergePagesToDb(storyId, pages);
    if (!merged) console.error("[payment] 결제 전 백업(pages 병합) 실패(결제는 계속)");
    const { error } = await supabase
      .from("stories")
      .update({
        ...(coverUrl ? { cover_image_url: coverUrl } : {}),
        title: storyTitle || shell.myStorybook,
        final_title: storyTitle || shell.myStorybook,
      })
      .eq("id", storyId);
    if (error) console.error("[payment] 결제 전 백업(메타) 실패(결제는 계속):", error.message);
  };

  /**
   * @param uploadedUrls 🔴 **직전 배치에서 방금 올린** pageNumber→publicUrl.
   *   `storyPagesRef`는 `setStoryPages` 커밋 **전**이라, 마지막으로 올린 장은 아직 `data:`다
   *   → `serializePagesForDb`가 그 장을 null로 떨어뜨려 **DB에만 한 장이 빈다**(19/20).
   *   증상: 20장 다 그려진 책을 책장에서 다시 열면 마지막 장이 self-heal로 재생성된다
   *   (돈·시간 + 아이가 본 그림과 다른 그림). 2026-07-31 CEO 실측으로 재현.
   *   ⚠️ **옵셔널로 만들지 말 것** — 빠뜨린 호출을 TS가 잡아주는 게 이 결함의 유일한
   *   컴파일 타임 방어다(검수 지적). 올린 게 없으면 빈 Map을 명시적으로 넘긴다.
   */
  const syncPagesToDb = async (storyId: string, uploadedUrls: ReadonlyMap<number, string>) => {
    const pages = serializePagesForDb(uploadedUrls);
    // 표지 쪽은 `coverUrlForPersist`가 고른다 — 결제 후 sync도 아이가 본 표지를 유지한다
    const coverUrl = coverUrlForPersist(pages);
    // [ADR-0019] ①pages 원자 병합(위 backup과 동일 근거 — 부분 배열이 서버 배달분을 못 지운다)
    // ②status='completed'는 **전량일 때만**(설계검토 v2 위험 2-B: error 창의 부분 동기화가
    //   4장+completed를 영구 확정하던 절반 잔존 구멍) ③cover는 null로 지우지 않는다(위험 2-C).
    const merged = await mergePagesToDb(storyId, pages);
    if (!merged) { console.error("syncPagesToDb: pages 병합 실패"); return; }
    const scalar: { cover_image_url?: string; status?: string } = {};
    if (coverUrl) scalar.cover_image_url = coverUrl;
    if (canMarkCompleted(pages.length, STORYBOOK_PAGE_COUNT)) scalar.status = "completed";
    if (Object.keys(scalar).length === 0) return;
    const { error } = await supabase.from("stories").update(scalar).eq("id", storyId);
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
          // 🔴 이 배치에서 확보한 URL을 모아 **직렬화에 직접 주입**한다. setStoryPages는
          //    비동기 커밋이라, 마지막 장은 sync 시점에 ref에서 아직 `data:`다(→null).
          //    그 한 장이 DB에서 비면 재열람 시 self-heal이 다시 그린다(19/20 재현의 원인).
          const uploaded = new Map<number, string>();
          for (const p of pending) {
            if (!isMountedRef.current) break;
            const r = await uploadStoryImage(p.imageUrl!, user.id, storyId, p.number);
            if (r.ok) {
              persistedRef.current.add(p.number);
              uploaded.set(p.number, r.publicUrl);
              commitPersistedImageUrl(p.number, r.publicUrl);
            } else {
              failed = true;
              break;
            }
          }
          await syncPagesToDb(storyId, uploaded);
          if (failed) break;
        }
      }
      persistingRef.current = false;
    })();
  }, [storyPages, hasPaidDigital, previewTextGen]);

  // [비용 실사 2026-07-30] 무료 미리보기 4장 **조기 영속화** — 결제 복귀(취소/성공)·재열람·재마운트가
  // 무료 삽화를 매번 재생성(장당 ~55원)하고, 특히 결제 성공 복귀에선 아이가 보고 결제한 그림이
  // 다른 그림으로 바뀌던 문제의 근본 수정. 원설계 "결제 후에만 저장"은 페이월이 아니라 옛 스코프
  // 정의였음을 확인함(archive/plans/2026-06-19-phase3c §비스코프 — 당시엔 미결제 재열람 경로 자체가 없었다).
  // ⚠️ 계약: 위 유료 effect는 손대지 않는다 — "전체 텍스트 이후" 가드(P0-2③ 레이스)는 유료 전용
  // 불변식이고, 이 무료 분기는 status를 절대 쓰지 않아(mergePagesToDb만) 책장 완성 탭 노출·
  // completed 확정과 구조적으로 무관하다(절대룰 #6).
  useEffect(() => {
    if (hasPaidDigital || freePersistingRef.current) return;
    const storyId = sessionStorage.getItem("dbStoryId");
    if (!storyId) return; // 익명 세션이라도 dbStoryId 없으면 skip — 유료 경로와 동일한 graceful 규칙
    const freePending = storyPagesRef.current.filter(
      (p) =>
        p.number <= FREE_PREVIEW_PAGES &&
        p.imageUrl?.startsWith("data:") &&
        !persistedRef.current.has(p.number),
    );
    if (freePending.length === 0) return;

    freePersistingRef.current = true;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        // [검수 반영] 유료 effect와 같은 while-재폴링 — 업로드 중 늦게 도착한 장(동시생성 5)까지 흡수.
        // ⚠️ serializePagesForDb를 쓰지 않는다 — storyPagesRef는 setStoryPages 반영 전(스테일)이라
        // 방금 받은 publicUrl 대신 data:(→null)로 직렬화될 수 있다. 업로드 결과를 직접 병합한다.
        while (isMountedRef.current) {
          // [검수 반영] 결제가 중간에 확정되면 즉시 양보 — 유료 effect와 같은 페이지를 동시에
          // 올리는 경합 창(중복 storage 고아 객체)을 좁힌다. 잔여분은 유료 effect가 이어받는다.
          if (tabPaid()) break;
          const pending = storyPagesRef.current.filter(
            (p) =>
              p.number <= FREE_PREVIEW_PAGES &&
              p.imageUrl?.startsWith("data:") &&
              !persistedRef.current.has(p.number),
          );
          if (pending.length === 0) break;
          const uploaded: Array<{ pageNumber: number; content: string; imagePrompt: string | null; imageUrl: string }> = [];
          let halted = false;
          for (const p of pending) {
            if (!isMountedRef.current || tabPaid()) { halted = true; break; }
            // [T4] 업로드 **전에** 선점한다. 성공 후에 표시하면, 그 사이 결제 버튼이 눌려
            // flushPendingImagesBeforeCheckout이 같은 페이지를 동시에 올린다(고아 Storage 객체).
            // 실패 시 해제 — 다음 이미지 도착(effect 재트리거)이 그대로 재시도한다.
            persistedRef.current.add(p.number);
            const r = await uploadStoryImage(p.imageUrl!, user.id, storyId, p.number);
            if (r.ok) {
              uploaded.push({ pageNumber: p.number, content: p.content, imagePrompt: p.imagePrompt ?? null, imageUrl: r.publicUrl });
              commitPersistedImageUrl(p.number, r.publicUrl);
            } else {
              persistedRef.current.delete(p.number);
              halted = true; // 업로드 실패 — 다음 이미지 도착(effect 재트리거)이 자연 재시도
              break;
            }
          }
          // status·cover 없음(병합만) — 무료 페이지(≤FREE_PREVIEW_PAGES)만 실리므로 서버 배달분(5~20)을
          // 건드릴 수 없고(원자 병합), completed 확정 경로(syncPagesToDb)와 완전히 분리된다.
          if (uploaded.length > 0) await mergePagesToDb(storyId, uploaded);
          if (halted) break;
        }
      }
      freePersistingRef.current = false;
    })();
  }, [storyPages, hasPaidDigital]);

  /** 펼침 너비 95vw·최대 1200px. 모바일 spread 높이는 첫 측정만(vh 재계산 시 주소창으로 책이 흔들림) */
  const mobileFlipDimsRef = useRef<{ pageW: number; pageH: number } | null>(null);
  const mobileFlipVwRef = useRef(0);

  const [flipDims, setFlipDims] = useState(() => {
    if (typeof window === "undefined") return { pageW: 400, pageH: 400 };
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    // 첫 렌더도 판형 판정과 **같은 함수**를 쓴다(식을 복제하면 훅과 어긋나 첫 렌더만 딴 판형이 된다)
    const { singlePage: single, tablet } = readSinglePageBook();
    if (single) {
      const { spreadW, spreadH } = computeMobileSpreadDims(vw, vh, tablet ? { maxW: TABLET_LEAF_MAX_W } : undefined);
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
        // 크게 보기에서는 헤더도 접고(0) 위아래 여백도 조인다(8) — 세로 폰의 세로 예산 전부를
        // 책에 준다. ⚠️ 이 세 숫자는 **DOM과 한 쌍**이다: 헤더 0 ↔ 아래 `<header>`의 `hidden`,
        // 여백 8 ↔ 본문 래퍼의 `py-1`(4+4). 한쪽만 고치면 책이 뷰포트를 넘거나 남긴다.
        {
          // 태블릿 세로는 그림 상한이 다르다(600) — 이 값이 곧 글 칸의 크기를 정한다
          ...(tabletSingle ? { maxW: TABLET_LEAF_MAX_W } : {}),
          /* ⚠️ 아래 몰입 예산은 **폰에서만 살아 있다**(2026-09-04 reviewer [심각]로 정정).
             태블릿은 `controlsHidden`이 언제나 false다 — 기본값이 `isMobile`(false)이고,
             하단 컨트롤이 `isMobile` 삼항이라 태블릿은 데스크톱 묶음으로 가는데 그쪽
             「크게 보기」 버튼은 `short:`(가로·높이≤520·터치)라 세로 태블릿에서 안 보인다.
             ⇒ 태블릿에 몰입 모드는 **없다. 그리고 필요 없다** — 도구를 편 상태로도 글 칸이
             317px이라 가장 긴 쪽(287px)이 들어간다(실측). 이걸 주려면 컨트롤 분기까지
             `mobileSpread`로 옮겨야 하므로 별도 결정이다. */
          ...(controlsHidden
            ? {
                /* 위 제목+X 바는 `short:hidden`(가로 폰)이라 그때는 예산에서도 뺀다 — 안 뜨는 바 몫으로 책을
                   줄이지 않게(reviewer 2026-10-08: SE 가로 297→245px). 판정식은 tailwind `short` 스크린과 같다. */
                headerPx: typeof window !== "undefined" && window.matchMedia?.("(orientation: landscape) and (max-height: 520px) and (pointer: coarse)").matches ? 0 : IMMERSIVE_BAR_PX,
                bottomBarPx: IMMERSIVE_PILL_PX,
                mainPaddingPx: IMMERSIVE_PADDING_PX,
              }
            : {}),
        },
      );
      const next = { pageW: spreadW, pageH: spreadH };
      mobileFlipDimsRef.current = next;
      mobileFlipVwRef.current = vw;
      setFlipDims(next);
    };

    const measure = (force = false) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (mobileSpread) {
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
    /**
     * ⚠️ **창 크기 조절은 가라앉은 뒤에 잰다**(2026-08-14 · remount 축이 치수로 바뀌면서 필요해졌다).
     *    치수가 곧 `flipRemountKey`라 resize 이벤트마다 재면 드래그 한 번에 플립북이 수십 번
     *    다시 선다. 폰 경로는 `measureMobile`이 "폭 40px 이상 변화"로 이미 걸러지고, 여기서
     *    막는 것은 데스크탑 드래그다. 회전(`orientationchange`)은 **즉시** 잰다 — 그건 한 번
     *    일어나는 사건이고, 늦으면 회전 크래시 방어(key 교체)가 늦어진다.
     */
    let settle: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => {
      clearTimeout(settle);
      settle = setTimeout(() => measure(false), 140);
    };
    const onOrientation = () => measure(true);
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onOrientation);
    return () => {
      clearTimeout(settle);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onOrientation);
    };
    /**
     * 🔴 **`mobileSpread`·`tabletSingle`이 dep에 있어야 한다**(2026-09-04 reviewer [심각]).
     *    빠뜨렸을 때: 아이패드는 세로·가로 **둘 다 `isMobile=false`**라 회전해도 이 effect가
     *    재실행되지 않고, `measure` 클로저가 마운트 시점(세로)의 «단면 + maxW 600»을 영구히 문다.
     *    가로로 돌리면 렌더는 `mobileSpread=false`로 배율 1.2를 곱하는데 치수는 단면 공식이라
     *    **리프 600 → 720으로 부푸는 그 결함이 회전 경로에서 그대로 재발한다.**
     * ⚠️ 위 주석의 «resize마다 재계산» 우려와 충돌하지 않는다 — 이 둘은 **값**이라 판형이 실제로
     *    뒤집힐 때만 바뀐다(드래그 중에는 안 바뀐다).
     */
  }, [mobileSpread, tabletSingle, controlsHidden]);

  /* 🔴 **`mobileSpread`를 본다**(2026-09-04). `isMobile`을 보면 태블릿에서 «단면 치수 × 데스크톱
     배율»이 되어 리프가 600 → 720으로 부푼다(실측으로 잡은 결함). 판형과 치수는 한 축이어야 한다. */
  const bookWidth = mobileSpread ? flipDims.pageW : Math.round(flipDims.pageW * DESKTOP_BOOK_SCALE);
  const bookHeight = mobileSpread ? flipDims.pageH : Math.round(flipDims.pageH * DESKTOP_BOOK_SCALE);

  const lastFreeFlipPage = computeLastFreeFlipIndex(FREE_PREVIEW_PAGES, mobileSpread);
  /** 무료로 열려 있는 부록 슬롯의 리프 구간 — 게이트가 이걸 모르면 무료 슬롯에서 결제 모달이 뜬다(RC-5). */
  const freeAppendixFlips = useMemo(
    () =>
      hasAppendix
        ? freeAppendixFlipRange({
            appendixEntryPage: appendixEntryPage(STORYBOOK_PAGE_COUNT),
            freeSlots: FREE_APPENDIX_SLOT,
            spreadMode: mobileSpread,
          })
        : null,
    [hasAppendix, mobileSpread],
  );
  /**
   * 부록 첫 리프 — 미결제가 본문 잠금 구간에서 `다음`을 눌렀을 때 **보낼 곳**(무료 낱말놀이 1).
   * 부록이 없는 책이면 null이고, 그때는 종전대로 결제 모달이 뜬다.
   */
  const appendixEntryFlip = useMemo(
    () => (hasAppendix ? storyPageToFlipIndex(appendixEntryPage(STORYBOOK_PAGE_COUNT), mobileSpread) : null),
    [hasAppendix, mobileSpread],
  );
  /**
   * 🔒 힌트 — `다음`이 **결제 모달을 열 때만** 붙는다.
   *
   * 🔴 부록이 있는 책에서는 이제 영영 false다(편집장 지시 2026-08-14). `다음`이 더는 모달을
   *    열지 않고 **낱말놀이로 데려가기** 때문이다(`handleGoToNext`). 넘어가는 버튼에 자물쇠를
   *    붙이면 화면이 거짓말을 한다 — 잠긴 것은 본문 12쪽이지 이 버튼이 아니다.
   */
  const showLockOnNext =
    appendixEntryFlip === null &&
    shouldOpenPaywallOnNext(currentPage, lastFreeFlipPage, hasPaidDigital, freeAppendixFlips);
  const readStoryPage = flipIndexToStoryPage(currentPage, totalBookPages, mobileSpread);

  /**
   * 🔴 **부록에 도달했다**(감사 ANL-P0-003 · 2026-08-06) — 부록 퍼널의 **분모**.
   *
   * 왜 여기인가: 부록으로 들어오는 길이 셋이다(페이지 넘김 · 읽기 위치 바 탭 · 레일 탭).
   * 손잡이마다 심으면 하나를 빠뜨리는 순간 분모가 조용히 작아진다 — 그래서 손잡이가 아니라
   * **읽고 있는 쪽**으로 판정한다. 어떤 길로 왔든 부록 쪽에 서면 한 번 찍힌다.
   * (`trackFunnel`이 세션 1회 가드라 넘길 때마다 발화하지 않는다.)
   */
  useEffect(() => {
    if (!hasAppendix) return;
    if (readStoryPage >= appendixEntryPage(STORYBOOK_PAGE_COUNT)) trackFunnel("appendix_opened");
  }, [hasAppendix, readStoryPage]);

  /**
   * 🔴 **토론에 도달했다**(「속마음 질문 2 + 낱말놀이 2」) — `appendix_opened`(= 뒤장에 도달)가
   *    분모, 이것이 분자.
   *
   * 판정은 바로 위와 **같은 자리**다 — 손잡이(넘김·스트립 칸·레일)가 아니라 **읽고 있는 쪽**.
   * 들어오는 길이 셋이라 손잡이마다 심으면 하나 빠뜨리는 순간 분모가 조용히 작아진다.
   *
   * 🔴 **문턱이 뒤장 진입 쪽 그 자체다**(스펙 §13.1 — 순서 역전). 종전엔 `+ appendixSlotCount`
   *    (낱말놀이 2장을 지나야 토론)였는데 이제 속마음 질문이 뒤장 **첫 장**이다. 그래서 이 식과
   *    바로 위 `appendix_opened`의 문턱이 **같은 쪽**이 된다 — 그래도 두 단계는 안 겹친다:
   *    분모는 모든 책이, 분자는 `talkBook`이 선 책만 쏜다(그 가드가 유일한 차이이고 그게 뜻이다).
   * ⚠️ 숫자를 박지 않는다 — 본문 장수가 바뀌면 `appendixEntryPage`가 따라 움직여야 한다.
   *    OFF·영어 책·미결제는 `talkBook`이 null이라 이 effect가 아예 안 쏜다(쪽 판정 이전에 끝).
   */
  useEffect(() => {
    if (!hasAppendix || !talkBook) return;
    if (readStoryPage >= appendixEntryPage(STORYBOOK_PAGE_COUNT)) trackFunnel("talk_opened");
  }, [hasAppendix, talkBook, readStoryPage]);

  /**
   * 🔴 **부록 리프에서는 하단 낭독이 잠긴다**(감사 2026-08-14 · 편집장 채택, 발견 3-1).
   *
   * 브라우저 실측: 낱말놀이 1장에서 「읽어줄게」를 누르니 책이 **본문 1쪽으로 넘어가고 활동이
   * 사라졌다**. 원인은 `ReadAloudPlayer`가 오디오를 받아오기 **전에** `onPageChange(page.number)`를
   * 부르고(그 파일 :90) 여기서 그것을 `turnToPage`로 받기 때문이다 — 즉 **오디오가 실패해도
   * 페이지는 이미 넘어간 뒤**다. 게다가 하단 hero는 210×48px로 활동의 주인공 스피커(64×64)의
   * 2.5배라, 이 화면에서 제일 크고 밝은 물건이 놀이를 끝내는 버튼이었다.
   *
   * 판정을 **손잡이가 아니라 읽고 있는 쪽**으로 하는 것은 바로 위 `appendix_opened`와 같은
   * 이유다(들어오는 길이 셋이라 손잡이마다 걸면 하나를 빠뜨린다).
   * 기능 손실은 없다 — 부록은 자기 소리 버튼을 갖고 있고, 그쪽이 이 장의 주인공이다.
   */
  const inAppendix = hasAppendix && readStoryPage >= appendixEntryPage(STORYBOOK_PAGE_COUNT);
  /*
   * 🔴 `activeAppendixSlot`은 **없앴다**(2026-08-06). 그 값의 유일한 쓰임은 "펼쳐진 장에서만
   *    자동재생이 울리게" 하는 게이트였는데, 부록에서 **자동재생 자체가 사라졌다**
   *    (편집장 지시 "소리는 버튼을 눌러야만 나온다"). 소리는 아이가 스피커·카드를 누를 때만
   *    나므로 안 보이는 리프는 말할 일이 없다 — 게이트가 지킬 것이 없어졌다.
   */
  const lockedPageCount = STORYBOOK_PAGE_COUNT - FREE_PREVIEW_PAGES;

  // 읽던 위치를 모드 무관 좌표로 보관. deps에 mobileSpread를 넣지 않는 게 핵심 —
  // 회전(모드 전환) 렌더에서는 갱신하지 않아야 "회전 직전" 위치가 남는다.
  useEffect(() => {
    lastStoryPageRef.current = readStoryPage;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage]);

  /**
   * 플립북을 **다시 세워야 하는 이유**를 한 문자열로 모은다 — `key`와 `startPage`가 같은
   * 값을 봐야 "다시 세울 때마다 읽던 자리로" 계약이 어긋나지 않는다.
   *
   * 🔴 **`controlsHidden`을 뺐다**(편집장 보고 2026-08-14 "크기가 바뀌는 게 이상하다" · 실측).
   *    그 플래그는 "컨트롤을 숨기면 예산이 남아 책이 커진다"는 전제로 key에 들어 있었는데,
   *    `computeSquareFlipDims`에서 `shortChromePx`는 **`vh < 520`일 때만** 쓰인다. 즉 보통
   *    데스크탑(vh≥520)에서는 토글해도 치수가 1px도 안 바뀌고 **remount만** 일어났다 —
   *    브라우저 실측(1200×697): 1152×576 → (한 프레임 책이 사라짐) → 1152×576.
   *    이득 0에 깜빡임 1회다.
   *
   * 🔴 대신 **실제 치수**를 넣는다. 그래야
   *      ① 폰에서 컨트롤을 숨겨 책이 커지는 경로는 그대로 살고(치수가 실제로 바뀐다),
   *      ② 창 크기를 바꿨을 때 겉 하드커버만 커지고 **속 페이지는 옛 치수로 남던 것**도 같이
   *         고쳐진다(react-pageflip은 init 시점 치수만 쓴다 — 그래서 remount가 유일한 길이다).
   */
  /*
   * 🔴 **토론 축도 들어간다**(「속마음 질문 2 + 낱말놀이 2」 · 2026-10-01).
   *
   * `talkBook`은 **본문이 다 온 뒤에** null → 책으로 뒤집힌다(판정에 산문 전체가 필요하다).
   * 그 순간 뒤장 리프의 **개수는 그대로**(4장)인데 **네 장 전부가 제자리에서 갈린다**(§13.1로
   * 순서가 뒤집힌 뒤로는 앞 2장이 낱말놀이 1·2 → 토론 1·2로, 뒤 2장이 낱말놀이 3·4 → 낱말놀이
   * 1·2로 바뀐다) — key가 다르니 React는 4개를 언마운트하고 4개를 꽂는다.
   * react-pageflip은 DOM을 직접 재배치하므로 그 교체는 위 주석의 `insertBefore NotFoundError`
   * 와 **같은 종류의 위험**이다(개수 변화만 위험한 게 아니다). 그래서 여기에 축을 하나 더 둔다.
   * 미결제는 본문이 미완이라 영영 `notalk`이고, 플래그 OFF도 항상 `notalk` — 두 경우 접미사가
   * 상수라 remount 시점이 종전과 **완전히 같다**.
   *
   * ⚠️ 조건이 리프 조립과 **글자까지 같아야 한다**(`hasAppendix && talkBook` — 아래 조립부).
   *    `talkBook`만 보면, 낱말이 없어 부록이 아예 안 서는 책(`selectAppendixWords`가 그 책의
   *    풀 필터를 통과하지 못해 null)에서 `notalk → talk`으로 뒤집히는데 **트리는 1개도 안 바뀐다**
   *    — 공짜로 플립북을 한 번 다시 세워 아이 눈에 깜빡임만 남는다. 축은 지키는 리프와 한 쌍이다.
   */
  const flipRemountKey = `${mobileSpread ? "spread" : "double"}-${bookWidth}x${bookHeight}-${hasAppendix ? "apx" : "noapx"}-${hasAppendix && talkBook ? "talk" : "notalk"}`;
  // remount 순간에만 재계산 → 그 위치부터 이어 읽기.
  const remountStartPage = useMemo(
    () => Math.max(0, storyPageToFlipIndex(lastStoryPageRef.current, mobileSpread)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [flipRemountKey],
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

  /*
   * [사운드 팔레트 ⑦] 생성 대기 앰비언트 — **폐지**(편집장 판정 2026-08-05).
   * 이 화면엔 이미 테마 배경음악이 흐르는데(위 `useBgm`) 그 위에 루프 아르페지오가
   * 수십 초를 겹쳐 울렸다. 기다림은 소리가 아니라 화면(조각 극장)이 말한다.
   * `imageProgress.isActive`는 여전히 화면(진행 리본·조각 극장)이 쓴다 — 사라진 건 소리뿐이다.
   */

  /**
   * 완성(완독) 카드 노출 판정 — "삽화 20장 전부"가 계약이다. 근거·회귀 사례는
   * computeCompletionCard 주석 참조(무료 배치의 done을 물려받아 거짓말하던 구 게이트).
   */
  const completionCard = useMemo(
    () =>
      computeCompletionCard({
        hasPaidDigital,
        bookIsEmpty: paidBookIsEmpty(storyPages.length, hasPaidDigital),
        imagesDone: imageProgress.imagesDone,
        totalPages: STORYBOOK_PAGE_COUNT,
        batchPaidScope: imageGenStats.paidScope,
        batchExhausted: imageGenStats.exhausted,
      }),
    [hasPaidDigital, storyPages.length, imageProgress.imagesDone, imageGenStats.paidScope, imageGenStats.exhausted],
  );

  /**
   * [B] 방금 도착한 삽화 — **도착 순간에만** 연출한다.
   *
   * 🔴 왜 `<img>`에 클래스를 상시로 걸지 않는가 (브라우저 실측 2026-08-01):
   * react-pageflip은 보이지 않는 페이지를 `display:none`으로 둔다(`stf__item --soft`). CSS
   * 애니메이션은 렌더되지 않는 요소에서 **진행하지 않는다** — 실측에서 그 이미지들의
   * `getAnimations()`가 전부 `[]`였고 computed opacity가 `from`(0)에 멈춰 있었다.
   * 즉 상시 클래스는 "삽화가 도착할 때"가 아니라 **"그 페이지로 넘어갈 때마다"** 재생돼,
   * 페이지를 오갈 때마다 그림이 매번 페이드하고 넘김 모션(`flip`)과 겹친다.
   *
   * → 도착한 페이지 번호를 짧게만 표시하고 창이 지나면 뗀다. 안 보는 페이지의 도착은 조용히
   *   지나가고(어차피 display:none이라 안 보인다), 보고 있는 페이지에서만 연출이 보인다.
   * 첫 관측은 기준선이다 — 완성본 재열람에서 20장이 한꺼번에 "도착"으로 잡히지 않게.
   */
  const [justArrivedPages, setJustArrivedPages] = useState<ReadonlySet<number>>(() => new Set());
  const seenImagePagesRef = useRef<Set<number> | null>(null);
  /** 페이지별 해제 타이머 — 하나로 묶으면 아래 🔴 경쟁조건이 난다 */
  const arrivalTimersRef = useRef<Map<number, number>>(new Map());
  useEffect(
    () => () => {
      for (const t of arrivalTimersRef.current.values()) window.clearTimeout(t);
      arrivalTimersRef.current.clear();
    },
    [],
  );
  useEffect(() => {
    // 🔴 책이 아직 없는 렌더에서 기준선을 굳히지 않는다 (검수 지적 2026-08-01).
    // DB 재열람(`/preview/:id`)은 fetch 전에 `storyPages=[]`로 **반드시 한 번 렌더**되고,
    // 그 뒤에야 완성본 20장이 한꺼번에 들어온다. 여기서 그냥 ref를 채우면 기준선이
    // `null`이 아니라 **빈 Set**으로 굳어, 다음 렌더에서 20장 전부가 "방금 도착"이 된다
    // — 책장에서 완성본을 열 때마다 전 페이지가 페이드한다. (같은 계열의 사고가 이 파일의
    // `dbBookLoaded` 게이트에 이미 한 번 기록돼 있다.)
    if (storyPages.length === 0) return;
    const withImage = pagesWithImage(storyPages);
    const fresh = pickJustArrivedPages(seenImagePagesRef.current, withImage);
    seenImagePagesRef.current = withImage;
    if (fresh.length === 0) return;
    // 그림 완성음(팔레트 ⑥)은 2026-08-03 폐지 — 도착은 화면(`develop-in`)이 이미 말한다.
    // 병렬 도착을 한 번으로 묶던 400ms 디바운스도 그 소리만의 장치였으므로 함께 지웠다.
    setJustArrivedPages((prev) => new Set([...prev, ...fresh]));
    // 🔴 페이지마다 독립 타이머 + effect cleanup에서 취소하지 않는다 (검수 지적 2026-08-01).
    // 타이머 1개 + `return () => clearTimeout(timer)` 구조였을 때: 창(700ms) 안에 storyPages가
    // 또 바뀌면 React가 이전 cleanup을 먼저 돌려 **이전 타이머를 취소**하고, 새 effect는 새로
    // 도착한 페이지만 스케줄한다 → 앞서 들어간 번호가 `justArrivedPages`에 영구히 남아
    // 그 페이지로 넘어갈 때마다 애니메이션이 다시 재생된다(이 설계가 막으려던 바로 그 버그).
    // 병렬 이미지 생성에서 700ms 안 연속 도착은 흔하다.
    for (const n of fresh) {
      const existing = arrivalTimersRef.current.get(n);
      if (existing !== undefined) window.clearTimeout(existing);
      const t = window.setTimeout(() => {
        arrivalTimersRef.current.delete(n);
        setJustArrivedPages((prev) => {
          if (!prev.has(n)) return prev;
          const next = new Set(prev);
          next.delete(n);
          return next;
        });
      }, IMAGE_ARRIVAL_WINDOW_MS);
      arrivalTimersRef.current.set(n, t);
    }
  }, [storyPages]);

  /**
   * [A] 진짜 완성의 순간 — **마지막 삽화가 도착할 때** 축하한다.
   *
   * 왜: 컨페티·차임은 `handlePaymentSuccess`(결제 confirm)에서만 터졌고, 그 **직후에야**
   * `completePaidBookInBackground`가 16장 생성을 시작한다. 즉 축하가 클라이맥스가 아니라
   * **대기의 출발선**에 붙어 있었고, 정작 책이 다 그려지는 순간에는 정적인 완독 카드 문구
   * ("동화책이 완성됐어요!")뿐이라 감정 곡선이 뒤집혀 있었다.
   *
   * 결제 축하는 **그대로 둔다** — 그 순간에도 실제로 일어난 일이 있다(본문 20장이 즉시 열린다).
   * 두 축하는 사이에 16장 생성이 끼어 수십 초 이상 떨어지므로 연속 반복으로 들리지 않는다.
   *
   * 판정 규칙 본체는 순수 lib(`bookCompleteCelebration.ts`)에 있다 — 규칙이 "언제 축하하나"가
   * 아니라 **"언제 축하하지 않나"**(재열람·재렌더·미결제)라서, 그 3개가 전부 사고 후보다.
   */
  const lastImagesDoneRef = useRef<number | null>(null);
  useEffect(() => {
    // 🔴 위 [B]와 같은 이유로 빈 렌더에서 기준선을 굳히지 않는다 (검수 지적 2026-08-01).
    // 그냥 두면 재열람에서 prev가 `null`이 아니라 **0**으로 굳어, 20장이 한꺼번에 들어오는
    // 다음 렌더가 `0 → 20` 전환으로 읽혀 **책을 열 때마다 컨페티가 터진다.**
    if (storyPages.length === 0) return;
    const done = imageProgress.imagesDone;
    const prev = lastImagesDoneRef.current;
    lastImagesDoneRef.current = done;
    if (
      !shouldCelebrateBookComplete({
        prevImagesDone: prev,
        imagesDone: done,
        totalPages: STORYBOOK_PAGE_COUNT,
        hasPaidDigital,
      })
    ) {
      return;
    }
    setUnlockCelebration(true); // 소리 없음 — 해금 차임 폐지(2026-08-05, 모듈 상단 주석)
    if (unlockCelebrationTimerRef.current !== null) {
      window.clearTimeout(unlockCelebrationTimerRef.current);
    }
    unlockCelebrationTimerRef.current = window.setTimeout(
      () => setUnlockCelebration(false),
      UNLOCK_CELEBRATION_MS,
    );
    // storyPages.length가 의존성에 있는 이유: 위 빈-렌더 가드가 그 값을 읽는다.
    // 빼면 가드가 stale 클로저를 보게 되고, 그게 정확히 이 effect가 막으려는 사고다.
  }, [imageProgress.imagesDone, hasPaidDigital, storyPages.length]);

  const readAloudPages = useMemo(
    () =>
      (hasPaidDigital ? storyPages : storyPages.slice(0, FREE_PREVIEW_PAGES)).map((p) => ({
        number: p.number,
        content: p.content,
      })),
    [storyPages, hasPaidDigital],
  );

  /**
   * `다음`(>) — 미결제에게도 **책은 계속 넘어간다**(편집장 지시 2026-08-14).
   *
   * ## 왜 바뀌었나
   * 종전엔 본문 CTA 게이트에서 `다음`을 누르면 **결제 모달**이 떴다. 그 자리가 무료 여정의
   * 끝이라 아이 입장에선 넘기려 할 때마다 어른의 창이 튀어나오는 막다른 길이었고, 정작 그
   * 아이가 **지금 무료로 할 수 있는 낱말놀이**는 그 뒤에 있어서 도달 경로가 스트립 탭 하나뿐이었다.
   *
   * ## 새 규칙 (미결제)
   *   ① 본문 잠금 구간에서 `다음` → **무료 낱말놀이 1로 건너뛴다**(잠긴 본문 12쪽은 지나친다)
   *   ② 부록 안에서 `다음` → 그냥 다음 장. 잠긴 낱말놀이 2·3·4는 각자 다른 데모를 가진
   *      **서로 다른 CTA 화면**이라, 넘길수록 "9,900원에 뭐가 오는지"가 쌓인다.
   *   ③ 결제는 화면 안 CTA 버튼이 받는다 — `다음`은 더는 결제 모달을 열지 않는다.
   * 부록이 없는 책(`appendixEntryFlip === null`)은 갈 곳이 없으므로 종전 그대로 모달이다.
   */
  const handleGoToNext = () => {
    // 게이트 판정은 엔진의 실측 페이지(getCurrentPageIndex)로 — 낙관적 미러 currentPage는
    // 연타·왕복 시 desync돼 게이트가 엉뚱한 페이지에서 발화하던 버그의 원인이었다.
    const actualPage = flipBookRef.current?.pageFlip()?.getCurrentPageIndex() ?? currentPage;
    // 무료 부록 슬롯은 본문 무료 경계 **뒤에** 있다 — 그 구간을 알려주지 않으면
    // 무료 낱말놀이에서 `다음`이 결제 모달로 튕긴다(2026-08-05 진단 RC-5).
    if (shouldOpenPaywallOnNext(actualPage, lastFreeFlipPage, hasPaidDigital, freeAppendixFlips)) {
      if (appendixEntryFlip === null) {
        openPayModal();
        return;
      }
      if (actualPage < appendixEntryFlip) {
        // ① 본문 잠금 구간 → 무료 낱말놀이로. `handleBarJump`를 쓰는 이유는 거리가 멀어도
        //    **넘김 한 번**으로 착지시키기 때문이다(칸 탭과 같은 경로 = 같은 문법).
        handleBarJump(appendixEntryPage(STORYBOOK_PAGE_COUNT));
        return;
      }
      // ② 부록 안 — 잠긴 슬롯도 계속 넘긴다.
    }
    // 이 누름이 마지막 펼침에 착지하면, 넘김이 끝나기 직전에 덮기를 켠다(위 `armCloseIfLast` 주석).
    armCloseIfLast();
    goToNext();
  };

  return (
    /**
     * 🔴 [모바일 완성 섹션 도달불가 회귀 수정 2026-07-30]
     *
     * `h-[100dvh] overflow-hidden`(2026-07-22 "모바일 읽기 화면을 뷰포트에 고정")은
     * **결제한 모바일 사용자를 가둬 놓고 있었다.** 완성 섹션은 2026-07-11부터 모바일에도
     * 렌더되는데(`hasPaidDigital || !isMobile`), 11일 뒤 들어온 이 고정이 그 유일한 도달
     * 경로(페이지 스크롤)를 막았다 — 카드는 DOM에 있는데 스크롤이 차단돼
     * **내 책장·책 공유·서베이가 전부 손에 닿지 않았다**(390×844 실측:
     * scrollHeight 1683 / clientHeight 736, 유일한 출구는 히스토리 back).
     *
     * 그래서 **결제 후에만** 잠금을 푼다. 07-22의 의도는 그대로 지켜진다:
     * ① 미결제(읽기·전환 구간)는 종전과 100% 동일 — 절대룰 #6(무료 구간 품질) 무손상.
     * ② 07-22가 막으려던 "주소창 여닫힘으로 책이 흔들림"은 **이미 치수 레이어가 막는다**
     *    (`measureMobile`이 높이 변화를 무시하고 width ≥40px일 때만 재계산 — :1908).
     * ③ 완성 섹션이 없으면 콘텐츠가 뷰포트에 딱 맞아 스크롤할 것 자체가 없다
     *    (가로 폰은 `short:hidden`이라 유료여도 동일) → 이 잠금 해제는 no-op.
     *
     * 규칙 본체·근거는 previewShellLayout.ts — 인라인 삼항으로 두면 같은 사고가 또 난다.
     * 회귀는 테스트로 잠갔다("결제한 모바일의 스크롤을 막으면 안 된다").
     */
    <div
      className={cn(
        /* 밤 틀 + 밤 종이 — 책 쪽은 전부 토큰이라 `book-night`가 종이·글·대사 색을 바꾼다(index.css). */
        "relative bg-background theme-night book-night",
        previewShellLayoutClass({ isMobile, hasPaidDigital, immersive: isMobile && controlsHidden }),
      )}
    >
      {/* 가로 읽기 유도 오버레이 제거(2026-07-22 사용자 결정): 가로 전환 시 모바일 브라우저
          크롬(주소창 등)이 드러나 "우리 제품만 안 보이는" 지저분한 화면으로 유도돼 역효과.
          웹페이지가 브라우저 UI를 못 지우고 iOS Safari는 임의 요소 Fullscreen 미지원이라 싼 개선책 없음.
          컴포넌트(RotateHintOverlay.tsx)는 보존 — 복원하려면 import + <RotateHintOverlay /> 한 줄.
          ⚠️ 아래 BigScreenHintOverlay는 그 부활이 아니다 — "돌려라"가 아니라 "더 큰 기기도 있다"로
          축이 다르다(자세 X, 화면 크기 O). 회전 문구를 저기 넣으면 이 결정을 되살리는 것이다. */}
      {/* 큰 화면 안내 — 책이 실제로 떠 있을 때만(로딩·요정 대기 중 노출 금지), 폰에서 세션 1회 */}
      {/* [2026-10-12 편집장 «노트북으로 보면 된다는 안내는 동화책 들어갈 때 — 책 중간에 나오면 안 된다»] 책이 처음 열릴 때(폰, 세션 1회).
          (2026-10-09의 «2쪽 넘긴 뒤»는 읽는 도중 끊겨서 되돌림.) */}
      <BigScreenHintOverlay active={storyPages.length > 0} language={storyData?.language} />
      <BookMakingSteps
        open={bookMakingOpen}
        step={2} /* [2026-10-10] ③ 표지 걸음 없앰 — 이 덮개는 ② 주인공(리빌 이어서)을 보이다 글이 오면 걷힌다 */
        heroName={(storyPayloadRef.current?.customCharacter as { name?: string } | undefined)?.name ?? ""}
        portraitUrl={pickPortraitUrlFromPayload(storyPayloadRef.current as Record<string, unknown> | null) ?? pickPortraitDataUrlFromPayload(storyPayloadRef.current as Record<string, unknown> | null)}
        pieces={theaterPieces}
        theme={theaterTheme}
        language={storyData?.language}
        muted={sfx.muted}
        onToggleMute={sfx.toggleMuted}
      />
      {/* Header — simplified.
          가로 폰(short)에서는 "동화책만 깨끗하게" 위해 바를 띄워서 접는다:
          흐름에서 빼(absolute) 세로 공간 0, 배경·테두리·제목 제거하고 아이콘만 남김. */}
      {/* 🔴 크게 보기(세로 폰)에서는 헤더 자체를 걷는다 [편집장 확정 2026-08-15]. 56px은 이 화면에서
          가장 큰 단일 크롬이고, "책만 보이게" 하려면 남길 이유가 없다. 책장·소리·편집은
          축소 버튼(떠 있는 알약)을 눌러 돌아오면 그 자리에 있다 — 그래서 그 버튼이 이 화면의
          **유일한 출구**다(`previewShellLayout.ts` immersive 절과 같은 계약).
          ⚠️ [2026-10-07] 그 「뒤로가기」는 이제 **「내 책장」**이다(아래 버튼 주석). 크게 보기에서
             헤더를 걷는다는 계약은 그대로다 — 바뀐 것은 헤더 안의 그 한 버튼이 가는 곳이다.
          ⚠️ **가로 폰도 폭이 좁으면 이 갈래에 들어온다**(검수 지적 2026-08-15 · 실측으로 확인).
          `short:`는 폭이 아니라 방향·높이·포인터로 정의돼 있어(`tailwind.config.ts`) `isMobile`
          (폭 768 미만)과 겹칠 수 있다 — iPhone SE 가로(667×375)가 그 예다. 그 조합에서도 결과는
          성립한다: 헤더가 `absolute`(세로 0)에서 아예 사라지고 책이 275→297px로 커진다
          (667×375 브라우저 실측). 완료 섹션은 원래부터 `short:hidden`이라 이중으로 막힌다. */}
      {/* [2026-10-08 편집장] 크게 보기(세로 폰) = **샘플 책 팝업과 같은 모양** — 맨 위 제목 + X.
          X는 책을 덮는 문이다: 크게 보기를 풀고(아래 도구·완독 블록이 돌아온다), 결제한 책이면 완독 블록
          (축하 → 다음 모험 → 별점)으로 내려간다. 결제 전이면 종전 「작게 보기」와 같다 — 결제 안내가 그 자리에 있다.
          ⚠️ 가로 폰(`short:`)은 종전대로 바 없이 책만(스크롤 0 계약). */}
      {isMobile && controlsHidden && storyPages.length > 0 && (
        /* [2026-10-11] 제목 줄 없이 X만 — 책(그림) 오른쪽 위 모서리에 떠 있다. 제목은 표지에 있다. */
        <>
          <h1 className="sr-only">{storyTitle}</h1>
          <button
            type="button"
            onClick={closeBook}
            aria-label={storyData?.language === "en" ? "Close book" : "책 덮기"}
            className="short:hidden fixed right-2 top-[calc(env(safe-area-inset-top,0px)+8px)] z-30 grid h-9 w-9 place-items-center rounded-full bg-black/45 text-white shadow-md backdrop-blur-sm transition-colors hover:bg-black/60"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </>
      )}
      <header
        className={cn(
          "bg-card/90 backdrop-blur-xl border-b border-border/50 sticky top-0 z-10 short:absolute short:inset-x-0 short:bg-transparent short:backdrop-blur-none short:border-0 short:z-20 short:pointer-events-none",
          isMobile && controlsHidden && "hidden",
        )}
      >
        <div className="max-w-4xl mx-auto px-4 h-14 short:h-10 flex items-center justify-between">
          {/* 🔴 `touch-target`(=min 44px)은 옆의 소리 버튼에만 붙어 있었다 — 같은 줄 세 버튼이
              36 / 44 / 36으로 섞여 있었다는 뜻이다(mobile-flow 감사 MOB-P1-007 실측).
              바가 `h-14`(56px)라 44는 그대로 들어가고, 아이콘 크기(w-4)는 안 건드린다. */}
          {/* ## 🔴 [2026-10-07 편집장 안 B] **출구가 히스토리에서 «내 책장»으로 바뀌었다**
              종전은 `navigate(-1)` + `ArrowLeft`였다. 그게 **목적지가 아니라 브라우저 히스토리**라
              들어온 길에 따라 도착지가 갈렸다 — 책장에서 열었으면 맞고, **결제 직후 복귀면 결제
              페이지로**, **링크·북마크로 직접 열었으면 갈 데가 없었다**(히스토리가 없다).
              이 화면에서 「내 책장」이 나오던 자리는 **완독 블록**(끝까지 넘겨야 나온다)과
              **오류 블록**(로드 실패) 둘뿐이라, 읽다 말고 나가려는 사람에게는 길이 없었다.
              🔴 **버튼 수·치수는 하나도 안 바뀐다**(h-9 w-9 · rounded-xl · touch-target) —
                 아이콘과 가는 곳만 바뀐다. 안 A(화살표 옆에 책장을 하나 더)는 **나가는 문이
                 둘**이 되고 제목 폭이 42px 줄어 물렸다.
              ⚠️ **대가**: 챗에서 막 만든 책을 보다 나가면 챗이 아니라 책장으로 간다.
                 그 사람에게도 **기기의 뒤로가기**는 그대로 있고, 완독 블록의 「다음 모험」
                 동선도 살아 있다 — 편집장이 그 대가를 알고 고른 안이다.
              🔴 **색이 튄다**(편집장 「색이 틔게 해줘」) — 오른쪽 두 아이콘은 `text-foreground`
                 인데 이 버튼만 **피치 면 + 코코아 잉크**다. 이 쌍은 이 리포가 이미 승인해 둔
                 조합이고(랜딩 히어로 칩·상단바 샘플 알약과 같은 값) 새 색을 만들지 않는다.
                 🚫 **코랄 잉크(`--primary-ink`)를 피치 면 위에 올리지 말 것** — 계산값 **4.79:1**로
                    AA 하한(4.5) 바로 위라 알파를 한 칸만 올려도 미달이다. 코코아(`--hero-ink`)는
                    **12.67:1**이다. 같은 취지의 선례 = `HomePage.tsx`의 «짝 잉크» 주석.

              ## 🔴 **대비는 모드마다 다시 계산한다 — 위 12.67은 «평상시»의 수다** [검수 FAIL 교훈]
              처음엔 `short:bg-card/70`을 지우고 「피치 면이 이미 있으니 받침이 필요 없다」고 적었다.
              **틀렸다.** `short:`(가로 폰)에서는 이 헤더가 `short:bg-transparent` + `absolute`로
              **책 그림 위에 투명하게 뜬다**(위 헤더 주석) — 뒤가 카드가 아니라 **임의의 삽화**다.
              그 조건에서 `bg-peach/20`은 받침이 아니다. 계산(검수 뒤 실측):

                  배경          형제(card/70+foreground)   peach/20+hero-ink
                  흰 그림              12.46:1                 12.67:1
                  **검은 그림**          **5.91:1**            **1.07:1**  ← 사실상 안 보인다

              이 제품엔 밤·동굴·암전 장면이 실제로 있다. 그래서 `short:`에서 **받침을 되살린다** —
              다만 `bg-card/70`으로 되돌리면 그 모드에서만 피치가 사라지므로(「색이 튀게」가 죽는다)
              **`short:bg-peach/85`**로 올린다: 검은 그림 위 **5.10:1**로 형제(5.91)와 사실상 같고,
              WCAG 1.4.11 비텍스트 하한 3:1을 넉넉히 넘는다. (/70은 3.58로 턱걸이라 안 쓴다.)
              🔴 **알파를 내리려면 검은 배경 기준으로 다시 계산할 것.** 흰 배경 수치만 보면
                 /20에서도 12.67이라 «통과»로 읽힌다 — 그 착각이 이 FAIL의 정체다. */}
          <Button
            variant="ghost"
            size="sm"
            aria-label="내 책장으로"
            onClick={() => navigate("/my-library")}
            /* [2026-10-09 편집장 «데스크탑에선 책장 버튼에 "책장"이라고 쓰자»] 폰은 아이콘만(자리 아낌), sm+는 아이콘+글자.
               밤 틀에서 종전 `bg-peach/20 + text-hero-ink`(진한 남색 글자)는 남색 위에서 회색 덩어리로 읽혀 금빛 유리로 바꿨다. */
            className="h-9 w-9 sm:w-auto sm:gap-1.5 sm:px-3 p-0 rounded-xl touch-target bg-primary/15 text-primary ring-1 ring-inset ring-primary/30 hover:bg-primary/25 hover:text-primary short:pointer-events-auto short:bg-peach/85 short:text-hero-ink short:backdrop-blur-sm"
          >
            <BookOpen className="w-4 h-4" aria-hidden />
            <span className="hidden sm:inline text-sm font-semibold">{bookLang === "en" ? "Bookshelf" : "책장"}</span>
          </Button>
          <h1 className="font-jua text-lg font-normal text-foreground short:hidden">{storyTitle}</h1>
          <div className="flex items-center gap-1.5">
            {/* 소리 끄기 — 배경음악·넘김음·차임을 한 번에. 챗 헤더와 **같은 키**(useSfx)라
                한쪽에서 끄면 양쪽이 꺼진다.
                🔴 위치가 하단 읽기 컨트롤이 아니라 **헤더**인 이유(브라우저 실측 2026-08-01):
                하단 바는 390px에서 이미 6개(이전·페르소나·반복·읽어줄게·다음·크게보기)로 꽉 차
                7번째를 넣자 "읽어줄게" 라벨이 잘렸다. 헤더는 여백이 있고, 아이가 읽는 중에
                실수로 누를 위치도 아니다(끄는 건 대개 부모의 판단이다). */}
            {/* [2026-08-04 결정 1-A] 챗 헤더와 **같은 아이콘·같은 색 상태**로 맞춘다.
                전에는 이 버튼이 스피커(Volume2)였는데, 챗에서 스피커는 **읽어주기(TTS)**를
                뜻한다 — 같은 그림이 두 화면에서 다른 것을 켜고 껐다. 이건 배경음이므로
                챗의 배경음 버튼과 같은 음표(Music)를 쓴다.
                색도 챗 규칙 그대로: 켜짐 = 코랄 글씨 + 옅은 코랄 배경 / 꺼짐 = 회색 40%.
                (전에는 상태별 색이 아예 없어 켜졌는지 꺼졌는지 색으로 알 수 없었다.)
                aria-pressed도 챗과 같은 의미로 뒤집는다 — "눌림 = 소리 켜짐". */}
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                "h-9 w-9 p-0 rounded-xl touch-target short:pointer-events-auto short:bg-card/70 short:backdrop-blur-sm",
                // 🔴 hover 색을 상태 색으로 고정 — 터치 기기는 탭한 요소가 :hover에 붙잡혀
                //   켜져 있는 버튼이 회색으로 보인다(챗 헤더 버튼과 같은 수정·같은 근거).
                sfx.muted
                  ? "text-muted-foreground opacity-75 ring-1 ring-inset ring-border hover:text-muted-foreground hover:bg-muted/50"
                  : "text-primary bg-primary/15 ring-1 ring-inset ring-primary/30 hover:text-primary hover:bg-primary/20",
              )}
              onClick={sfx.toggleMuted}
              aria-pressed={!sfx.muted}
              aria-label={sfx.muted ? "소리 켜기 (배경음악·효과음)" : "소리 끄기 (배경음악·효과음)"}
            >
              <Music className="w-4 h-4" aria-hidden />
            </Button>
            <Button variant="ghost" size="sm" aria-label="제목 수정" className="h-9 w-9 p-0 rounded-xl touch-target short:pointer-events-auto short:bg-card/70 short:backdrop-blur-sm" onClick={() => setIsEditDialogOpen(true)}>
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
        {/* 크게 보기에서 위아래 여백을 `py-1`(4+4=8px)로 조인다 — 치수 계산에 넘기는
            `IMMERSIVE_PADDING_PX`와 **같은 값이어야 한다**(그쪽 주석).
            `sm:py-1`을 같이 쓰는 이유: 세로 폰 판정(폭 768 미만)에는 640~767 구간이 들어오는데
            `sm:py-10`이 살아 있으면 그 폭에서만 여백이 80px로 튄다. */}
        <div
          className={cn(
            "relative px-[2.5vw] sm:px-4",
            isMobile && controlsHidden ? "py-1 sm:py-1" : "py-3 sm:py-10 short:py-2",
          )}
        >
          <div className="flex flex-col items-center w-full">
            {/* [2026-08-04 재설계] 여기 있던 **삽화 완성 리본이 사라졌다**. 진행 표시는 이제
                책 아래 `PageStrip`의 칸이 맡는다 — 아직 안 그려진 쪽은 빈 칸이고, 구워지는
                대로 그림이 들어찬다. 별도 진행 바가 말하던 걸 칸이 그 자리에서 말한다.
                (책 위·아래로 갈라 두 바를 떼어놓던 결정 2-B도 함께 폐기 — 갈라야 할 물건이
                애초에 하나로 합쳐졌다.) */}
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
              /* [2026-10-08] 폰에서 책이 덮인(크게 보기 아님) 상태면 **책을 탭하면 다시 크게 펼친다** —
                 샘플 책 표지를 누르면 열리는 것과 같은 동작. 캡처 단계에서 받아 넘김 클릭과 겹치지 않게 한다. */
              onClickCapture={isMobile && !controlsHidden && storyPages.length > 0 ? (e) => {
                /* 책 안의 진짜 버튼(결제 안내·다시 시도·뒤장 활동·숨은 밀리 등)은 그대로 둔다 — 빈 종이·그림을 탭할 때만 편다(reviewer 지적). */
                if ((e.target as HTMLElement).closest("button, a, input, textarea, select, [role='button']")) return;
                e.preventDefault(); e.stopPropagation(); openBook();
              } : undefined}
              /* [2026-10-09] 폰은 라이브러리 스와이프가 꺼져 있고(useMouseEvents=false) 리프가 touchstart를 막는다 →
                 capture에서 받아 넘긴다. 다음은 `handleGoToNext`(결제 게이트 포함) — 화살표와 같은 길이다. */
              onTouchStartCapture={mobileSpread ? (e) => { const t = e.touches[0]; swipeStart.current = { x: t.clientX, y: t.clientY }; } : undefined}
              onTouchEndCapture={mobileSpread ? (e) => {
                const s0 = swipeStart.current; swipeStart.current = null;
                const t = e.changedTouches[0];
                if (!s0 || !t) return;
                const dx = t.clientX - s0.x, dy = t.clientY - s0.y;
                if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.5) { if (dx < 0) handleGoToNext(); else goToPrev(); }
              } : undefined}
              className={cn("relative mx-auto", storyPages.length > 0 && "animate-book-landing", isMobile && !controlsHidden && storyPages.length > 0 && "cursor-pointer")}
              style={{
                width: mobileSpread ? bookWidth + 8 : bookWidth * 2 + 8,
                maxWidth: "95vw",
              }}
            >
              {/* [감사 P0-1] 해금 축하 — 책 위에 컨페티. 오펀이던 BookCelebration의 소비처.
                  pointer-events-none이라 축하 중에도 책장을 넘길 수 있다(대기 강제 없음). */}
              <BookCelebration active={unlockCelebration} />
              {/* 하드커버 보드
                  🔴 덮기가 시작되면 이 보드와 아래 플립북은 **투명해진다** — `BookClosing`이 같은 그림을
                     그 위에 그려 접기 때문이다. 둘 다 보이면 접히는 장 뒤로 원본이 비쳐 두 겹으로 보인다.
                     지우지 않고 투명만 시키는 이유: 언마운트하면 react-pageflip이 리프를 다시 만들고
                     읽던 위치(`startPage`)가 흔들린다. 넓은 화면 전용이라 폰에선 그대로 보인다. */}
              {/* [2026-10-09 편집장 «모바일 책 화면을 데모와 같은 모양으로»] 폰은 액자(보드·금테)를 두지 않는다 — 데모처럼 그림이 폭을 채운다. */}
              {storyPages.length > 0 && !isMobile && (
                <>
                  <div
                    className={cn(
                      `absolute -inset-x-4 -top-3.5 -bottom-5 rounded-2xl
                      bg-gradient-to-br from-primary/25 to-peach/30
                      shadow-[0_20px_40px_hsl(var(--primary)/.15),inset_0_1px_0_hsl(0_0%_100%/.35)]`,
                      closingPhase !== "open" && "md:opacity-0",
                    )}
                    aria-hidden
                  />
                  <div
                    className={cn(
                      "absolute -inset-x-2 -top-1.5 -bottom-2.5 rounded-xl border-[1.5px] border-gold/40",
                      closingPhase !== "open" && "md:opacity-0",
                    )}
                    aria-hidden
                  />
                </>
              )}
              {/* 덮기 연출 — 마지막 펼침에서만 산다. 폰은 애초에 한 장씩이라 접을 것이 없다(그쪽 헤더 주석). */}
              <BookClosing
                active={atBookEnd || closeArmed}
                title={storyTitle}
                author={authorName}
                coverImageUrl={coverImageUrl}
                onPhaseChange={setClosingPhase}
              />
              <div
                className={cn(
                  "relative rounded-xl drop-shadow-[0_16px_32px_hsl(var(--primary)/.12)] drop-shadow-[0_6px_12px_hsl(220_15%_20%/.06)]",
                  // 즉시 끄면 톡 하고 사라진다 — 접힘 앞머리에 묻히도록 짧게 페이드
                  "transition-opacity duration-200",
                  closingPhase !== "open" && "md:opacity-0",
                )}
              >
              {/* [S20 · 감사 P2 "/preview/:id 재열람 빈 화면"] 책장에서 다시 열 때 DB 조회
                  동안 헤더+배경만 남아 "내 책이 사라졌다"로 읽혔다. 조회가 끝나기 전
                  (!dbBookLoaded)이고 아직 페이지가 없으면 책 모양 자리표시를 보여준다 —
                  생성 대기(FairyWaiting)와 달리 여긴 **이미 있는 책을 가져오는 중**이라
                  문구도 "불러오는 중"이다. 조회가 끝나면 이 블록은 자연 소멸. */}
              {!dbBookLoaded && storyPages.length === 0 && (
                <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-border/60 bg-card/80 px-6 py-16" data-preview-loading>
                  {dbLoadError ? (
                    <>
                      <BookOpen className="h-10 w-10 text-muted-foreground" aria-hidden />
                      <p className="text-sm text-muted-foreground">동화책을 불러오지 못했어요.</p>
                      <Button size="sm" variant="outline" onClick={() => window.location.reload()}>
                        <RefreshCw className="w-3.5 h-3.5 mr-1.5" aria-hidden />
                        다시 시도
                      </Button>
                    </>
                  ) : (
                    <>
                      <div className="h-32 w-24 rounded-lg bg-muted/50 animate-pulse" aria-hidden />
                      <p className="text-sm text-muted-foreground">{shell.opening}</p>
                    </>
                  )}
                </div>
              )}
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
                     startPage로 읽던 위치를 이어준다.

                     ⚠️ 부록(2026-08-04)도 같은 축이다. storyData는 마운트보다 늦게 로드되므로
                     hasAppendix가 false→true로 바뀌며 자식이 44→54개로 **늘어난다**. key에
                     안 넣으면 위 회전 크래시와 똑같은 insertBefore NotFoundError가 난다
                     (브라우저 실측으로 재현했다 — 테스트는 못 잡는 종류). */
                  /* 무엇이 remount를 부르는지는 `flipRemountKey` 한 곳에 모았다(그 주석 참조) —
                     `startPage`가 같은 값을 봐야 "다시 세울 때마다 읽던 자리로"가 어긋나지 않는다. */
                  key={flipRemountKey}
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
                  flippingTime={FLIPPING_TIME_MS}
                  /* 🔴 판형과 같은 축 — `isMobile`이면 태블릿에서 단면 두 장이 나란히 서서
                        «펼침도 단면도 아닌» 화면이 된다(실측). */
                  usePortrait={mobileSpread}
                  startZIndex={0}
                  autoSize={false}
                  maxShadowOpacity={0.45}
                  useMouseEvents={!mobileSpread}
                  swipeDistance={28}
                  clickEventForward={true}
                  /* 🔴 **false**(2026-08-05) — 모서리 접힘은 이제 **거짓말**이다.
                     리프가 눌림을 격리하면서(`useFlipIsolation`) 코너를 눌러도 안 넘어가는데,
                     이 연출은 `mousemove`(window)로 살아 있어 계속 접힌다. 브라우저 실측:
                     격리 후에도 접힘 발생 — "잡아서 넘겨"라고 말해 놓고 안 넘어가는
                     어포던스가 남는다. 넘김은 하단 화살표·읽기 위치 바 하나로 말한다. */
                  showPageCorners={false}
                  /* false여야 이전 버튼(flipPrev)·표지 넘김이 애니메이션한다. true면 세로모드에서
                     flipPrev의 좌측 코너가 isPointOnCorners를 통과 못 해 무반응(→ 예전엔 이전이 즉시 점프였음).
                     모바일은 useMouseEvents=false라 탭/스와이프 핸들러 자체가 없어 탭 오작동 위험은 없다. */
                  disableFlipByClick={false}
                >
                  {/* ⚠️ react-pageflip은 자식을 Children.map→cloneElement 하므로 falsy 자식({cond && …})이
                      cloneElement(null)로 크래시한다. 조건부는 반드시 배열 스프레드(...[])로 — bare false 금지. */}
                  {[
                    /* 데스크톱 전용 앞 엔드페이퍼 — 표지가 hard 낱장이 안 되게 짝 맞춤(showCover 주석 참조) */
                    ...(mobileSpread ? [] : [<LetterPage key="lead-letter" theme={storyData?.theme} authorName={authorName} language={bookLang} />]),

                    /* Cover */
                    /* 🔴 표지도 **그림이 오는 중이면** 쪽과 같은 대기 화면을 쓴다(편집장 2026-10-07 —
                       「표지책도 빈 모양으로 두지 말고 … 생성중인 화면 있지, 원 circle 그거 넣자」).
                       신호를 새로 만들지 않는다: 표지는 `COVER_SOURCE_PAGE`쪽 그림을 물려받으므로
                       **그 쪽이 생성 중인가**가 곧 「표지가 오는 중인가」다. 그 플래그는 성공·실패
                       양쪽에서 꺼지므로(`fetchPageImage`의 finally 계열), 생성이 실패하면 로더가
                       멈추고 종전 글자 표지로 내려앉는다 — 영원히 도는 화면이 안 된다.
                       (공유 뷰어·샘플북은 이 prop을 안 넘기므로 종전 그대로 — 회귀 0.) */
                    <CoverPage
                language={bookLang} key="cover" title={storyTitle} author={authorName} coverImageUrl={coverImageUrl}
                artFit={mobileSpread ? "square" : "cover"}
                isGeneratingCover={coverIsGenerating} pieces={theaterPieces} theme={theaterTheme} />,

                    /* [2026-10-09] 폰은 표지 **다음** 장이 편지다(데스크탑은 표지 왼쪽). 리프 수는 `MOBILE_LEAD_LEAVES`가 센다. */
                    ...(mobileSpread ? [<LetterPage key="lead-letter-m" theme={storyData?.theme} authorName={authorName} language={bookLang} />] : []),

                    /* Story Pages — 데스크톱: 그림+글 펼침 / 모바일: spread 한 장 */
                    ...(mobileSpread
                      ? displayPages.map((page) => (
                          <SpreadPage
                            pageTotal={pageTotalProp}
                            language={bookLang}
                            tablet={tabletSingle}
                            key={`spread-${page.number}`}
                            page={page}
                            isImageLocked={page.number > FREE_PREVIEW_PAGES && !hasPaidDigital}
                            /* [2026-07-08 결말노출 수정] 텍스트 잠금은 플래그 무관 상시 — 무료범위 밖·미결제면 잠금 */
                            isTextLocked={isTextLocked(page.number, FREE_PREVIEW_PAGES, hasPaidDigital)}
                            isReadAloudHighlight={readAloudPlaying && readAloudPageNumber === page.number}
                            justArrived={justArrivedPages.has(page.number)}
                            pieces={theaterPieces}
                            theme={theaterTheme}
                            authorName={authorName}
                            storyTitle={storyTitle}
                            portraitUrl={paywallPortraitUrl}
                            characterName={characterName}
                            freeShots={freeShots}
                            onPayClick={() => openPayModal()}
                            onSaveFree={canSaveFree ? saveToLibraryFree : undefined}
                            freeFace={lockedFreeFace}
                            onRetry={page.imagePrompt ? () => retryPageImage(page.number, page.imagePrompt) : undefined}
                            milliSpot={milli.spotFor(page.number)}
                            milliFound={milli.isFound(page.number)}
                            onMilliFound={() => milli.markFound(page.number)}
                          />
                        ))
                      : displayPages.flatMap((page) => [
                          <ImagePage
                            language={bookLang}
                            key={`img-${page.number}`}
                            page={page}
                            isLocked={page.number > FREE_PREVIEW_PAGES && !hasPaidDigital}
                            portraitUrl={paywallPortraitUrl}
                            characterName={characterName}
                            justArrived={justArrivedPages.has(page.number)}
                            pieces={theaterPieces}
                            theme={theaterTheme}
                            onRetry={page.imagePrompt ? () => retryPageImage(page.number, page.imagePrompt) : undefined}
                            milliSpot={milli.spotFor(page.number)}
                            milliFound={milli.isFound(page.number)}
                            onMilliFound={() => milli.markFound(page.number)}
                          />,
                          <TextPage
                            pageTotal={pageTotalProp}
                            key={`txt-${page.number}`}
                            page={page}
                            /* [2026-07-08 결말노출 수정] 텍스트 잠금은 플래그 무관 상시 — 무료범위 밖·미결제면 잠금 */
                            isLocked={isTextLocked(page.number, FREE_PREVIEW_PAGES, hasPaidDigital)}
                            isReadAloudHighlight={readAloudPlaying && readAloudPageNumber === page.number}
                            authorName={authorName}
                            storyTitle={storyTitle}
                            freeShots={freeShots}
                            onPayClick={() => openPayModal()}
                            onSaveFree={canSaveFree ? saveToLibraryFree : undefined}
                            freeFace={lockedFreeFace}
                            /* 🔴 조판이 이 값에 비례한다(`bookTypeScale.ts`) — 안 넘기면 리프가 작아질 때
                                  글이 상자를 넘어 스크롤이 생긴다(리프 508에서 2.71% 실측). */
                            leafPx={bookWidth}
                            language={bookLang}
                          />,
                        ])),

                    /* 속마음 질문 2문항 — **뒤장의 맨 앞**, 본문 바로 뒤다(스펙 §13.1 · 편집장
                       2026-10-01 「속마음 질문이 먼저 오고 그다음 단어」). 책은 대화로 시작해
                       놀이로 끝난다 — 읽고 난 여운이 가장 뜨거울 때 질문이 온다.
                       `talkBook`이 null이면(플래그 OFF · 영어 책 · 권 판정 실패 · 본문 미완)
                       빈 배열이라 바로 아래 낱말놀이 4슬롯이 종전 그대로 뒤장 전부가 된다.
                       ⚠️ react-pageflip 자식에 falsy 금지 → 부록과 **같은 스프레드 꼴**로 끼운다.
                       ⚠️ **이 블록이 부록보다 위에 있는 것 자체가 순서다.** 두 블록을 맞바꾸면
                          쪽 번호(`wordplayEntryPage`·`buildStrip`)와 리프 순서가 어긋나 아이가
                          누른 칸이 아닌 쪽으로 간다 — `backMatterLeafCount.test.tsx`의 순서
                          가드가 이 파일의 소스를 읽어 그것을 막는다. */
                    ...(hasAppendix && talkBook
                      ? buildTalkLeaves({
                          book: talkBook,
                          lang: bookLang,
                          /* 밀리가 부르는 이름은 **주인공**이다(아이 이름이 아니다 — ADR-0027).
                             저작 토큰 `{주인공}`을 `fillHero`가 이 값으로 채운다. */
                          heroName: characterName,
                          mobileSpread,
                          /* 여백 분기의 축은 부록과 **같은 것** — 뷰포트가 아니라 리프의 짧은 변. */
                          pageSide: leafShortSide(bookWidth, bookHeight),
                          pages: displayPages,
                          /* 슬롯 1 보상과 같은 스코프 — childName이 있어야 이름이 실린 문장이
                             전역이 아니라 이 스토리 폴더로 떨어진다(보안 P0-4). */
                          tts: { storyId: sessionStorage.getItem("dbStoryId"), childName: authorName },
                          /* 상단 왼쪽 진행 기호의 분자·분모 — 뒤장은 한 여정이고 속마음 질문이 그
                             **1·2**다(§13.1). 앞에 선 뒤장 장수가 0이므로 `backOffset`도 0 —
                             숫자가 아니라 «앞에 아무것도 없다»는 구조다. 스트립 칸의 `slot`도
                             같은 1·2를 말한다(`pageStrip.ts`). 기호 자체는 낱말놀이와 **같은
                             부품**이다(§13.3 · `BackMatterMark`). */
                          backOffset: 0,
                          backTotal: backPageCount,
                        })
                      : []),

                    /* 낱말놀이 — 속마음 질문 **뒤**, 뒤표지 앞. 낱말이 없으면 빈 배열이라 안 끼워진다.
                       (「속마음 질문 2 + 낱말놀이 2」가 켜지면 위가 2장, 여기가 2장 — 합은 그대로 4.)
                       ⚠️ react-pageflip 자식에 falsy 금지 → 반드시 스프레드로. */
                    ...(hasAppendix && !talkOnlyBack
                      ? buildAppendixLeaves({
                          wordSet: appendixWords!,
                          wordLanguage: appendixLang,
                          authorName,
                          mobileSpread,
                          /* 여백 분기의 축 — 뷰포트가 아니라 **리프의 짧은 변**.
                             🔴 종전 `bookHeight`는 데스크탑(정사각)에서만 맞고 세로 폰(371×640)에서
                                640을 넘겨 폰이 데스크탑 여백을 탔다. 근거·실측 = `leafShortSide` 주석. */
                          pageSide: leafShortSide(bookWidth, bookHeight),
                          hasPaid: hasPaidDigital,
                          onPayClick: openPayModal,
                          storyPages: displayPages,
                          // 부모가 "N쪽 보기"를 누르면 그 쪽으로 — §1.2의 반복 읽기가 여기서 난다.
                          onGoToPage: handleBarJump,
                          /* 레일·「N쪽 보기」가 슬롯 → 쪽으로 환산할 기준 = **낱말놀이 1장의 쪽**.
                             🔴 읽기 위치 바에 넘기는 값(`appendixEntry` = 뒤장 첫 쪽)과 **다르다**
                                (스펙 §13.1 — 속마음 질문이 앞에 서면서 둘이 갈렸다). 뒤장 첫 쪽을
                                그대로 주면 레일의 「2번」이 속마음 질문 2장으로 데려간다. 두 값의
                                구분은 `wordplayEntryPage` 선언 주석에 적어 뒀다. */
                          appendixEntry: wordplayEntryPage,
                          // 잠금 카드 문구가 "책이랑 같이"를 수량으로 말한다 — 부록만 파는 것처럼 안 읽히게.
                          lockedPageCount,
                          /* 슬롯 1 보상(책 문장 낭독)의 TTS 스코프 — childName이 있어야 이름 문장이
                             전역 q9/가 아니라 이 스토리 폴더로 간다(P0-4 · appendixPages 주석). */
                          tts: { storyId: sessionStorage.getItem("dbStoryId"), childName: authorName },
                          /* 몇 장을 세우나 — 토론이 붙으면 앞 2장으로 접힌다. 인자를 안 주면
                             종전 4장(기본값)이라 플래그 OFF 경로는 한 글자도 안 바뀐다. */
                          slotCount: appendixSlotCount,
                          /* 쪽 마크를 **뒤장 통산**으로 민다(§13.3 — 하나의 시스템). 속마음 질문
                             `talkCount`장이 앞에 서므로 낱말놀이는 3/4·4/4를 말하고, 읽기 위치
                             바의 칸 배지(`buildStrip`도 `talkCount + s`로 센다)와 같은 숫자·같은
                             조각색이 된다.
                             🔴 플래그 OFF·영어 책은 `talkCount`가 0이고 `appendixSlotCount`가 4라
                                `backOffset: 0` · `backTotal: 4` — 종전 렌더와 byte-identical이다
                                (`appendixMarkParity.test.tsx`가 그 자[尺]). */
                          backOffset: talkCount,
                          backTotal: appendixSlotCount + talkCount,
                        })
                      : []),

                    /* 🔴 뒤 엔드페이퍼가 **뒤표지 앞**에 온다 [편집장 2026-08-14 "오른쪽을 없애고
                       왼쪽으로만 공간 두던가"]. 종전엔 뒤표지 뒤에 있어서 마지막 펼침이
                       "뒤표지(왼쪽) + 흰 페이지(오른쪽)" = **활짝 펼쳐진 책**으로 끝났다. 다 읽고
                       덮는 자리인데 화면은 열려 있었다. 순서를 바꾸면 마지막 펼침이
                       "빈 종이(왼쪽) + 뒤표지(오른쪽)"가 되어 오른쪽으로 덮이는 모양이 된다.
                       ⚠️ 리프를 **빼지 않고 자리만 바꾼다** — 짝수 유지가 목적인 엔드페이퍼라
                       제거하면 뒤표지가 hard 낱장이 된다(BlankPage 주석). 개수는 그대로다. */
                    ...(mobileSpread ? [] : [<BlankPage key="trail-blank" />]),

                    /* 뒤표지의 책 모형 안에 표지 그림이 들어간다(Q10 "책 탄생"과 같은 물건) —
                       표지와 **같은 소스**를 넘긴다. 없으면 모형은 유지되고 안쪽만 글리프로 대체된다. */
                    <BackCover
                language={bookLang}
                      key="backcover"
                      title={storyTitle}
                      author={authorName}
                      coverImageUrl={coverImageUrl}
                    />,
                  ]}
                </HTMLFlipBook>
              )}
              </div>
            </div>

            {/* 모바일 "새 이야기 만들기" CTA 제거(2026-07-18 사용자 결정) — 세로·가로 모두 불필요.
                읽는 화면을 깨끗하게 두고, 새 이야기는 홈/책장에서 시작한다. */}

            {/* 읽기 몰입(크게 보기) — 하단 바를 숨기는 대신, 책 위에 떠 있는 반투명 미니 컨트롤을 남긴다.
                이전/다음(넘김) + 작게보기(복귀). 작은 크기라 책을 거의 안 가린다. 모바일·가로(short) 공통. */}
            {/* [2026-10-09 편집장 «모바일은 데모(샘플 동화책) 형식과 같게»] 세로 폰 기본 조작줄 = 데모와 같은 한 줄
                ‹ ▶ 목소리▾ 속마음 질문 › (52px · 같은 간격). 가로 폰(short)은 아래 종전 알약을 쓴다.
                🔴 ▶는 하단 바의 `ReadAloudPlayer` **하나**를 원격으로 누른다(인스턴스 둘 = 목소리 겹침, 아래 알약 주석).
                「속마음 질문」: 결제 전엔 잠금 쪽(무료 다음 쪽 — D안 잠금 화면)으로, 결제 후엔 뒤장 첫 쪽(속마음 질문 1)으로. */}
            {storyPages.length > 0 && controlsHidden && (
              <div className="flex md:hidden short:hidden fixed bottom-0 inset-x-0 z-30 items-center justify-between gap-1.5 px-3 pt-2 pb-[max(env(safe-area-inset-bottom),12px)] bg-[hsl(var(--background))]">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={goToPrev}
                  disabled={currentPage === 0}
                  aria-label={bookLang === "en" ? "Previous page" : "이전 페이지"}
                  className="h-[52px] w-[52px] shrink-0 rounded-full bg-card shadow-md touch-target-lg"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden />
                </Button>
                <button
                  type="button"
                  onClick={() => readAloudRef.current?.toggle()}
                  disabled={inAppendix}
                  aria-label={readAloudPlaying ? shell.pause : shell.readAloud}
                  className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-[0_6px_16px_hsl(var(--primary)/.4)] active:scale-95 transition disabled:opacity-40 touch-target-lg"
                >
                  {readAloudPlaying ? <Pause className="h-5 w-5" aria-hidden /> : <Play className="h-5 w-5" aria-hidden />}
                </button>
                <PersonaPicker
                  language={bookLang}
                  selected={persona}
                  onSelect={setPersona}
                  locked={!hasPaidDigital && readStoryPage > FREE_PREVIEW_PAGES}
                />
                {isBookTalkEnabled() && (!hasPaidDigital || talkCount > 0) && (
                  <button
                    type="button"
                    onClick={() => handleBarJump(hasPaidDigital ? appendixEntryPage(STORYBOOK_PAGE_COUNT) : FREE_PREVIEW_PAGES + 1)}
                    className="flex h-[52px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-primary/50 bg-card px-2.5 min-[380px]:px-3 text-sm font-bold text-primary shadow-sm [&>svg]:hidden min-[380px]:[&>svg]:block"
                  >
                    <MessageCircleHeart aria-hidden className="h-4 w-4" />
                    {bookLang === "en" ? TALK_LABEL_EN : TALK_LABEL}
                  </button>
                )}
                {!bookClosed && (
                  <Button
                    size="icon"
                    onClick={handleGoToNext}
                    disabled={currentPage >= totalBookPages - 1}
                    aria-label={bookLang === "en" ? "Next page" : "다음 페이지"}
                    className="relative h-[52px] w-[52px] shrink-0 rounded-full bg-primary text-primary-foreground shadow-[0_6px_16px_hsl(var(--primary)/.5)] touch-target-lg"
                  >
                    <ChevronRight className="h-5 w-5" aria-hidden />
                    {showLockOnNext && <Lock className="absolute -top-0.5 -right-0.5 h-3 w-3 text-primary-foreground" aria-hidden />}
                  </Button>
                )}
              </div>
            )}

            {storyPages.length > 0 && controlsHidden && (
              <div className="hidden short:flex fixed bottom-3 left-1/2 -translate-x-1/2 z-30 items-center gap-1.5 rounded-full bg-card/80 backdrop-blur-md border border-border/50 shadow-lg px-2 py-1.5">
                <button
                  type="button"
                  onClick={goToPrev}
                  disabled={currentPage === 0}
                  aria-label="이전 페이지"
                  className="grid place-items-center h-9 w-9 rounded-full text-foreground disabled:opacity-30 active:scale-95 transition touch-target"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden />
                </button>
                {/* 🔴 낭독이 알약 안에 있어야 한다 [2026-09-03]. 이 알약이 폰의 **기본 상태**가
                       되면서(D5 ④), 여기 없으면 아이가 「읽어줄게」에 닿으려면 «작게 보기»를
                       먼저 눌러야 한다 — 유료 가치의 핵심 기능을 한 탭 뒤로 미루는 것이다.

                    🔴 **그런데 여기에 `ReadAloudPlayer`를 하나 더 두면 안 된다**
                       (2026-09-03 reviewer [심각] — 초판이 그랬다). 인스턴스마다 `<audio>`와
                       재생 state가 따로라, 하단 바에서 재생 중에 크게 보기로 넘어오면(하단 바는
                       CSS `hidden`일 뿐 계속 재생) 이 알약은 «▶»를 보여주고, 누르면 **두 목소리가
                       겹친다.** ⇒ 인스턴스는 하단 바의 것 **하나**이고 이 버튼은 그걸 원격으로 누른다.
                       재생 표시도 그 하나에서 온 `readAloudPlaying`을 그대로 쓴다. */}
                <button
                  type="button"
                  onClick={() => readAloudRef.current?.toggle()}
                  disabled={inAppendix}
                  aria-label={readAloudPlaying ? shell.pause : shell.readAloud}
                  className="grid place-items-center h-9 w-9 rounded-full bg-primary/90 text-primary-foreground active:scale-95 transition disabled:opacity-40 touch-target"
                >
                  {readAloudPlaying
                    ? <Pause className="w-4 h-4" aria-hidden />
                    : <Play className="w-4 h-4" aria-hidden />}
                </button>
                {/* [2026-10-08] 「작게 보기(⤡)」는 걷었다 — 같은 일을 맨 위 X(`closeBook`)가 한다. 출구가 둘이면
                    둘 다 뜻이 흐려진다(⤡로는 «여기 리뷰·다음 모험이 있다»가 안 읽혔다). 가로 폰(short)은 위 바가
                    없으므로 거기서만 남긴다. */}
                <button
                  type="button"
                  onClick={() => setControlsHidden(false)}
                  aria-label="읽기 도구 보기 (작게 보기)"
                  className="hidden short:grid place-items-center h-9 w-9 rounded-full bg-card border border-border/50 text-foreground active:scale-95 transition touch-target"
                >
                  <Minimize2 className="w-4 h-4" aria-hidden />
                </button>
                {/* 덮인 뒤에는 '다음'만 사라진다 — 나머지 도구는 그대로 [편집장 2026-08-15]. 아래 같은 규칙. */}
                {!bookClosed && (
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
                )}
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
                    {/* [2026-08-04 재설계] 바 셋(삽화 진행 · 읽기 위치 · 부록 위치)과
                        `무료 N장 · 🔒 M장 더` 안내줄이 **이 한 줄로 합쳐졌다.**
                        칸 하나 = 쪽 하나라 목적지가 그림이고, 그래서 설명이 필요 없다 —
                        아이는 "7쪽"이 아니라 "공룡 나오는 데"로 기억한다.
                        `-my-1`은 칸의 py-1이 고정 바에서 세로를 더 먹는 것을 상쇄한다. */}
                    {pageNavOpen && (
                    <div id="page-nav-mobile">
                    <PageStrip
                      currentPage={readStoryPage}
                      storyPageCount={STORYBOOK_PAGE_COUNT}
                      freePreviewPages={FREE_PREVIEW_PAGES}
                      hasPaid={hasPaidDigital}
                      pages={displayPages}
                      coverImageUrl={coverImageUrl}
                      /* 🔴 뒤장 칸 수는 **리프 조립과 같은 값**이어야 한다 — 토론이 붙으면
                         속마음 질문 2 + 낱말놀이 2다(§13.1). 한쪽만 고치면 스트립 칸과 실제 쪽이
                         어긋나 아이가 누른 칸이 아닌 데로 간다. 합은 여전히 APPENDIX_PAGE_COUNT.
                         ⚠️ 순서는 `buildStrip`이 안다 — 여기 넘기는 `appendixEntry`는 여전히
                            **뒤장 첫 쪽**이고, 낱말놀이를 `+ talkCount`로 미는 것은 그 함수다. */
                      appendixCount={hasAppendix && !talkOnlyBack ? appendixSlotCount : 0}
                      talkCount={hasAppendix ? talkCount : 0}
                      appendixEntry={hasAppendix ? appendixEntryPage(STORYBOOK_PAGE_COUNT) : undefined}
                      freeAppendixSlots={FREE_APPENDIX_SLOT}
                      drawing={imageProgress.isActive}
                      onJump={handleBarJump}
                      className="-my-1"
                    />
                    </div>
                    )}
                    <div className="flex items-center gap-2">
                      {/* 쪽 고르기 — 접힌 썸네일 스트립을 여는 하나의 자리.
                          `aria-expanded`로 열림을 말하고 `aria-controls`로 무엇을 여는지 잇는다. */}
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => setPageNavOpen((v) => !v)}
                        aria-expanded={pageNavOpen}
                        aria-controls="page-nav-mobile"
                        aria-label={pageNavOpen ? "쪽 고르기 닫기" : "쪽 고르기"}
                        className="rounded-full bg-card shadow-md shrink-0 h-11 w-11 touch-target-lg"
                      >
                        <LayoutGrid className="w-5 h-5" aria-hidden />
                      </Button>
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
                        language={bookLang}
                        selected={persona}
                        onSelect={setPersona}
                        locked={!hasPaidDigital && readStoryPage > FREE_PREVIEW_PAGES}
                        variant="carousel"
                      />
                      <ReadAloudPlayer
                        /* 🔴 알약이 이 하나를 원격으로 누른다(`ReadAloudHandle`) — 인스턴스를 둘로
                              만들면 오디오가 겹친다. `isMobile` 삼항이라 이 둘 중 하나만 마운트되므로
                              **양쪽에 같은 ref**를 건다(가로 폰은 `isMobile=false`인데 알약은 `short:`로 뜬다). */
                        ref={readAloudRef}
                        language={bookLang}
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
                        playLabel={shell.readAloud}
                        pauseLabel={shell.pause}
                        loadingLabel={shell.gettingReady}
                        // 부록 리프에서는 잠근다 — 누르면 활동이 사라진다(위 `inAppendix` 주석)
                        disabled={inAppendix}
                        /* [2026-10-08] 결제 전 세로 폰은 한 줄에 「크게 보기」까지 7칸이라 글자가 옆 칸을 덮는다(390px 실측) —
                           그때만 ▶ 아이콘만 보인다. 글자는 0px로 남겨 버튼 이름(스크린리더)은 그대로다. 결제한 책은 그 칸이 빠져 글자가 들어간다. */
                        className={cn("flex-1 min-w-0 rounded-full h-11 text-sm shadow-[0_4px_12px_hsl(var(--primary)/.35)]", !hasPaidDigital && "text-[0px] gap-0 [&_svg]:size-5")}
                      />
                      {!bookClosed && (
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
                      )}
                      {/* 같은 라인 — 별도 줄을 안 만들어 책 높이를 뺏지 않는다
                          [2026-10-08] 세로 폰에서는 걷는다 — 한 줄 7칸에 「읽어줄게」가 48px로 눌려 글자가 옆 칸을
                          덮었다(390px 실측). 다시 크게 보는 길은 «책 탭»과 완독 블록의 「책 다시 펼치기」가 진다.
                          가로 폰(short)은 그 둘이 없으므로 거기서만 남긴다. 결제 전 책은 완독 블록(=「책 다시 펼치기」)이 없으므로
                          세로 폰에서도 남긴다 — 키보드·스크린리더의 유일한 길이다(reviewer 2026-10-08). */}
                      <button
                        type="button"
                        onClick={() => setControlsHidden(true)}
                        aria-pressed={false}
                        aria-label="읽기 도구 숨기고 크게 보기"
                        className={cn(hasPaidDigital ? "hidden short:grid" : "grid", "shrink-0 h-11 w-11 rounded-full bg-card shadow-md border border-border/50 place-items-center text-foreground active:scale-[0.97] transition-all duration-150 touch-target")}
                      >
                        <Maximize2 className="w-5 h-5" aria-hidden />
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                {/* [2026-08-04 재설계] 바 셋(삽화 진행 · 읽기 위치 · 부록 위치)과
                    `무료 N장 · 🔒 M장 더` 안내줄이 **이 한 줄로 합쳐졌다.** 얇은 12px 선은
                    "여기 눌러라"를 아이에게 말하지 못했고, 목적지가 숫자라 어디로 가는지도
                    모른 채 눌러야 했다. 칸이 그림이면 둘 다 사라진다. 잠금은 접힌 칸 하나가
                    말하므로 안내 텍스트도 필요 없다. 상세 = `PageStrip.tsx` 헤더. */}
                <div className="space-y-3">
                  <PageStrip
                    currentPage={readStoryPage}
                    storyPageCount={STORYBOOK_PAGE_COUNT}
                    freePreviewPages={FREE_PREVIEW_PAGES}
                    hasPaid={hasPaidDigital}
                    pages={displayPages}
                    coverImageUrl={coverImageUrl}
                    /* 폰 스트립과 **같은 값** — 둘 중 하나만 고치면 그 판형에서만 뒤장이
                       4칸 낱말놀이로 남는다(한 화면에 진실이 둘이 되는 그 결함). */
                    appendixCount={hasAppendix && !talkOnlyBack ? appendixSlotCount : 0}
                    talkCount={hasAppendix ? talkCount : 0}
                    appendixEntry={hasAppendix ? appendixEntryPage(STORYBOOK_PAGE_COUNT) : undefined}
                    freeAppendixSlots={FREE_APPENDIX_SLOT}
                    drawing={imageProgress.isActive}
                    onJump={handleBarJump}
                  />
                  {/* 해금 CTA — 스트립이 "무엇이 잠겼나"를 보여주면, 이 버튼이 "어떻게 여나"를
                      맡는다. 전폭을 쓴다(옛 배지 자리 h-9는 잘림 위험이 있었다). */}
                  {imageProgress.showUnlockCta && (
                    <Button
                      variant="hero"
                      className="w-full rounded-full h-11 font-extrabold shadow-[0_4px_12px_hsl(var(--primary)/.35)]"
                      onClick={() => openPayModal()}
                    >
                      {/* 🔴 [2026-10-16 · 1차 검수 심각] 이 버튼은 **패널과 같은 화면에 동시에 뜬다**
                          (`showUnlockCta` = 무료 그림이 다 끝났고 미결제). 패널만 고쳤더니 비로그인
                          부모가 한 화면에서 「…끝까지 무료로 보기」와 「전체 동화책 받기 · ₩9,900」을
                          **같이** 봤다 — 약속이 화면 안에서 모순이었다. 같은 얼굴을 쓴다.
                          ⚠️ 누르는 곳은 둘 다 `openPayModal()` 로 같다 — 말만 갈리고 길은 하나다. */}
                      {lockedFreeFace === 'none'
                        ? <>{PAYWALL_CTA_ACTION} · {PRICE_LABEL}</>
                        : lockedFreeFace === 'login' ? FREE_BOOK_LOCKED_CTA : FREE_BOOK_CTA}
                    </Button>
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
                        ref={readAloudRef}
                        language={bookLang}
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
                      playLabel={shell.readAloud}
                      pauseLabel={shell.pauseShort}
                      loadingLabel={shell.gettingReady}
                      // 부록 리프에서는 잠근다 — 누르면 활동이 사라진다(위 `inAppendix` 주석)
                      disabled={inAppendix}
                      className="rounded-full h-[52px] shadow-[0_6px_16px_hsl(var(--primary)/.4)]"
                    />
                    <PersonaPicker
                        language={bookLang}
                      selected={persona}
                      onSelect={setPersona}
                      locked={!hasPaidDigital && readStoryPage > FREE_PREVIEW_PAGES}
                    />
                  </div>
                  {!bookClosed && (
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
                  )}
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

            {/* 모바일 고정 읽기 툴바(h-[4.75rem]) 클리어런스 — **아래에 아무 것도 없을 때만**.
                [2026-08-15] `!hasPaidDigital` 추가: 결제 후에는 바로 아래 완독 블록이 오고
                그쪽이 이미 pb-24로 클리어런스를 갖는다. 둘 다 있으면 책과 완독 블록 사이가
                100px 빈 띠가 되어(76+24 실측) 화면이 끊긴 것처럼 읽혔다.
                무료 구간(모바일)은 완독 블록이 렌더되지 않으므로 이 스페이서가 유일한 방어다. */}
            {/* [2026-08-15] `!controlsHidden` 추가: 크게 보기에서는 그 고정 툴바 자체가 없다.
                남겨두면 책 아래 76px이 밀리는 빈 띠로 남는다 — "책만"의 반대다. */}
            {isMobile && storyPages.length > 0 && !hasPaidDigital && !controlsHidden && (
              <div className="h-[4.75rem]" aria-hidden />
            )}
          </div>

          {/* 🔴 [2026-08-15 편집장 결정] 읽기 화면의 신고 링크("이 책에 이상한 부분이 있나요?")를
              걷었다 — 종전엔 TRU-P0-001 · CS-P0-006으로 여기 있었다. 책 아래 아무 것에도 안 붙은
              밑줄 한 줄이 떠 있어 화면이 미완성으로 읽혔고(모바일 실측: 위아래 140px 공백에 고립),
              편집장이 "필요 없다"로 판정했다. 신고 경로 자체는 **내 책장 · 랜딩 FAQ · 푸터 문의**에
              남아 있다(`supportMailtoUrl({ topic: "content" })`).
              ⚠️ 되살릴 거면 여기가 아니라 아래 완성 카드 **안**이다 — 떠 있는 줄로 되돌리지 말 것. */}

          {/* Completion Section — 데스크탑/모바일 공통 (결제 완료 화면) */}
          {/* short(가로 폰)에서는 숨김 — 읽기 화면은 스크롤 0으로 책+읽어주기만 남긴다.
              가로 폰은 폭이 넓어 !isMobile로 잡히므로 이 가드가 없으면 완료 섹션이 끼어든다. */}
          {/* pb-32: 모바일 고정 읽기 툴바가 마지막 블록을 덮지 않게 섹션 자체에 클리어런스를 준다.
              🔴 종전 pb-24(96px)는 부족했다 — 툴바 실측 높이는 **119px**(썸네일 스트립 + 조작 행)이라
              맨 아래 10px이 가려져 있었다(2026-08-16 실측, B안 이전부터 있던 결함).
              128px로 올려 9px 여유를 둔다. 데스크탑은 고정 툴바가 없어 pb-8이면 충분. */}
          {/* max-w-4xl: main은 1280px까지 벌어져 카드가 전폭으로 늘어지면 읽기 폭이 무너진다.
              상단 헤더(max-w-4xl)와 같은 폭으로 맞춰 세로 축을 정렬한다. */}
          {/* mt-12(모바일): 책이 끝나고 완독 블록이 시작되는 자리다. 종전 mt-6(실측 24px)은
              책 마지막 줄과 축하 문구가 붙어 보여 "책이 아직 안 끝났나" 싶은 간격이었다.
              편집장 지시(2026-08-16) "지금보다 2배" → 24 → **48px**.
              데스크탑은 폭이 넓어 종전 mt-10이 허전하지 않으므로 그대로 둔다. */}
          {/* 🔴 크게 보기에서는 이 섹션을 **렌더에서 뺀다** [편집장 확정 2026-08-15] — 공유·내 책장·
              서베이·다음 모험이 전부 여기 있다. 화면을 "책만"으로 만드는 결정의 본체이고,
              셸의 스크롤 잠금(`immersive`)과 **한 쌍**이다: 빼기만 하면 밀었을 때 빈 화면이
              나오고, 잠그기만 하면 카드가 화면 밖에 갇힌다(2026-07-11 사고 그대로).
              돌아오는 길은 축소 버튼 하나 — 누르면 이 조건과 스크롤이 함께 풀린다. */}
          {(hasPaidDigital || !isMobile) && !(isMobile && controlsHidden) && (
          <div id="book-done" className="mt-12 md:mt-10 max-w-4xl mx-auto space-y-5 short:hidden pb-32 md:pb-8">
            {/* [2026-10-08 편집장] X로 덮고 내려왔을 때 **가장 먼저** 보이는 자리 — 다시 여는 길을 글자로 둔다. */}
            {isMobile && storyPages.length > 0 && (
              <Button variant="outline" size="lg" onClick={openBook} className="md:hidden w-full rounded-full touch-target-lg bg-card">
                <BookOpen className="w-4 h-4 mr-1.5" aria-hidden />
                {storyData?.language === "en" ? "Open the book again" : "책 다시 펼치기"}
              </Button>
            )}
            {/* 🔴 결제했는데 책이 비어 있으면 "완성됐어요"는 거짓말이다 — 돈 낸 사람에게
                가장 하면 안 되는 말. 복구 안내 + 재시도로 바꾼다(ADR-0012 §3 정직성 계약의 연장).
                실결제 복귀 시 DB가 비어 도달할 수 있다(위 2겹 방어가 다 실패한 경우). */}
            {dbBookLoaded && paidBookIsEmpty(storyPages.length, hasPaidDigital) && (
              <div className="bg-card rounded-xl border border-border/60 p-5 text-center space-y-3">
                <h3 className="font-bold text-foreground text-lg">책을 불러오고 있어요</h3>
                <p className="text-sm text-muted-foreground break-keep">
                  결제는 정상 처리됐어요. 이야기를 다시 불러오는 중이에요 — 잠시 후 다시 시도해 주세요.
                </p>
                <Button
                  variant="hero"
                  size="lg"
                  onClick={() => window.location.reload()}
                  className="w-full rounded-full touch-target-lg"
                >
                  <RefreshCw className="w-4 h-4 mr-1.5" aria-hidden />
                  다시 불러오기
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => navigate("/my-library")}
                  className="w-full rounded-full"
                >
                  <BookOpen className="w-4 h-4 mr-1.5" />
                  내 책장으로
                </Button>
              </div>
            )}

            {/* ── [완독 블록 — 2026-08-15 모바일 재구조화] ────────────────────────────
                편집장 지적: "모바일에서 책 밑에 책장·리뷰·다른 동화책 만들기가 너무 안 이쁘다.
                데스크탑처럼 구체적일 필요 없으니 간결하게 구조화."
                실측(390×844)한 종전 상태: 책이 끝난 뒤 **978px = 1.16화면**이 더 있었다
                — 신고 링크(44) → 빈 공간 140 → 완성 카드(237) → 서베이(420) → 다음 모험(146).
                카드 3장이 각자 제목·설명·CTA를 들고 있어 "어느 것이 주 행동인지"가 없었다.

                모바일 = **카드 한 장, 3층**(완성+행동 / 서베이 한 줄 / 다음 모험 한 줄).
                데스크탑 = 종전 그대로(2열 등높이 + 다음 모험 카드).
                한 트리로 처리한다 — 모바일 전용 JSX를 따로 두면 카피가 두 벌이 되어
                한쪽만 고치는 사고가 난다(부록 카드에서 겪음). 카드 껍데기(테두리·배경·라운드)를
                자식이 아니라 **이 래퍼가** 모바일에서 한 겹만 두르고, 자식은 md:부터 입는다. */}
            {/* 🔴 구분선은 `divide-y`가 아니라 **명시 엘리먼트**다(2026-08-15 실측으로 되돌림).
                `divide-y`/`md:divide-y-0`이 만드는 선택자 `.cls > :not([hidden]) ~ :not([hidden])`는
                특이도 (0,3,0)이라 자식의 `md:border`(0,1,0)를 이겨 **데스크탑 카드 테두리를 통째로
                지운다**(border-top-width 0px로 실측됨). h-px 하나면 특이도 싸움이 없고,
                "앞 형제가 있을 때만" 조건도 JSX가 그대로 말한다. */}
            {/* 🔴 `empty:hidden`으로는 이 래퍼를 못 숨긴다(reviewer 지적 2026-08-15) — 바로 아래
                행 div가 **조건 없이 항상 렌더**되므로 CSS `:empty`가 영영 매칭되지 않는다.
                결제 직후 DB가 비어 있는 구간(`hasPaidDigital && storyPages.length === 0`)에서
                내용이 전부 false가 되어 **빈 테두리 상자**만 모바일에 남았다. 조건으로 잠근다. */}
            {/* ── [B안 — 2026-08-16 편집장 확정: "위계를 세운다"] ────────────────────────
                모바일 순서를 **축하 → 다음 모험 → 평가**로 바꾼다(종전: 축하 → 평가 → 다음 모험).
                정점 직후에 설문을 물어 재구매 훅이 화면 맨 아래로 밀려 있었다.

                🔴 자리는 **JSX 순서 자체**로 바꾼다 — `order-*`로 시각 순서만 돌리면 DOM 순서가
                   그대로 남아 **키보드 Tab·VoiceOver 낭독이 화면과 어긋난다**(reviewer 지적
                   2026-08-16, WCAG 1.3.2·2.4.3). 서베이만 해도 포커스 정지점이 6개라
                   폰에서 "다음 모험"보다 먼저 읽힌다. 그래서 다음 모험 블록을 서베이 **위로**
                   실제로 옮긴다.
                   ✅ [2026-08-16 2차 · 편집장 "B안 + 흰 통일"] 그때 남겨둔 트레이드오프
                   (데스크탑만 DOM↔시각 불일치)는 **해소됐다** — 다음 모험이 데스크탑에서
                   왼쪽 열 카드의 **바닥 띠**로 들어오면서 DOM 순서(완성→다음모험→설문)가
                   폰·데스크탑 **양쪽 시각과 일치**한다. 이 화면에 `md:order-*`는 더 없다.
                   🚫 되돌리지 말 것: 다음 모험을 다시 설문 아래 전폭으로 빼면 그 불일치가
                      되살아난다(WCAG 1.3.2·2.4.3).

                면도 여기로 올린다: 모바일에서 **이 래퍼 한 겹이** 바탕을 깔고 자식들은
                투명하게 얹힌다. 자식마다 바탕을 주면 칸마다 면이 다시 시작해 이음매가 보인다. */}
            {/* [완독 액션 + 서베이 — 2026-07-31 재설계 · 2026-08-16 한 겹으로 축약]
                데스크탑은 **2열 등높이**(md:flex-row + items-stretch) — 세로가 절반.
                모바일(390px)은 세로 유지: 라벨+별 5개가 반폭에 안 들어간다.
                flex-1은 한쪽만 렌더될 때(이미지 생성 중·서베이 자가숨김) 남은 하나가
                전폭을 먹어 빈 칸이 안 생긴다 — grid-cols-2였다면 반쪽 카드가 남는다.
                종전에 있던 안쪽 "행" div는 없앴다 — 이 래퍼가 곧 행이다(중첩 한 겹 감소).
                [2026-08-16 2차] `flex-wrap`·`gap-y-5`를 걷었다 — 줄바꿈을 쓰던 유일한 자식
                (`md:basis-full`이던 다음 모험)이 왼쪽 열 안으로 들어가 더는 감길 게 없다.
                🔒 편집장 제약 "좌우 등폭·등높이": 폭은 두 열 다 `md:flex-1`(=flex:1 1 0%),
                   높이는 `md:items-stretch`가 보장한다. 어느 한쪽에 `md:w-*`·`md:basis-*`를
                   주면 그 순간 깨진다. */}
            {/* 🔴 폰 바탕은 **흰색**이다 [안 1 · 2026-08-16 편집장 확정] — 종전
                `bg-gradient-to-br from-sky/15 to-primary/10`(하늘→주황 워시)은 폐기했다.
                이유 둘:
                ① 카드는 워시인데 설문 칸만 `bg-card` 순백이라 **한 카드 안에 색이 둘**이었다.
                   그 칸만 "카드 밖"으로 떠 보였다(390px 실측: 카드 371×328 워시 / 설문 369×77 순백).
                ② 같은 워시를 데스크탑에서 이미 걷어냈다 — "아이보리 배경 위 파랑→주황이 탁하다"가
                   그때 사유였고, 폰에만 남겨 둔 탓에 두 화면이 다른 규칙으로 갈려 있었다.
                이제 폰·데스크탑이 같은 흰 면 한 벌이다. 설문의 `bg-card`는 부모와 같은 색이 되어
                이음매가 사라진다(제거하지 않는다 — 데스크탑에선 여전히 자기 카드 바탕이다).
                🚫 여기에 색을 다시 들이지 말 것. 색은 별(peach)과 아이콘만 쓴다. */}
            {(completionCard || (hasPaidDigital && storyPages.length > 0)) && (
            <div className="flex flex-col rounded-2xl border border-border/60 overflow-hidden
                            bg-card
                            md:flex-row md:items-stretch md:gap-4
                            md:rounded-none md:border-0 md:bg-none md:bg-transparent
                            md:overflow-visible">
            {/* ── 왼쪽 열 = 완성 + 다음 모험 한 카드 [B안 · 2026-08-16 편집장 확정] ──────
                종전에는 완성·설문·다음 모험이 **면 3개**였고 그중 둘만 그라디언트라 표면이
                두 종류로 갈렸다("칸이 3개라 복잡하다·색이 이상하다"). 이제 데스크탑은 흰 카드
                둘뿐이고, 다음 모험은 이 카드의 **바닥 띠**로 들어간다 — 상자는 줄이되
                재구매 진입점이 저장 안내의 꼬리로 묻히지 않게 층을 남긴다.
                ⚠️ 이 래퍼는 모바일에서 **아무 스타일도 갖지 않는다**(투명 flex-col).
                   폰 렌더는 종전과 동일해야 한다 — px/py는 안쪽 두 블록이 각자 갖는다.
                🔴 `completionCard`가 없어도(결제 후 이미지 생성 중) 이 열은 렌더된다 —
                   그때 안에 남는 건 다음 모험 하나뿐이다. 완성 카드 안에 중첩시키면
                   그 상태에서 **재구매 진입점이 통째로 사라진다**. 형제로 두는 이유다. */}
            {/* 🔴 좌우 패딩은 **이 열이** 갖는다(안쪽 본문이 아니라) — 등폭 계약의 핵심이다.
                `md:flex-1`은 `flex:1 1 0%`이고 **flex-basis는 content-box 기준**이라, 패딩이
                남는 공간을 나눈 뒤 **그 위에 더해진다**. 설문은 `md:p-5`(좌우 40px)를 갖고
                있으므로 이 열이 패딩 0이면 40px 더 좁아진다 — 실측 420 : 460으로 어긋났다
                (2026-08-16 CDP). 두 열의 좌우 패딩이 같아야 폭이 같다.
                🚫 패딩을 안쪽 본문으로 되돌리지 말 것. 바꿀 거면 설문(PostPaySurvey `shell`)의
                   `md:p-5`와 **같이** 바꾸고 폭을 다시 실측한다. */}
            <div className="flex flex-col md:flex-1 md:min-w-0 md:px-5
                            md:bg-card md:rounded-xl md:border md:border-border/60 md:overflow-hidden">
            {/* justify-center: 2열 등높이로 늘어날 때 내용을 **세로 중앙**에 모은다.
                mt-auto로 버튼만 바닥에 붙이면 헤더와 버튼 사이에 빈 구멍이 생겨
                옆의 촘촘한 서베이 카드와 대비돼 더 허전해 보인다(데스크탑 실측). */}
            {completionCard && (
              /* [2026-08-16 2차 편집장 "색1 · 흰 통일"] 면은 **바깥 왼쪽 열**이 갖는다 —
                 여기(본문)는 패딩만. 종전 sky/15→primary/10 그라디언트는 폐기했다:
                 아이보리 배경 위 파랑→주황 워시가 탁했고, 설문만 흰 카드라 표면이 두 종류로
                 갈렸다. 이제 완성·설문 두 카드가 같은 `bg-card`다.
                 🚫 이 화면에 색을 다시 들이지 말 것 — 색은 별(peach)과 아이콘만 쓴다. */
              <div className="flex flex-col justify-center gap-3 px-4 py-4
                              md:flex-1 md:gap-3.5 md:px-0 md:py-5">
                {/* [T2 2026-07-30 CEO 확정] 이 카드의 트리거는 **읽기**가 아니라 "삽화 20장 완성"이다.
                    구 문구 "다 읽었어요!"는 아이가 한 장도 안 넘겼어도 떠서 사실과 어긋났다.
                    제목은 도착의 감정, 부제가 근거(20장)를 댄다 — 리본에서 카운트가 올라가는 걸
                    지켜본 부모에게 인과가 이어진다. partial은 못 그린 장을 숨기지 않는다. */}
                {/* [2026-08-15] 모바일 부제는 **한 줄로 줄인 같은 사실**이다(편집장 "구체적일
                    필요 없다"). 데스크탑은 2열이라 폭이 남으므로 종전 문장을 그대로 둔다.
                    🚫 모바일에서 "지우의 책장"으로 줄이지 말 것 — 책장은 부모 계정의 것이고
                    아이 이름을 붙이면 사실이 어긋난다. 소유는 "지우의 책"에만 붙인다. */}
                {/* [워딩 정리 2026-08-16 편집장 "좀 더 깔끔하게"] 데스크탑 문구만 손본다 —
                    모바일 렌더는 한 글자도 바뀌지 않는다(`isMobile` 가지 그대로).
                    종전 데스크탑은 **한 문장에 사실 둘**을 인과로 묶어 놨다("그려져서 저장됐다")
                    — 실제로는 인과가 아니고, "책장"이 바로 아래 안내 줄·버튼과 겹쳐 같은 말이
                    한 화면에 세 번 나왔다. 여기는 **그림이 다 그려졌다** 하나만 말하고,
                    저장·보관은 아래 줄이 맡는다(한 줄 = 한 사실). */}
                <div className="text-center space-y-0.5 md:space-y-1">
                  {/* 🔒 행간은 `md:`로 가둔다 — 무변형 `leading-snug`을 걸었더니 폰 완독
                      블록이 474 → 472px로 밀렸다(실측 2026-08-16). */}
                  <h3 className="font-bold text-foreground text-base md:text-lg md:leading-snug">
                    {completionCard.kind === "complete"
                      ? "동화책이 완성됐어요!"
                      : `그림 ${completionCard.imagesDone}장까지 그려졌어요`}
                  </h3>
                  {/* [2026-08-16 편집장 "쓸데없는 글귀 없애자"] 완성 상태에서는 부제를 **안 쓴다**.
                      "지우의 책, 그림 15장이 모두 그려졌어요"는 제목("완성됐어요")과 리본에서
                      이미 본 카운트를 다시 말하던 줄이라 새 정보가 0이었다. 폰·데스크탑 동일.

                      🔴 partial(일부만 그려짐)은 남긴다 — 여기는 같은 말의 반복이 아니라
                         **이 화면에만 있는 사실**이다("못 그린 N장은 나중에 다시 열면 채워져요").
                         지우면 돈 낸 사람이 빠진 그림을 어떻게 받는지 알 길이 사라진다.
                         제목은 "그림 N장까지 그려졌어요"까지만 말하고 그 뒤를 설명하지 않는다. */}
                  {completionCard.kind !== "complete" && (
                    <p className="text-xs md:text-sm md:leading-relaxed text-muted-foreground break-keep">
                      {isMobile
                        ? `${authorName}의 책은 저장됐어요 · 못 그린 ${STORYBOOK_PAGE_COUNT - completionCard.imagesDone}장은 다시 열면 채워져요`
                        : `못 그린 ${STORYBOOK_PAGE_COUNT - completionCard.imagesDone}장은 나중에 다시 열면 채워져요.`}
                    </p>
                  )}
                </div>

                {/* [2026-08-16 B안] 모바일 한 줄(반폭 2개)을 **세로 3단**으로 되돌린다.
                    반폭 2개는 세로를 아꼈지만 둘이 같은 급으로 보여 "무엇을 먼저 눌러야 하나"가
                    사라졌다(진단 02). 이제 위계는 셋으로 갈린다 — 크기·굵기·테두리 유무만 쓴다:
                      ① 내 책장에서 보기  h-14 · extrabold · 테두리 있는 흰 버튼
                      ② 다음 모험 만들기  굵게 · foreground · 테두리 없음 (아래 블록)
                      ③ 책 공유          text-sm · muted · 밑줄 (링크급)
                    🚫 오렌지는 고정 툴바 "읽어줄게"가 이미 쓴다 — 색으로 위계를 만들지 않는다(T3).
                    데스크탑은 md:space-y-2.5로 종전 세로 배치 그대로. */}
                <div className="space-y-2 md:space-y-2.5">
                {/* [T3 2026-07-30 CEO 확정] hero(오렌지 그라디언트+글로우) → outline.
                    같은 화면 하단 고정 툴바의 "읽어줄게요"가 hero라, 여기도 hero면 오렌지 2개가
                    세로로 인접해 위계가 사라진다(편집장 지적 — PostPaySurvey.tsx 주석의 같은 건).
                    [2026-07-31 CEO 확정] sky 테두리+25% 워시도 뺀다 — 파란 버튼 하나만 톤이 달라
                    아래 공유와 한 묶음으로 안 읽혔다. 같은 outline 색으로 통일하고,
                    위계는 색이 아니라 **크기**가 만든다(h-12 전폭 vs h-11 반폭)
                    — DESIGN.md §"굵기 대신 크기·색·여백".
                    🚫 mint/secondary/sky 금지 — 민트는 AI 아바타 전용, sky는 위 이유로 기각. */}
                {/* [2026-07-31 CEO 지적] 책장에서 열어 놓고 "내 책장에서 보기"를 다시 권하면
                    누르는 순간 방금 떠나온 목록으로 되돌아간다 — 제자리걸음 CTA다.
                    ⚠️ routeStoryId 유무로 판정하면 안 된다. 결제 성공 복귀도 `/preview/:id`라
                    (PaymentSuccess), 그걸로 숨기면 **돈 낸 직후 자기 책을 어디서 찾는지**
                    알려주는 유일한 안내가 사라진다. 진입 지점이 남긴 표식으로만 판정한다. */}
                {!openedFromLibrary && (
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() => navigate("/my-library")}
                    /* h-14(모바일): 이 화면의 주 행동임을 크기가 말한다. 아래 공유(링크급)와
                       56 : 텍스트 한 줄이라 눈이 먼저 여기 닿는다. 데스크탑은 종전 h-12(size lg). */
                    className="w-full h-14 md:h-12 rounded-full touch-target-lg font-extrabold"
                  >
                    <BookOpen className="w-4 h-4 mr-1.5 shrink-0" />
                    {/* [2026-08-16] 전폭으로 돌아오면서 모바일 축약("내 책장")을 되돌린다 —
                        반폭에서 잘려서 줄였던 것이고(실측 188px), 이제 자리가 남는다. */}
                    <span className="truncate">내 책장에서 보기</span>
                  </Button>
                )}

                {/* 보조 액션 — PDF 저장을 걷어낸 뒤(2026-08-04) 공유 하나만 남았다.
                    데스크탑은 종전 outline 전폭 h-11 그대로. 위계는 위 CTA와 **높이·굵기**로.
                    글자 크기는 위 "내 책장에서 보기"(size lg=text-base)와 동일
                    — 전폭 버튼 두 개가 세로로 붙는데 글자만 작으면 오조립처럼 읽힌다(편집장 2026-08-06). */}
                {/* [F9] 공유 — 한 번 눌러 링크가 손에 들어온다. 다이얼로그·경고문 없음(설계 §10). */}
                {/* [2026-08-16 B안] 모바일에서만 **링크급으로 낮춘다**(테두리·바탕·그림자 제거 +
                    밑줄 + muted + text-sm). 공유는 하고 싶은 사람만 하는 일이고, 세로로 붙은
                    같은 모양 버튼 셋이 위계를 지웠다.
                    ⚠️ 높이는 h-11(44px)을 지킨다 — 링크처럼 보여도 손가락 타깃은 버튼이다.
                    ⚠️ `openedFromLibrary`면 위 CTA가 통째로 안 뜬다. 그때 공유가 **유일한 행동**이
                    되므로 낮추지 않고 주 CTA 모양을 그대로 물려받는다(빈 화면에 링크 하나 방지). */}
                <Button
                  variant="outline"
                  onClick={handleShare}
                  disabled={isSharing || isRevoking}
                  className={cn(
                    "w-full rounded-full md:w-full md:h-11 md:rounded-full md:text-base md:font-semibold",
                    "md:border md:border-border md:bg-card md:shadow-sm md:no-underline md:text-foreground",
                    openedFromLibrary
                      ? "h-14 text-base font-extrabold touch-target-lg"
                      : "h-11 text-sm font-semibold border-0 bg-transparent shadow-none text-muted-foreground underline underline-offset-4",
                  )}
                >
                  {isSharing ? (
                    <Loader2 className="w-4 h-4 mr-1 animate-spin shrink-0" aria-hidden />
                  ) : (
                    <Share2 className="w-4 h-4 mr-1 shrink-0" />
                  )}
                  {/* [2026-08-04] 라벨은 **기기가 할 수 있는 일**로만 정한다. 옛 규칙은
                      `activeShareUrl ? "링크 복사"`라, 링크가 한 번 만들어졌다는 이유만으로
                      폰에서도 "링크 복사"로 굳었다 — 실제로는 그 탭도 OS 공유 시트(카톡·메시지)를
                      여는데 버튼이 자기 일을 잘못 말했다(편집장 지적: "카톡으로 바로 공유가 안 되나"). */}
                  <span className="truncate">
                    {shareButtonLabel({ nativeShare: hasNativeShare, isSharing })}
                  </span>
                </Button>

                {/* 부가 정보는 액션 아래 작게 — 위에 두면 버튼까지 시선이 늦게 닿는다. */}
                {/* [T1] 구 문구 "그림은 계속 만들어지고 있어요"는 이 카드가 생성 중에도 뜨던
                    시절의 잔재다. 이제 카드는 생성이 **끝난 뒤에만** 뜨므로 그 말은 거짓이 된다. */}
                {/* [보관 안내 — 2026-08-16 편집장 "넣는다"] 폰에서도 뜬다.
                    🔴 종전 `hidden md:*`로 접었던 근거("바로 위 부제와 같은 말")는 **사라졌다** —
                       그 부제("지우의 책, 그림 15장이 모두 그려졌어요")를 같은 날 지웠기 때문이다.
                       그 결과 폰에는 **책이 어디에 남았는지 말하는 문구가 0개**가 됐다(reviewer 지적).
                       "내 책장에서 보기"는 버튼이지 안내가 아니다 — 누르지 않는 사람에게는
                       아무 말도 안 한 것이 된다. 결제 직후는 부모 불안이 가장 큰 자리다.
                    🔗 이 줄과 완성 부제는 **한 쌍**이다. 부제를 되살릴 거면 여기를 다시 접어야
                       같은 말이 두 번 나오지 않는다.
                    "공유 끄기"는 **켠 공유를 되돌리는 유일한 길**이라 어느 화면에서도 안 접는다. */}
                <p className="text-[11px] text-center text-muted-foreground break-keep">
                  {/* 굵게 잡는 자리는 "언제든"이 아니라 **어디에 남았는가**다 — 부모가 확인하고
                      싶은 것이 그것이다. */}
                  <strong className="font-semibold">책장에 저장됐어요</strong> — 지금 나가도 다시 볼 수 있어요.
                  {activeShareUrl && (
                    <>
                      {" · "}
                      <button
                        type="button"
                        onClick={handleRevokeShare}
                        disabled={isSharing || isRevoking}
                        className="underline underline-offset-2 hover:text-foreground disabled:opacity-50"
                      >
                        {isRevoking ? "끄는 중…" : "공유 끄기"}
                      </button>
                    </>
                  )}
                </p>
                </div>
              </div>
            )}

            {/* [F10] 다음 책 훅 — 완독(결제) 유저에겐 익명 ghost 버튼 대신 캐릭터를 앞세운
                제안 카드로. 재구매 루프의 진입점이라 감정 정점(완독 직후)에 놓는다. */}
            {/* 이번 책도 못 받은 상태에서 "다음 모험"을 권하지 않는다. */}
            {/* [2026-08-15 모바일] 제목·설명을 지우고 **버튼 한 줄**로 접는다 — 제목이 말하던
                주인공 이름은 버튼 라벨이 그대로 안고 가므로 정보가 줄지 않는다(146px → 한 행).
                🚫 훅 자체를 지우지 말 것: 재구매 루프의 유일한 진입점이다. */}
            {hasPaidDigital && storyPages.length > 0 && (
              /* [B안 · 2026-08-16 2차 편집장 확정] 왼쪽 열 카드의 **바닥 띠**로 내려왔다
                 (종전: `md:order-last md:basis-full` 2열 아래 전폭 카드).
                 - 구분선: 종전 형제였던 `h-px`(모바일 전용)를 이 블록의 `border-t`로 합쳤다.
                   같은 1px·같은 `border/60`이고, 데스크탑에서도 본문↔띠 경계가 되어 한 곳에서
                   관리된다. 형제 div였을 때의 사고(카드는 사라지고 선만 남는다)도 구조상 불가능해진다.
                 - `completionCard &&` 조건: 완성 카드가 없으면(결제 후 이미지 생성 중) 이 띠가
                   왼쪽 열의 **전부**다 — 그때 위에 선을 긋거나 회색을 깔면 카드 하나가 통째로
                   회색이 된다. 위에 내용이 있을 때만 "바닥"이 성립한다.
                 - 🔴 완성 카드가 없을 때는 **띠가 아니라 카드 본문**이 된다. 그때 `md:flex-1`로
                   열을 채우고 세로 중앙에 세운다 — 이 열은 옆 설문과 `md:items-stretch`로 묶여
                   설문 높이(별 3줄+코멘트칸)만큼 **강제로 늘어나므로**, 이 처리가 없으면 짧은
                   블록이 맨 위에 붙고 아래로 수백 px 빈 여백이 남는다(reviewer 지적 2026-08-16,
                   구 `md:basis-full`은 자기 줄을 써서 콘텐츠 높이만 차지했으므로 신규 회귀였다).
                   ⚠️ 완성 카드가 있을 때는 flex-1을 주면 안 된다 — 본문이 이미 flex-1이라
                      둘이 남은 공간을 나눠 가져 띠가 부풀어 오른다.
                 - 🔴 띠 색은 **없다** [안 2 · 2026-08-16 편집장 확정 "회색 띠만 없앤다"].
                   종전 `md:bg-muted`(#F3F0EC)는 흰 카드 2장 사이에 낀 **제3의 면**이었다 —
                   완독 화면에 면이 셋(흰·흰·회색)이라 "칸이 많고 지저분하다"의 본체였다.
                   층은 `border-t` 1px만으로 충분히 선다(회색을 깔지 않아도 바닥임을 읽는다).
                   🚫 회색을 되살리지 말 것. 되살릴 거면 왜 면이 셋이어야 하는지부터 답할 것.
                 - 모바일은 종전 그대로 — 애초에 `md:bg-muted`가 데스크탑 전용이었으므로
                   이 변경은 **폰 렌더에 영향이 0**이다. */
              /* `md:-mx-5`: 위 열이 가진 좌우 패딩(등폭 계약)을 되물려 띠를 **카드 전폭**으로
                 편다. 열의 세로 패딩은 0이라 바닥은 이미 카드 끝에 닿는다. */
              <div className={cn(
                "px-4 py-3 text-center md:-mx-5 md:px-5 md:py-4 md:space-y-2",
                completionCard
                  ? "border-t border-border/60"
                  : "md:flex-1 md:flex md:flex-col md:justify-center",
              )}>
                {/* 🔴 **이 띠는 한국어다**(편집장 확정 2026-09-03 — 영어 캡처를 보고 판정).
                    한때 `bookShellCopy`로 옮겼다가 되돌렸다: 여기서 하는 일은 전부 **부모의
                    일**이다(책장에 저장·링크 공유·다음 책을 또 만들지 결정). 책을 다 읽은 뒤
                    손이 가는 곳이지 이야기의 일부가 아니다. 경계는 «책 안이냐»가 아니라
                    여전히 «누가 읽느냐»다(ADR-0052). */}
                {/* [워딩 정리 2026-08-16] 이 띠 안에서 "다음 모험"이 제목·버튼 두 번 나왔다
                    (제목이 물어보고 버튼이 같은 말로 답하는 꼴). 제목은 **이야기**로 바꿔
                    반복을 지우고, 행동어 "다음 모험"은 버튼에만 남긴다. */}
                <h3 className="hidden md:block font-bold text-foreground text-base leading-snug break-keep">
                  {characterName?.trim() || "주인공"}의 다음 이야기, 만들어 볼까요?
                </h3>
                {/* [2026-08-16 편집장 "쓸데없는 글귀 없애자"] 설명 줄("오늘처럼 아이가 대답하며
                    한 권을 더 만들어요")을 지웠다 — 제목이 묻고 버튼이 답하는 사이에 낀
                    설명체 한 줄이었고, 바로 위 화면에서 방금 그 과정을 겪은 사람에게
                    "오늘처럼"을 설명할 이유가 없다.
                    🔴 되살릴 거면 기능 클레임 금지를 함께 지킬 것 — "같은 주인공으로 이어서"류는
                       캐릭터 재사용 기능이 없어서 거짓이 된다(F3 교훈). */}
                {/* 모바일에서만 테두리를 벗긴다 — 이미 블록 자체가 카드라 안쪽에 또 상자를 두면
                    "버튼 벽"의 세 번째 벽돌이 된다. 데스크탑은 outline 그대로(md:부터 되입힘).
                    ⚠️ variant는 반응형이 안 되므로 outline을 두고 클래스로 벗긴다. */}
                {/* [2026-08-16 B안] 모바일 글자색을 muted → **foreground**로 올린다. 위 공유가
                    링크급(muted+밑줄)으로 내려갔으므로, 셋이 ①테두리 있는 큰 버튼 ②굵은 검정 글자
                    ③흐린 밑줄 링크로 세 단이 된다. muted로 두면 ②와 ③이 같은 급으로 붙는다. */}
                <Button
                  variant="outline"
                  size="lg"
                  /* 🔴 [2026-10-15 · T5] `"/"` 가 아니라 **`"/#create"`** 다.
                     종전엔 랜딩 **맨 위**에 떨궜다 — 방금 책 한 권을 끝까지 겪은 부모에게
                     「왜 Little Tale 인가」를 처음부터 다시 읽히고, ★1~★4 를 통째로 다시 걷게
                     했다. `/#create` 는 `QuestHome` 이 이미 지원하는 입구로 **★1 을 바로 연다**
                     (그 파일 266행 — 다른 화면 상단바의 «동화책 만들기»가 쓰는 길). */
                  onClick={() => navigate("/#create")}
                  className="w-full rounded-full touch-target-lg font-bold
                             border-0 bg-transparent shadow-none text-foreground
                             md:border md:border-border md:bg-card md:shadow-sm"
                >
                  <Plus className="w-4 h-4 mr-1.5 shrink-0" />
                  <span className="truncate">
                    <span className="md:hidden">{characterName?.trim() || "주인공"}의 </span>
                    다음 모험 만들기
                  </span>
                </Button>
              </div>
            )}
            </div>
            {/* ↑ 왼쪽 열 닫기 — 여기부터는 오른쪽 열(설문)이다. */}

            {/* [F10] 결제 후 익명 서베이 — 완성 카드와 달리 이미지 생성 진행 여부와
                무관하게 렌더한다(만족도는 이야기·경험에 대한 질문). 제출·닫기 상태는 컴포넌트가
                로컬 저장소로 자체 관리 — 같은 책에 두 번 묻지 않는다. */}
            {/* 책이 비어 있으면 묻지 않는다 — 못 받은 사람에게 "어땠나요"는 무례하고 답도 무의미하다. */}
            {/* [2026-08-16 B안] JSX에서 **맨 아래**로 내려왔다(축하 → 다음 모험 → 평가).
                CSS `order`가 아니라 자리를 옮긴 이유 = 위 B안 주석(포커스·낭독 순서). */}
            {hasPaidDigital && storyPages.length > 0 && (
              <PostPaySurvey
                storyId={sessionStorage.getItem("dbStoryId")}
                /* 모바일은 첫 문항 한 줄만 — 별을 누르면 펼쳐진다(PostPaySurvey `compact` 주석). */
                compact={isMobile}
                /* 위 구분선은 **이 카드가 직접** 그린다 — 서베이는 제출·닫기 뒤 스스로
                   사라지므로, 부모가 형제 divider를 그리면 카드만 사라지고 선이 남는다. */
                topDivider={!!completionCard}
                /* bg-card = 위 그라디언트 띠에서 빠져나와 흰 바탕에 앉는다 — 테두리 없이도
                   "카드 밖"으로 읽혀 무게가 내려간다(B안: 평가는 마지막 순위).
                   데스크탑은 **오른쪽 열**이다. `md:flex-1`은 왼쪽 열과 짝을 이루는
                   등폭 계약이고(둘 다 flex:1 1 0%), 등높이는 부모의 items-stretch가 준다.
                   🔒 편집장 제약(2026-08-16) — 여기에 폭을 직접 주지 말 것. */
                className="bg-card md:flex-1 md:min-w-0"
              />
            )}
            </div>
            )}

            {/* Goods upsell — v2(굿즈)는 MVP 비노출 (절대룰 #1). ENABLE_PHYSICAL_GOODS로 게이트 */}
            {/* 완독 블록(위 래퍼) **밖**에 둔다 — 모바일에서 그 안은 테두리 한 겹짜리 카드라
                자체 테두리를 가진 이 카드가 들어가면 카드 안의 카드가 된다. */}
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
            <DialogTitle>제목 수정</DialogTitle>
            <DialogDescription>
              이야기의 제목을 바꿀 수 있어요.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="title">이야기 제목</Label>
              <Input id="title" value={storyTitle} onChange={(e) => setStoryTitle(e.target.value)} placeholder="이야기 제목을 입력하세요" />
            </div>
            {/* [작가 칸 제거 2026-10-05 · ADR-0062 「이름은 하나」]
                🔴 이 칸은 **저장된 적이 없다.** `handleSaveChanges`는 `storybook.title`만 쓰고
                   `authorName`은 state에만 남아, 새로고침하면 `resolveAuthorName`이 DB에서 다시
                   읽어 되돌아갔다. 그런데 토스트는 「제목과 **작가명**이 변경되었습니다」라고 말했다.
                🔴 **저장되게 고치는 쪽을 택하지 않았다.** 이름이 하나가 된 지금(ADR-0062)
                   그 이름은 표지뿐 아니라 **이미 구워진 본문 10쪽의 주인공 이름**이다. 표지만
                   고치면 「표지는 서아 · 본문은 서야」로 갈려 **일관된 오타보다 나쁘다.**
                   즉 ⑴은 고칠 수 없는 것을 고친 척하는 길이었다.
                ⇒ 이 칸은 **되던 기능이 아니라 거짓말**이었으므로 뺀다. 제목만 고친다.
                   (`authorName` state와 DB 복원은 그대로 둔다 — 표지 바이라인이 그걸 읽는다.) */}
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
              className="w-full h-11 text-muted-foreground"
            >
              취소
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Inline Payment Dialog (Model C) — 시트 본체는 `CheckoutSheet`가 **단일 구현**이다.
          🔴 여기에 결제 시트를 다시 인라인하지 말 것. 챗 페이월(`StoryStudio`)이 같은 컴포넌트를
             쓰므로, 되돌리는 순간 주문 발급·이중과금 방어·심사 문구가 두 벌이 된다
             (근거는 `CheckoutSheet.tsx` 상단 주석). 이 화면에서만 다른 것은 아래 콜백 3개뿐이다. */}
      {/* 🔴 조건부 마운트 — 근거는 `checkoutEverOpened` 선언부 주석(플래그와 무관한 축이다:
          결제 시트를 안 여는 세션에 useAuth 구독 하나 + Radix 루트 하나를 얹지 않는다).
          한 번 열면 계속 마운트돼 있으므로 닫힘 애니메이션은 종전대로 끝까지 돈다. */}
      {quickResuming && (
        /* 카카오 복귀 → 결제 창까지의 몇 초를 덮는다(위 `quickResuming` 주석). 토스 창은 이보다 위(z 9999998)에 뜬다. */
        <div role="status" aria-live="polite" className="theme-night fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[hsl(var(--background))] px-6 text-center">
          <span aria-hidden className="h-10 w-10 animate-spin rounded-full border-[3px] border-primary/30 border-t-primary motion-reduce:animate-none" />
          <p className="text-lg font-bold text-foreground break-keep">결제 창을 여는 중이에요</p>
          <p className="text-sm text-muted-foreground break-keep">로그인됐어요. 잠깐만 기다려 주세요.</p>
        </div>
      )}
      {checkoutEverOpened && (
      <CheckoutSheet
        key={checkoutRemountKey}
        open={showPayModal}
        /* 결제 진행 중 닫기 차단(`isPaying`)은 시트가 스스로 한다 — 종전 인라인 가드와 동일. */
        onOpenChange={setShowPayModal}
        /* 🔴 렌더 시점이 아니라 **누를 때** 읽는다 — 종전 인라인 코드와 같은 시점이다.
           렌더 값으로 굳히면 그 사이 채워진 dbStoryId를 놓쳐 주문이 다른 책에 붙는다. */
        resolveStoryId={() => sessionStorage.getItem("dbStoryId")}
        storyTitle={storyTitle}
        authorName={authorName}
        /* [점화 Phase 1 Task 2] 레거시(즉시인도) 화면 — 기본값과 같은 값이지만, "이 화면이
           레거시임"을 grep으로 바로 확인할 수 있게 명시한다(checkoutCopySplit.test.ts가 잠근다). */
        variant="legacy"
        /* dev 검수 키 "pay-checkout"은 결제 시트 **자체**를 보는 키라 어른확인을 통과한 채 연다
           (게이트 화면 검수는 "pay-gate"). 종전 `adultVerified` 초기값과 같은 식이다. */
        adultVerifiedInitially={devPopupKey === "pay-checkout" || quickPayFlow}
        loginFirst={quickPayFlow ? {
          onKakao: async (productKey) => {
            saveQuickPayAuto(sessionStorage, productKey, Date.now());
            return startKakaoForQuickPay(`/story-studio/preview?${QUICK_RESUME_PAY_PARAM}=1`);
          },
          onOtherLogin: () => {
            navigate(`/login?returnTo=${encodeURIComponent(`/story-studio/preview?${QUICK_RESUME_PAY_PARAM}=1`)}`);
          },
        } : undefined}
        autoStartProductKey={quickAutoPayKey}
        quickBook={quickPayFlow}
        onAutoStartSettled={() => setQuickResuming(false)}
        onBeforeCheckoutRedirect={backupPagesBeforeCheckout}
        onAlreadyPaid={handleAlreadyPaidOrder}
        onPaid={handleCheckoutPaid}
      />
      )}
    </div>
  );
};

export default PreviewStory;
