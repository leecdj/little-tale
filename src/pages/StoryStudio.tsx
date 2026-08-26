import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChoiceCards } from "@/components/ChoiceCards";
import { useSfx } from "@/hooks/useSfx";
// [사운드 팔레트 · DESIGN §12] 챗에 남은 uxSfx 큐는 카드 탭 ② 하나뿐이고, 그건 ChoiceCards 안에서 운다.
// (보내기 ③·도착 ④는 2026-08-03 폐지 — 한 턴에 네 소리가 대화를 덮었다.)
import { useBgm } from "@/hooks/useBgm";
import { useIsMobile } from "@/hooks/use-mobile";
import { Progress } from "@/components/ui/progress";
import { ProgressStars } from "@/components/ui/ProgressStars";
import { PieceTracker } from "@/components/ui/PieceTracker";
import { MomentReward, MOMENT_DURATION_MS } from "@/components/ui/MomentReward";
import { piecesForQuestion } from "@/lib/rewardPieces";
import { SelectableTile } from "@/components/ui/SelectableTile";
import { StudioChatLog } from "@/components/studio/StudioChatLog";
import { StageBackdrop } from "@/components/studio/StageBackdrop";
import {
  ArrowLeft,
  Save,
  BookOpen,
  Compass,
  Loader2,
  ImageIcon,
  Volume2,
  VolumeX,
  Music,
} from "lucide-react";
import { toChoiceOptions, type ChoiceOption } from "@/lib/choiceOptions";
import { slimVisualAnchorForApi } from "@/lib/slimVisualAnchor";
import { companionFallbackChoices } from "@/lib/companionBranchFallback";
import { companionWrapUpText } from "@/lib/companionWrapUp";
import { buildStoryQuestionPairsForApi } from "@/lib/storyQuestionPairs";
import { defaultReadAloud } from "@/lib/questionReadAloud";
import { fallbackSpeechText, lastSpeechCandidate } from "@/lib/ttsFallbackGate";
import { choiceCardArt } from "@/lib/choiceCardArt";
import { shouldOpenTitleDialog } from "@/lib/finaleTitleGate";
import { useQuestionAudio } from "@/hooks/useQuestionAudio";
import { useBubbleSequencer } from "@/hooks/useBubbleSequencer";
import { unlockAudioOnGesture, isAudioUnlocked, armUnlockOnFirstGesture } from "@/lib/audioUnlock";
import { ChatSoundNotice } from "@/components/ChatSoundNotice";
import { ChatStartGate } from "@/components/ChatStartGate";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import * as React from "react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { BuiltInCharacter } from "@/lib/characterModels";
import { Character, toEdgeCharacterPayload, type StoryBible as BookStoryBible, type FactPack, type PageOutline, type ConsistencyChecks, type PortraitAppearance, createStoryBible } from "@/lib/bookTypes";
import { pickRandomStyleIdx, generatePortrait } from "@/lib/portraitGeneration";
import { saveStory, updateSavedStory, getSavedStories, SavedStory } from "@/lib/storyStorage";
import {
  resolveAutoResumeStoryId,
  AUTO_RESUME_MARKER_KEY,
  resolveRestoreChoicePrompt,
  hasResumableProgress,
  resolveRestoreChoiceOptions,
  resolveCharacterPortraitUrl,
  resolveReplayPlan,
  dropReplayedQuestion,
  hasUnconsumedPreviewOffer,
} from "@/lib/storyResume";
import { shouldGuardStudioExit, shouldInterceptBrowserBack } from "@/lib/studioExitGuard";
import { shouldDuckBgm } from "@/lib/bgmDucking";
import { isTtsCircuitOpen } from "@/lib/ttsCircuit";
import {
  RETRY_BUBBLE_TEXT,
  retrySayBubbles,
  toChildSafeMessage,
  shouldAutoRetryFirstQuestion,
  FIRST_QUESTION_AUTO_RETRY_DELAY_MS,
} from "@/lib/errorInWorld";
import { supabase } from "@/integrations/supabase/client";
import { uploadPreviewCover, uploadAnchorImage } from "@/lib/uploadStoryImage";
import { writeStoryHandoff, stripDataUrlPreviews } from "@/lib/sessionHandoff";
import { createInProgressStory, saveProgress as dbSaveProgress, loadInProgress, type ProgressPayload } from "@/lib/storyPersistence";
import { bookAnswers } from "@/lib/companionAnswers";
import type { Json } from "@/integrations/supabase/types";
import { getQuestionCountForLevel, FREE_QUESTION_LIMIT, PREVIEW_AFTER_QUESTION, PREVIEW_OFFER_AFTER_QUESTION, PORTRAIT_PREFETCH_AFTER_QUESTION } from "@/lib/storyConstants";
import { initialPreviewProgress, nextPreviewProgress, PREVIEW_STAGE } from "@/lib/previewProgress";
import { worldMetaFromPreset } from "@/lib/bookTypes";
import { generateHelperPortrait, type HelperPortrait } from "@/lib/helperPortrait";
import { prefetchPortrait, takePrefetchedPortrait, type PortraitInputs, type PortraitRole } from "@/lib/portraitPrefetch";
import { previewSampleKey, canReusePreviewSample } from "@/lib/previewSamplePrefetch";
import { isSummaryUsable, type SceneSpecLite } from "@/lib/previewAsync";
import { buildPreviewOfferText } from "@/lib/previewOfferCopy";
import { fetchWithTimeout } from "@/lib/fetchWithTimeout";
import { downscaleDataUrl } from "@/lib/downscaleImage";
import { prewarmTurnAudio } from "@/lib/turnAudioCache";
import { isCompanionChatEnabled } from "@/lib/companionFlag";
import { stripQuestionForStoryHints } from "@/lib/questionTextForHints";
import { MascotReaction } from "@/components/MascotReaction";
import { pickReaction, type Reaction } from "@/lib/mascotReaction";
import { SceneInterstitial } from "@/components/SceneInterstitial";
import { GameStage } from "@/components/games/GameStage";
import { gameComponentFor, GAME_CLEAR_TONE } from "@/components/games/registry";
import { introGestureFor } from "@/components/games/introDemo";
import { GameErrorBoundary } from "@/components/games/GameErrorBoundary";
import { gameSlotFor, resolveGameSlot, slotBgKey, type GameSlot } from "@/lib/gameSlots";
import { prefetchGame, prefetchImage } from "@/components/games/registry";
import { armGameMusicDelay, setGameMusicMuted } from "@/components/games/gameMusic";
import { setGameAudioMuted } from "@/components/games/gameAudio";
import { PORTAL_MS, PORTAL_POOL_MS } from "@/components/games/portalTiming";

/**
 * [감사 P0-1] 미리보기 이동 전 BGM 페이드 시간. 게임 진입의 "뜸"(PORTAL_POOL_MS)과 같은
 * 길이를 쓴다 — 같은 fastFade 계수가 이 시간 안에 0에 닿도록 설계돼 있고(스펙 §2.5),
 * 소리가 물러나는 호흡을 앱 안에서 하나로 유지한다.
 */
const BGM_LEAVE_FADE_MS = PORTAL_POOL_MS;
import { GAME_FULLBG_SRC } from "@/components/games/gameAssets";
import { completedSceneIndex } from "@/lib/sceneProgress";
import { stageSceneKey } from "@/lib/backgroundSlots";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { readPendingStoryStart } from '@/lib/pendingStoryStart';
import { trackFunnel } from '@/lib/funnelClient';
import { devPopup, DEV_POPUP_SAMPLE, type DevPopupKey } from "@/lib/devPopupPreview";
import { shouldOfferPortraitReveal } from "@/lib/portraitReveal";
import { PortraitRevealOverlay } from "@/components/studio/PortraitRevealOverlay";
import { deterministicTitleSuggestions } from "@/lib/deterministicTitles";
import { m } from "motion/react";
import { buildEdgeHeaders } from "@/lib/edgeHeaders";
import { TTS_SESSION_ID_KEY } from "@/lib/q1VoicePrefetch";
import {
  LETTER_GLOW_MS,
  LETTER_SEQUENCE_MS,
  OFFER_NARRATION_EXTRA_CAP_MS,
  TEASER_STALL_CAP_MS,
  TEXT_DELAY_MS,
  letterGlowProgress,
  letterGlowStart,
  teaserReadMs,
} from "@/lib/previewLetterTiming";
import { startPreviewAdvance, type PreviewAdvanceHandle } from "@/lib/previewAdvance";
import { cropFullBleed } from "@/lib/fullBleedCrop";
import {
  prefetchTeaserNarration,
  playTeaserNarration,
  stopTeaserNarration,
} from "@/lib/teaserNarration";

/** [결정 1-C 2026-08-05] `choice`·`skipped` 제거 — 아이가 열지 않아도 편지는 온다. */
type PreviewOfferPhase = "generating" | "done";

/**
 * 말 → 편지 → 그림이 **순서대로** 일어나도록, 카드가 뜬 뒤 그림 공개까지 기다리는 최소 시간.
 * 값과 근거는 `lib/previewLetterTiming.ts` 하나에 있다(화면도 같은 파일을 읽는다).
 * 이보다 짧게 열면 아이는 편지를 본 적이 없다 — 프리페치가 끝나 있는 흔한 경우에 그림이
 * 그냥 튀어나오던 것이 옛 동작이고, 결정 1-A·3-B가 바꾼 것이 바로 그것이다.
 */
const waitForLetterArrival = (shownAt: number): Promise<void> => {
  const left = LETTER_SEQUENCE_MS - (Date.now() - shownAt);
  return left > 0 ? new Promise((res) => setTimeout(res, left)) : Promise.resolve();
};

/**
 * [표지=목표 반영] 표지를 만들기 전에 **조연 초상을 기다리는 상한**(ms).
 *
 * 리드타임은 보통 충분하다 — 초상은 Q3 답변 직후 시작되고 표지는 Q4에 답한 뒤에 만들어지므로
 * 아이가 카드를 읽고 고르는 한 턴이 통째로 벌린다. 이 상한은 그 턴이 유난히 짧았거나
 * 초상 생성이 느릴 때만 걸린다.
 *
 * 왜 무한정 기다리지 않는가: 표지는 결제 후크이고 늦으면 후크 자체가 죽는다. 그리고 조연이
 * 빠진 표지는 **회귀가 아니라 현행 동작**이다 — 잃는 것이 작고 얻는 것(빠른 표지)이 크다.
 */
const COVER_HELPEE_WAIT_MS = 6000;

/**
 * 티저 뒤 다음 질문 배달의 결과 (ADR-0037).
 *
 * boolean이 아닌 이유는 호출부가 **재시도로 풀릴 실패인지**를 갈라야 하기 때문이다.
 * 세 갈래가 서로 다른 대응을 부른다:
 *  - `ok`            성공 — 끝.
 *  - `busy`          실패가 아니라 **다른 호출이 처리 중**. 아무것도 하지 않는다(그 호출이 결과를 낸다).
 *  - `error` 유무    자동 재시도 판정의 입력(`shouldAutoRetryFirstQuestion`). 없으면 정체 불명 =
 *                    자동 재시도 금지(fail-closed) — 모르는 실패를 서버에 다시 던지지 않는다.
 */
interface FlushResult {
  ok: boolean;
  busy?: boolean;
  error?: unknown;
}

export interface Message {
  id?: string;
  text: string;
  isAI: boolean;
  /** [R6] 사용자 메시지의 API/book-gen용 순수 value (버블 표시는 text=display). 없으면 text 사용. */
  apiText?: string;
  /** 힌트 카드 선택으로 만든 답변 — 채팅에서 카드(사진+글귀)로 렌더. id 없으면 테마 글리프 폴백 */
  hintCard?: { id?: string };
  /** 4번째 질문 직후 채팅 안 미리보기 카드 / 에러 재시도 안내 —
   *  둘 다 "질문 아님" 마킹(질문-답변 페어링·이어하기 복원이 block 유무로 질문을 판정).
   *  ⚠️ portrait-reveal은 제거됐다 — 초상은 이제 메시지가 아니라 아바타 탭으로 공개한다
   *  (뜬금없는 등장 제거, 2026-07-31). 옛 저장본에 남아 있어도 block 있는 AI 메시지는
   *  질문으로 안 잡히므로 하위호환 안전. */
  block?: "preview-offer" | "retry-notice" | "portrait-reveal";
  /**
   * [T5] 이 실패 버블에 **재시도 버튼**을 붙인다. `block: "retry-notice"`만으로 분기하면 안 된다 —
   * 그 블록은 중간 턴 실패(`recoverTurnInWorld`)에도 쓰이는데 거긴 이전 카드가 복원돼 버튼이 불필요하다.
   * 지금 값은 Q1 하나뿐이지만, "어떤 재시도인가"를 이름으로 들고 있어야 나중에 섞이지 않는다.
   */
  retryAction?: "first-question" | "preview-advance";
  previewPhase?: PreviewOfferPhase;
  previewProgress?: number;
  previewProgressLabel?: string;
  previewStoryText?: string;
  previewImageUrl?: string;
  /** companion-native: 질문을 나눠 보여줄 버블 (히스토리 유지용) */
  sayBubbles?: string[];
  /**
   * [T2] 그 질문에 **실제로 표시한** 선택 카드 2장 — 이어하기가 이걸 그대로 되살린다.
   *
   * 메시지에 매다는 이유: `messages`는 localStorage와 DB `stories.messages`(JSONB) 양쪽에
   * 이미 실려 다니므로 스키마 변경 0으로 두 이어하기 경로가 동시에 커버된다.
   * (`SavedStory`에 별도 필드를 파면 로컬만 살고 DB 이어하기는 계속 폴백으로 떨어진다.)
   * 없으면 = 이 필드 이전에 저장된 옛 기록 → 기존 폴백 경로 그대로.
   */
  choices?: ChoiceOption[];
}

/**
 * dev 시각 검수용 티저 시드 — `?_popup=teaser-offer|teaser-wait|teaser-done`.
 * 프로덕션에서는 `devPopup()`이 항상 null이라 빈 배열이다(죽은 코드).
 * 세 얼굴을 각각 띄울 수 있어야 "편지 하나가 도착·대기·개봉을 잇는가"를 눈으로 볼 수 있다.
 * (`teaser-offer` = 막 도착한 순간 = 진행률 바닥. 선택 단계는 2026-08-05에 사라졌다.)
 */
function devPopupTeaserSeed(key: DevPopupKey | null): Message[] {
  if (key === "teaser-offer") {
    return [{
      id: "dev-teaser",
      text: buildPreviewOfferText("씩씩한 강아지랑 함께 가기"),
      isAI: true,
      block: "preview-offer",
      previewPhase: "generating",
      previewProgress: 8,
      previewProgressLabel: "편지가 도착했어!",
    }];
  }
  if (key === "teaser-wait") {
    return [{
      id: "dev-teaser",
      text: buildPreviewOfferText("씩씩한 강아지랑 함께 가기"),
      isAI: true,
      block: "preview-offer",
      previewPhase: "generating",
      previewProgress: 62,
      previewProgressLabel: "그림을 그리고 있어!",
    }];
  }
  if (key === "teaser-done") {
    return [{
      id: "dev-teaser",
      text: "",
      isAI: true,
      block: "preview-offer",
      previewPhase: "done",
      previewProgress: 100,
      previewImageUrl: DEV_POPUP_SAMPLE.teaserImageUrl,
      previewStoryText: DEV_POPUP_SAMPLE.teaserStoryText,
    }];
  }
  return [];
}

/** [T2] 이미 붙어 있는 카드와 같은가 — 같으면 메시지를 건드리지 않아 불필요한 리렌더·재저장이 없다. */
function sameChoices(a: ChoiceOption[] | undefined, b: readonly ChoiceOption[]): boolean {
  return (
    !!a &&
    a.length === b.length &&
    a.every((o, i) => o.display === b[i].display && o.value === b[i].value && o.id === b[i].id)
  );
}

function pickSayBubbles(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const bubbles = raw.filter((b): b is string => typeof b === "string" && b.trim().length > 0);
  return bubbles.length > 0 ? bubbles : undefined;
}

function buildAiQuestionMessage(id: string, text: string, sayBubblesRaw?: unknown): Message {
  const sayBubbles = pickSayBubbles(sayBubblesRaw);
  return {
    id,
    text,
    isAI: true,
    ...(sayBubbles ? { sayBubbles } : {}),
  };
}

/** 짝수 인덱스=AI 가정은 미리보기 등 연속 AI 메시지에서 깨짐 → 순회로 Q/A만 추출.
 *  block 있는 메시지(미리보기 카드·재시도 안내)는 질문이 아님 — 답변 기록의 question 오염 방지. */
function getLastStoryQuestionMessage(msgs: Message[]): Message | null {
  for (let i = msgs.length - 1; i >= 0; i--) {
    const m = msgs[i];
    if (m.isAI && !m.block) return m;
  }
  return null;
}

// buildStoryQuestionPairsForApi — src/lib/storyQuestionPairs.ts로 추출 (R6 apiText 지원 + 순수 테스트).

/** 캐릭터 생성 초상(data URL) — Gemini 멀티모달 참조용 */
function pickCharacterPortraitDataUrl(
  visualBible: unknown,
  customCharacter?: Character,
): string | undefined {
  const va = (visualBible as BookStoryBible | null)?.visualAnchor?.selectedImageUrl;
  if (typeof va === "string" && va.startsWith("data:")) return va;
  const av = customCharacter?.avatarImageUrl;
  if (typeof av === "string" && av.startsWith("data:")) return av;
  return undefined;
}

// Convert custom Character to BuiltInCharacter format
const convertToBuiltInCharacter = (
  character: Character,
  title: string,
  theme: string,
  /** 초상 URL — 이어하기 저장분은 `avatarImageUrl`이 비어 있어 storyBible에서 온다(`resolveCharacterPortraitUrl`) */
  portraitUrl?: string,
): BuiltInCharacter => {
  const typeDescriptions: Record<string, string> = {
    'child': '어린이',
    'animal': '동물',
    'dinosaur': '공룡',
    'fairy': '요정',
    'robot': '로봇',
    'wizard': '마법사',
  };

  return {
    // 프리셋 삭제(2026-07-31) 후 `BuiltInCharacterId`는 'custom' 하나뿐 — 캐스트가 필요 없다.
    id: 'custom',
    name: character.name,
    authorName: character.authorName,
    description: `${typeDescriptions[character.type]} 친구`,
    color: 'from-primary to-secondary',
    imageUrl: portraitUrl ?? character.avatarImageUrl,
    intro: `${character.name}는 ${typeDescriptions[character.type]} 친구예요. 시그니처 아이템은 ${character.signatureItem}이에요!`,
    personality: '따뜻하고 상냥해요',
    dream: `${theme} 이야기 속에서 멋진 모험을 하고 싶어요!`,
    likes: '새로운 모험, 친구들과 놀기, 재미있는 이야기',
  };
};

/**
 * Backend 에러 → 사용자에게 보여줄 한국어.
 *
 * ⚠️ [감사 W2-5] 예전엔 마지막 줄이 `return rawMessage`였다 — 3개 패턴만 잡고
 * **나머지는 원문을 그대로 아이 화면에 띄웠다**("Failed to fetch", "[object Object]",
 * Supabase 영문 등). 화이트리스트 매퍼(`toChildSafeMessage`)로 위임해 **원문 유출 0**을 보장한다.
 * 진단 원문은 호출부의 `console.error`에 남으므로 디버깅은 그대로다.
 */
const friendlyErrorDescription = (rawMessage: string | undefined, fallback: string): string => {
  if (!rawMessage) return fallback;
  // OpenAI 관련은 이 앱 고유 문구를 유지(매퍼의 일반 5xx 문구보다 구체적)
  if (/openai/i.test(rawMessage) || /API error/i.test(rawMessage)) {
    return "AI가 잠시 멈칫했어요. 다시 시도해주세요.";
  }
  return toChildSafeMessage(rawMessage, fallback);
};

type BranchHintType = "direction" | "answer";

async function fetchStoryBranchChoices(
  questionText: string,
  params: {
    character: BuiltInCharacter;
    customCharacter?: Character;
    storyTheme?: string;
    storyLevel?: string;
    previousAnswers: Array<{ question: string; answer: string }>;
    currentQuestionNumber?: number;
    totalQuestions?: number;
  },
): Promise<{ hintsList: [ChoiceOption, ChoiceOption]; hintType: BranchHintType }> {
  const {
    character,
    customCharacter,
    storyTheme,
    storyLevel,
    previousAnswers,
    currentQuestionNumber,
    totalQuestions,
  } = params;
  const base = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const fallback = (): { hintsList: [ChoiceOption, ChoiceOption]; hintType: BranchHintType } => ({
    hintsList: toChoiceOptions(undefined),
    hintType: "direction",
  });
  if (!base || !key) return fallback();
  // Sprint 3.3 진단 — story-hints latency
  const tStart = performance.now();
  try {
    const res = await fetchWithTimeout(
      `${base}/functions/v1/story-hints`,
      {
        method: "POST",
        headers: await buildEdgeHeaders(),
        body: JSON.stringify({
          currentQuestion: stripQuestionForStoryHints(questionText),
          previousAnswers: previousAnswers.map(({ question, answer }) => ({
            question: stripQuestionForStoryHints(question),
            answer,
          })),
          character: toEdgeCharacterPayload(character, customCharacter),
          storyTheme: storyTheme || "adventure",
          storyLevel: storyLevel || "sprout",
          currentQuestionNumber,
          totalQuestions,
          childName: isCompanionChatEnabled() ? (customCharacter?.authorName ?? undefined) : undefined,
        }),
      },
      25_000,
    );
    const tFirstByte = performance.now();
    console.info(`[FE story-hints Q${currentQuestionNumber}] TTFB=${(tFirstByte - tStart).toFixed(0)}ms`);
    if (!res.ok) return fallback();
    const data = await res.json();
    // story-hints returns string[] in hintsList; toChoiceOptions normalizes it
    const rawList = Array.isArray(data.hintsList)
      ? data.hintsList.map((x: unknown) => String(x).trim()).filter(Boolean)
      : [];
    const normalized = toChoiceOptions(rawList);
    const ht: BranchHintType = data.hintType === "answer" ? "answer" : "direction";
    // Only succeed if we got 2 valid choices (not DEFAULT fallback from empty input)
    if (rawList.length >= 2) {
      console.info(`[FE story-hints Q${currentQuestionNumber}] TOTAL=${(performance.now() - tStart).toFixed(0)}ms`);
      return { hintsList: normalized, hintType: ht };
    }
  } catch (e) {
    console.warn("story-hints failed", e);
  }
  return fallback();
}

type BranchChoicesContext = {
  character: BuiltInCharacter | null | undefined;
  customCharacter?: Character;
  storyTheme?: string;
  storyLevel?: string;
  previousAnswers: Array<{ question: string; answer: string }>;
  currentQuestionNumber?: number;
  totalQuestions?: number;
};

/** story-hints 결과 또는 기본 선택지(마지막 질문 포함 동일). */
async function resolveBranchChoices(
  questionPlain: string,
  ctx: BranchChoicesContext,
): Promise<{ hintsList: [ChoiceOption, ChoiceOption]; hintType: BranchHintType }> {
  if (!ctx.character) {
    return { hintsList: toChoiceOptions(undefined), hintType: "direction" };
  }
  return fetchStoryBranchChoices(questionPlain, {
    character: ctx.character,
    customCharacter: ctx.customCharacter,
    storyTheme: ctx.storyTheme,
    storyLevel: ctx.storyLevel,
    previousAnswers: ctx.previousAnswers,
    currentQuestionNumber: ctx.currentQuestionNumber,
    totalQuestions: ctx.totalQuestions,
  });
}

const StoryStudio = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { isLoggedIn } = useAuth();
  const location = useLocation();
  // ⚠️ searchParams는 dev 전용 theme 오버라이드(:385)가 계속 쓴다 — 지우지 말 것.
  //    `?character=` 읽기는 프리셋 삭제(2026-07-31)로 함께 제거됐다.
  const [searchParams] = useSearchParams();

  /**
   * `location.state`가 없으면 세션에 남긴 시작 의도로 복원한다.
   *
   * 왜: state는 그 history 항목의 메모리라 **다른 사이트를 거쳐 돌아오면 사라진다**
   * (로그인 왕복·새 탭·주소 직접 입력). 복원이 없으면 아래 `generateFirstQuestion`이
   * "캐릭터를 찾을 수 없습니다"로 홈에 튕긴다 — 고르던 캐릭터가 통째로 날아간다.
   * 만료·손상 검증은 `pendingStoryStart.ts`가 한다(엉뚱한 캐릭터로 시작하지 않도록).
   */
  const restoredStart = useMemo(
    () => (location.state ? null : readPendingStoryStart(
      typeof sessionStorage !== 'undefined' ? sessionStorage : undefined,
      Date.now(),
    )),
    // location.state는 마운트 시점 값으로 충분하다(라우트 진입마다 새 마운트)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // [계측] 세션에서 시작 의도가 복원됐다 = 대개 **로그인 왕복에서 돌아온 것**.
  // chat_gate_blocked 대비 비율이 게이트 회수율이다 — 낮으면 게이트가 이탈을 만든 것.
  // ⚠️ 한계: 이 경로는 주소 직접 입력·새 탭에서도 열려 **과대계상**된다. 게이트가 켜진
  //    구간에서는 그 둘이 소수라 비율 판단에는 쓸 만하지만, 절대값으로 읽지 말 것.
  //    useMemo를 순수하게 두려고 effect로 분리했다.
  useEffect(() => {
    if (restoredStart) trackFunnel('chat_gate_returned');
    // 마운트 1회 — restoredStart는 마운트 시점에 확정된다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * 언락 상태는 **모듈 변수**라 풀 페이지 로드로 소멸한다. 평소엔 홈의 "시작" 탭 제스처 안에서
   * 언락하고 SPA 이동이라 유지되는데, **로그인하러 다른 사이트에 다녀오면 그 제스처가 없다**
   * → iOS가 Q1 음성·진입 BGM을 거부한다(T2가 뿌리 뽑은 "진입~Q1 무음"의 재현).
   * 이미 언락됐으면 아무것도 하지 않으므로 정상 경로 비용은 0이다. 새로고침·북마크 진입도 같은 이득.
   */
  useEffect(() => armUnlockOnFirstGesture(), []);

  /**
   * 리다이렉트 복귀(카카오 로그인·새로고침)로 오디오 언락이 소실된 상태 — 시작 관문을 띄운다.
   * 판정과 근거는 아래 첫 질문 effect의 주석에 있다. 정상 경로에서는 영원히 false다.
   */
  const [needsStartGesture, setNeedsStartGesture] = useState(false);
  /** Q1 생성 1회 가드 — 관문 해제로 effect가 재실행되므로 ref 없이는 두 번 생성된다. */
  const didStartFirstQuestionRef = useRef(false);
  /**
   * [T5] Q1 생성 실패 복구용 3종.
   * - `firstQuestionAttemptRef`: 자동 재시도 상한(1회) 카운터. 아이가 버튼을 누르면 0으로 되돌린다 —
   *   직접 누른 재시도는 새로운 시도이므로 자동 1회를 다시 얻는 게 맞다.
   * - `firstQuestionRetryTimerRef`: 언마운트 정리용(대기 중 나가면 죽은 타이머가 setState를 부른다).
   * - `generateFirstQuestionRef`: 타이머·버튼이 **최신 클로저**를 부르게 한다. 직접 참조하면
   *   선언 순서상 TDZ이고, deps에 넣으면 identity가 매 렌더 바뀐다(finishGame과 같은 패턴).
   */
  const firstQuestionAttemptRef = useRef(0);
  const firstQuestionRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const generateFirstQuestionRef = useRef<(() => Promise<void>) | null>(null);

  // 캐릭터는 항상 커스텀이다 — 프리셋 6종과 `?character=` 폴백은 삭제됐다(2026-07-31).
  const customCharacter = (location.state?.character ?? restoredStart?.character) as Character | undefined;
  const storyTitle = location.state?.title as string | undefined;
  const storyTheme =
    // [§11.4 dev 시드 오버라이드] 짝: seed 오버라이드(variationSeed 초기화 주석 참조)와 함께 쓴다
    (import.meta.env.DEV ? searchParams.get("theme") ?? undefined : undefined) ??
    (location.state?.theme as string | undefined) ?? restoredStart?.theme;
  const storyLanguage = (location.state?.language as string | undefined) ?? restoredStart?.language;
  const storyLevel = (location.state?.level as string | undefined) ?? restoredStart?.level;
  
  const [messages, setMessages] = useState<Message[]>(() =>
    // dev `?_popup=teaser-offer|teaser-wait|teaser-done` — 봉투 3단계를 실제 생성 없이 그대로 띄운다.
    // 이 카드는 Q4 실플레이 + 이미지 생성을 거쳐야만 도달해 지금까지 화면 검수가 사실상 불가능했다
    // (팝업 7종을 같은 이유로 devPopupPreview가 이미 해결했다 — 같은 패턴·같은 DEV 가드).
    devPopupTeaserSeed(devPopup()),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [currentQuestion, setCurrentQuestion] = useState(1);
  const [currentStoryId, setCurrentStoryId] = useState<string | null>(null);
  /**
   * `currentStoryId`의 ref 미러.
   * `saveProgressToDb`는 async 클로저라 state를 읽으면 낡은 값을 볼 수 있다.
   * 로컬 기록 ↔ DB row 매핑 보정이 이 값에 의존하므로 ref로 동기 추적한다.
   */
  const currentStoryIdRef = useRef<string | null>(null);
  /** [장면 대본] optionId?: 선택된 카드가 팔레트 id를 가졌으면(branchHintOptions.id) 보존 — 서버 deriveGameStateV2가 소비. */
  const [answers, setAnswers] = useState<Array<{ question: string; answer: string; source?: "hint"; optionId?: string }>>([]);
  // dev 전용 `?_popup=title|exit|save` — 실제 팝업을 그대로 연다(devPopupPreview.ts).
  const devPopupKey = devPopup();
  const [showTitleSelection, setShowTitleSelection] = useState(devPopupKey === 'title');
  const [showSaveLoginDialog, setShowSaveLoginDialog] = useState(devPopupKey === 'save');
  /** [이탈 가드] 답변≥1에서 뒤로가기 오탭 시 확인 — 4-6세 오탭=세션 소실 방지 (studioExitGuard.ts) */
  const [showExitConfirm, setShowExitConfirm] = useState(devPopupKey === 'exit');
  // 제목 팝업은 요약·후보 제목이 본문이라, 비어 있으면 검수할 화면이 사실상 없다 → 샘플 주입.
  const [storySummary, setStorySummary] = useState(
    devPopupKey === 'title' ? DEV_POPUP_SAMPLE.summary : '',
  );
  const [titleSuggestions, setTitleSuggestions] = useState<string[]>(
    devPopupKey === 'title' ? [...DEV_POPUP_SAMPLE.titleSuggestions] : [],
  );
  const [selectedTitle, setSelectedTitle] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  // v4.0: Enhanced summary data
  const [factPack, setFactPack] = useState<FactPack | null>(null);
  const [outline20, setOutline20] = useState<PageOutline[]>([]);
  const [storyBible, setStoryBible] = useState<BookStoryBible | null>(() => location.state?.storyBible ?? null);
  const [consistencyChecks, setConsistencyChecks] = useState<ConsistencyChecks | null>(null);
  /** 요약 storyBible로 덮어써도 유지 — 캐릭터 Step2 시각 앵커(초상·화풍). 20p·미리보기 이미지 일관성에 사용 */
  const visualAnchorBibleRef = useRef<unknown>(location.state?.storyBible ?? null);

  /**
   * ⚠️ `storyBible` 선언 **뒤**에 있어야 한다 — 챗 아바타 초상이 거기서 온다.
   * 이어하기 저장분엔 `customCharacter.avatarImageUrl`이 거의 항상 비어 있어서
   * 그것만 읽으면 아이가 만든 캐릭터 대신 이모지 글리프가 뜬다(T1 사고). 근거·경위는
   * `resolveCharacterPortraitUrl` 주석. ref가 아니라 state를 읽는 이유 = 초상 도착 시 리렌더가 필요.
   */
  const character: BuiltInCharacter | null = customCharacter
    ? convertToBuiltInCharacter(
        customCharacter,
        storyTitle || '',
        storyTheme || '',
        resolveCharacterPortraitUrl(customCharacter, storyBible),
      )
    : null;
  /**
   * [표지=목표 반영 2026-08-01] 표지에 세울 조연의 이름 + **초상 프리페치에 쓴 입력 그대로**.
   * 티저가 `takePrefetchedPortrait("helpee", inputs)`로 꺼낼 때 입력이 한 글자라도 다르면
   * null이 돌아온다(잘못 그려둔 조연 재사용 방지 계약). 그래서 계산식을 복제하지 않고 기억한다.
   * null이면 이 세션은 표지에 조연을 세우지 않는다(사물 목표이거나 구 edge 배포).
   */
  const coverHelpeeRef = useRef<{ name: string; inputs: PortraitInputs } | null>(null);
  // Phase 2: DB write-through — 진행중 동화를 sessionStorage뿐 아니라 DB에도 영속화 (탭닫기/기기변경 복원용)
  const dbStoryIdRef = useRef<string | null>(null);
  const creatingDbRef = useRef(false);
  // Phase 2: MyLibrary '이어하기'로 들어온 진행중 동화 복원을 1회만 수행
  const didResumeRef = useRef(false);

  // Task 2: 백그라운드 초상 생성용 refs
  const portraitUuidRef = useRef<string>(crypto.randomUUID());
  /**
   * 이 세션에서 **배정된** 화풍 슬롯. null = 아직 배정 전이거나 이어하기 세션(아래 effect를
   * 건너뛴다). 0으로 초기화하지 않는 이유: 이어하기 때 0이 들어 있으면 자동저장이 DB의 원래
   * 배정을 3D(0)로 덮어써 화풍별 결제율이 통째로 0번에 쏠린다.
   */
  const portraitStyleIdxRef = useRef<number | null>(null);
  const portraitPromiseRef = useRef<Promise<string> | null>(null);

  /** 초상 URL(+Vision 외모 JSON)을 시각앵커·캐릭터에 전파(P0 일관성. 텍스트 LOCK 관통 — appearance는 있을 때만 병합). */
  const patchPortraitUrl = React.useCallback((url: string, appearance?: PortraitAppearance) => {
    const vb = visualAnchorBibleRef.current as
      { visualAnchor?: { selectedImageUrl?: string; appearance?: PortraitAppearance } } | null;
    if (vb?.visualAnchor) {
      vb.visualAnchor.selectedImageUrl = url;
      if (appearance) vb.visualAnchor.appearance = appearance;
    }
    setStoryBible((prev) => {
      const base = prev ?? (visualAnchorBibleRef.current as BookStoryBible | null);
      if (!base?.visualAnchor) return prev;
      return {
        ...base,
        visualAnchor: {
          ...base.visualAnchor,
          selectedImageUrl: url,
          ...(appearance ? { appearance } : {}),
        },
      };
    });
    if (customCharacter) customCharacter.avatarImageUrl = url; // 미리보기 참조 폴백 경로
  }, [customCharacter]);

  useEffect(() => {
    const vb = (location.state as { storyBible?: BookStoryBible } | undefined)?.storyBible;
    if (vb && typeof vb === "object" && vb.visualAnchor) {
      visualAnchorBibleRef.current = vb;
    }
  }, [location.state]);

  // [자동복원] 같은 내비게이션 엔트리(location.key)의 새로고침인지 렌더 시점에 1회 판정.
  // effect 실행 순서상 초상 생성 effect가 mount 복원 effect보다 먼저 돌기 때문에,
  // 두 effect가 이 공유 판정을 봐야 "복원될 세션인데 초상을 재생성"하는 레이스가 안 생긴다.
  const autoResumeStoryRef = React.useRef<SavedStory | null | undefined>(undefined);
  if (autoResumeStoryRef.current === undefined) {
    const autoResumeId = resolveAutoResumeStoryId(
      location.key,
      sessionStorage.getItem(AUTO_RESUME_MARKER_KEY),
    );
    const saved = autoResumeId ? getSavedStories().find((s) => s.id === autoResumeId) : undefined;
    autoResumeStoryRef.current = saved?.messages?.length ? saved : null;
  }

  // [S13] 초상 탄생 리빌 대기열 — 생성 성공 시 URL이 실리고, 조용한 순간(사고 시간)에
  // 1회 챗 메시지로 데뷔한다(삽입 effect는 sfx 정의 뒤에). 실패/복원 세션은 null 유지 = 리빌 없음.
  const [portraitRevealUrl, setPortraitRevealUrl] = useState<string | null>(null);
  /** 아이가 초상을 한 번 열었는가 — 열고 나면 어포던스(빛)를 거둔다(다시 조르지 않는다) */
  const [portraitOpened, setPortraitOpened] = useState(false);
  /** 지금 초상 공개 오버레이가 떠 있는가 */
  const [portraitOverlayOpen, setPortraitOverlayOpen] = useState(false);

  // Task 2: 진입 시 백그라운드 초상 생성 (신규 스토리 전용 — 이어하기/재방문 시 스킵)
  // 초상 생성엔 원본 Character(customCharacter)를 쓴다 — character는 BuiltInCharacter라
  // type·signatureItem이 없어 초상 payload가 비어버린다. (built-in 프리셋은 customCharacter 없음 → 스킵)
  useEffect(() => {
    const c = customCharacter;
    if (!c) return;
    // resume/결제복귀/새로고침 자동복원 세션은 이미 초상이 있음(복원됨) → 재생성 금지
    // (effect 순서상 ref가 아직 null이라 existing 가드만으론 못 막음)
    if (location.state?.resumeStory || location.state?.hasPaid || autoResumeStoryRef.current) return;
    // 이미 초상 있으면(이어하기/재방문) 재생성 금지
    const existing = (visualAnchorBibleRef.current as { visualAnchor?: { selectedImageUrl?: string } } | null)
      ?.visualAnchor?.selectedImageUrl;
    if (existing && existing.trim().length > 0) return;
    if (portraitPromiseRef.current) return; // 이미 시작됨

    const styleIdx = pickRandomStyleIdx(Math.random());
    portraitStyleIdxRef.current = styleIdx;

    // 시각앵커 bible 구성(초상 URL 빈값, artStyle=styleIdx). StoryStudio가 소유.
    if (!visualAnchorBibleRef.current) {
      const bible = createStoryBible(c, "", styleIdx);
      visualAnchorBibleRef.current = bible;
      setStoryBible((prev) => prev ?? bible);
    }

    portraitPromiseRef.current = generatePortrait(c, portraitUuidRef.current, styleIdx)
      .then(({ url, appearance }) => {
        patchPortraitUrl(url, appearance);
        // [S13 · 감사 C-2] 탄생 리빌 후보 등록 — **신규 생성 경로에서만**(복원·이어하기는
        // 이 then을 안 탄다 = 재리빌 없음). 실제 삽입은 조용한 순간 게이트 effect가 한다.
        // 실패는 이 then에 안 오므로 자동 fail-open — 리빌 없이 기존 폴백 경로 그대로.
        setPortraitRevealUrl(url);
        return url;
      })
      .catch((e) => { console.warn("[portrait] background gen failed:", e); throw e; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customCharacter]);

  /** 티저 오퍼(Q4 답 직후)에 쓸 Q&A 스냅샷 (답 3개 — 내용은 항상 Q1~Q3) */
  const previewEligibleAnswersRef = useRef<Array<{ question: string; answer: string; optionId?: string }> | null>(null);
  /** 이번 세션에서 이미 몰기 시작한 티저 카드 id — 복원 감시(아래 effect)의 중복 착수 방지. */
  const drivenPreviewCardsRef = useRef<Set<string>>(new Set());
  /**
   * [티저 선생성 2026-07-20 → 타이밍 이동 2026-07-22] Q3에 답한 직후 착수하고, 오퍼는 Q4 답변
   * 후에 띄운다 — Q4를 읽고 답하는 시간이 생성(~18-23초)을 흡수해 오퍼 탭 시 즉시 공개된다.
   * generate·skip 두 경로가 이 하나를 재사용(dedup) — 생성은 어차피 무조건 일어나므로 비용 0.
   * key = 착수 시점 qa의 지문(동일 입력이면 재사용, 달라지면 새로).
   */
  const previewSamplePrefetchRef = useRef<{
    key: string;
    promise: Promise<{ storyText: string; imageUrl: string }>;
    /** 파이프라인이 진행하며 갱신하는 실제 단계 — 대기 표시가 진짜 라벨을 읽는다. */
    stage: { label: string; progress: number };
  } | null>(null);
  /** Q4 답 후 오퍼만 보여주고, 선택 뒤 story-questions(Q5) 호출에 쓸 컨텍스트 */
  const pendingQuestionAfterPreviewRef = useRef<Array<{ question: string; answer: string }> | null>(null);
  /** flushPendingQuestionAfterPreview 진행 중 가드 — 더블탭 이중 fetch 방지 */
  const flushingPendingQuestionRef = useRef(false);
  /**
   * [ADR-0037] 그림이 열린 뒤 다음 질문을 여는 **문**. 버튼이 사라진 자리를 이 게이트가 맡는다.
   * 판정 로직은 `lib/previewAdvance.ts`(주입 가능·테스트가 네 경로를 실제로 실행한다).
   */
  const previewAdvanceRef = useRef<PreviewAdvanceHandle | null>(null);
  /** 배달 실패 후 조용한 1회 재시도 타이머 — 언마운트에서 걷어야 유령 fetch가 안 남는다. */
  const previewAdvanceRetryTimerRef = useRef<number | null>(null);
  const [hasShownPreviewSample, setHasShownPreviewSample] = useState(false);
  const [hasPaid, setHasPaid] = useState(() => sessionStorage.getItem('hasPaid') === 'true');

  /** [변주시드] 0-3 — companion 재플레이 변주 (배경·goal/helper 후보 로테이션).
   * 새 세션은 홈 시작 클릭에서 확정한 시드(state) 우선 — Q1 오디오 선주문과 동일 시드 보장.
   * state 없으면 랜덤, 이어하기는 저장값 복원. 배경 일관성 자체는 백엔드 Q1 역파생이 보증. */
  const [variationSeed, setVariationSeed] = useState<number>(() => {
    // [§11.4 dev 시드 오버라이드] 인스토리 E2E용 — 프로덕션 빌드에선 죽은 가지(import.meta.env.DEV).
    // GameDemo `?slot=`은 격리 렌더라 variant 배선(onSelect→cardIdx→resolve)을 검증 못 한다 —
    // 실챗 파이프라인을 태우려면 시드를 고정할 수단이 필요하다. 예: /create-story?theme=magic&seed=2
    if (import.meta.env.DEV) {
      const q = new URLSearchParams(window.location.search).get("seed");
      if (q !== null && /^\d$/.test(q)) return Number(q) % 4;
    }
    // state가 없으면 복원값(로그인 왕복 등) — 시드가 바뀌면 Q1 오디오 선주문과 실제 Q1이 어긋난다.
    const s = (location.state as { variationSeed?: unknown } | null)?.variationSeed
      ?? restoredStart?.variationSeed;
    return typeof s === "number" && Number.isFinite(s) ? ((Math.floor(s) % 4) + 4) % 4 : Math.floor(Math.random() * 4);
  });
  /** story-hints / companion 인라인 힌트. D2: {display,value}[] 형태 */
  const [branchHintOptions, setBranchHintOptions] = useState<ChoiceOption[]>([]);
  /**
   * [계측 2026-08-01] 화면에 오른 선택지에 **그림 없는 카드**가 섞이면 보고한다.
   *
   * `choiceCardArt`는 optionId가 있으면 언제나 이미지를 돌려주므로(id 없음 = 즉시 글리프),
   * id 결손은 곧 "이 턴이 팔레트 저작본이 아니라 폴백으로 떨어졌다"는 뜻이다. 즉 이 지표는
   * 그림 결손이 아니라 **챗 턴 폴백률**을 센다. `trackFunnel`이 세션 1회로 거르므로
   * "폴백을 한 번이라도 겪은 세션 비율"이 된다.
   *
   * ⚠️ 왜 setter를 감싸지 않고 effect인가 — 선택지는 companion에서 **유일한 입력 수단**이라
   * 표시 경로에 손을 대면 회귀 시 제품이 멈춘다. 관측은 렌더 뒤 부수효과로만 붙이고
   * setter 호출부 4곳은 **바이트 동일**로 남긴다(계측이 본 흐름을 죽이지 않는다는 계약).
   */
  useEffect(() => {
    if (branchHintOptions.length > 0 && branchHintOptions.some((o) => !o.id)) {
      trackFunnel("hint_card_art_missing");
    }
  }, [branchHintOptions]);
  const [branchHintType, setBranchHintType] = useState<BranchHintType>("direction");
  const [branchHintsFetching, setBranchHintsFetching] = useState(false);
  // companion ON(D2): 기본 열림 — 선택지가 유일한 입력 수단. OFF: 기본 숨김 — 💡 클릭 시 표시.
  const [branchHintsOpen, setBranchHintsOpen] = useState(false);
  /** companion-native 응답의 버블 배열(sayBubbles). 없으면 question join 사용. Task 9 시퀀서가 소비. */
  const [sayBubbles, setSayBubbles] = useState<string[]>([]);
  /** D7: 지금까지 reveal된 버블 수 (0 = 없음, 1..N = 순차 노출). sayBubbles 없으면 무관. */
  const [revealedBubbleCount, setRevealedBubbleCount] = useState(0);
  /** D7: 마지막 버블 완료 후 선택지 카드 표시 허가. sayBubbles 없으면 즉시 true. */
  const [choicesReady, setChoicesReady] = useState(true);
  const branchHintsRequestGenRef = useRef(0);
  const ageGroup: '4-6' | '6-8' =
    storyLevel === 'strong' || storyLevel === '6-8' ? '6-8' : '4-6';
  const writerLevel: 'sprout' | 'strong' = ageGroup === '4-6' ? 'sprout' : 'strong';

  // 세션 상태만 — 영구 저장 안 함. 과거엔 localStorage(lt_read_aloud)에 OFF가 영구 저장돼
  // "새 스토리인데 음성이 안 나오는" 혼선 유발(2026-07-11) → 새 세션은 항상 레벨 기본값(Sprout=ON).
  const [readAloud, setReadAloud] = useState<boolean>(() => defaultReadAloud(writerLevel));

  // TTS rate-limit 버킷용 세션 ID — 고정 "anon" fallback은 전 유저가 한 버킷을 공유해
  // 누적 한도 초과 시 모든 새 스토리의 읽어주기가 영구 429 (2026-07-11 무음 인시던트).
  // [보안 8단계 P0-4] 프리페치가 남긴 네임스페이스를 이어받는다 — 이름 든 문장은
  // `{storyId}/q-{hash}.mp3`로 스코프되므로 값이 다르면 캐시 워밍이 무효가 된다.
  const ttsSessionIdRef = useRef(
    (() => {
      try {
        const fromPrefetch = sessionStorage.getItem(TTS_SESSION_ID_KEY);
        if (fromPrefetch) return fromPrefetch;
      } catch { /* 프라이빗 모드 — 아래 폴백 */ }
      return `pre-${crypto.randomUUID()}`;
    })(),
  );

  const sfx = useSfx();

  // [감사 P1 B-1] 챗 음소거를 게임 오디오(신스 SFX·프로시저럴 BGM)에도 동기화.
  // setGameAudioMuted/setGameMusicMuted는 정의만 있고 호출부 0건이라, 부모가 끈 소리가
  // 게임 진입 순간 앱 내 최대 음량(마스터 0.39)으로 부활했다. 게임 active 여부와
  // 무관하게 모듈 플래그만 세팅(무해). ※ "게임 중 뮤트 UI 없음"은 별개 과제(미해결).
  useEffect(() => {
    setGameAudioMuted(sfx.muted);
    setGameMusicMuted(sfx.muted);
  }, [sfx.muted]);

  // [게임화 1단계] 선택 직후 마스코트 리액션 (스펙 §3.3). 무대 모드는 홀수 질문(장면 미완성)에만 발화 —
  //   짝수(장면 완성)는 아래 [보상 순간 B] MomentReward가 담당한다.
  const [reaction, setReaction] = useState<{ r: Reaction } | null>(null);
  // [보상 순간 B] 장면 완성 순간 중앙 조각 팡(재생 중 장면 1~5) + 하단 트래커 채움(조각 수, 착지 시 증가).
  //   5번째(Q10)는 착지 후 책 탄생(SceneInterstitial)으로 이어진다.
  const [moment, setMoment] = useState<number | null>(null);
  const [piecesFilled, setPiecesFilled] = useState(0);
  // 이어하기(resume) 복원 시 트래커 초기 채움 — 질문 Q까지 답한 짝수(장면완성) 개수 = floor((Q-1)/2), 0~5 클램프.
  //   (Q3→1, Q5→2, Q10→4). 복원 지점(DB·localStorage)에서 setPiecesFilled(piecesForQuestion(q)).

  /** 조각 착지 처리(트래커 채움·수집음, 5번째면 책 탄생). 멱등 — onLanded와 안전망 타이머가 공유하되 한 번만 발화. */
  const landPiece = useCallback((landed: number) => {
    setPiecesFilled((prev) => Math.max(prev, landed));
    setMoment((m) => (m === landed ? null : m));
    if (landed >= 5) {
      setInterstitialScene((s) => (s == null ? 5 : s)); // 이미 열렸으면 no-op
      sfx.play("scene-complete");
    } else {
      sfx.play("fragment-embed");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // [안전망] Q10 피날레는 MomentReward.onLanded(애니 완료 콜백)에만 걸려 있으면, 그게 안 오면 마지막 답 후
  //   화면이 멈춘다(리로드밖에 답 없음). 다른 완료 게이트(SceneInterstitial 타이머·낭독 8초 안전망)처럼
  //   MOMENT_DURATION_MS+버퍼 후 강제 착지(멱등, onLanded가 정상 발화하면 moment=null→cleanup으로 타이머 해제).
  useEffect(() => {
    if (moment == null) return;
    const landed = moment;
    const t = window.setTimeout(() => landPiece(landed), MOMENT_DURATION_MS + 500);
    return () => window.clearTimeout(t);
  }, [moment, landPiece]);
  useEffect(() => {
    if (!reaction) return;
    // 홀수 질문 리액션(마스코트 바운스)만 — 조각 fly-to는 MomentReward가 담당하므로 리액션 길이만 유지.
    const t = setTimeout(() => setReaction(null), reaction.r.durationMs);
    return () => clearTimeout(t);
  }, [reaction]);

  // [게임화 1단계] 장면 경계 인터스티셜 (스펙 §3.4)
  const [interstitialScene, setInterstitialScene] = useState<number | null>(null);
  /**
   * [게임 배선] 열려 있는 게임 슬롯. null이면 게임 없음.
   * 게임은 **답변 확정 전** 원자적 이벤트다 — 열려 있는 동안 handleSendMessage를 부르지 않아
   * currentQuestion·messages·answers가 전부 불변이고, 그래서 TTS·조각·autosave가 안 흔들린다.
   * (타이밍 계약 v3 §1)
   */
  const [gameSlot, setGameSlot] = useState<GameSlot | null>(null);

  /**
   * [S20 배치2 · 감사 P2] 브라우저 뒤로가기/스와이프백 인터셉트.
   * 앱 안 ← 버튼은 이미 확인을 거치는데 브라우저 제스처만 뚫려 있어, **스와이프백 한 번에
   * 챗이 닫혔다**(자동저장은 되지만 아이에겐 사라진 것). 가드용 히스토리 항목을 하나 밀어두고
   * popstate가 오면 다시 밀어 넣으며 확인 다이얼로그를 띄운다 — 확인에서 "나가기"를 고르면
   * 그때 실제로 이동한다(다이얼로그 onConfirm은 기존 navigate 경로 재사용).
   * 오버레이(게임·인터스티셜) 중에는 걸지 않는다 — 그 화면의 뒤로가기는 "닫기"가 기대다.
   */
  // (선언 위치가 gameSlot·interstitialScene 아래인 이유: deps가 그 값을 직접 봐야 한다)
  const backGuardArmedRef = useRef(false);
  /**
   * "저장하고 나가기" 확정 신호. 이게 서 있으면 popstate 핸들러는 **가드를 다시 세우지 않고
   * 통과시킨다** — 없으면 확정 back이 가드 항목만 소비하고 같은 화면에 착지한 뒤 핸들러가
   * 다이얼로그를 재오픈해 **영원히 못 나가는 루프**가 된다(리뷰 실증 2026-07-31:
   * 브라우저 제스처뿐 아니라 기존 인앱 ← 버튼 종료 흐름까지 함께 막혔다).
   */
  const intentionalExitRef = useRef(false);
  useEffect(() => {
    const armed = shouldInterceptBrowserBack({
      answeredCount: answers.length,
      overlayActive: gameSlot !== null || interstitialScene !== null,
    });
    if (!armed) return;
    if (!backGuardArmedRef.current) {
      window.history.pushState({ ltGuard: true }, "");
      backGuardArmedRef.current = true;
    }
    const onPop = () => {
      if (intentionalExitRef.current) {
        // 확정 이탈 — 가드 항목이 방금 소비됐다. 재무장하지 않고 한 번 더 물러나 실제
        // 목적지(스튜디오 진입 전 화면)까지 간다. 가드 버퍼가 1장이므로 정확히 1회.
        intentionalExitRef.current = false;
        backGuardArmedRef.current = false;
        window.history.back();
        return;
      }
      // 되돌려 놓고 확인을 띄운다 — 여기서 다시 pushState 하지 않으면 다음 제스처가 그대로 나간다.
      window.history.pushState({ ltGuard: true }, "");
      setShowExitConfirm(true);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [answers.length, gameSlot, interstitialScene]);

  /**
   * [감사 P0-1] 미리보기로 떠나는 중 — 무대 BGM을 페이드로 물린 뒤 이동한다.
   * 즉시 navigate하면 언마운트 cleanup의 ctx.close()가 소리를 하드컷해, 책이 태어나는
   * 순간에 음악 절벽이 생겼다(감사: "챗→미리보기 BGM 하드컷 + 미리보기 전 구간 무음").
   */
  const [bgmLeaving, setBgmLeaving] = useState(false);
  /** 위 페이드 뒤 navigate를 예약한 타이머 — 언마운트 시 해제(고아 타이머의 강제 재이동 방지) */
  const bgmLeaveTimerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (bgmLeaveTimerRef.current !== null) window.clearTimeout(bgmLeaveTimerRef.current);
  }, []);
  /**
   * [Phase 2] 포털 카드 — 탭한 카드의 그림과 시작 좌표(뷰포트). 카드가 문이 되는 연출의 입력.
   * gameSlot과 수명이 같다(설정·해제 동시). 폴백 카드(id 없음)는 null — 빛 블룸만.
   */
  const [portalCard, setPortalCard] = useState<{ src: string; from?: { x: number; y: number; w: number; h: number } } | null>(null);
  /** 게임 종료 후 확정할 답변. 1회성 — flush하면 null로 비운다(계약 D8 재발화 방어) */
  const pendingGameAnswerRef = useRef<{ value: string; display: string; question: number } | null>(null);
  /**
   * 최신 handleSendMessage를 담는다.
   * finishGame은 identity를 고정해야 하는데(D8), 빈 deps는 첫 렌더 클로저를 가둔다.
   * ref 경유로 "안정된 identity + 최신 상태" 둘 다 얻는다.
   */
  const handleSendMessageRef = useRef<((message: string, opts?: { source?: "hint"; displayLabel?: string }) => void) | null>(null);

  const questionAudio = useQuestionAudio({
    storyId: currentStoryId ?? ttsSessionIdRef.current,
    enabled: readAloud,
    // [보안 8단계 P0-4] 이름 든 문장을 전역 TTS 캐시에서 분리하기 위한 판정용.
    childName: customCharacter?.authorName ?? undefined,
  });

  // [버그②] 마무리 멘트 낭독 완료 전 제목 팝업 방지 — 낭독·요약 이중 게이트.
  // companion: 마무리 멘트를 버블 경로로 승격 → 시퀀서 onAllDone이 낭독 완료를 알린다.
  // OFF: 낭독은 questionAudio 폴백이라 시퀀서 신호가 없음 → 낭독 게이트를 미리 열어 기존
  //   (요약 완료 즉시 팝업) 동작을 그대로 보존.
  const finaleNarrationDoneRef = useRef(false);
  const finaleSummaryDoneRef = useRef(false);
  // [회상 제거 2026-08-02] 세 번째 게이트였던 조각 회상(S9, recallDone)은 챗에서 빠졌다.
  //   요약·제목이 결정론 즉답(실측 0.8~1.6s)이라 채울 대기가 없었고, 회상 한 바퀴(7.8s)가
  //   오히려 팝업을 잡아두는 유일한 항이었다. 조각 연출은 미리보기 조각 극장으로 이사.
  const finalePendingRef = useRef(false); // q10 finale 플로우에서만 활성
  /** [편집장 2026-07-17] 피날레 풀스크린이 떠 있는 동안 마무리 멘트를 보류 — 연출 뒤에 말하기(순서 보장). */
  const interstitialOpenRef = useRef(false);
  const pendingFinaleRef = useRef<(() => void) | null>(null);
  const maybeOpenTitleDialog = () => {
    if (
      shouldOpenTitleDialog({
        pending: finalePendingRef.current,
        narrationDone: finaleNarrationDoneRef.current,
        summaryDone: finaleSummaryDoneRef.current,
      })
    ) {
      finalePendingRef.current = false;
      setShowTitleSelection(true);
    }
  };
  // D7: 버블 시퀀서 — companion ON + sayBubbles 있을 때만 활성화
  const bubbleSequencer = useBubbleSequencer({
    storyId: currentStoryId ?? ttsSessionIdRef.current,
    enabled: readAloud,
    // [보안 8단계 P0-4] 이름 든 문장을 전역 TTS 캐시에서 분리하기 위한 판정용.
    childName: customCharacter?.authorName ?? undefined,
    onAllDone: () => {
      setChoicesReady(true);
      // finale 플로우일 때만: 마무리 멘트 낭독 완료 신호 (다른 버블 완료는 스코프 밖).
      if (finalePendingRef.current) {
        finaleNarrationDoneRef.current = true;
        maybeOpenTitleDialog();
      }
    },
    onReveal: (count) => {
      // 도착음(팔레트 ④)은 2026-08-03 폐지 — 답이 왔다는 사실은 버블 등장과 낭독이 이미 알린다.
      setRevealedBubbleCount(count);
    },
  });

  // D7: sayBubbles가 새로 바뀌면 시퀀서 시작 (companion ON이고 버블 있을 때)
  const prevSayBubblesRef = useRef<string[]>([]);
  useEffect(() => {
    if (!isCompanionChatEnabled()) return;
    // sayBubbles 배열이 실제로 바뀌었는지 확인 (stringified 비교)
    const prev = prevSayBubblesRef.current;
    if (
      sayBubbles.length === 0 ||
      (sayBubbles.length === prev.length && sayBubbles.every((b, i) => b === prev[i]))
    ) {
      return;
    }
    prevSayBubblesRef.current = sayBubbles;
    // 새 버블 도착 → reveal 초기화 + choices 숨김
    setRevealedBubbleCount(0);
    setChoicesReady(false);
    // 기존 질문 TTS 중단 (버블 TTS가 대체)
    questionAudio.stop();
    // 새 턴이 시작되면 티저 낭독은 끝난 것으로 본다 — 두 목소리 금지(위 questionAudio.stop과 같은 이유).
    stopTeaserNarration();
    // [ADR-0037] 다음 질문이 이미 왔다 = 게이트는 할 일을 마쳤다. 남은 타이머를 걷지 않으면
    //   상한(30s)이 뒤늦게 터져 질문을 한 번 더 배달한다.
    clearPreviewAdvance();
    bubbleSequencer.playBubbles(sayBubbles);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sayBubbles]);

  /**
   * [2-B] 티저 낭독 언마운트 정리 — 이 모듈은 DOM이 아니라 축복 엘리먼트로 재생하므로
   * 화면을 떠나도 소리가 따라온다(useQuestionAudio S20과 같은 유령 낭독 경로).
   */
  useEffect(() => stopTeaserNarration, []);

  /**
   * [ADR-0037] 진행 게이트 언마운트 정리 — 위와 같은 이유의 타이머판이다. 남겨두면 화면을
   * 떠난 뒤 상한 타이머가 터져 `flushPendingQuestionAfterPreview`가 돈다(유령 질문 + 유령 fetch).
   */
  useEffect(() => clearPreviewAdvance, []);


  const lastSpokenRef = useRef<string>("");
  useEffect(() => {
    // 순수 게이트가 발화 판정을 담당(ttsFallbackGate). 핵심 불변식: 버블 시퀀서가 낭독한
    // (sayBubbles 보유) 메시지는 폴백이 재발화하지 않는다 — 티저 삽입으로 sayBubbles가
    // 비워져 가드가 해제돼도 이전 질문이 다시 낭독되지 않도록.
    // 후보 선택은 lastSpeechCandidate — 티저 오퍼(block: preview-offer)에서 순회를 멈추고,
    //   오퍼 카피는 이 폴백이 낭독한다(2026-08-07 편집장 재확정, 연출 6.5초 연장과 한 쌍 —
    //   사유·이력은 ttsFallbackGate 머리 주석).
    //   (getLastStoryQuestionMessage는 답변 기록용이라 block 전부 제외 — 용도 분리).
    const last = lastSpeechCandidate(messages);
    const text = fallbackSpeechText({
      readAloud,
      companionOn: isCompanionChatEnabled(),
      sayBubblesActive: sayBubbles.length > 0,
      lastMessage: last,
      lastSpoken: lastSpokenRef.current,
    });
    if (!text) return;
    lastSpokenRef.current = text;
    void questionAudio.playQuestion(text, /* auto */ true);
    // playQuestion is stable via useCallback; readAloud (===enabled) is already a dep — omitting questionAudio avoids re-fire
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, readAloud]);

  const totalQuestions = getQuestionCountForLevel(writerLevel);
  const freeQuestionLimit = FREE_QUESTION_LIMIT;
  const isSproutLevel = ageGroup === '4-6';

  // [게임화 2단계] 무대 모드 — sprout+companion 한정 (스펙 §4)
  const isStageMode = isSproutLevel && isCompanionChatEnabled();
  const isMobile = useIsMobile();

  // [게임화 2단계] 앰비언트 BGM — 무대 모드 한정, 버블 내레이션 중 덕킹 (스펙 §4)
  useBgm({
    active: isStageMode,
    // 게임은 자체 BGM(gameMusic)을 갖는다 — 무대 BGM은 게임 동안 **페이드로 0**이 된다
    // (하드컷 아님, 그래프 유지 — ADR-0016 오디오 브리지. 2중 재생 방지는 동일: 계약 D2)
    audible: gameSlot === null && !bgmLeaving,
    theme: storyTheme || "adventure",
    // [S20 배치2] 덕킹은 "지금 목소리가 나오니 음악을 낮춘다"는 뜻 — 목소리가 없을
    //   세션(TTS 회로 열림·언락 전)에는 낮추지 않는다(무음인데 음악만 작아지던 구간).
    ducked: shouldDuckBgm({
      readAloud,
      bubbleSequenceActive: sayBubbles.length > 0 && !choicesReady,
      // 힌트 카드 라벨·제목 후보 낭독 — 선택지가 열린 **뒤**라 위 조건에 안 걸린다.
      voicePlaying: questionAudio.isPlaying,
      ttsCircuitOpen: isTtsCircuitOpen(),
      audioUnlocked: isAudioUnlocked(),
    }),
    muted: sfx.muted,
    isMobile,
    // 게임 진입은 뜸(500ms) 안에 물러나야 게임 BGM과 안 겹친다(스펙 §2.5).
    // 미리보기 이동도 같은 계수를 쓴다 — 짧게 물러난 뒤 언마운트되도록(감사 P0-1)
    fastFade: gameSlot !== null || bgmLeaving,
  });

  /**
   * [파문] 카드가 반짝이기 시작하면(= 이 턴에 게임이 뜬다) 청크·배경을 미리 받는다.
   * 현행 흰 플래시는 로딩을 가리는 커튼이기도 했는데 파문엔 그 구간이 없다.
   * 슬롯은 탭 **전에** 이미 알 수 있다(`gameSlotFor`) — 그래서 여기서 준비가 끝난다.
   */
  useEffect(() => {
    if (!isSproutLevel || !isCompanionChatEnabled()) return;
    const slot = gameSlotFor(storyTheme, variationSeed, currentQuestion);
    if (!slot) return;
    prefetchGame(slot.game);
    const resolved = resolveGameSlot(slot, null);
    const bgKey = slotBgKey(resolved);
    if (bgKey) prefetchImage(GAME_FULLBG_SRC[bgKey]);
  }, [isSproutLevel, storyTheme, variationSeed, currentQuestion]);

  const stripChoiceLines = (text: string): string =>
    text
      .split('\n')
      .map((line) => line.trim())
      .filter((line) =>
        line.length > 0 &&
        !/^①/.test(line) &&
        !/^②/.test(line) &&
        !/^[12][.)]\s+/.test(line)
      )
      .join('\n')
      .trim();

  /** 질문 수신 후 story-hints만 백그라운드로 — 로딩 스피너는 질문용만 유지.
   * inlineHints: companion 단일 콜이 story-questions 응답에 동봉한 hints (있으면 story-hints fetch skip).
   *   D1 shape: [{display,value}] — toChoiceOptions가 정규화.
   *   legacy shape(string[]): OFF/Strong — toChoiceOptions가 정규화.
   * [SR-1] 엄격 가드: Array.isArray && length===2 일 때만 인라인 경로. 프론트 flag 아님.
   * [SR-5] toChoiceOptions 내부에서 isBadChoiceValue 필터 → 2개 미달이면 DEFAULT 폴백.
   * [SR-6] hintType 없으면 "direction" 폴백.
   */
  /**
   * [초상 선생성 2026-07-20 → helpee 한정 2026-08-02] story-questions 응답의 조연 정체(cast)로
   * **helpee** 초상만 미리 그린다 — 표지·무료 미리보기에 실제로 등장하는 조연은 helpee뿐이다
   * (helper 무료 구간 등장 0/48 실측 → 결제 후 lazy 생성으로 이관, 무료 원가 −51원).
   *
   * ⚠️ 입력(artStyle·world)은 PreviewStory가 계산하는 것과 **정확히 같은 방식**이어야 한다 —
   *    다르면 재사용되지 않고(입력 불일치 검사) 무의미해진다.
   *    PreviewStory 쪽 대응 코드: `startHelperPortrait` / `ensureHelperPortraitStarted`.
   * cast가 없으면(구 edge 배포 / 조력자 미확정) 아무 일도 안 한다 → 현행 동작.
   */
  const startPortraitPrefetch = (cast: unknown) => {
    const c = cast as { helper?: PortraitInputs & { humanForm?: string }; helpee?: PortraitInputs } | undefined;
    if (!c?.helper && !c?.helpee) return;
    const anchor = visualAnchorBibleRef.current as { visualAnchor?: { artStyle?: string } } | null;
    const artStyle = anchor?.visualAnchor?.artStyle;
    const world = customCharacter?.characterType
      ?? (customCharacter?.type ? worldMetaFromPreset(customCharacter.type).characterType : undefined);

    // [helper 선생성 제거 2026-08-02] helper는 여기서 굽지 않는다 — 48조합 전수 실측에서
    //   무료 구간(표지·p1~p4) 등장이 **0건**이었다(전부 p5 이후 = 결제 후에만 보인다).
    //   무조건 굽던 시절엔 미전환 무료 유저 1명당 초상 1장(≈51원)이 전액 손실이었다.
    //   생성은 PreviewStory가 결제 후 helper 등장 페이지를 그리기 직전에 lazy로 시작한다
    //   (`ensureHelperPortraitStarted`). helpee는 표지·무료 구간에 실제로 나오므로 유지.
    // helpee — ⚠️ PreviewStory는 traitByWorld를 주인공 세계관으로 해석하고 **world 컨텍스트를
    //   넘기지 않는다**. 여기서 다르게 부르면 다른 초상이 나와 재사용이 무의미해진다.
    if (c.helpee?.name) {
      const w: "human" | "animal" = world === "human" ? "human" : "animal";
      const helpeeTrait = (c.helpee as { traitByWorld?: Record<string, string> }).traitByWorld?.[w]
        ?? c.helpee.trait ?? "";
      const inputs: PortraitInputs = { name: c.helpee.name, trait: helpeeTrait, artStyle };
      // [표지=목표 반영] 티저가 같은 입력으로 초상을 꺼내려면 **바로 이 입력**을 기억해야 한다.
      //   takePrefetchedPortrait는 입력이 하나라도 다르면 null을 준다(잘못 그려둔 조연 재사용 방지).
      //   여기서 기록하면 티저 쪽이 계산식을 복제하지 않아도 되어 드리프트가 원천 차단된다.
      coverHelpeeRef.current = { name: c.helpee.name, inputs };
      prefetchPortrait<HelperPortrait>("helpee", inputs, (i) =>
        generateHelperPortrait(i.name, i.trait, i.artStyle),
      );
    }
  };

  const prefetchBranchHints = (
    questionPlain: string,
    previousAnswersForCtx: Array<{ question: string; answer: string }>,
    inlineHints?: unknown,
    inlineHintType?: string,
    inlineSayBubbles?: string[],
    /**
     * [ADR-0041 선굽기] 서버가 알려 준 **다음 턴 후보**들. 이번 턴이 재생되는 동안 미리 굽는다.
     * 팔레트가 서버에만 있어 클라는 스스로 계산할 수 없다(turnPrewarm.ts 참조).
     * 실측상 채워지는 건 Q2→Q3·Q7→Q8 두 자리뿐이고 각각 2건이다 — 이름 무관 턴은 씨딩이 덮는다.
     */
    inlinePrewarmTurns?: string[][],
  ) => {
    const gen = ++branchHintsRequestGenRef.current;
    // companion ON: 선택지가 유일한 입력 수단이므로 새 질문마다 바로 표시
    // companion OFF: 기본 숨김 — 💡 클릭 시 표시
    setBranchHintsOpen(isCompanionChatEnabled());
    setBranchHintsFetching(true);
    setBranchHintOptions([]);
    setBranchHintType("direction");

    // sayBubbles 수신 (companion-native 응답에만 존재)
    // D7: sayBubbles 없으면 choices 즉시 표시 (기존 동작 유지)
    //     sayBubbles 있으면 시퀀서가 완료 후 setChoicesReady(true) 호출
    // 다음 턴 선굽기 — 실패는 조용히 무시한다(보너스이고, 본 흐름은 스스로 합성한다).
    if (Array.isArray(inlinePrewarmTurns) && inlinePrewarmTurns.length > 0) {
      // 🔴 **결정성 계약**: 아래 두 값은 `useBubbleSequencer`에 넘기는 것과 **글자 그대로 같아야**
      //    한다. 다르면 선굽기가 데운 키를 재생이 조회하지 못해 워밍이 통째로 무효가 되고,
      //    이름 든 턴은 스토리 스코프가 갈려 **같은 턴을 두 번 합성**한다(지갑은 이미지와 공유).
      //    (q1VoicePrefetch가 같은 이유로 같은 경고를 달고 있다 — 2026-07-11 실사고.)
      void prewarmTurnAudio(
        currentStoryId ?? ttsSessionIdRef.current,
        inlinePrewarmTurns,
        { childName: customCharacter?.authorName ?? undefined },
      ).catch(() => { /* 선굽기 실패는 무해 — 본 흐름이 스스로 합성한다 */ });
    }
    if (Array.isArray(inlineSayBubbles) && inlineSayBubbles.length > 0) {
      setSayBubbles(inlineSayBubbles);
      // reveal/choicesReady 리셋은 useEffect(sayBubbles)에서 담당
    } else {
      setSayBubbles([]);
      // 버블 없음(OFF 경로) → choices 즉시 허가 + reveal 초기화
      setRevealedBubbleCount(0);
      setChoicesReady(true);
    }

    /**
     * [T2] 카드 확정 = 표시 + **마지막 AI 질문 메시지에 부착**. 부착이 여기인 이유:
     * 카드는 질문 메시지를 만든 뒤 비동기로 확정되므로 `buildAiQuestionMessage` 시점엔 없다.
     * 메시지에 붙여 두면 localStorage·DB(`stories.messages` JSONB) 양쪽에 그대로 실려
     * 이어하기가 폴백 카드를 새로 만드는 대신 **아이가 보던 그 카드**를 되살린다.
     */
    const applyChoices = (options: [ChoiceOption, ChoiceOption], type: BranchHintType) => {
      setBranchHintType(type);
      setBranchHintOptions(options);
      setBranchHintsFetching(false);
      setMessages((prev) => {
        for (let i = prev.length - 1; i >= 0; i--) {
          const m = prev[i];
          // block 있는 메시지(미리보기 카드·재시도 안내)는 질문이 아님 — 복원 판정과 같은 기준
          if (!m.isAI || m.block) continue;
          if (sameChoices(m.choices, options)) return prev; // 복원 경로: 이미 같은 카드
          const next = [...prev];
          next[i] = { ...m, choices: options };
          return next;
        }
        return prev;
      });
    };

    // [SR-1] 인라인 hints 엄격 가드 — 응답에 정확히 2개 있을 때만 인라인 경로
    if (Array.isArray(inlineHints) && inlineHints.length === 2) {
      // toChoiceOptions: D1 {display,value}[] 또는 legacy string[] 모두 정규화
      const finalHints = toChoiceOptions(inlineHints);
      // [SR-6] hintType 세팅, 없으면 "direction" 폴백
      const finalType: BranchHintType = inlineHintType === "answer" ? "answer" : "direction";
      applyChoices(finalHints, finalType);
      return; // story-hints fetch skip
    }

    // [D9] companion-native(Sprout) 인라인 hints 실패(파싱/best-of miss) 시:
    //   story-hints(자유입력용 힌트) 대신 비트별 안전 기본 choices로 즉시 진행.
    //   goal/helper 비트는 팔레트 원문 value → 상태추적(resolveGoalIndex)·D10 보존.
    //   입력창이 없는 companion에서 폴백은 유일한 진행 수단 — 네트워크 없이 항상 2개 보장.
    if (isCompanionChatEnabled() && (storyLevel || "sprout") === "sprout") {
      const fallbackQn = previousAnswersForCtx.length + 1;
      const beatFallback = companionFallbackChoices(fallbackQn, storyTheme || "adventure", variationSeed);
      applyChoices([beatFallback[0], beatFallback[1]], "direction");
      return; // story-hints fetch skip (OFF/Strong 경로 byte-동일 보존)
    }

    // 인라인 hints 없음(OFF/Strong) → 기존 story-hints 경로 byte-동일
    // closure stale 회피: previousAnswersForCtx.length로 정확한 새 질문 번호 도출
    // (prefetchBranchHints는 방금 받은 새 질문에 대한 hint fetch)
    const qn = previousAnswersForCtx.length + 1;
    const ctx: BranchChoicesContext = {
      character,
      customCharacter,
      storyTheme,
      storyLevel,
      previousAnswers: previousAnswersForCtx,
      currentQuestionNumber: qn,
      totalQuestions,
    };
    void resolveBranchChoices(questionPlain, ctx).then((res) => {
      if (gen !== branchHintsRequestGenRef.current) return;
      applyChoices([res.hintsList[0], res.hintsList[1]], res.hintType);
    });
  };

  /** Edge/OpenAI 요청 크기 제한 — data URL·거대 storyBible로 1MB+ 본문이 가면 500·타임아웃 */
  const slimStoryBibleForPreviewApi = (bible: unknown): Record<string, unknown> | undefined => {
    if (!bible || typeof bible !== "object") return undefined;
    const b = bible as Record<string, unknown>;
    const va = b.visualAnchor as Record<string, unknown> | undefined;
    const slimVa = slimVisualAnchorForApi(va);
    return {
      characterName: typeof b.characterName === "string" ? b.characterName.slice(0, 120) : undefined,
      characterType: typeof b.characterType === "string" ? b.characterType.slice(0, 120) : undefined,
      visualAnchor: slimVa,
      signatureItem: typeof b.signatureItem === "string" ? b.signatureItem.slice(0, 200) : undefined,
      behaviorRules: Array.isArray(b.behaviorRules)
        ? b.behaviorRules.slice(0, 12).map((x) => String(x).slice(0, 400))
        : undefined,
      consistencyRules: Array.isArray(b.consistencyRules)
        ? b.consistencyRules.slice(0, 12).map((x) => String(x).slice(0, 400))
        : undefined,
    };
  };

  const slimPreviewAnswers = (qa: Array<{ question: string; answer: string }>) =>
    qa.slice(0, 3).map(({ question, answer }) => ({
      question: question.slice(0, 12_000),
      answer: answer.slice(0, 12_000),
    }));

  const getPreviewReferenceImageUrl = (): string | undefined => {
    const bible = storyBible?.visualAnchor?.selectedImageUrl;
    if (bible && String(bible).trim().length > 0) {
      const u = String(bible).trim();
      if (u.startsWith("data:")) return undefined;
      if (u.length > 500_000) return undefined;
      return u;
    }
    const av = customCharacter?.avatarImageUrl;
    if (av && String(av).trim().length > 0) {
      const u = String(av).trim();
      if (u.startsWith("data:")) return undefined;
      if (u.length > 500_000) return undefined;
      return u;
    }
    const rel = character?.imageUrl;
    if (rel && typeof window !== "undefined") {
      if (/^https?:\/\//i.test(rel)) return rel;
      return rel.startsWith("/") ? `${window.location.origin}${rel}` : `${window.location.origin}/${rel}`;
    }
    return undefined;
  };

  /** 미리보기 전 초상 보장: 백그라운드 완료 await, 실패/부재 시 그 자리서 생성(폴백 B). */
  const ensurePortraitReady = React.useCallback(async () => {
    if (!customCharacter) return;
    const existing = (visualAnchorBibleRef.current as { visualAnchor?: { selectedImageUrl?: string } } | null)
      ?.visualAnchor?.selectedImageUrl;
    if (existing && existing.trim().length > 0) return; // 이미 준비됨
    // 백그라운드 Promise 있으면 그것을 기다림
    if (portraitPromiseRef.current) {
      try { await portraitPromiseRef.current; return; }
      catch { /* 백그라운드 실패 → 아래 폴백 */ }
    }
    // 폴백: 지금 생성(기존 미리보기 로딩 UI가 대기 표시)
    // 배정 전(null)이면 종전과 같은 기본 슬롯 0 — 이 경로는 화풍 통계에 기록하지 않는다.
    const styleIdx = portraitStyleIdxRef.current ?? 0;
    const { url, appearance } = await generatePortrait(customCharacter, portraitUuidRef.current, styleIdx);
    patchPortraitUrl(url, appearance);
  }, [customCharacter, patchPortraitUrl]);

  /** Q1~Q3를 한 삽화 프롬프트로 합침 + 페이지 API + 이미지 API */
  const runPreviewSamplePipeline = async (
    qa: Array<{ question: string; answer: string; optionId?: string }>,
    onStage: (label: string, progress: number) => void,
  ): Promise<{ storyText: string; imageUrl: string }> => {
    if (!character) throw new Error("캐릭터 정보가 필요해요");
    if (qa.length < 3) throw new Error("질문/답 3개가 필요해요");

    await ensurePortraitReady();

    const anchorBible = visualAnchorBibleRef.current ?? storyBible;
    const previewBiblePayload = slimStoryBibleForPreviewApi(anchorBible);
    const referenceImageUrl = getPreviewReferenceImageUrl();
    const rawReferenceImageDataUrl = pickCharacterPortraitDataUrl(anchorBible, customCharacter);
    const referenceImageDataUrl = rawReferenceImageDataUrl
      ? await downscaleDataUrl(rawReferenceImageDataUrl)
      : rawReferenceImageDataUrl;
    const characterForPreview =
      toEdgeCharacterPayload(character, customCharacter) ?? {
        name: character.name,
        description: character.description,
        personality: character.personality,
        dream: character.dream,
        traits: customCharacter?.traits,
        ability: customCharacter?.ability,
        signatureItem: customCharacter?.signatureItem,
        accentColor: customCharacter?.accentColor,
      };

    // [표지=목표 반영 2026-08-01] 조연을 표지에 세울 **자격 심사**가 여기다.
    //   참조 초상 없이 그리면 시그니처가 통째로 사라져(실측: 하늘색 스카프 소실) 표지와 본편
    //   20p의 조연이 달라진다. 그래서 "초상을 실제로 손에 쥐었을 때"만 서버에 조연을 요청한다.
    //   대기 상한을 두는 이유: 표지는 결제 후크라 늦으면 후크 자체가 죽는다 — 초상이 늦으면
    //   조연을 포기하고 hero 단독으로 간다(현행 동작 = 안전한 폴백).
    const coverHelpee = coverHelpeeRef.current;
    const helpeePortrait = coverHelpee
      ? await Promise.race([
          takePrefetchedPortrait<HelperPortrait>("helpee", coverHelpee.inputs) ?? Promise.resolve(null),
          new Promise<null>((r) => setTimeout(() => r(null), COVER_HELPEE_WAIT_MS)),
        ]).catch(() => null)
      : null;
    const coverHelpeeReady = !!helpeePortrait?.url && !!coverHelpee;
    if (coverHelpee && !coverHelpeeReady) {
      console.info("[preview] 조연 초상 미확보 — 표지는 주인공 단독으로 진행");
    }

    onStage("이야기를 한 장면으로 모으는 중…", PREVIEW_STAGE.TEXT);
    const previewRes = await fetchWithTimeout(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-preview-pages`,
      {
        method: "POST",
        headers: await buildEdgeHeaders(),
        body: JSON.stringify({
          theme: storyTheme || "adventure",
          bookLanguage: storyLanguage || "ko",
          storyLevel: storyLevel || "sprout",
          character: characterForPreview,
          storyBible: previewBiblePayload,
          allAnswers: slimPreviewAnswers(qa),
          childName: isCompanionChatEnabled() ? (customCharacter?.authorName ?? undefined) : undefined,
          // [결정론 티저] 글자(summaryStoryText)를 저작 테이블로 대체하기 위한 키.
          //  - variationSeed: 배경/시드. goalOptionId: Q3 목표 카드 팔레트 id(/\.goal\.\d$/).
          //  ⚠️ answers(리액트 state)가 아니라 이 파이프라인이 받은 qa에서 뽑는다 — Q3 답 직후
          //     프리페치는 setAnswers 커밋 전 렌더 클로저라 answers엔 아직 Q3 목표가 없다(stale).
          //     qa(=pendingAnswers 유래)는 optionId를 담아 온다. 없으면 백엔드가 LLM 폴백.
          variationSeed,
          goalOptionId: qa.find((a) => /\.goal\.\d$/.test(a.optionId ?? ""))?.optionId,
          // 조연 참조 초상을 **손에 쥔 경우에만** 서버가 조연을 cast에 올린다(위 자격 심사).
          ...(coverHelpeeReady ? { allowHelpee: true } : {}),
        }),
      },
      45_000,
    );
    if (!previewRes.ok) {
      let detail = "";
      try {
        const errBody = await previewRes.json();
        detail = typeof errBody?.error === "string" ? errBody.error : "";
      } catch {
        /* ignore */
      }
      throw new Error(detail || `HTTP ${previewRes.status}`);
    }

    const previewData = await previewRes.json();
    const summaryStoryText =
      typeof previewData?.summaryStoryText === "string"
        ? previewData.summaryStoryText.trim()
        : "";
    const rawScene =
      typeof previewData?.sceneDescription === "string"
        ? previewData.sceneDescription.trim()
        : "";
    if (!rawScene) throw new Error("프리뷰 데이터가 비어 있어요");

    // [2-B 낭독 2026-08-04] 산문이 확정된 **바로 이 지점**에서 티저 낭독 합성을 착수한다.
    //   아래 generate-images가 합성(콜드 4.5~5.5s)보다 길기 때문에, 그림이 뜨는 순간에는
    //   음성이 이미 준비돼 있다 = "그림과 동시에". 그림이 뜬 뒤 합성을 시작하면 낭독은
    //   항상 5초 늦게 붙는다(편집장이 관찰한 그 지연). 실패·미준비는 전부 무음 통과.
    //   ⚠️ summaryStoryText가 빈 경우엔 하지 않는다 — 폴백(rawScene)은 영어 프롬프트 문자열이라
    //      낭독 대상이 아니다(finishPreviewCard의 재생 조건도 같은 값을 본다).
    prefetchTeaserNarration({
      enabled: readAloud,
      storyId: currentStoryId ?? ttsSessionIdRef.current,
      childName: customCharacter?.authorName ?? undefined,
      text: summaryStoryText,
    });

    const previewSetting =
      typeof previewData?.setting === "string" && previewData.setting.trim()
        ? previewData.setting.trim()
        : undefined;

    // [SceneSpec] 서버(hero 단독 게이트 통과분)의 구조화 장면 — 본편 페이지와 동일하게
    // generate-images에 전달하면 SCENE 산문 대신 CAST MANIFEST/SUBJECT LOCK/CROWD 블록이 실린다.
    // generate-images가 isValidSceneSpec(all-or-nothing)으로 재검증 — 기각 시 아래 산문
    // pageSceneDescription 경로로 폴백하므로, 금지규칙 접두는 그 폴백용으로 유지한다.
    const previewSceneSpec =
      previewData?.sceneSpec && typeof previewData.sceneSpec === "object"
        ? (previewData.sceneSpec as SceneSpecLite)
        : undefined;

    const pageSceneDescription = `Single full-bleed children's storybook illustration. Exactly ONE protagonist (the Story Bible hero). No duplicate copies of the main character. No triptych, split panels, or repeated hero figures.\n\n${rawScene}`.slice(
      0,
      12_000,
    );

    onStage("그림을 그리고 있어!", PREVIEW_STAGE.IMAGE);
    const imgRes = await fetchWithTimeout(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-images`,
      {
        method: "POST",
        // [보안 P1-1] 세션 JWT — 서버가 호출자를 식별해야 유료 페이지 소유권을 검증할 수 있다.
        headers: await buildEdgeHeaders(),
        body: JSON.stringify({
          type: "page",
          pageNumber: 1,
          pageSceneDescription,
          character:
            toEdgeCharacterPayload(character, customCharacter) ?? {
              name: character.name,
              description: character.description,
              personality: character.personality,
              dream: character.dream,
            },
          theme: storyTheme || "adventure",
          ...(previewSetting ? { setting: previewSetting } : {}),
          ...(previewSceneSpec ? { sceneSpec: previewSceneSpec } : {}),
          // 표지에 조연이 올랐으면 **참조 초상을 반드시 함께** 보낸다 — cast에 조연이 있는데
          //   참조가 없으면 buildSceneBlock이 순번 없는 "side character" 줄만 방출하고 모델이
          //   외형을 지어낸다(본편과 다른 조연 = 표지 계약 위반). 위 자격 심사가 이 짝을 보장한다.
          ...(coverHelpeeReady && helpeePortrait
            ? {
                helpeeAnchor: { name: coverHelpee!.name, appearance: helpeePortrait.appearance },
                ...(helpeePortrait.url.startsWith("data:")
                  ? { helpeeReferenceImageDataUrl: helpeePortrait.url }
                  : { helpeeReferenceImageUrl: helpeePortrait.url }),
              }
            : {}),
          referenceImageUrl,
          referenceImageDataUrl,
          storyBible: previewBiblePayload,
          visualAnchorBible: previewBiblePayload,
        }),
      },
      60_000,
    );
    if (!imgRes.ok) {
      let detail = "";
      try {
        const errBody = await imgRes.json();
        detail = typeof errBody?.error === "string" ? errBody.error : "";
      } catch {
        /* ignore */
      }
      throw new Error(detail || `이미지 생성 실패(HTTP ${imgRes.status})`);
    }
    const imgData = await imgRes.json();
    const rawUrl = imgData?.imageUrl;
    if (typeof rawUrl !== "string" || rawUrl.length < 10) {
      throw new Error("이미지 응답 형식이 올바르지 않아요");
    }
    // 🔴 **업로드 전에** 흰 액자를 지운다. 이 그림은 미리보기 **표지**가 되어 Storage에 올라가고
    // 공유 링크로도 나간다 — 여기서 안 자르면 액자가 그대로 박제된다(사유 = lib/fullBleedCrop.ts).
    const url = await cropFullBleed(rawUrl);

    // [세션 quota 수정] generate-images는 base64 dataURL(~2.4M자)을 반환 — 그대로 messages/
    // sessionStorage/DB에 실으면 5MB quota·row 폭증. 생성 즉시 Storage 업로드 → 짧은 public URL로 치환.
    // 업로드 실패 시 dataURL 폴백(핸드오프 안전쓰기 writeStoryHandoff가 방어).
    let finalImageUrl = url;
    if (url.startsWith("data:")) {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const uid = sessionData.session?.user?.id;
        if (uid) {
          const storyKey = dbStoryIdRef.current ?? portraitUuidRef.current;
          const up = await uploadPreviewCover(url, uid, storyKey);
          if (up.ok) finalImageUrl = up.publicUrl;
          else console.warn("[preview] 티저 표지 업로드 실패 — dataURL 폴백:", up);
        }
      } catch (e) {
        console.warn("[preview] 티저 표지 업로드 중 오류 — dataURL 폴백:", e);
      }
    }

    onStage("완료!", PREVIEW_STAGE.DONE);
    return {
      storyText: summaryStoryText || rawScene.slice(0, 800),
      imageUrl: finalImageUrl,
    };
  };

  /** 오퍼 뒤 보류된 다음 질문(Q5) 해제 — 결과 반환. 실패 복구는 호출부
   * (`deliverNextQuestionAfterPreview` — 조용한 1회 재시도 → 재시도 버튼) 소관이다(ADR-0037).
   *
   * 🔴 `error`를 함께 돌려주는 이유: 호출부가 **재시도로 풀릴 실패인지** 판정해야 한다
   *    (`shouldAutoRetryFirstQuestion`). boolean만 주면 혼잡(429)에도 자동 재시도가 돌아
   *    부하를 더한다 — 이 리포가 T5에서 이미 금지한 것이다(errorInWorld.ts).
   * `busy`는 실패가 아니라 **이미 다른 호출이 처리 중**이라는 뜻이다. 이걸 실패로 세면
   *    더블탭에서 선행 호출이 성공하는 동안 재시도 안내가 떠 버린다.
   *
   * ctx 소스 2단: ① ref(세션 내 캐시) ② answers 상태 재구성 — 이어하기/새로고침 재진입 시
   * ref가 소실돼 진행이 무반응이 되는 고아 상태 방지 (2026-07-11 리뷰 지적). */
  const flushPendingQuestionAfterPreview = React.useCallback(async (): Promise<FlushResult> => {
    if (flushingPendingQuestionRef.current) return { ok: false, busy: true }; // 더블탭 이중 fetch 가드
    const nextAlreadyDelivered = messages.some((m) => m.id === `ai-q-${PREVIEW_OFFER_AFTER_QUESTION}`);
    const ctx =
      pendingQuestionAfterPreviewRef.current ??
      (!nextAlreadyDelivered && answers.length >= PREVIEW_OFFER_AFTER_QUESTION - 1
        ? answers.slice(0, PREVIEW_OFFER_AFTER_QUESTION - 1)
        : null);
    if (!ctx) return { ok: nextAlreadyDelivered }; // 이미 Q5가 있으면 "성공" — 진행 상태만 정리
    pendingQuestionAfterPreviewRef.current = null;
    if (!character) {
      pendingQuestionAfterPreviewRef.current = ctx;
      // 정체 불명으로 남긴다 = 자동 재시도 금지(fail-closed) — 캐릭터가 없는 건 2초로 안 풀린다.
      return { ok: false };
    }

    flushingPendingQuestionRef.current = true;
    const nextQuestion = PREVIEW_OFFER_AFTER_QUESTION;
    setIsLoading(true);
    // Sprint 3.3 진단 — Q4 story-questions latency
    const tStart = performance.now();
    try {
      const response = await fetchWithTimeout(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/story-questions`,
        {
          method: "POST",
          headers: await buildEdgeHeaders(),
          body: JSON.stringify({
            previousAnswers: ctx,
            currentQuestionNumber: nextQuestion,
            totalQuestions,
            character: toEdgeCharacterPayload(character, customCharacter),
            storyTheme: storyTheme || "adventure",
            storyLevel: storyLevel || "sprout",
            childName: isCompanionChatEnabled() ? (customCharacter?.authorName ?? undefined) : undefined,
            variationSeed,
          }),
        },
        45_000,
      );
      const tFirstByte = performance.now();
      console.info(`[FE story-questions Q${nextQuestion}] TTFB=${(tFirstByte - tStart).toFixed(0)}ms`);

      if (!response.ok) {
        pendingQuestionAfterPreviewRef.current = ctx;
        if (response.status === 429) {
          toast({
            title: "잠시만 기다려주세요",
            description: "요청이 너무 많습니다. 잠시 후 다시 시도해주세요.",
            variant: "warning",
          });
        } else if (response.status === 402) {
          toast({
            title: "AI 크레딧 부족",
            description:
              "지금은 이야기를 만들 수 없어요. 잠시 후 다시 시도해주세요.",
            variant: "destructive",
            duration: 7000,
          });
        } else {
          let errMsg = "질문을 불러오지 못했습니다.";
          try {
            const errorData = await response.json();
            if (typeof errorData?.error === "string" && errorData.error) errMsg = errorData.error;
          } catch {
            /* ignore */
          }
          toast({
            title: "이야기를 이어가지 못했어요",
            description: friendlyErrorDescription(errMsg, "질문을 불러오지 못했어요. 다시 시도해주세요."),
            variant: "destructive",
          });
        }
        // 상태코드를 실어 보낸다 — 호출부의 자동 재시도 판정이 이 숫자를 읽는다
        //   (`shouldAutoRetryFirstQuestion`: 429·402는 금지, 5xx는 허용).
        return { ok: false, error: new Error(`HTTP ${response.status}`) };
      }

      const data = await response.json();
      const displayText = stripChoiceLines((data.question || "").trim());

      setMessages((prev) => [
        ...prev,
        buildAiQuestionMessage(`ai-q-${nextQuestion}`, displayText, data.sayBubbles),
      ]);
      setCurrentQuestion(nextQuestion);
      prefetchBranchHints(displayText, ctx, data.hints, data.hintType, Array.isArray(data.sayBubbles) ? data.sayBubbles : undefined, Array.isArray(data.prewarmTurns) ? data.prewarmTurns : undefined);
      // Sprint 3.3 진단 — full latency (TTFB + parse)
      console.info(`[FE story-questions Q${nextQuestion}] TOTAL=${(performance.now() - tStart).toFixed(0)}ms`);
      return { ok: true };
    } catch (error) {
      pendingQuestionAfterPreviewRef.current = ctx;
      console.error("flushPendingQuestionAfterPreview:", error);
      toast({
        title: "연결 오류",
        description: toChildSafeMessage(error, "네트워크를 확인해주세요."),
        variant: "destructive",
      });
      return { ok: false, error };
    } finally {
      flushingPendingQuestionRef.current = false;
      setIsLoading(false);
    }
  }, [
    character,
    customCharacter,
    storyTheme,
    storyLevel,
    totalQuestions,
    toast,
    prefetchBranchHints,
    stripChoiceLines,
    variationSeed,
    messages,
    answers,
  ]);

  const patchMessageById = (id: string, patch: Partial<Message>) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  /**
   * [티저 선생성] qa로 파이프라인을 착수(또는 진행 중이면 재사용)하고 프라미스를 돌려준다.
   * Q3에 답한 직후 부르면 Q4를 읽고 답하는 시간이 생성 시간을 흡수한다(오퍼는 Q4 답변 후).
   * generate·skip 둘 다 이걸 쓴다.
   * onStage는 **첫 착수에만** 연결된다(프라미스는 하나) — 재사용 호출은 진행 상황을 못 받으므로,
   * 소비처는 "완료면 즉시, 아니면 대기 표시"로 처리한다.
   */
  const ensurePreviewSample = (
    qa: Array<{ question: string; answer: string; optionId?: string }>,
  ): Promise<{ storyText: string; imageUrl: string }> => {
    const key = previewSampleKey(qa);
    const cached = previewSamplePrefetchRef.current;
    if (canReusePreviewSample(cached?.key ?? null, qa)) return cached!.promise; // 진행 중/완료분 재사용
    // 실제 단계를 stage에 기록 — 나중에 탭한 소비처가 진짜 라벨을 읽는다(합성 크롤만 보이지 않게).
    const stage = { label: "", progress: 0 };
    const promise = runPreviewSamplePipeline(qa, (label, progress) => {
      stage.label = label;
      stage.progress = progress;
    });
    previewSamplePrefetchRef.current = { key, promise, stage };
    // 표지 폴백은 어느 경로로 만들어졌든 저장(스킵·생성 공통) — 실패해도 티저/책 진행엔 무해.
    promise
      .then((result) => {
        try { sessionStorage.setItem("previewCoverImageUrl", result.imageUrl); }
        catch (e) { console.warn("[preview] 표지 저장 실패(quota):", e); }
      })
      .catch((e) => console.warn("[preview] 미리보기 선생성 실패:", e));
    return promise;
  };

  /**
   * [결정 1-C 2026-08-05] 끝내 그림을 못 만든 경우 — **조용히** 카드를 거두고 다음 질문으로.
   *
   * 옛 실패 경로는 빨간 토스트를 띄우고 카드를 `choice`로 되돌렸다. 선택 단계가 사라진 지금
   * 되돌릴 곳이 없고, 무엇보다 **아이에게 에러를 읽히는 것 자체가 이 자리에서 가장 나쁜 결과**다
   * (그림이 없으면 없는 대로 이야기는 계속돼야 한다). 표지는 이 실패와 무관하게 재시도된다.
   */
  const abandonPreviewCard = (messageId: string) => {
    trackFunnel("teaser_failed"); // 편지를 끝내 못 받은 아이 — offered 대비 비율이 이 경로의 실패율
    // 카드가 사라지는데 오퍼 낭독("…편지로 보낼게!")만 남으면 유령 목소리다 — 명시적으로 끊는다.
    //   다음 질문 버블이 곧 src를 갈아치우긴 하지만, 그 도착이 늦는 타이밍에 기대지 않는다
    //   (finishPreviewCard의 stop()과 같은 규율).
    questionAudio.stop();
    setHasShownPreviewSample(true);
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
    void flushPendingQuestionAfterPreview();
  };

  /** 미리보기 결과를 카드에 확정 표시 (성공 경로 공통). */
  const finishPreviewCard = (messageId: string, result: { storyText: string; imageUrl: string }) => {
    // [5-A · 1-C 개정] 이 후크의 분자. 탭이 사라졌으므로 "열었다"의 뜻이 **탭 → 실제로 그림을 봤다**로
    //   옮겨간다(offered 대비 비율이 곧 "편지가 도착한 아이 중 그림까지 본 비율").
    trackFunnel("teaser_opened");
    setHasShownPreviewSample(true);
    patchMessageById(messageId, {
      previewPhase: "done",
      previewProgress: 100,
      previewProgressLabel: "완료",
      previewStoryText: result.storyText,
      previewImageUrl: result.imageUrl,
      // done 카드 캡션 제거(2026-07-22) — 그림+티저 산문만 보여준다. 빈 문자열로 이전 오퍼 문구를 비운다
      //   (PreviewOfferParcel이 text 비면 초대 <p>를 렌더하지 않음).
      text: "",
    });
    // [감사 P0-1] 첫 "내 이야기 그림" 공개 — 서비스가 파는 것(그림)의 첫 등장이자 무료→유료
    // 퍼널의 첫 후크인데 지금까지 무음·무모션(fade-in)이라 감정 볼륨이 보상 위계 최하위
    // (카드 탭)보다 낮았다. 조각이 트래커에 박히는 순간과 같은 '반짝'을 준다 — 에셋 추가 0
    // (기존 fragment-embed 재사용). 실패는 무음 통과(fail-open).
    sfx.play("fragment-embed");
    // [2-B 낭독 2026-08-04] 그림이 확정된 이 순간에 티저 산문을 읽어준다. 합성은 파이프라인
    //   중간(산문 확정 시점)에 이미 착수됐으므로 정상 경로에서는 대기가 없다 = 그림과 동시.
    //   프리페치 안 된 텍스트(=산문이 비어 rawScene 폴백)는 모듈이 구조적으로 거른다.
    // [2026-08-07 오퍼 낭독 재개] 오퍼 카피("…편지로 보낼게!")는 카드 등장 때 폴백이 읽고
    //   (ttsFallbackGate), 공개는 그 낭독의 끝을 기다린 뒤에 온다(waitForIdle — 호출부 2곳).
    //   그래서 정상 경로에서 이 stop()은 무음에 닿는다 — 상한에 걸린 stall(ended 유실)의
    //   꼬리만 여기서 잘라 티저 산문과의 두 목소리를 막는다(D7 effect와 같은 규율).
    questionAudio.stop();
    // [ADR-0037] 그 낭독의 **끝이 곧 다음 질문의 시작**이다 — 버튼은 여기서 사라졌다.
    armPreviewAdvance(result.storyText);
  };

  /**
   * [ADR-0037] 그림이 열린 뒤 다음 질문까지 — "계속 이야기하기" 버튼을 대신하는 게이트.
   *
   * ## 왜 신호가 셋인가
   * 2026-07-11에 자동 진행을 지운 이유는 **감상 시간이 0초**였기 때문이지 자동 진행 자체가
   * 아니었다. 그래서 이번엔 "즉시"가 아니라 **아이가 다 본 시점**에 연다. 그 시점을 아는
   * 가장 정확한 신호가 낭독의 끝이고, 소리가 없는 아이에게는 읽기 시간이 그 대역이다.
   *
   *   audioEnded  낭독이 끝났다 — 가장 정확하다(정상 경로)
   *   timerFired  소리가 없다(읽어주기 OFF·TTS 실패·오디오 잠김) → `teaserReadMs`
   *               또는 낭독이 시작됐는데 끝을 못 알린다 → `TEASER_STALL_CAP_MS`
   *
   * 게이트는 멱등이라(`createBubbleGate`) 어느 것이 먼저 와도 배달은 1회다. 버블 시퀀서와
   * 같은 불변식을 이 자리에도 건다 — **체인은 반드시 완주한다.** 하나라도 빠지면 그 경로의
   * 아이는 버튼도 없는 카드 앞에서 이야기가 끝난다.
   */
  const armPreviewAdvance = (storyText: string) => {
    clearPreviewAdvance(); // 복원 재무장 등으로 두 벌이 겹치지 않게(타이머 누수 방지)
    previewAdvanceRef.current = startPreviewAdvance({
      playNarration: (onEnded) => playTeaserNarration(storyText, readAloud, onEnded),
      readMs: teaserReadMs(storyText),
      stallCapMs: TEASER_STALL_CAP_MS,
      setTimer: (fn, ms) => window.setTimeout(fn, ms),
      clearTimer: (id) => window.clearTimeout(id),
      onAdvance: () => {
        previewAdvanceRef.current = null;
        // 다음 질문 버블도 소리를 낸다 — 티저가 남아 있으면 두 목소리가 된다(2-B와 같은 이유).
        stopTeaserNarration();
        void deliverNextQuestionAfterPreview();
      },
    });
  };

  /**
   * [ADR-0037 · 검수 FAIL 반영] 다음 질문 배달 **+ 실패 복구**.
   *
   * 🔴 버튼이 하던 두 번째 일: 옛 `onContinue`는 flush가 실패하면 `previewContinued`를 세우지
   *    않아 **버튼이 그대로 남았다** — 그게 유일한 수동 재시도였다. 버튼을 없앤 지금 이 갈래가
   *    없으면 429·402·네트워크 실패에서 아이는 그림 앞에 갇히고 복구는 부모의 새로고침뿐이다.
   *
   * T5(Q1 생성 실패)의 정책을 **판정까지 그대로** 가져온다 — 지연 상수뿐 아니라
   * `shouldAutoRetryFirstQuestion`(오류 유형 판정)까지 공유한다:
   *  - **재시도로 풀릴 실패만**(네트워크·시간초과·5xx) 1회 조용히 다시. 아이 화면은 안 건드린다
   *    (토스트는 flush가 이미 띄웠다).
   *  - 혼잡(429)·크레딧(402)·정체불명은 **즉시 버튼**. 2초 뒤에도 혼잡이고, 자동 재시도는
   *    부하를 더한다(errorInWorld.ts가 T5에서 세운 원칙 — 여기서 어기면 같은 서버를 두 곳에서
   *    다르게 대하는 것이 된다).
   *  - 어느 쪽이든 마지막은 **재시도 버블 + 버튼**. 입력창이 없는 제품이라 버튼이 없으면
   *    막다른 골목이다.
   *
   * ⚠️ `busy`는 실패가 아니다 — 다른 호출이 처리 중이라는 뜻이라 그 호출에 결과를 맡기고 빠진다.
   *    실패로 세면 더블탭에서 선행 호출이 성공하는 동안 재시도 안내가 떠 버린다.
   */
  const deliverNextQuestionAfterPreview = async (attempt = 0): Promise<void> => {
    const result = await flushPendingQuestionAfterPreview();
    if (result.ok || result.busy) return;
    // attempt는 `shouldAutoRetryFirstQuestion`의 계약(0회차만 자동)에 맞춘 0-base다.
    if (shouldAutoRetryFirstQuestion(result.error, attempt)) {
      previewAdvanceRetryTimerRef.current = window.setTimeout(() => {
        void deliverNextQuestionAfterPreview(attempt + 1);
      }, FIRST_QUESTION_AUTO_RETRY_DELAY_MS);
      return;
    }
    setMessages((prev) => {
      // 버튼을 여러 번 눌러 실패해도 안내가 쌓이지 않게 — 항상 한 장만 남는다.
      const withoutNotice = prev.filter((m) => m.retryAction !== "preview-advance");
      return [
        ...withoutNotice,
        {
          id: `preview-advance-retry-${Date.now()}`,
          // 실패 원인은 flush 안에서 토스트로 이미 말했다. 여기 문구는 **아이 채널**이라
          // 원문·상태코드가 새지 않는 고정 문장을 쓴다(errorInWorld 화이트리스트 규율).
          text: toChildSafeMessage(null),
          isAI: true,
          block: "retry-notice" as const,
          retryAction: "preview-advance" as const,
        },
      ];
    });
  };

  /** 재시도 버튼 — 안내를 걷고 처음부터 다시 배달한다(다시 실패하면 안내가 되돌아온다). */
  const retryPreviewAdvance = () => {
    unlockAudioOnGesture(); // 탭 제스처 — 다음 질문 버블 자동재생 보장
    setMessages((prev) => prev.filter((m) => m.retryAction !== "preview-advance"));
    void deliverNextQuestionAfterPreview();
  };

  /** 게이트 해제 — 화면을 떠나거나, 다음 턴이 왔거나, 다시 무장할 때. 남은 타이머는 유령 질문이 된다. */
  const clearPreviewAdvance = () => {
    previewAdvanceRef.current?.cancel();
    previewAdvanceRef.current = null;
    if (previewAdvanceRetryTimerRef.current !== null) {
      window.clearTimeout(previewAdvanceRetryTimerRef.current);
      previewAdvanceRetryTimerRef.current = null;
    }
  };

  /**
   * [2차 조정 2026-08-05] **그림이 이미 준비된 경우에도 편지가 빛나게 한다.**
   *
   * 증상: 프리페치가 Q4 답변 시간 안에 끝나면(흔한 경우) 이 경로로 들어와 진행률을 한 번도
   * 패치하지 않았다 — 편지는 바닥값(`lit` 0.2)으로 어둡게 떠 있다가 그냥 열렸다.
   * 아이 눈엔 "편지가 스쳐 지나간다"였고, 편집장이 라이브에서 정확히 그걸 지적했다.
   *
   * 그래서 여기서 빛을 **끝까지 올린다**. 정직성 계약(3-A: 빛 = 진행률)을 어기지 않는다 —
   * 실제 진행률은 이미 100인데 20에서 시작해 올리므로 **과장이 아니라 절제**다.
   * 편지가 앉는 시점(ANNOUNCE_MS)부터 LETTER_GLOW_MS에 걸쳐 오른다.
   *
   * 라벨은 건드리지 않는다(undefined) — 컴포넌트 기본 문구가 그대로 쓰인다.
   */
  const glowToFull = (messageId: string, shownAt: number): Promise<void> => {
    const startAt = letterGlowStart(shownAt); // 편지가 화면에 앉는 순간
    const endAt = startAt + LETTER_GLOW_MS;
    if (Date.now() >= endAt) return Promise.resolve(); // 이미 지났으면 그대로 연다
    return new Promise((resolve) => {
      const tick = () => {
        const now = Date.now();
        patchMessageById(messageId, {
          previewPhase: "generating",
          previewProgress: letterGlowProgress(now, shownAt),
        });
        if (now >= endAt) {
          window.clearInterval(iv);
          resolve();
        }
      };
      // 120ms = 밝기 변화가 연속으로 보이는 하한(CSS transition 600ms가 사이를 메운다).
      // 더 촘촘히 patch하면 messages 배열 전체가 그만큼 자주 다시 그려진다.
      const iv = window.setInterval(tick, 120);
      tick();
    });
  };

  /**
   * 편지를 띄우고 그림이 올 때까지 지킨다 — 아이의 탭 없이 **카드가 뜨는 즉시** 호출된다(1-C).
   *
   * ⚠️ 오디오 언락을 여기서 하지 않는다. 옛 경로는 봉투 탭이 제스처였지만 이제 탭이 없다 —
   *    대신 **직전 Q4 답변**(`handleSendMessage` 첫 줄 `unlockAudioOnGesture()`)이 이미 언락한
   *    뒤라 티저 낭독(2-B)·다음 질문 버블은 그대로 소리를 낸다. 제스처 콜스택 밖에서 부르면
   *    iOS가 거부하므로 "부르면 손해는 없다"가 아니라 **부르지 않는 것이 맞다**.
   */
  const handlePreviewOfferGenerate = async (
    messageId: string,
    attempt = 1,
    progressFloor = 0,
    /** 카드가 화면에 붙은 시각 — 재시도가 순서 대기를 처음부터 다시 세지 않도록 넘겨받는다. */
    cardShownAt?: number,
  ) => {
    if (attempt === 1) drivenPreviewCardsRef.current.add(messageId); // 복원 감시가 같은 카드를 또 몰지 않도록
    const qa = previewEligibleAnswersRef.current;
    if (!qa || qa.length < 3) {
      // 아이에게 보여줄 것이 없다 — 안내 대신 조용히 접고 이야기를 잇는다(1-C와 같은 원칙).
      console.warn("[preview] 답이 3개 미만이라 티저를 만들지 못했다");
      abandonPreviewCard(messageId);
      return;
    }

    // [티저 선생성] Q3 답 직후(프리페치 경계) 착수된 프라미스를 재사용(없으면 지금 착수 = 폴백).
    const promise = ensurePreviewSample(qa);

    // 이미 완성돼 있으면(프리페치가 Q4 답변 시간 안에 끝난 흔한 경우) 곧장 결과로 — 다만
    // **말 → 편지 → 그림의 순서만큼은 보장한다**(LETTER_SEQUENCE_MS). 그림이 0초 만에
    // 튀어나오면 아이는 편지를 본 적이 없고, 이 자리의 사건성이 사라진다.
    // 비용은 최대 2초이며 그 대가로 "내 편지가 왔다"가 매번 일어난다(결정 1-A·3-B).
    // (resolved 프라미스의 .then은 마이크로태스크라 setTimeout(0) 매크로태스크보다 먼저 실행된다.)
    const shownAt = cardShownAt ?? Date.now();
    const ready = await Promise.race([
      promise.then((r) => r, () => null),
      new Promise<undefined>((res) => setTimeout(() => res(undefined), 0)),
    ]);
    if (ready) {
      await glowToFull(messageId, shownAt);
      // [2026-08-07 편집장] 공개는 낭독 끝을 기다린다 — 카피("…편지로 보낼게!")가 문장
      //   중간에 잘리지 않게. 낭독이 없으면(읽어주기 OFF·TTS 실패·잠금) busy가 아니라 즉시
      //   통과하고, stall은 상한이 자른다. 최후 방어는 finishPreviewCard의 stop()이다.
      await questionAudio.waitForIdle(OFFER_NARRATION_EXTRA_CAP_MS);
      finishPreviewCard(messageId, ready);
      return;
    }

    // 진행 중 — 라벨·진행률 모두 **파이프라인의 실단계**가 진실이다(previewProgress.ts).
    //   실단계 체크포인트(45 이야기 합성 · 55 이미지 시작 · 95 완료)가 바닥을 끌어올리고,
    //   크롤(+3/450ms)은 **현 구간 천장까지만** 보간한다 — 이미지 콜은 스트리밍 신호가
    //   없어 구간 안 보간은 불가피하지만, 다음 실단계를 앞질러 주장하지는 않는다.
    //   선생성(Q3 답 직후)이 이미 진행돼 있으면 그 지점(예: 55%)에서 시작 — 20%로 되감던
    //   구 크롤의 거짓을 없앤다.
    const liveStage = () => previewSamplePrefetchRef.current?.stage ?? { label: "", progress: 0 };
    const liveLabel = () => liveStage().label || "그림 그리는 중이에요…";
    // 재시도는 **되감지 않는다** — 아이 눈에 편지가 다시 어두워지면 "처음부터"로 읽힌다
    // (진행률 단조 증가 계약, previewProgress.ts). 새 파이프라인이 그 값을 따라잡을 때까지 멈춰 있다.
    let crawl = Math.max(progressFloor, initialPreviewProgress(liveStage().progress));
    patchMessageById(messageId, {
      previewPhase: "generating",
      previewProgress: Math.round(crawl),
      previewProgressLabel: liveLabel(),
    });
    const progressIv = window.setInterval(() => {
      crawl = nextPreviewProgress(crawl, liveStage().progress);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId && m.previewPhase === "generating"
            ? { ...m, previewProgress: Math.round(crawl), previewProgressLabel: liveLabel() }
            : m,
        ),
      );
    }, 450);

    try {
      const result = await promise;
      await waitForLetterArrival(shownAt);
      await questionAudio.waitForIdle(OFFER_NARRATION_EXTRA_CAP_MS); // 공개는 낭독 끝을 기다린다(빠른 경로와 같은 이유)
      finishPreviewCard(messageId, result);
    } catch (e) {
      console.warn(`[preview] 티저 생성 실패(${attempt}회차):`, e);
      // 실패한 프라미스는 캐시에서 비워, 재시도가 새로 생성되게 한다.
      previewSamplePrefetchRef.current = null;
      window.clearInterval(progressIv);
      // [1-C] 자동 재시도 1회 — 편지는 이미 화면에 떠 있으므로 아이 눈에는 계속 기다리는 것뿐이다.
      //   진행률은 되감지 않는다(단조 증가 계약) — 새 크롤이 현재 값에서 이어 붙는다.
      if (attempt === 1) {
        // 편지는 이미 그만큼 화면에 있었다 — `shownAt`을 넘겨 순서 대기를 다시 세지 않는다
        // (안 넘기면 재시도 성공 후 2초를 더 기다려 편지가 멈춘 것처럼 보인다).
        await handlePreviewOfferGenerate(messageId, 2, crawl, shownAt);
        return;
      }
      abandonPreviewCard(messageId);
    } finally {
      window.clearInterval(progressIv);
    }
  };

  /** 개발용: 채팅에 미리보기 카드 삽입 후 동일 파이프라인 */
  const openDevPreviewOffer = () => {
    const qa = answers.slice(0, 3);
    if (qa.length < 3) {
      toast({
        title: "샘플을 쓰려면 답이 3개 필요해요",
        variant: "warning",
      });
      return;
    }
    const id = `preview-offer-dev-${Date.now()}`;
    previewEligibleAnswersRef.current = qa;
    setMessages((prev) => [
      ...prev,
      {
        id,
        text: buildPreviewOfferText(answers[PREVIEW_AFTER_QUESTION - 1]?.answer),
        isAI: true,
        block: "preview-offer",
        previewPhase: "generating",
      },
    ]);
    // 라이브와 같은 문법 — 검수 화면에서도 편지가 스스로 도착하고 스스로 열린다.
    void handlePreviewOfferGenerate(id);
  };

  /**
   * [1-C 복원 방어] 아직 안 열린 편지 카드를 **다시 몬다**.
   *
   * 새로고침·책장 이어하기로 돌아오면 저장분에 미완성 오퍼 카드가 그대로 남는다(`generating`,
   * 또는 2026-08-05 이전 세션의 `choice`). 그 카드를 굴리던 프라미스는 그 탭과 함께 죽었으므로
   * 아무도 다시 시작하지 않는다 — 예전엔 "나중에 볼래" 링크가 유일한 탈출구였고, 그 링크를
   * 없앤 지금 되살리지 않으면 **막다른 카드**가 된다(선택 단계를 지운 값이 여기서 청구된다).
   *
   * `previewEligibleAnswersRef`는 복원되지 않으므로 답변 상태에서 다시 만든다.
   */
  useEffect(() => {
    // dev 팝업(`?_popup=teaser-*`)은 **정지 화면을 보라고** 심은 시드다 — 되살리면 그 자리에서
    // 파이프라인이 돌아 검수 대상이 사라진다(생성 성공 시 done, 실패 시 카드 제거).
    if (devPopupKey) return;
    const stale = messages.find(
      (msg) =>
        msg.block === "preview-offer" &&
        msg.previewPhase !== "done" &&
        !!msg.id &&
        !drivenPreviewCardsRef.current.has(msg.id),
    );
    if (!stale?.id) return;
    const qa = previewEligibleAnswersRef.current ?? answers.slice(0, 3);
    if (qa.length < 3) {
      // 재료가 없다 = 되살릴 수 없다. 막다른 카드로 두느니 접고 이야기를 잇는다.
      console.warn("[preview] 복원된 티저 카드를 되살릴 답변이 부족하다");
      abandonPreviewCard(stale.id);
      return;
    }
    previewEligibleAnswersRef.current = qa;
    void handlePreviewOfferGenerate(stale.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 핸들러는 매 렌더 새 클로저라 넣으면 매 렌더 재실행된다(가드는 drivenPreviewCardsRef)
  }, [messages, answers, devPopupKey]);

  /**
   * [ADR-0037 복원 방어] **이미 열렸지만 아직 소비되지 않은** 편지 카드를 다시 몬다.
   *
   * 위 감시가 막는 것은 `generating`으로 멈춘 카드다. 버튼이 있던 시절엔 `done` 카드가 복원돼도
   * 탭이 탈출구였다 — 그 버튼을 없앤 지금, **그림까지 다 나온 카드**가 새 막다른 지점이다
   * (아이가 그림을 보다가 새로고침하면 정확히 이 상태가 저장된다). 진행 게이트는 메모리에만
   * 있었으므로 탭과 함께 죽는다.
   *
   * "소비됨"의 판정은 저장 필드가 아니라 **메시지 배열**이 진실이다(`hasUnconsumedPreviewOffer`):
   * 오퍼 뒤에 block 없는 AI 질문이 있으면 이미 배달된 것이다. 플래그를 따로 저장하면 자동저장이
   * 그 순간에 안 돌았을 때 조용히 어긋난다.
   *
   * 복원 경로에는 낭독 슬롯이 없다(모듈 전역이 새로고침과 함께 비었다) → `armPreviewAdvance`가
   * 알아서 읽기 시간 폴백으로 떨어진다.
   */
  useEffect(() => {
    if (devPopupKey) return;
    const opened = messages.find(
      (msg) =>
        msg.block === "preview-offer" &&
        msg.previewPhase === "done" &&
        !!msg.id &&
        !drivenPreviewCardsRef.current.has(msg.id), // 이 세션이 몬 카드 = 게이트가 이미 살아 있다
    );
    if (!opened?.id) return;
    if (!hasUnconsumedPreviewOffer(messages)) return; // 다음 질문이 이미 있다 = 소비됨
    drivenPreviewCardsRef.current.add(opened.id); // 매 렌더 재무장 방지
    armPreviewAdvance(opened.previewStoryText ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 핸들러는 매 렌더 새 클로저(가드는 drivenPreviewCardsRef)
  }, [messages, devPopupKey]);

  // Resume conversation after returning from payment
  // Generate first question on mount
  const generateFirstQuestion = async () => {
    // dev 팝업 검수 중에는 캐릭터 없이 들어오므로 홈으로 튕기면 팝업을 볼 수 없다.
    // 첫 질문 생성(=LLM 호출)도 건너뛴다 — 검수 대상은 팝업이지 챗이 아니다.
    if (devPopupKey) return;
    if (!character) {
      /**
       * 🔴 **조용히 홈으로 보낸다 — 빨간 토스트를 띄우지 않는다**(편집장 2026-08-05).
       *
       * 여기 오는 사람은 잘못한 게 없다. 폰이 꺼졌다 켜졌거나, 어제 열어 둔 링크를 다시
       * 눌렀거나, 주소를 직접 쳤을 뿐이다(`location.state`도 `pendingStoryStart`도 없는 상태).
       * 그 사람에게 랜딩 위에 "캐릭터를 찾을 수 없습니다"를 띄우면, **처음 보는 화면에서
       * 실패부터 읽는다** — 홈은 그 자체가 "여기서 시작하세요"라서 안내가 필요 없다.
       *
       * 없어진 것은 문구뿐이고 이동은 그대로다(가드는 유지).
       */
      navigate('/');
      return;
    }

    /**
     * [T4] Q1 생성 실패 화면. 예전엔 저작본이 아닌 가짜 인사말
     * (`안녕! 나는 X야! … 어떤 일이 일어났으면 좋겠니?`)을 세웠는데, 그건 **질문처럼 생겼지만
     * 질문이 아니어서** 두 가지로 해를 끼쳤다: ①아이가 보는 첫 문장이 저작 톤 밖이고
     * ②`block`이 없어 이어하기 복원이 그걸 **질문으로 오인**했다(카드는 팔레트 id 없는 폴백으로
     * 깔려 그림도 없었다) — 편집장이 본 "질문도 우리 결정론 질문이 아님"의 정체다.
     *
     * 대신 이미 저작된 아이 채널 문구(`toChildSafeMessage` — 네트워크·시간초과·혼잡·5xx별 문구)를
     * `block: "retry-notice"`로 세운다. block이 붙으면 복원 판정이 질문으로 잡지 않으므로
     * 어떤 경로로 저장되더라도 다시는 질문 자리에 앉지 못한다(구조적 방어).
     *
     * [T5] 여기서 두 갈래다:
     *  - 재시도로 풀릴 실패(네트워크·시간초과·5xx) → **아이 화면을 건드리지 않고** 2초 뒤 조용히 1회 재시도.
     *    로딩(TypingIndicator)이 그대로 떠 있으므로 아이는 아무것도 눈치채지 못한다.
     *  - 그 외(429 혼잡·402 크레딧·정체불명) → 실패 버블 + **재시도 버튼**(`retryAction`).
     *    입력창이 없는 제품이라 버튼이 없으면 그 자리가 막다른 골목이 된다.
     */
    let autoRetryScheduled = false;
    const showFirstQuestionFailure = (err: unknown) => {
      if (shouldAutoRetryFirstQuestion(err, firstQuestionAttemptRef.current)) {
        firstQuestionAttemptRef.current += 1;
        autoRetryScheduled = true;
        firstQuestionRetryTimerRef.current = setTimeout(() => {
          void generateFirstQuestionRef.current?.();
        }, FIRST_QUESTION_AUTO_RETRY_DELAY_MS);
        return; // isLoading을 끄지 않는다 — 로딩 화면 그대로 유지가 이 경로의 핵심
      }
      setMessages([{
        id: `ai-q1-retry-${Date.now()}`,
        text: toChildSafeMessage(err),
        isAI: true,
        block: "retry-notice" as const,
        retryAction: "first-question",
      }]);
    };

    try {
      const response = await fetchWithTimeout(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/story-questions`,
        {
          method: "POST",
          headers: await buildEdgeHeaders(),
          body: JSON.stringify({
            previousAnswers: [],
            currentQuestionNumber: 1,
            totalQuestions,
            character: toEdgeCharacterPayload(character, customCharacter),
            storyTitle: storyTitle,
            storyTheme: storyTheme,
            storyLevel: storyLevel || 'sprout',
            childName: isCompanionChatEnabled() ? (customCharacter?.authorName ?? undefined) : undefined,
            variationSeed,
          }),
        },
        45_000
      );

      if (!response.ok) {
        if (response.status === 429) {
          toast({
            title: "잠시만 기다려주세요",
            description: "요청이 너무 많습니다. 잠시 후 다시 시도해주세요.",
            variant: "warning",
          });
          showFirstQuestionFailure(new Error("429 rate limit"));
          return;
        }

        if (response.status === 402) {
          toast({
            title: "AI 크레딧 부족",
            description: "지금은 이야기를 만들 수 없어요. 잠시 후 다시 시도해주세요.",
            variant: "destructive",
            duration: 7000,
          });
          // 크레딧 부족은 재시도로 안 풀리지만, 아이 채널은 동일하게 "다시 해볼까?"다
          // (어른 채널 = 위 토스트). 원문·상태번호는 절대 아이 화면에 안 나간다.
          showFirstQuestionFailure(new Error("402 credit"));
          return;
        }

        // [T5] 상태번호를 메시지에 실어야 `shouldAutoRetryFirstQuestion`이 5xx(일시)와
        // 4xx(재시도 무의미)를 가릴 수 있다. 아이 화면엔 `toChildSafeMessage`가 걸러 나간다.
        throw new Error(`Failed to generate first question (${response.status})`);
      }

      const data = await response.json();
      const displayText = stripChoiceLines((data.question || "").trim());
      setMessages([buildAiQuestionMessage("ai-q-1", displayText, data.sayBubbles)]);
      prefetchBranchHints(displayText, [], data.hints, data.hintType, Array.isArray(data.sayBubbles) ? data.sayBubbles : undefined, Array.isArray(data.prewarmTurns) ? data.prewarmTurns : undefined);
    } catch (error) {
      console.error("Error generating first question:", error);
      showFirstQuestionFailure(error);
    } finally {
      // [T5] 자동 재시도를 걸어둔 경우엔 로딩을 끄지 않는다 — 끄면 아이가 빈 화면을 보고,
      // 2초 뒤 질문이 튀어나오는 깜빡임이 된다. "아무 일도 없었던 것처럼"이 이 경로의 계약이다.
      if (!autoRetryScheduled) setIsLoading(false);
    }
  };

  // [T5] 타이머·버튼이 최신 클로저를 부르도록 매 렌더 갱신 (finishGame ↔ handleSendMessageRef와 같은 패턴)
  generateFirstQuestionRef.current = generateFirstQuestion;

  // [T5] 대기 중인 자동 재시도 타이머는 언마운트에서 정리한다 — 안 하면 떠난 화면에 setState한다.
  useEffect(() => () => {
    if (firstQuestionRetryTimerRef.current) clearTimeout(firstQuestionRetryTimerRef.current);
  }, []);

  /**
   * [T5] 아이가 "응, 다시!"를 눌렀다. 자동 재시도 카운터를 되돌리고 로딩부터 세운다 —
   * `generateFirstQuestion`은 `isLoading` 초기값이 true인 전제로 짜여 있어 스스로 켜지 않는다.
   */
  const retryFirstQuestion = () => {
    unlockAudioOnGesture(); // 탭 제스처 — 재생성된 Q1 음성이 iOS에서 막히지 않게
    if (firstQuestionRetryTimerRef.current) clearTimeout(firstQuestionRetryTimerRef.current);
    firstQuestionAttemptRef.current = 0;
    setMessages([]);
    setIsLoading(true);
    void generateFirstQuestionRef.current?.();
  };

  /**
   * 이어하기·새로고침 공용 복원 — Q1 재생성 없이 대화·앵커·결제상태 복원.
   *
   * `id`·`savedAt`을 **선택**으로 받는다(2026-08-03, ADR-0031 §4). 둘 다 localStorage 캐시의
   * 산물이라 DB row에는 없다. 책장이 DB에서 바로 이어할 수 있으려면 그 둘 없이도 복원돼야 한다 —
   * 없으면 첫 자동저장이 캐시를 만들며 채워 준다(아래 `resume.id` 가드 주석 참조).
   */
  const restoreFromSavedStory = (resume: Omit<SavedStory, 'id' | 'savedAt'> & {
    id?: string;
    savedAt?: number;
  }) => {
    if (resume.messages?.length) setMessages(resume.messages);
    if (resume.currentQuestion) {
      setCurrentQuestion(resume.currentQuestion);
      setPiecesFilled(piecesForQuestion(resume.currentQuestion)); // 이어하기: 트래커 초기 채움
    }
    if (resume.answers?.length) setAnswers(resume.answers);
    if (typeof resume.variationSeed === "number") setVariationSeed(((resume.variationSeed % 4) + 4) % 4);
    // 이어하기 복원: storyBible(selectedImageUrl 포함)을 ref+state에 복원 → 초상 재생성 방지
    if (resume.storyBible) {
      visualAnchorBibleRef.current = resume.storyBible;
      setStoryBible(resume.storyBible as unknown as BookStoryBible);
    }
    // 🔴 로컬 id는 **있을 때만** 잇는다 (2026-08-03, ADR-0031 §4).
    //
    // 이 값은 localStorage 캐시 레코드를 갱신할 대상을 고르는 데만 쓰인다. 없으면
    // `saveProgress`의 else 분기가 첫 자동저장에서 `saveStory()`로 캐시를 새로 만들고
    // 그때 `dbStoryIdRef`를 매핑으로 실어 준다 — 즉 **없어도 안전하게 자기 자리를 찾는다.**
    //
    // 이 한 줄이 책장의 "채택(adopt)" 단계를 없앤다. 전엔 DB row를 이어하려면 MyLibrary가
    // `saveStory()`로 로컬 레코드를 먼저 만들어 id를 얻어야 했다(그게 `SavedStory.id` 필수
    // 타입을 만족시키는 유일한 방법이었다). 이제 DB row를 그대로 넘길 수 있다.
    if (resume.id) {
      setCurrentStoryId(resume.id); // 같은 localStorage 캐시를 이어서 업데이트
      currentStoryIdRef.current = resume.id; // 매핑 보정이 읽는 ref 동기화
    }
    // [DB 재개] 정확한 DB row를 알고 들어왔으면 자동저장을 그 row로 고정한다.
    // 이게 없으면 saveProgressToDb가 "프로필 최신 in-progress row" 휴리스틱으로 재추정하는데,
    // 그 휴리스틱은 공유 결함이 등록된 경로다(BACKLOG NEXT — in-progress row 공유·UNIQUE 레이스).
    if (resume.dbStoryId) dbStoryIdRef.current = resume.dbStoryId;
    setIsLoading(false);
    // Phase 2: 결제상태를 DB에서 복원 (탭 닫아 sessionStorage 소실돼도 결제완료면 게이트 재노출 방지)
    // [②-3] 아는 책은 id로 정확히 — 무인자 호출은 "프로필 최신 row" 휴리스틱이라, row가
    // 여럿이면(재사용 제외 이후 정상 상태) **다른 책**의 결제·fact_pack을 이 책에 물려준다.
    void loadInProgress(resume.dbStoryId ?? undefined).then((r) => {
      if (r?.payment_status === 'paid') {
        setHasPaid(true);
        sessionStorage.setItem('hasPaid', 'true');
      }
      // [②-4] 재유도 입력 복원 — SavedStory엔 fact_pack/outline_20이 없고(로컬 스키마 밖)
      // 이 row 조회가 이미 그 값을 들고 온다(select *). 안 채우면 완주 복원 → 제목 확정 →
      // 핸드오프가 null을 실어 **무료 미리보기가 조용히 LLM 폴백으로 강등**된다(검수 실증 —
      // authoredPagesInRange([])=null). storyBible을 같은 함수가 복원하는 것과 동일 패턴.
      // 상태에 이미 값이 있으면(정상 완주 직후) 덮지 않는다.
      if (r?.row) {
        const fp = r.row.fact_pack;
        if (fp && typeof fp === 'object') setFactPack((prev) => prev ?? (fp as FactPack));
        const ol = r.row.outline_20;
        if (Array.isArray(ol) && ol.length > 0) {
          setOutline20((prev) => (prev.length > 0 ? prev : (ol as PageOutline[])));
        }
      }
    });
    // [②-4 · P0-3] 완주 저장본 복원 = 카드 0·자유입력 없음·탈출 0의 죽은 화면이었다(감사
    // 2026-08-02). 피날레 게이트(회상·낭독 ref)는 복원 경로에 신호가 없어 영영 안 열린다 —
    // 제목 다이얼로그를 직접 열어 여정을 되살린다(제목 확정 → 기존 핸드오프 → 미리보기).
    // 제목 후보는 요약 응답이 없으니 결정론 폴백(2437행과 같은 소스)으로 채운다.
    // "챗 회귀 기각"(설계검토 경고 10)의 근거였던 fact_pack 소실은 이 브랜치의 자동저장
    // null 덮어쓰기 수정으로 해소됐다 — 미복원 상태의 저장이 이제 DB 값을 보존한다.
    if ((resume.answers?.length ?? 0) >= totalQuestions) {
      // 이름·테마는 컴포넌트 state가 아니라 **복원본에서** 읽는다 — state는 이 시점에 아직
      // location.state 초기화 타이밍에 좌우될 수 있고, 복원본이 이 이야기의 진실이다.
      const resumeName =
        resume.customCharacter?.name ?? (resume.character as { name?: string } | undefined)?.name;
      setTitleSuggestions((prev) =>
        prev.length > 0
          ? prev
          : deterministicTitleSuggestions({ characterName: resumeName, theme: resume.storyTheme }),
      );
      setShowTitleSelection(true);
      return; // 아래 카드 복원은 무의미 — 답할 질문이 남아 있지 않다
    }
    // [안 C 2026-08-04] **답변만 진실로 삼는다** — 아직 답하지 않은 턴은 저장분에서 걷어내고
    // 서버에서 그 턴을 다시 렌더한다(결정론 조립이라 아이가 봤던 질문·버블·카드와 동일).
    // 재생 불가 상태(완주·미리보기 오퍼 경계)와 재요청 실패는 아래 스냅샷 복원으로 강등된다.
    //
    // ⚠️ **companion ON일 때만** 재생한다. 이 설계의 근거가 "서버 조립이 결정론"인데, 그 성질은
    //    companion 경로에만 있다(OFF/Strong은 gpt-4o가 질문을 새로 쓴다) — OFF에서 재생하면
    //    아이가 보던 질문이 **다른 문장으로 바뀌고** 유료 호출까지 붙는다. OFF는 스냅샷 그대로.
    const replay = isCompanionChatEnabled()
      ? resolveReplayPlan(
          resume.messages,
          resume.answers,
          totalQuestions,
          PREVIEW_OFFER_AFTER_QUESTION,
        )
      : null;
    if (replay) {
      void replayPendingTurn(resume, replay);
      return;
    }
    restoreSavedCards(resume);
  };

  /**
   * [안 C] 미답변 턴 **서버 재생**. 성공하면 저장분의 그 질문을 걷어내고 방금 받은 턴으로 갈아끼운다.
   *
   * ⚠️ 요청 입력은 컴포넌트 state가 아니라 **복원본에서** 읽는다. `restoreFromSavedStory`가 방금
   *    호출한 setState(변주시드 등)는 이 클로저에 아직 반영되지 않아, state를 읽으면 **다른 시드로**
   *    턴이 렌더된다(= 아이가 보던 배경·목표쌍이 바뀐다. dbResume.ts ADR-0020과 같은 사고).
   *
   * 실패(네트워크·429·402)하면 기존 스냅샷 복원으로 강등한다 — 저장 카드가 있으면 그걸 되살리고,
   * 없으면 기존 폴백 카드가 깔린다. 즉 재생은 **개선이지 새 단일 장애점이 아니다.**
   *
   * ⚠️ 재현이 "완전 동일"인 전제는 **서버 `COMPANION_LLM`(양념) flag가 OFF**라는 것이다.
   *    ON이면 say 버블 1개를 gpt-4o가 매번 새로 써서(`story-questions` garnish, max 60토큰)
   *    아이가 봤던 문장과 미세하게 달라진다 — 질문·카드·순서는 그대로라 진행은 안전하지만,
   *    "보던 그 화면"이라는 성질은 그만큼 약해진다. 이 flag를 켤 땐 재생 요청에 양념 생략
   *    파라미터를 함께 넣어야 한다(현재 없음 = Edge 변경 필요).
   */
  const replayPendingTurn = async (
    resume: Omit<SavedStory, 'id' | 'savedAt'>,
    plan: { questionNumber: number; dropIndex: number | null },
  ) => {
    const qa = resume.answers ?? [];
    const characterPayload = toEdgeCharacterPayload(
      resume.character as { id?: unknown; name: string } | null | undefined,
      resume.customCharacter,
    );
    // 이름조차 없는 저장분은 서버가 턴을 렌더할 수 없다 — 스냅샷 복원이 그나마 낫다.
    if (!characterPayload) { restoreSavedCards(resume); return; }
    // [검수 #939] 테마는 **폴백하지 않는다**(fail-closed). 팔레트가 테마별로 갈리므로 기본값을
    // 밀어 넣으면 아이가 만들던 세계와 **다른 테마의 턴**이 렌더된다 — 폴백 카드보다 나쁘다.
    // (`storyTheme` state는 MyLibrary가 같은 기록에서 실어 보낸 값이라 2순위로만 쓴다.)
    const replayTheme = resume.storyTheme || storyTheme;
    if (!replayTheme) { restoreSavedCards(resume); return; }
    setIsLoading(true);
    try {
      const response = await fetchWithTimeout(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/story-questions`,
        {
          method: "POST",
          headers: await buildEdgeHeaders(),
          body: JSON.stringify({
            previousAnswers: qa,
            currentQuestionNumber: plan.questionNumber,
            totalQuestions,
            character: characterPayload,
            storyTheme: replayTheme,
            storyLevel: resume.storyLevel || "sprout",
            childName: isCompanionChatEnabled() ? (resume.customCharacter?.authorName ?? undefined) : undefined,
            variationSeed:
              typeof resume.variationSeed === "number"
                ? ((resume.variationSeed % 4) + 4) % 4
                : undefined,
          }),
        },
        45_000,
      );
      if (!response.ok) throw new Error(`story-questions ${response.status}`);
      const data = await response.json();
      const displayText = stripChoiceLines((data.question || "").trim());
      if (!displayText) throw new Error("empty question");

      setMessages((prev) => [
        ...dropReplayedQuestion(prev, plan.dropIndex),
        buildAiQuestionMessage(`ai-q-${plan.questionNumber}`, displayText, data.sayBubbles),
      ]);
      setCurrentQuestion(plan.questionNumber);
      setPiecesFilled(piecesForQuestion(plan.questionNumber));
      prefetchBranchHints(
        displayText,
        qa,
        data.hints,
        data.hintType,
        Array.isArray(data.sayBubbles) ? data.sayBubbles : undefined,
        Array.isArray(data.prewarmTurns) ? data.prewarmTurns : undefined,
      );
      if (plan.questionNumber >= PORTRAIT_PREFETCH_AFTER_QUESTION) startPortraitPrefetch(data.cast);
      if (data.coverHelpee) startPortraitPrefetch({ helpee: data.coverHelpee });
    } catch (error) {
      // 강등 — 저장분이 그대로 이어진다(카드는 저장분 → 폴백 순).
      console.warn("[resume] 턴 재생 실패 — 스냅샷 복원으로 강등:", error);
      restoreSavedCards(resume);
      // 저장분에도 되살릴 질문이 없으면(= 질문 대기 중 저장된 기록) 카드가 0장이라 탭할 것이 없다.
      // 여기서 폴백 카드를 깔면 **이미 답한 질문에 두 번째 답이 기록**되므로(T3 가드가 막는 바로 그것)
      // 카드 대신 어른 채널로 알린다 — 재진입하면 재생을 다시 시도한다(기록은 멀쩡하다).
      if (!resolveRestoreChoicePrompt(resume.messages, resume.answers, totalQuestions)) {
        toast({
          title: "이야기를 불러오지 못했어요",
          description: "네트워크를 확인하고 책장에서 다시 이어주세요.",
          variant: "destructive",
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  /** 저장분 스냅샷으로 카드를 되살리는 기존 경로 — 재생 불가·재생 실패의 강등 대상. */
  const restoreSavedCards = (resume: Omit<SavedStory, 'id' | 'savedAt'>) => {
    // [P0-4] 선택 카드 복원 — 없으면 이어하기·새로고침 후 탭할 것이 0개가 되어 이야기가 죽는다.
    // 자유입력이 제거돼 있어(:2586 D2) 카드가 유일한 입력 수단이고, 카드를 채우는 유일한 함수
    // prefetchBranchHints의 호출부 4곳은 전부 "질문 생성 응답 직후"라 복원 경로엔 없었다.
    // companion+sprout이면 companionFallbackChoices가 네트워크 0으로 2장을 보장한다(:832-839).
    // ⚠️ 질문 텍스트는 저장본을 쓴다 — 재생성하면 아이가 이미 본 질문이 바뀐다.
    const restoreQuestion = resolveRestoreChoicePrompt(resume.messages, resume.answers, totalQuestions);
    if (restoreQuestion) {
      // [T2] 저장해 둔 카드를 인라인 hints로 되돌려준다 — 이게 없으면 `prefetchBranchHints`가
      // 비상 폴백(`companionFallbackChoices`)을 새로 만드는데, 그 카드는 팔레트 id가 없어
      // **그림이 사라진다**(`choiceCardArt`). 카드 없는 옛 기록은 null → 기존 폴백 그대로.
      // ⚠️ sayBubbles는 일부러 안 넘긴다 — 아이가 이미 본 질문을 다시 연출할 이유가 없다.
      const restoreChoices = resolveRestoreChoiceOptions(resume.messages, resume.answers, totalQuestions);
      prefetchBranchHints(
        stripChoiceLines(restoreQuestion),
        resume.answers ?? [],
        restoreChoices ?? undefined,
      );
    }
  };

  React.useEffect(() => {
    if (location.state?.hasPaid) return;
    // Phase 2: MyLibrary '이어하기'로 진행중 동화를 들고 들어오면 Q1 새로 만들지 말고 대화 복원
    const resume = location.state?.resumeStory as SavedStory | undefined;
    if (resume && !didResumeRef.current) {
      didResumeRef.current = true;
      restoreFromSavedStory(resume);
      return;
    }
    // [자동복원] 같은 내비게이션 엔트리(location.key)의 새로고침이면 localStorage에서 이어서 복원.
    // 판정은 렌더 시점 1회(autoResumeStoryRef) — 초상 생성 effect 가드와 공유 (storyResume.ts)
    if (autoResumeStoryRef.current && !didResumeRef.current) {
      didResumeRef.current = true;
      restoreFromSavedStory(autoResumeStoryRef.current);
      return;
    }
    if (didStartFirstQuestionRef.current) return;
    /**
     * 🔴 [오디오 시작 관문 2026-07-31] 언락이 없으면 Q1을 **시작하지 않는다.**
     *
     * 언락은 모듈 변수라 전체 페이지 로드로 소멸한다(`audioUnlock.ts`). 카카오 로그인은
     * 전체 페이지 리다이렉트라 홈 "시작" 탭의 언락(`HomePage.tsx` handleStartStory)이 통째로
     * 사라진 채 여기 도착한다. 그대로 시작하면 iOS가 Q1 음성·진입 BGM을 거부하고, 아이가
     * Q1에 답하려 탭하는 순간에야 풀려 **"Q1만 무음, Q2부터 정상"** 이 된다(CEO 실기기 관측).
     * iOS 정책상 복귀 후엔 제스처 1회 없이 소리를 낼 방법이 없으므로 여기서 받는다.
     *
     * ⚠️ `armUnlockOnFirstGesture`(위)만으로는 부족하다 — 그건 "첫 제스처를 기다리는" 장치인데
     * Q1 음성과 BGM은 **제스처보다 먼저** 나야 한다. 그래서 시작 자체를 관문 뒤로 미룬다.
     * 정상 경로(홈→SPA)는 이미 언락돼 있어 이 분기에 들어오지 않는다 = 추가 마찰 0.
     */
    if (!isAudioUnlocked()) {
      setNeedsStartGesture(true);
      return;
    }
    didStartFirstQuestionRef.current = true;
    generateFirstQuestion();
  }, [location.state?.hasPaid, needsStartGesture]);

  // D2: 자유입력 제거 — message는 항상 선택지 value. source는 항상 "hint".

  /**
   * [게임 배선] 게임 종료 — 피날레 홀드가 끝나 셸이 자동 복귀하는 시점(스킵 포함, ADR-0016).
   * 여기서 비로소 **답변이 확정되고** 다음 질문 fetch가 시작된다 — 챗의 result가 해결을 말한다.
   *
   * ⚠️ useCallback으로 identity를 고정한다 — 인라인 화살표로 넘기면 GameStage effect가
   *    부모 리렌더마다 재발화하고, handleSendMessage가 부모를 리렌더시키므로
   *    자기 자신을 다시 트리거하는 되먹임이 생긴다(계약 D8).
   */
  const finishGame = useCallback(() => {
    const pending = pendingGameAnswerRef.current;
    // 1회성 가드 — 재발화해도 두 번 확정되지 않는다(D8)
    if (!pending) return;
    pendingGameAnswerRef.current = null;
    setGameSlot(null);
    setPortalCard(null);
    // [보상 순간 B] 게임 후 조각 순간은 여기서 1회. 게임은 홀수 질문(Q5)이라 보통 sc=null(마스코트 리액션).
    //   방어적으로 장면 완성이면 MomentReward(중앙 조각 → 트래커).
    const sc = completedSceneIndex(pending.question);
    if (sc != null) {
      setMoment(sc);
      if (sc >= 5) interstitialOpenRef.current = true;
    } else {
      setReaction({ r: pickReaction() });
    }
    // ⚠️ ref로 최신 함수를 부른다. deps에 넣으면 finishGame identity가 매 렌더 바뀌어
    //    D8 재발화 방어가 무너지고, 빈 deps로 두면 **첫 렌더의 클로저**가 갇혀
    //    stale currentQuestion으로 다음 질문을 계산한다(2026-07-19 브라우저 검증에서
    //    질문이 6 → 2로 되돌아가는 버그로 드러남). ref가 두 요구를 동시에 만족한다.
    void handleSendMessageRef.current?.(pending.value, { source: "hint", displayLabel: pending.display });
  }, []);

  // ⚠️ 아래 정의 직후 handleSendMessageRef에 대입한다 — finishGame이 최신 클로저를 부르게 한다
  const handleSendMessage = async (
    message: string,
    opts?: { source?: "hint"; /** [R6] 채팅 버블에 보일 카드 display (API엔 message=value가 흐름) */ displayLabel?: string },
  ) => {
    unlockAudioOnGesture();
    const textToSend = message;
    if (!textToSend.trim()) return;
    // 보내기음(팔레트 ③)은 2026-08-03 폐지 — 카드 탭 ②가 바로 앞에서 이미 "내가 했다"를 말한다.
    // 선택지 카드는 항상 화면 하단 고정이라 위로 스크롤해 읽던 중에도 탭 가능 —
    // 답변하면 "다음이 궁금하다"는 의도로 보고 자동 스크롤을 강제 재개
    isNearBottomRef.current = true;

    // 미리보기 카드가 맨 아래면 짝수 인덱스 규칙이 깨짐 → 실제 질문 버블만 사용
    const lastStoryQuestion = getLastStoryQuestionMessage(messages);
    const didRecordAnswer = lastStoryQuestion !== null;
    // [장면 대본] optionId 캡처: 지금 표시 중이던 카드(branchHintOptions) 중 선택된 value와 일치하는 카드의 id.
    // 서버가 id를 안 준 응답(OFF/Strong, story-hints 경로)이면 항상 undefined → 아래 스프레드가 자연히 no-op.
    const pickedOptionId = branchHintOptions.find((o) => o.value === textToSend)?.id;
    if (didRecordAnswer) {
      setAnswers((prev) => [
        ...prev,
        {
          question: lastStoryQuestion.text,
          answer: textToSend,
          source: opts?.source ?? "hint",
          ...(pickedOptionId ? { optionId: pickedOptionId } : {}),
        },
      ]);
    }

    // D7: 사용자 선택 시 진행 중인 버블 시퀀스 중단 + reveal 초기화
    bubbleSequencer.stop();
    setSayBubbles([]);
    setRevealedBubbleCount(0);
    setChoicesReady(true);

    // Add user message — [R6] 버블엔 아이가 탭한 카드 문구(display), API/book-gen엔 value(apiText).
    // 힌트 카드 선택이면 hintCard 마킹 → 채팅에 카드(사진+글귀) 그대로 렌더 (id 없으면 글리프 폴백)
    const hintCard: Message["hintCard"] = opts?.source === "hint"
      ? (pickedOptionId ? { id: pickedOptionId } : {})
      : undefined;
    const displayLabel = opts?.displayLabel?.trim();
    const userMessage: Message = displayLabel && displayLabel !== textToSend
      ? { text: displayLabel, apiText: textToSend, isAI: false, ...(hintCard ? { hintCard } : {}) }
      : { text: textToSend, isAI: false, ...(hintCard ? { hintCard } : {}) };
    setMessages((prev) => [...prev, userMessage]);
    branchHintsRequestGenRef.current += 1;
    // [S7] 에러 시 카드 복구용 — 복구 없으면 에러 후 탭할 게 없는 막다른 골목(선택지가 유일한 입력 수단)
    const optionsBeforeSend = branchHintOptions;
    setBranchHintOptions([]);
    setBranchHintsFetching(false);
    setIsLoading(true);

    const rollbackLastUserTurn = () => {
      setMessages((prev) => prev.slice(0, -1));
      if (didRecordAnswer) {
        setAnswers((prev) => prev.slice(0, -1));
      }
    };

    /** [S7] 에러의 아이 채널 — 조용한 소멸 대신 컴패니언이 재시도를 청하고 카드를 되살린다.
     *  (어른 토스트는 부모 채널로 별도 유지. retry-notice는 답변 기록에서 제외됨.) */
    const recoverTurnInWorld = () => {
      rollbackLastUserTurn();
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-retry-q${currentQuestion}-${Date.now()}`,
          text: RETRY_BUBBLE_TEXT,
          isAI: true,
          sayBubbles: retrySayBubbles(),
          block: "retry-notice" as const,
        },
      ]);
      // 시퀀서는 메시지 필드가 아니라 전역 sayBubbles state로 구동 — finale 패턴과 동일 페어링
      // (이거 없으면 버블이 무음·즉시 노출로 떨어져 "조용한 소멸"이 재현됨. 리뷰 지적)
      setSayBubbles(retrySayBubbles());
      setBranchHintOptions(optionsBeforeSend);
    };

    try {
      const nextQuestion = currentQuestion + 1;
      const pendingAnswers =
        didRecordAnswer && lastStoryQuestion
          ? [
              ...answers,
              {
                question: lastStoryQuestion.text,
                answer: textToSend,
                source: opts?.source ?? "hint",
                ...(pickedOptionId ? { optionId: pickedOptionId } : {}),
              },
            ]
          : answers;

      // Model C (Phase 3A): 질문은 전부 무료 — Q5 결제 게이트 제거. 결제는 PreviewStory(미리보기 후).

      if (nextQuestion > totalQuestions) {
        // All questions completed - show summary and title selection
        // [R5-D] 캐릭터가 자기 이름을 3인칭으로 부르던 버그("별이랑 우리 모험 최고였어") →
        //   아이(작가) 이름으로 호명 + 동료 대등 톤 ("너와 함께한").
        const wrapChildName = customCharacter?.authorName?.trim();
        // [테마 정합 2026-07-18] 전 테마가 "모험"이라 말하던 하드코딩 제거 — family(집)·growth(도전)에
        //   어긋났다. 아이가 챗에서 보는 진짜 마지막 문장이라 테마별로 갈린다 (companionWrapUp.ts).
        const finalWrapUpText = isCompanionChatEnabled()
          ? companionWrapUpText(storyTheme, wrapChildName)
          : character
          ? `${character.name}와 함께한 모험이 따뜻하게 마무리됐어. 이제 우리 이야기를 예쁜 동화책으로 정리해볼게.`
          : "우리의 모험이 따뜻하게 마무리됐어. 이제 이야기를 예쁜 동화책으로 정리해볼게.";

        // [버그②] 제목 팝업을 마무리 멘트 낭독 완료 후로 — 낭독·요약 이중 게이트 활성화.
        const finaleBubbleMode = isCompanionChatEnabled();
        finalePendingRef.current = true;
        finaleSummaryDoneRef.current = false;
        // companion: 시퀀서 onAllDone이 낭독 완료를 알림. OFF: 시퀀서 신호가 없으므로 낭독
        //   게이트를 미리 열어 기존(요약 완료 즉시 팝업) 동작 보존.
        finaleNarrationDoneRef.current = !finaleBubbleMode;
        // [회상 제거 2026-08-02] 여기 있던 조각 회상(S9) 무장 코드를 걷어냈다 — 요약이
        //   결정론 즉답(실측 0.8~1.6s)이라 낭독 중에 도착하고, 대기 표시는 점 3개 폴백이
        //   그대로 맡는다. 팝업은 이제 낭독 완료 직후에 열린다(약 8초 단축).

        // [편집장 2026-07-17] 마무리 멘트는 피날레 풀스크린(다섯 조각→책)이 닫힌 **뒤에** —
        //   연출 밑에서 낭독이 새는 순서 역전 방지. 인터스티셜이 없으면(OFF/Strong) 즉시 실행.
        //   게이트 플래그(finalePendingRef 등)는 위에서 이미 무장 — 요약이 먼저 끝나도 다이얼로그 안 열림.
        const revealFinale = () => {
        setMessages((prev) => [
          ...prev,
          {
            text: finalWrapUpText,
            isAI: true,
            // companion: 버블 경로로 승격 → 시퀀서가 유일 낭독자(폴백 게이트가 중복 발화 차단).
            ...(finaleBubbleMode ? { sayBubbles: [finalWrapUpText] } : {}),
          },
        ]);
        if (finaleBubbleMode) {
          setSayBubbles([finalWrapUpText]);
          // 안전망: 낭독 신호가 어떤 이유로든 안 오면 8s 후 낭독 완료로 간주(멱등 — cleanup 불필요).
          // 구 20s는 TTS 실패 세션에서 "안 닫히는 화면"처럼 느껴짐 (편집장 2026-07-17).
          window.setTimeout(() => {
            finaleNarrationDoneRef.current = true;
            maybeOpenTitleDialog();
          }, 8000);
        }
        };
        if (interstitialOpenRef.current) pendingFinaleRef.current = revealFinale;
        else revealFinale();

        // 와이드 화면(인터스티셜)이 완성을 축하하는 경로에선 토스트 생략 — 그 위에 겹쳐 뜨던
        //   "완료" 팝업 제거(2026-07-22). 인터스티셜이 없는 경로는 이 토스트가 유일한 "요약 중"
        //   피드백이라 유지. 조건은 인터스티셜 발생 게이트(isSproutLevel && companion, 아래 onSelect
        //   :2497/:2520)와 정확히 동일해야 한다 — 안 그러면 strong+companion에서 피드백 0건(절대룰 #5).
        if (!(isSproutLevel && isCompanionChatEnabled())) {
          toast({
            title: `${totalQuestions}개 질문 완료!`,
            description: "이야기 요약과 제목을 만들고 있어요...",
          });
        }

        // [장면 대본] optionId round-trip: companion은 pendingAnswers(source/optionId 보존)를 chat-summary-titles로
        // 그대로 전달 — messages 역파생(buildStoryQuestionPairsForApi)은 optionId를 가질 수 없어 서버 V2
        // mustInclude가 레거시 텍스트매칭 폴백으로 떨어진다. OFF/Strong은 기존 경로 byte-동일 유지.
        // [ADR-0019] companion 정규화는 bookAnswers 단일 소스 — DB 저장(setAnswers·persistRederiveInputs)과
        // **같은 함수**여야 결제 시 서버 재유도가 같은 책을 만든다(companionAnswers.ts 주석 참조).
        const allAnswers = isCompanionChatEnabled()
          ? bookAnswers(pendingAnswers)
          : buildStoryQuestionPairsForApi(
              [...messages, userMessage],
              null,
            ).filter((qa) => qa.answer.trim());

        /**
         * [F7] 요약 콜 1회. 실패는 throw — 호출부가 **1회 재시도**한다.
         *
         * 왜 재시도가 필요한가: 이 응답의 `outline20`이 비면 `authoredPagesInRange`가 항상 null을
         * 반환해 **저작본 경로가 통째로 무력화**되고 레거시 LLM 폴백으로 강등된다.
         * 그러면 아이 답변 반영(factPack)도 없는 일반화된 책이 나온다.
         * companion 분기는 서버에서 순수 함수 체인이라 실패는 대개 일시적(네트워크·레이트리밋)이다
         * — 한 번 더 부르는 값이 크다.
         */
        const callSummary = async () => {
          // Call chat-summary-titles to get summary and title suggestions
          const summaryResponse = await fetchWithTimeout(
            `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-summary-titles`,
            {
              method: "POST",
              headers: await buildEdgeHeaders(),
              body: JSON.stringify({
                theme: storyTheme,
                bookLanguage: storyLanguage || 'ko',
                storyLevel: storyLevel || 'sprout',
                character: character ? toEdgeCharacterPayload(character, customCharacter) : null,
                allAnswers,
                childName: isCompanionChatEnabled() ? (customCharacter?.authorName ?? undefined) : undefined,
                variationSeed,
              }),
            },
            // beat 장면화 enricher(BEAT_ENRICH_ENABLED, gpt-5.5-low ~27s)를 백엔드 요약 콜에 얹어도
            // 프론트가 abort하지 않도록 45s→75s 상향. enricher OFF면 기존처럼 여유(요약만 ~수초).
            75_000
          );

          if (!summaryResponse.ok) {
            throw new Error("Failed to generate summary and titles");
          }

          const summaryData = await summaryResponse.json();
          // [F7] outline20이 비면 200이라도 **저작본 경로가 무력화**된다
          // (authoredPagesInRange가 항상 null → 레거시 LLM 폴백 강등). 재시도 대상에 넣는다.
          if (!isSummaryUsable(summaryData)) {
            throw new Error("summary returned empty outline20");
          }
          // Legacy fields
          setStorySummary(summaryData.summary || summaryData.summary_ko);
          setTitleSuggestions(summaryData.titleSuggestions || []);
          // v4.0: Enhanced fields
          setFactPack(summaryData.factPack || null);
          setOutline20(summaryData.outline20 || []);
          setStoryBible(summaryData.storyBible || null);
          setConsistencyChecks(summaryData.consistencyChecks || null);
          
          // Log consistency checks for debugging (dev only)
          if (import.meta.env.DEV && summaryData.consistencyChecks) {
            console.info('=== Story Consistency Checks ===', summaryData.consistencyChecks);
          }
          
          // [버그②] 요약 완료 신호 — 낭독도 완료됐을 때만 maybeOpenTitleDialog가 팝업을 연다.
          finaleSummaryDoneRef.current = true;
          maybeOpenTitleDialog();
          // companion: pendingAnswers preserves the `source` field (needed for companion API payload).
          // OFF (non-companion): use allAnswers (buildStoryQuestionPairsForApi result) — byte-identical to pre-Task-6.
          // [ADR-0019 / 설계검토 v2 1-A] companion도 **요약에 보낸 것과 같은 배열**(bookAnswers)을
          // 저장한다 — 이 배열이 stories.answers가 되어 결제 시 재유도 입력이 된다. 필터 안 된
          // pendingAnswers를 저장하면 빈 답 1개에 인덱스가 밀려 조용히 다른 책이 배달된다.
          setAnswers(isCompanionChatEnabled() ? bookAnswers(pendingAnswers) : allAnswers);
        };

        try {
          await callSummary();
        } catch (first) {
          // [F7] 1회 재시도 — companion 요약은 서버에서 순수 함수 체인이라 실패가 대개 일시적이다.
          console.warn("[summary] 1차 실패 — 재시도:", first);
          try {
            await callSummary();
          } catch (error) {
            console.error("Error generating summary (재시도 실패):", error);
            // [F7] 정직하게 알린다. 예전 문구는 "제목을 직접 입력해주세요"뿐이라
            // **아이 답변이 책에 덜 반영된다는 사실이 사용자에게 전달되지 않았다**
            // (outline20이 비면 저작본 경로가 통째로 우회되고 레거시 LLM 폴백으로 강등된다).
            // [S17 · 감사 D-3] 결정론 제목 후보 주입 — 실패 시 아이에게 한글 타이핑을
            //   요구하던 막다른 길 제거(비독해 아동에겐 사실상 진행 불가였다).
            //   서버 없이 캐릭터 이름·테마만으로 생성, 직접 입력 경로는 그대로 유지.
            setTitleSuggestions(
              deterministicTitleSuggestions({ characterName: character?.name, theme: storyTheme }),
            );
            toast({
              title: "이야기 정리를 마치지 못했어요",
              description:
                "제목 후보를 대신 준비했어요. 이대로 만들면 아이 답변이 책에 덜 담길 수 있어요 — 잠시 후 다시 시도하면 더 좋아요.",
              variant: "destructive",
              duration: 12000,
            });
            // 진행은 막지 않는다(갇힘 방지) — 낭독 완료 후 제목 팝업은 그대로 연다.
            finaleSummaryDoneRef.current = true;
            maybeOpenTitleDialog();
          }
        } finally {
          setIsLoading(false);
        }
        // [ADR-0019 / 설계검토 v2 1-B] 재유도 입력 확정 저장 — 요약 성공/실패와 무관하게
        // answers·seed는 같으므로 여기서 못박는다(실패 코호트도 결제 시 LLM 폴백의 백필 재료가 된다).
        // await: 이 시점은 제목 팝업 직전이라 수백 ms 대기가 UX에 안 보이고, navigate 언마운트보다
        // 확실히 앞선다(디바운스 취소 레이스 제거).
        if (isCompanionChatEnabled()) {
          try {
            await persistRederiveInputs(allAnswers);
          } catch (e) {
            console.error("[paywall] 재유도 입력 저장 실패(진행은 계속):", e);
          }
        }
        return;
      }

      // [장면 대본] optionId round-trip: companion은 pendingAnswers(source/optionId 보존)를 그대로 story-questions로 전달 —
      // messages 역파생(buildStoryQuestionPairsForApi)은 optionId를 못 실어 서버 deriveGameStateV2가 레거시
      // 텍스트매칭으로 떨어진다. OFF/Strong은 기존 경로 byte-동일 유지(setState 직후 messages는 이전 스냅샷 → pending 보정).
      const previousAnswers = isCompanionChatEnabled()
        ? pendingAnswers
        : buildStoryQuestionPairsForApi(messages, didRecordAnswer ? textToSend : null);

      // [티저 프리페치 — 오퍼보다 한 턴 먼저] Q3에 답한 직후 Q1~Q3로 생성만 착수하고 Q4는 정상 전달.
      //   아이가 Q4를 읽고 답하는 시간이 생성(~18-23초)을 흡수해, 오퍼(아래 경계) 탭 시 즉시 공개된다.
      //   generate·skip 모두 이 프라미스를 재사용(previewSampleKey dedup)하므로 추가 비용 0
      //   (생성은 어차피 무조건 일어난다). 설계: specs/2026-07-22-preview-teaser-timing-and-scenespec-design.md §1
      if (!hasPaid && nextQuestion === PREVIEW_AFTER_QUESTION && !hasShownPreviewSample && previousAnswers.length >= 3) {
        void ensurePreviewSample(previousAnswers.slice(0, 3));
      }

      // [티저 오퍼] Q4에 답한 직후 — 다음 질문(Q5)을 보류하고 오퍼 카드를 띄운다.
      //   그림 감상 시간 확보를 위한 보류 패턴(2026-07-11 결정)은 유지, 위치만 한 턴 뒤로.
      //   내용은 여전히 Q1~Q3(프리페치와 같은 지문) — Q4 답변은 티저에 안 들어간다(사용자 확정 2026-07-22).
      if (!hasPaid && nextQuestion === PREVIEW_OFFER_AFTER_QUESTION && !hasShownPreviewSample) {
        pendingQuestionAfterPreviewRef.current = previousAnswers;
        const previewQa = previousAnswers.slice(0, 3);
        previewEligibleAnswersRef.current = previewQa;
        // 프리페치 누락 방어(이어하기/새로고침 재진입 등) — 이미 착수됐으면 dedup으로 재사용.
        if (previewQa.length >= 3) void ensurePreviewSample(previewQa);
        const previewOfferId = `preview-offer-${Date.now()}`;
        // [카피 개인화] Q4=조력자 답변(pendingAnswers 4번째)을 문구에만 반영 — 이미지 입력은 Q1~Q3 그대로.
        const q4Answer = previousAnswers[PREVIEW_AFTER_QUESTION - 1]?.answer;
        // [2차 조정 2026-08-05] 답하자마자 문구가 붙으면 아이가 방금 고른 것을 볼 새가 없다.
        //   한 박자 쉰다 — `isLoading`이 아직 true라 그 동안 **타이핑 점**이 남아,
        //   빈 화면이 아니라 "친구가 뭔가 쓰는 중"으로 읽힌다.
        await new Promise((res) => setTimeout(res, TEXT_DELAY_MS));
        setMessages((prev) => [
          ...prev,
          {
            id: previewOfferId,
            text: buildPreviewOfferText(q4Answer),
            isAI: true,
            block: "preview-offer",
            previewPhase: "generating",
          },
        ]);
        trackFunnel("teaser_offered"); // [5-A] 이 후크의 분모 — opened와의 차이가 "그림을 못 본 아이"
        setIsLoading(false);
        // [1-C 2026-08-05] 묻지 않고 바로 착수한다 — 편지가 도착하는 그 순간이 곧 생성 시작이다.
        //   대개 프리페치가 이미 끝나 있어(Q3 착수) 즉시 `done`으로 넘어간다. 그때는 편지가
        //   비행 프레임만 스치고 그림으로 열린다 — 없던 대기를 새로 만들지 않는다.
        void handlePreviewOfferGenerate(previewOfferId);
        return;
      }

      // Call AI to generate next question
      const response = await fetchWithTimeout(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/story-questions`,
        {
          method: "POST",
          headers: await buildEdgeHeaders(),
          body: JSON.stringify({
            previousAnswers,
            currentQuestionNumber: nextQuestion,
            totalQuestions,
            character: character ? toEdgeCharacterPayload(character, customCharacter) : undefined,
            storyTheme: storyTheme || 'adventure',
            storyLevel: storyLevel || 'sprout',
            childName: isCompanionChatEnabled() ? (customCharacter?.authorName ?? undefined) : undefined,
            variationSeed,
          }),
        },
        45_000
      );

      if (!response.ok) {
        if (response.status === 429) {
          toast({
            title: "잠시만 기다려주세요",
            description: "요청이 너무 많습니다. 잠시 후 다시 시도해주세요.",
            variant: "warning",
          });
          recoverTurnInWorld();
          return;
        }
        
        if (response.status === 402) {
          toast({
            title: "AI 크레딧 부족",
            description: "지금은 이야기를 만들 수 없어요. 잠시 후 다시 시도해주세요.",
            variant: "destructive",
            duration: 7000,
          });
          recoverTurnInWorld();
          return;
        }
        
        let errMsg = "질문을 생성할 수 없습니다.";
        try {
          const errorData = await response.json();
          if (typeof errorData?.error === "string" && errorData.error) {
            errMsg = errorData.error;
          }
        } catch {
          /* ignore */
        }
        throw new Error(errMsg);
      }

      const data = await response.json();
      const displayText = stripChoiceLines((data.question || "").trim());
      const isLastQuestionTurn = nextQuestion === totalQuestions;
      const questionTextForDisplay = isLastQuestionTurn
        ? (isCompanionChatEnabled() ? displayText : `이제 마지막 질문이야. 천천히 마무리해보자!\n\n${displayText}`)
        : displayText;

      setMessages((prev) => [
        ...prev,
        buildAiQuestionMessage(`ai-q-${nextQuestion}`, questionTextForDisplay, data.sayBubbles),
      ]);
      setCurrentQuestion(nextQuestion);
      prefetchBranchHints(displayText, previousAnswers, data.hints, data.hintType, Array.isArray(data.sayBubbles) ? data.sayBubbles : undefined, Array.isArray(data.prewarmTurns) ? data.prewarmTurns : undefined);
      // [초상 선생성 2026-07-20] 조연 초상을 채팅 중에 미리 그려둔다 — 미리보기에서
      //   초상→페이지 이미지 2번 직렬 대기(~18초)를 없앤다. 설계 §4-A.
      //   data.cast가 없으면(구 edge 배포) 아무 일도 안 하고 현행대로 동작한다 → 배포 순서 무관.
      if (nextQuestion >= PORTRAIT_PREFETCH_AFTER_QUESTION) startPortraitPrefetch(data.cast);
      // [표지=목표 반영 2026-08-01] 표지에 조연이 서는 목표에서만 조연 초상을 **앞당겨** 시작한다.
      //   표지는 Q4 답변 직후 만들어지는데 위 프리페치는 Q8부터라, 그대로면 표지 시점에 참조가 없다.
      //   서버가 이 필드를 그 목표에만 실어 보내므로(story-questions `coverHelpee`) 나머지 세션은
      //   현행대로 Q8이다 — 중도 이탈자 몫 이미지 비용이 늘지 않는다.
      //   ⚠️ 초상은 **표지에 조연을 그릴 자격**이다. 준비 안 되면 티저가 hero 단독으로 폴백한다.
      if (data.coverHelpee) startPortraitPrefetch({ helpee: data.coverHelpee });
    } catch (error) {
      console.error("Error generating question:", error);
      toast({
        title: "이야기를 이어가지 못했어요",
        description: friendlyErrorDescription(
          error instanceof Error ? error.message : undefined,
          "질문 생성 중 문제가 발생했어요. 다시 시도해주세요.",
        ),
        variant: "destructive",
      });
      recoverTurnInWorld();
      // [검수 3라운드 2026-08-01] 피날레 무장 후 내부 try 진입 전에 동기 예외가 나면
      //   finalePendingRef가 true로 남는데, 여기서 재평가하지 않으면 그 세션엔 팝업을 열
      //   트리거가 없다(재시도로만 탈출). 예외 경로 방어라 catch에 있어야 한다 — JS는
      //   return에도 감싸는 finally를 전부 실행하므로 finally에 두면 정상 경로도 오염된다.
      maybeOpenTitleDialog();
    } finally {
      setIsLoading(false);
    }
  };
  // 매 렌더 최신 클로저로 갱신 — finishGame(identity 고정)이 이 ref를 통해 최신 상태를 본다
  handleSendMessageRef.current = handleSendMessage;

  const questionProgressPercent = Math.round((currentQuestion / totalQuestions) * 100);
  const isPreviewGenerating = messages.some(
    (m) => m.block === "preview-offer" && m.previewPhase === "generating",
  );
  /** 질문 1~N(마지막 포함) 동안 힌트·직접입력 공존. 요약/제목 단계·결제 모달에서는 숨김 */
  const showBranchHintBulb =
    !isLoading &&
    !isPreviewGenerating &&
    !showTitleSelection &&
    currentQuestion <= totalQuestions;
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  // 사용자가 바닥 근처에 있을 때만 자동 스크롤 — 위로 스크롤해 다시 읽는 중이면 강제로 안 내림
  // (2026-07-14: 진행 중 대화가 계속 스크롤을 바닥으로 끌어내려 위 내용을 못 읽던 문제)
  const isNearBottomRef = useRef(true);

  useEffect(() => {
    const el = chatContainerRef.current;
    if (!el) return;
    const NEAR_BOTTOM_PX = 120;
    const onScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = el;
      isNearBottomRef.current = scrollHeight - scrollTop - clientHeight < NEAR_BOTTOM_PX;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  /** 새 메시지·버블 reveal·로딩·선택지 등 DOM 높이 변화 후 맨 아래로 (바닥 근처일 때만) */
  const scrollToBottom = React.useCallback(() => {
    if (!isNearBottomRef.current) return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      });
    });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [
    messages,
    revealedBubbleCount,
    isLoading,
    choicesReady,
    branchHintOptions.length,
    branchHintsOpen,
    branchHintsFetching,
    sayBubbles.length,
    scrollToBottom,
  ]);

  // Save progress to localStorage
  const saveProgress = () => {
    if (!character) return;
    // [T4] 이어할 것이 없는 상태는 저장하지 않는다. 자동저장은 `messages.length > 1`로 이미
    // 걸러왔지만 **수동 저장 2곳(나가기 확인·저장 버튼)엔 게이트가 없어**, Q1 생성이 실패해
    // 메시지 1개·카드 0개인 죽은 화면도 기록됐다 → 내 책장에 이어할 수 없는 항목으로 남았다.
    // 막으면 자동복원 마커도 안 써져 **새로고침이 깨끗한 재시작**이 된다(= 복구 경로).
    if (!hasResumableProgress(messages, answers)) return;

    try {
      const currentStoryBible = (visualAnchorBibleRef.current ?? storyBible ?? undefined) as Record<string, unknown> | undefined;
      // ref 우선 — state는 같은 틱 안의 연속 저장에서 낡을 수 있고,
      // 그 경우 같은 이야기가 로컬에 중복 생성된다.
      let savedId = currentStoryIdRef.current ?? currentStoryId;
      if (savedId) {
        // Update existing story
        updateSavedStory(savedId, {
          // [T1] 캐릭터도 갱신한다 — 예전엔 최초 `saveStory`에서 한 번만 기록했는데, 자동저장 첫
          // 발화(Q1 답변 +1초)는 초상 생성(생성→Vision→Storage 업로드)보다 훨씬 빨라서
          // `avatarImageUrl`이 **영구히 빈 채로** 굳었다 → 이어하기 아바타가 이모지로 떨어짐.
          // 갱신에 포함하면 초상이 도착한 다음 저장부터 실제 URL이 기록에 남는다.
          character,
          customCharacter,
          messages,
          currentQuestion,
          answers,
          storyBible: currentStoryBible,
          variationSeed,
          // 로컬 기록 ↔ DB row 매핑. 없으면 삭제 시 DB의 아이 이름이 남는다.
          ...(dbStoryIdRef.current ? { dbStoryId: dbStoryIdRef.current } : {}),
        });
      } else {
        // Create new saved story
        savedId = saveStory({
          character,
          customCharacter,
          storyTitle,
          storyTheme,
          storyLanguage,
          messages,
          currentQuestion,
          answers,
          storyBible: currentStoryBible,
          variationSeed,
          // 로컬 기록 ↔ DB row 매핑. 없으면 삭제 시 DB의 아이 이름이 남는다.
          ...(dbStoryIdRef.current ? { dbStoryId: dbStoryIdRef.current } : {}),
        });
        setCurrentStoryId(savedId);
        currentStoryIdRef.current = savedId; // 매핑 보정이 읽는 ref 동기화
      }
      // [자동복원] 새로고침 복원 마커 — 같은 내비게이션 엔트리에서만 유효 (storyResume.ts 판정)
      sessionStorage.setItem(
        AUTO_RESUME_MARKER_KEY,
        JSON.stringify({ locationKey: location.key, storyId: savedId }),
      );
    } catch (error) {
      console.error('Failed to save story:', error);
    }
  };

  // Phase 2: 현재 진행 상태를 DB 페이로드로 직렬화 (Q&A 구간 — pages/cover는 완성 시 별도)
  // (리뷰 반영) 티저 업로드 실패 폴백 시 messages의 base64(~2.4M자)가 매 답변 자동저장마다
  // DB stories.messages에 재기록되는 row 비대 방지 — dataURL만 제거(https URL은 보존).
  const buildProgressPayload = (): ProgressPayload => ({
    title: storyTitle || '새 이야기',
    theme: storyTheme || '',
    language: storyLanguage || 'ko',
    // authorName(아이 실명)은 **DB 저장분에만** 덧붙인다 — `toEdgeCharacterPayload`는 이름 그대로
    // Edge/LLM 페이로드라 거기 넣으면 아동 실명이 프롬프트·로그로 흘러간다(보안 7단계 정신).
    // 이게 없으면 책장 재열람 시 표지 바이라인이 "어린 작가" 폴백으로 떨어진다(실측 결함).
    characterData: {
      ...((toEdgeCharacterPayload(character, customCharacter) ?? customCharacter ?? {}) as Record<string, unknown>),
      ...(customCharacter?.authorName?.trim() ? { authorName: customCharacter.authorName.trim() } : {}),
    } as unknown as Json,
    messages: stripDataUrlPreviews(messages) as unknown as Json,
    answers: answers as unknown as Json,
    currentQuestion,
    storyBible: (visualAnchorBibleRef.current ?? storyBible ?? null) as unknown as Json,
    // [ADR-0019] 재유도 결손 입력 — 결제 시 서버가 answers+seed로 본문을 재계산한다.
    variationSeed,
    // 화풍 슬롯은 **이 세션이 배정했을 때만** 싣는다. 이어하기는 null이라 안 실리고,
    // 그래야 DB에 남아 있는 원래 배정이 보존된다(storyPersistence의 같은 규칙).
    ...(portraitStyleIdxRef.current !== null ? { artStyleIndex: portraitStyleIdxRef.current } : {}),
    // [②-4] 상태에 **실제 값이 있을 때만** 싣는다 — 없는데 실으면 saveProgress가 DB 값을 지운다.
    // ⚠️ outline20 기본값이 빈 배열이라 truthy 체크는 항상 참 = null 덮어쓰기 재발(검수 실증) —
    // 반드시 length로 판정한다.
    ...(factPack ? { factPack: factPack as unknown as Json } : {}),
    ...(outline20.length > 0 ? { outline20: outline20 as unknown as Json } : {}),
  });

  /**
   * [ADR-0019 / 설계검토 v2 1-B] 재유도 입력(answers·variation_seed) **확정 저장**.
   * 유일한 DB 저장 경로였던 1000ms 디바운스는 제목 선택→navigate 언마운트의 clearTimeout에
   * 취소될 수 있다 — "보통은 1초 넘긴다"에 유료 본문을 걸 수 없어 요약 완료 시점에 못박는다.
   * answers는 state가 아니라 **요약에 실제로 보낸 배열과 같은 식**(bookAnswers)으로 직접 만든다
   * (setAnswers 직후엔 state가 아직 낡아 buildProgressPayload가 옛 값을 읽는다).
   */
  const persistRederiveInputs = async (finalAnswers: ReadonlyArray<{ question: string; answer: string }>) => {
    if (!character) return;
    const payload: ProgressPayload = {
      ...buildProgressPayload(),
      answers: finalAnswers as unknown as Json,
    };
    if (!dbStoryIdRef.current && !creatingDbRef.current) {
      creatingDbRef.current = true;
      try {
        dbStoryIdRef.current = await createInProgressStory(payload);
      } finally {
        creatingDbRef.current = false;
      }
    }
    if (dbStoryIdRef.current) await dbSaveProgress(dbStoryIdRef.current, payload);
  };

  // Phase 2: DB write-through. 익명 프로필 없으면(헬퍼가 null 반환) no-op. fire-and-forget.
  const saveProgressToDb = async () => {
    if (!character) return;
    if (!dbStoryIdRef.current && !creatingDbRef.current) {
      creatingDbRef.current = true;
      try {
        dbStoryIdRef.current = await createInProgressStory(buildProgressPayload());
      } finally {
        creatingDbRef.current = false;
      }
    }
    if (dbStoryIdRef.current) {
      // [매핑 보정] 로컬 기록 ↔ DB row 연결.
      //
      // 호출부는 `saveProgress(); void saveProgressToDb();` 순이라 로컬 저장은
      // 항상 dbStoryId가 채워지기 **전에** 실행된다(이 함수가 유일한 대입처).
      // 그래서 첫 자동저장엔 매핑이 없고, 첫 답변 직후 이탈하면 아이 이름이 든
      // messages JSONB를 사용자가 영영 못 지운다.
      //
      // 순서를 뒤집지 않고 여기서 사후 보정한다 — 로컬 저장이 네트워크를
      // 기다리게 만들면 복원력(오프라인·느린 회선)이 깨지기 때문.
      const localId = currentStoryIdRef.current;
      if (localId) {
        try {
          updateSavedStory(localId, { dbStoryId: dbStoryIdRef.current });
        } catch (e) {
          // 로컬 기록이 이미 지워졌을 수 있다 — DB 저장을 막지 않는다.
          console.warn('[save] dbStoryId 매핑 보정 실패:', e);
        }
      }
      await dbSaveProgress(dbStoryIdRef.current, buildProgressPayload());
    }
  };

  // Auto-save every answer
  useEffect(() => {
    if (messages.length > 1 && !isLoading) {
      const timeoutId = setTimeout(() => {
        saveProgress();          // sessionStorage/localStorage (기존)
        void saveProgressToDb(); // DB write-through (Phase 2)
      }, 1000);

      return () => clearTimeout(timeoutId);
    }
  }, [messages, currentQuestion, answers, isLoading]);

  // [②-6 P1-5] 이탈 flush — 위 디바운스는 탭 종료·언마운트에서 **취소**된다(clearTimeout).
  // 마지막 답변 후 1초 안에 떠나면 그 턴이 유실됐다. pagehide/visibilitychange(hidden)에서
  // 로컬 저장만 동기 실행한다 — localStorage는 동기라 이 훅에서 안전하고, DB write는
  // 비동기 fetch라 여기서 보장 불가(다음 방문의 디바운스가 로컬 기준으로 따라잡는다).
  const flushRef = useRef<() => void>(() => {});
  flushRef.current = () => {
    if (messages.length > 1 && !isLoading) saveProgress();
  };
  useEffect(() => {
    const flush = () => flushRef.current();
    const onVis = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Get current stage for background
  const getCurrentStage = () => {
    if (currentQuestion <= 4) return 'intro';
    if (currentQuestion <= 8) return 'adventure';
    if (currentQuestion <= 12) return 'conflict';
    return 'resolution';
  };

  const stage = getCurrentStage();
  const stageBackgrounds = {
    intro: 'from-lilac/20 via-background to-sky/10',
    adventure: 'from-mint/15 via-background to-peach/10',
    conflict: 'from-peach/15 via-background to-mint/10',
    resolution: 'from-primary/15 via-background to-lilac/10',
    ending: 'from-peach/20 via-lilac/15 to-primary/10',
  };

  return (
    <>
      {/* 리다이렉트 복귀 전용 시작 관문 — 언락이 없을 때만 뜬다. 탭 1회로 오디오를 되살리고
          그때 비로소 Q1이 시작된다(위 첫 질문 effect). 정상 경로에서는 뜨지 않는다. */}
      {needsStartGesture && (
        <ChatStartGate
          characterName={customCharacter?.name}
          onStart={() => {
            // ⚠️ 언락을 **먼저** — 제스처 콜스택 안에서 실행돼야 iOS가 허용한다.
            unlockAudioOnGesture();
            setNeedsStartGesture(false);
          }}
        />
      )}

      {/* 채팅 진입 1회 볼륨 인지 배너 — 소리(readAloud) ON일 때만. 오디오 언락은 상류에서
          처리되므로(HomePage/MyLibrary) 이 배너는 흐름을 막지 않는 넛지로만 뜬다.
          ⚠️ 관문이 떠 있는 동안은 렌더하지 않는다 — 배너는 z-60이라 관문(z-100) **뒤에 가려진 채**
          6초 자동소멸 타이머가 돌아, 아이가 늦게 탭하면 넛지를 한 번도 못 보고 소진된다.
          빨리 탭하면 반대로 관문 문구("소리가 나와요")와 배너 문구가 곧바로 겹친다. */}
      {readAloud && !needsStartGesture && <ChatSoundNotice />}

      {/* Title Selection Dialog */}
      <Dialog open={showTitleSelection} onOpenChange={setShowTitleSelection}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            {/* [2026-07-31 CEO 지시] 상단 하드커버 목업(표지 썸네일 + 제목 각인)을 제거했다.
                이전 근거는 "인터스티셜의 그 책이 여기로 이어진다"였지만, 실제 화면에서는
                제목 후보 3개·직접 입력·CTA 위에 96×128 장식이 얹혀 다이얼로그가 길어지고
                시선이 먼저 그림에 붙었다. 표지는 미리보기에서 **진짜 표지**로 보게 된다.
                되살릴 때는 장식이 아니라 실제 표지 자산이 확정된 뒤에. */}
            <DialogTitle className="text-xl font-bold">우리가 만든 이야기</DialogTitle>
            {storySummary && (
              <DialogDescription className="text-sm mt-2 leading-relaxed">
                {storySummary}
              </DialogDescription>
            )}
          </DialogHeader>

          <div className="space-y-4 py-3">
            <div>
              <Label className="text-sm font-semibold mb-3 block">제목을 골라주세요</Label>
              
              {titleSuggestions.length > 0 && (
                <div className="space-y-2 mb-4">
                  {titleSuggestions.map((title, idx) => (
                    // 후보 탭 = 선택만. 탭 낭독(S17 감사 D-3, 비독해 아동용 TTS)은
                    // 편집장 결정으로 폐지(2026-08-06) — 되살리려면 편집장 재확인 먼저.
                    <SelectableTile
                      key={idx}
                      layout="chip"
                      selected={selectedTitle === title}
                      onClick={() => {
                        setSelectedTitle(title);
                        setCustomTitle('');
                      }}
                      icon={<BookOpen className="w-4 h-4 text-primary flex-shrink-0" />}
                      label={title}
                      className="w-full"
                    />
                  ))}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="custom-title" className="text-xs text-muted-foreground">
                  또는 직접 입력
                </Label>
                <Input
                  id="custom-title"
                  placeholder="예: 루비의 숲속 모험"
                  value={customTitle}
                  onChange={(e) => { setCustomTitle(e.target.value); setSelectedTitle(''); }}
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              onClick={async () => {
                const finalTitle = customTitle.trim() || selectedTitle;
                if (!finalTitle) {
                  toast({ title: "제목을 선택해주세요", variant: "warning" });
                  return;
                }

                setShowTitleSelection(false);
                setIsLoading(true);

                // [절대룰 #8 보강 · 리뷰 후속] 시각앵커가 dataURL 폴백으로 남은 희귀 케이스(초상
                // 업로드 실패)에서, 핸드오프 최후 단계가 앵커를 '제거'해 20페이지 캐릭터 일관성이
                // 약화되는 대신 — 지금 Storage에 올려 https URL로 치환한다(정상 플로우와 동일 형태).
                // 실패 시 dataURL 유지(기존 폴백: 텍스트 락 + pickPortraitUrlFromPayload).
                const vbForAnchor = visualAnchorBibleRef.current as { visualAnchor?: { selectedImageUrl?: string } } | null;
                const anchorDataUrl = vbForAnchor?.visualAnchor?.selectedImageUrl;
                if (typeof anchorDataUrl === "string" && anchorDataUrl.startsWith("data:")) {
                  try {
                    const { data: anchorSession } = await supabase.auth.getSession();
                    const anchorUid = anchorSession.session?.user?.id;
                    if (anchorUid) {
                      const up = await uploadAnchorImage(
                        anchorDataUrl,
                        anchorUid,
                        dbStoryIdRef.current ?? portraitUuidRef.current,
                      );
                      if (up.ok) {
                        visualAnchorBibleRef.current = {
                          ...(vbForAnchor as Record<string, unknown>),
                          visualAnchor: { ...vbForAnchor?.visualAnchor, selectedImageUrl: up.publicUrl },
                        };
                      } else {
                        console.warn("[anchor] 시각앵커 업로드 실패 — dataURL 유지:", up);
                      }
                    }
                  } catch (e) {
                    console.warn("[anchor] 시각앵커 업로드 중 오류 — dataURL 유지:", e);
                  }
                }

                // 텍스트 생성은 PreviewStory로 이관 — 여기선 생성 바디(base)만 저장하고 즉시 이동
                // → PreviewStory가 첫N장 포그라운드 + 나머지 백그라운드 생성(요정 대기).
                // ③ one-way door: 결제 전엔 dbCompleteStory 하지 않는다 — row는 in-progress 유지(미결제 노출 차단).
                // [세션 quota 수정 2026-07-08] setItem이 QuotaExceededError로 throw하면(티저 base64
                // ~2.4M자 이중 저장) navigate 미도달로 이동이 통째로 막혔다. writeStoryHandoff가
                // 무거운 필드를 단계 축소하며 기록하고, base 기록만 성공하면 이동은 반드시 진행한다.
                // (리뷰 반영) 정리성 removeItem을 먼저 실행 — throw 불가 + 공간 확보 + 이후 소형
                // 쓰기가 실패해도 stale generatedStorybook/dbStoryId가 남지 않는다.
                sessionStorage.removeItem('generatedStorybook'); // PreviewStory가 생성하도록(로드 X)
                sessionStorage.removeItem('dbStoryId'); // 무조건 선제거 — 후속 setItem 실패 시에도 stale id 잔존 방지
                const handoff = writeStoryHandoff(
                  sessionStorage,
                  {
                    finalTitle, allAnswers: answers,
                    character: character ? toEdgeCharacterPayload(character, customCharacter) : null,
                    theme: storyTheme, bookLanguage: storyLanguage || 'ko',
                    storyLevel: storyLevel || 'sprout',
                    childName: isCompanionChatEnabled() ? (customCharacter?.authorName ?? undefined) : undefined,
                    factPack, outline20, storyBible,
                    // [ADR-0019] 유료 범위 텍스트 요청의 게이트 대상 — 서버가 소유권·결제를 이 id로 대조.
                    storyId: dbStoryIdRef.current ?? undefined,
                  },
                  {
                    character, customCharacter, theme: storyTheme, language: storyLanguage,
                    messages, currentQuestion, answers, factPack, outline20, storyBible, consistencyChecks,
                    visualAnchorBible: visualAnchorBibleRef.current ?? null,
                  },
                );
                if (handoff.dropped.length > 0) {
                  console.warn("[handoff] 세션 용량 초과 — 축소 적용:", handoff.dropped);
                }
                if (!handoff.wroteBase) {
                  // base(생성 바디) 없이는 PreviewStory가 placeholder 동화로 떨어진다(리뷰 발견) —
                  // 이동 대신 다이얼로그 유지 + 안내로 재시도 기회를 준다.
                  setIsLoading(false);
                  setShowTitleSelection(true);
                  toast({
                    title: "저장 공간이 부족해요",
                    description: "브라우저 저장 공간이 가득 찼어요. 다른 탭을 닫거나 새로고침 후 다시 시도해주세요.",
                    variant: "destructive",
                  });
                  return;
                }
                // 소형 쓰기들 — 실패해도 이동은 막지 않는다(각각 폴백 존재).
                try {
                  if (character) {
                    sessionStorage.setItem('selectedCharacter', JSON.stringify({
                      id: character.id,
                      name: character.name,
                      authorName: customCharacter?.authorName?.trim() || character.authorName,
                    }));
                  }
                  if (dbStoryIdRef.current) sessionStorage.setItem('dbStoryId', dbStoryIdRef.current);
                } catch (e) {
                  console.warn("[handoff] 부가 세션 기록 실패 — 이동은 계속:", e);
                }
                setIsLoading(false);
                // [감사 P0-1] 무대 BGM 페이드 브리지 — 여기서 곧바로 이동하면 언마운트 cleanup이
                // ctx.close()로 소리를 **하드컷**한다(책이 태어나는 순간에 음악 절벽). 게임 진입과
                // 같은 문법으로 fastFade 재사용: 잠깐 audible=false로 물러난 뒤 이동한다.
                // 이동 자체를 막지 않도록 짧게(뜸 1박)만 기다린다.
                // ⚠️ 타이머는 ref에 담아 언마운트에서 해제한다 — 정리 없이 두면 이 500ms 동안
                //    브라우저 뒤로가기로 떠난 사용자를 고아 타이머가 미리보기로 되끌어온다.
                setBgmLeaving(true);
                bgmLeaveTimerRef.current = window.setTimeout(() => {
                  bgmLeaveTimerRef.current = null;
                  navigate("/story-studio/preview");
                }, BGM_LEAVE_FADE_MS);
              }}
              disabled={!customTitle.trim() && !selectedTitle}
              size="lg"
              variant="hero" className="w-full font-bold"
            >
              동화책 만들기
              <BookOpen className="ml-2 w-5 h-5" />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* [이탈 가드] 진행 중 뒤로가기 확인 — 진행분은 자동저장돼 있어 나가도 이어하기 가능 */}
      <Dialog open={showExitConfirm} onOpenChange={setShowExitConfirm}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">잠깐, 이야기를 멈출까요?</DialogTitle>
            <DialogDescription className="text-sm mt-2 leading-relaxed">
              지금까지 만든 이야기는 저장돼 있어요. 책장의 &lsquo;만들던 이야기&rsquo;에서 언제든 이어서 만들 수 있어요.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
            <Button
              onClick={() => setShowExitConfirm(false)}
              size="lg"
              variant="hero" className="w-full font-bold"
            >
              계속 만들기
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                saveProgress();
                void saveProgressToDb();
                setShowExitConfirm(false);
                // 가드가 무장돼 있으면 첫 back은 가드 항목만 소비한다 — popstate 핸들러가
                // 이 플래그를 보고 한 번 더 물러나 실제로 나간다(무한 재확인 루프 방지).
                intentionalExitRef.current = backGuardArmedRef.current;
                navigate(-1);
              }}
              className="w-full text-muted-foreground"
            >
              저장하고 나가기
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 익명 유저 저장 안내.
          🔴 구 문구("로그인하면 영구 보관돼요" + "로그인하고 안전하게 보관하기")는 **거짓이었다.**
          `/login`은 로그인 전용이고(가입 폼 0건 — Login.tsx는 signInWithEmail만) 기존 계정으로
          로그인하면 auth.uid()가 바뀌어 익명으로 만든 이 이야기가 RLS에 막혀 보이지 않게 된다
          (src/lib/auth.ts 하단 승계 메모). 즉 제품이 손실 경로로 안내하며 그 반대를 약속했다.
          진단 = docs/audits/2026-07-30-payment-account-flow.md §B P1-1.
          ⚠️ 승계(인라인 claim)가 들어오면 이 경고는 "이 이야기를 가져올게요" 확인으로 승격된다 —
          그때 이 블록을 지우지 말고 문구만 바꾼다. */}
      <Dialog open={showSaveLoginDialog} onOpenChange={setShowSaveLoginDialog}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">이 기기에 저장했어요</DialogTitle>
            <DialogDescription className="text-sm mt-2 leading-relaxed">
              {/* [감사 P1-1] 구 문구 "로그인하면 영구 보관돼요"는 **실제 동작의 정반대**였다 —
                  기존 계정으로 로그인하면 이 진행분은 보관되는 게 아니라 접근 불가가 된다(P0-2).
                  제품이 손실 경로로 안내하면서 그 반대를 약속하고 있었다.
                  세 가지를 다 말해야 정직하다: 지금 할 수 있는 것(책장에서 이어하기) ·
                  위험(기기 기록) · 로그인의 한계. 계정을 만드는 **올바른 경로는 결제 단계**다
                  (/login에는 가입 폼이 없다 — Login.tsx는 signInWithEmail만).
                  ⚠️ 여기서 소실 경고를 반복하지 않는다 — 실제 경고는 로그인 화면이
                  "잃을 게 있을 때만" 개수까지 띄운다(아래 보조 버튼 주석). */}
              만들던 이야기는 <strong>내 책장</strong>에서 이어서 만들 수 있어요. 이 기기의 기록이
              지워지면 사라질 수 있는데, <strong>로그인은 지금 이야기를 옮겨 주지 않아요</strong> —
              오래 보관하려면 <strong>결제할 때 계정을 만들어</strong> 주세요.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
            <Button
              onClick={() => setShowSaveLoginDialog(false)}
              size="lg"
              variant="hero" className="w-full font-bold"
            >
              이대로 계속 만들기
            </Button>
            {/* ⚠️ 로그인을 **주 CTA에서 내렸다**(감사 P1-1). 위 설명이 "로그인은 지금 이야기를
                옮겨 주지 않는다"인데 그 밑의 가장 큰 버튼이 로그인이면 설명과 행동이 어긋난다.
                길은 남긴다 — 계정이 있는 사람은 여기서 갈 수 있고, 실제 소실 경고는 로그인
                화면(Login.tsx)이 잃을 게 있을 때만 띄운다. */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/login")}
              className="w-full text-muted-foreground"
            >
              계정이 있으면 로그인하러 가기
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className={`relative h-[100dvh] flex flex-col bg-gradient-to-br transition-all duration-1000 ${stageBackgrounds[stage]} break-keep`}>
      {/* [게임화 2단계-피벗] 채팅방 풀스크린 테마 배경 — 채팅 UI는 그대로, 방의 벽지만 장면 이미지로 */}
      {isStageMode && (
        <StageBackdrop
          theme={storyTheme || "adventure"}
          // [선택 반영 배경] 아이가 Q3에 고른 목표 → 3막(Q1/Q4/Q8) 배경. 옵트인 시드만 목표 배경,
          //   아니면 기존 sceneKeyForActSeed(3막 시드 씬) ?? currentSceneIndex(질문-순환) 폴백(R5 하위호환).
          scene={stageSceneKey({
            theme: storyTheme || "adventure",
            seed: variationSeed,
            answers,
            question: currentQuestion,
          })}
        />
      )}
      {/* Header — compact, clear progress */}
      <header className="bg-card/90 backdrop-blur-xl border-b border-border/50 z-10">
        <div className="max-w-3xl lg:max-w-4xl mx-auto px-4 py-2.5 short:py-1 flex items-center justify-between gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (shouldGuardStudioExit(answers.length)) {
                setShowExitConfirm(true);
              } else {
                navigate(-1);
              }
            }}
            className="h-9 w-9 p-0 rounded-xl flex-shrink-0 touch-target"
            aria-label="뒤로 가기"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          
          <div className="flex-1 flex flex-col items-center gap-1 min-w-0 px-1">
            {/* 모바일: 질문 숫자 + bar (별 없음) */}
            <div className="w-full max-w-[14rem] sm:hidden flex flex-col gap-1.5">
              <span className="text-base font-semibold text-foreground tabular-nums text-center">
                질문 {currentQuestion}/{totalQuestions}
              </span>
              {/* [보상 순간 B] 무대 모드는 진행 표시가 하단 조각 트래커(§7.8) — 헤더엔 질문 수만. */}
              {!isStageMode && (
                <Progress
                  value={questionProgressPercent}
                  className="h-1.5 bg-muted/40 [&>div]:bg-gradient-to-r [&>div]:from-primary [&>div]:to-peach [&>div]:transition-all [&>div]:duration-300"
                  aria-label={`질문 ${currentQuestion}/${totalQuestions}`}
                />
              )}
            </div>
            {/* 데스크탑: 질문 수만큼 별 (Sprout 10 / Strong 15) */}
            <div className="hidden sm:flex flex-col items-center gap-1 w-full max-w-md">
              {/* [보상 순간 B] 무대 모드는 진행 표시가 하단 조각 트래커(§7.8) — 헤더엔 질문 수만. */}
              {!isStageMode && (
                <ProgressStars
                  total={totalQuestions}
                  current={currentQuestion}
                  className="justify-center flex-wrap gap-1"
                />
              )}
              <span className="text-[11px] text-muted-foreground tabular-nums">
                질문 {currentQuestion}/{totalQuestions}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            {/* [읽어주기] 하단 전용 바를 없애고 헤더 음악 버튼 왼쪽으로 이동(2026-07-24 사용자) — 채팅 하단 답답함 해소. */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                unlockAudioOnGesture();
                const next = !readAloud;
                setReadAloud(next);
                if (!next) {
                  // 즉시 중단: 재생 중 오디오 정지 + 남은 버블 텍스트 전부 공개 + 선택지 표시
                  bubbleSequencer.stop();
                  questionAudio.stop();
                  // 🔴 [검수 2026-08-04] 티저 낭독은 **별도 엘리먼트**로 재생된다(모듈 전역
                  //   currentAudio). 위 두 stop()이 각자 들고 있는 엘리먼트와 다른 인스턴스라
                  //   이 줄이 없으면 "읽어주기 끄기"를 눌러도 티저 낭독만 끝까지 흘러나온다 —
                  //   버튼이 약속한 "즉시 중단"이 거짓이 된다.
                  stopTeaserNarration();
                  // [ADR-0037] 낭독을 끊으면 `ended`가 영영 안 온다 — 진행 게이트가 상한(30s)만
                  //   바라보게 되어 아이는 버튼도 없는 카드 앞에 30초 갇힌다. 소리를 끈 아이는
                  //   이제 **읽는 아이**이므로 읽기 시간 폴백으로 갈아탄다.
                  previewAdvanceRef.current?.armReading();
                  if (sayBubbles.length > 0) {
                    setRevealedBubbleCount(sayBubbles.length);
                    setChoicesReady(true);
                  }
                }
              }}
              aria-pressed={readAloud}
              aria-label={readAloud ? "읽어주기 끄기" : "읽어주기 켜기"}
              // 🔴 hover 색을 **상태 색으로 고정**한다 — 이유는 아래 배경음 버튼 주석 참조.
              className={`h-9 w-9 p-0 rounded-xl touch-target ${readAloud ? "text-primary bg-primary/5 hover:text-primary hover:bg-primary/10" : "text-muted-foreground opacity-40 hover:text-muted-foreground hover:bg-muted/50"}`}
            >
              {readAloud ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={sfx.toggleMuted}
              aria-label={sfx.muted ? "소리 켜기 (배경음악·효과음)" : "소리 끄기 (배경음악·효과음)"}
              aria-pressed={!sfx.muted}
              /**
               * 🔴 [2026-08-05 편집장 "소리랑 배경음 버튼 색이 다르다"] hover 색을 **상태 색으로
               * 고정**한다.
               *
               * `variant="ghost"`는 `hover:bg-muted/50 hover:text-foreground`를 달고 온다.
               * 데스크탑에선 커서가 떠나면 풀리지만, **터치 기기는 탭한 요소가 :hover에 붙잡힌다**
               * (다른 곳을 탭할 때까지). 그래서 아이가 이 버튼을 켜 놓고도 **회색+짙은 글씨**로
               * 보였다 — 옆 읽어주기 버튼은 코랄인데 이쪽만 꺼진 것처럼 보이는, 정확히 그 증상.
               * (CDP 실측: 커서를 올린 채 `color: rgb(59,50,43)` → 치우면 `rgb(236,112,81)`.)
               *
               * hover를 상태와 같은 색으로 덮으면 `cn`(tailwind-merge)이 ghost의 hover를 지운다.
               * 배경만 5%→10%로 살짝 짙어져 데스크탑 피드백은 남고, **색은 절대 거짓말하지 않는다.**
               */
              className={`h-9 w-9 p-0 rounded-xl touch-target ${sfx.muted ? "text-muted-foreground opacity-40 hover:text-muted-foreground hover:bg-muted/50" : "text-primary bg-primary/5 hover:text-primary hover:bg-primary/10"}`}
            >
              <Music className="w-4 h-4" />
            </Button>
            {import.meta.env.DEV && answers.length >= 3 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => openDevPreviewOffer()}
                className="h-9 px-2.5 rounded-xl"
              >
                <ImageIcon className="w-4 h-4 mr-1" />
                <span className="text-[11px] font-medium">미리보기</span>
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                saveProgress();
                void saveProgressToDb();
                if (isLoggedIn) {
                  toast({ title: "저장했어요", description: "책장의 '만들던 이야기'에서 언제든 이어져요" });
                } else {
                  setShowSaveLoginDialog(true);
                }
              }}
              className="h-9 w-9 p-0 rounded-xl touch-target"
              aria-label="만들던 이야기 저장하기"
            >
              <Save className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      {/* [감사 P1 A-1] 탭 = 다음 버블. 그림책 앱의 보편 문법인데 이 화면엔 입력 경로가 없어
          매 턴 최대 ~19.5초(text-only 3버블)를 기다리는 수밖에 없었고, 그 전엔 선택지도 안 떴다.
          낭독을 끄는 게 아니라 **앞당기는** 것 — 이해 페이싱은 기본값으로 남는다.

          ⚠️ pointerdown이 아니라 click이어야 한다. 자식에 메시지 로그(overflow-y-auto)가 있어
          pointerdown은 **스크롤 시작에도 발화**한다 — 아이가 앞 버블을 다시 보려고 쓸어올리는
          순간 현재 버블이 스킵됐다. click은 드래그·스크롤이 개입하면 발생하지 않아 탭만 걸러낸다.
          카드·버튼 탭도 여기까지 버블링되지만 무해하다(카드는 choicesReady일 때만 뜨고 그 시점엔
          시퀀스가 끝나 skipCurrent가 no-op). */}
      <div
        className="flex-1 flex overflow-hidden relative"
        onClick={() => bubbleSequencer.skipCurrent()}
      >
        <div className="flex-1 flex flex-col">
          {/* Messages — [게임화 2단계-피벗] 모든 모드 StudioChatLog. 무대 모드는 채팅 UI 유지 + 풀스크린 테마 배경(StageBackdrop) */}
          <StudioChatLog
            messages={messages}
            sayBubbles={sayBubbles}
            revealedBubbleCount={revealedBubbleCount}
            character={character}
            customCharacter={customCharacter}
            theme={storyTheme}
            onStage={isStageMode}
            isLoading={isLoading}
            portraitRevealable={shouldOfferPortraitReveal({
              hasUrl: portraitRevealUrl !== null,
              alreadyOpened: portraitOpened,
              overlayActive: gameSlot !== null || interstitialScene !== null,
            })}
            onPortraitReveal={() => {
              setPortraitOverlayOpen(true);
              setPortraitOpened(true);
              // 초상 공개음 폐지(2026-08-03) — 조각 박힘과 같은 파일이라 뜻이 다른 두 사건이
              // 귀에 같은 일로 들렸다. 초상은 화면이 통째로 열리므로 소리가 없어도 사건이 선다.
            }}
            messagesEndRef={messagesEndRef}
            containerRef={chatContainerRef}
            onRetryFirstQuestion={retryFirstQuestion}
            onRetryPreviewAdvance={retryPreviewAdvance}
          />

          {/* [보상 순간 B] 이야기 조각 트래커 — 하단 중앙, 입력영역 바로 위(아이 시선 안). 슬롯 5개.
              MomentReward가 [data-reward-slot] 실측해 조각을 꽂는다. 무대 모드 전용.

              🔴 pb-4의 이유(2026-08-05 실측, 390×844): 카드를 고르면 그 카드가 **중심 기준 1.1배**로
              커진다(ChoiceCards PICK_SCALE). 위로 자라는 양 = 카드 높이 × 0.05이고, 카드 높이는
              라벨 줄수에 따라 ~156~360px이라 위로 최대 ~18px 침범한다. 종전 여백은
              pb-1(4px) + 입력영역 py-3(12px) = **16px**뿐이라, 커진 카드 윗변이 트래커 칩
              (반투명 알약, z-20)을 2~5px 파고들었다 — 카드가 칩 **밑으로** 들어가 보인다.
              pb-4로 28px을 확보해 카드 높이 560px까지 안전하다.
              short:(가로 저높이)는 카드가 flex-row라 높이가 ~96px뿐이라 pb-1 유지(밀도 우선).
              ⚠️ PICK_SCALE을 올리면 이 여백도 같이 올려야 한다. */}
          {isStageMode && <PieceTracker completed={piecesFilled} className="pb-4 short:pb-1 pt-0.5" />}

          {/* Input Area — safe-bottom for iPhone notch */}
          {/* D2: 자유입력 제거 — 선택지 카드(choice buttons)가 유일한 입력 수단 */}
          {/* 무대 모드는 위에 조각 트래커가 있어 상단 경계선을 지운다(읽어주기 바 제거로 불필요, 2026-07-24 사용자). */}
          {/* [머티리얼] 무대 모드에서는 이 슬래브의 배경을 없앤다 — 구 bg-card/95는 사실상 흰 판이라
              화면 폭 전체 × 하단 1/3을 덮었다. 장면 배경을 0.78로 열어놓고 그 앞을 가리던 구조.
              슬래브는 **크롬**이고 보여줄 것(카드 그림)은 그 위에 따로 있으므로, 판을 지우고
              카드만 장면 위에 뜨게 한다(2026-07-26 사용자 확정). 무대가 아닌 경로는 배경이
              없으므로 기존 흰 면을 그대로 둔다. */}
          <div className={`safe-bottom ${isStageMode ? "" : "bg-card/95 backdrop-blur-sm border-t border-border/50"}`}>
            <div className="max-w-2xl lg:max-w-4xl mx-auto px-4 py-3 short:py-2">
              {/* D7: choicesReady = 마지막 버블 완료 후 choices 카드 표시 허가 */}
              {showBranchHintBulb && branchHintsOpen && choicesReady && (
                <div className="mb-3 short:mb-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {branchHintsFetching && branchHintOptions.length < 2 ? (
                    <div className="col-span-full rounded-2xl border border-border/60 bg-muted/30 px-4 py-3 text-sm text-muted-foreground flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                      선택지를 가져오는 중이에요…
                    </div>
                  ) : branchHintOptions.length === 2 ? (
                    <div className="col-span-full space-y-2">
                      {/* [2026-07-26 사용자] 질문 문구 제거 — 카드 그림이 이미 "무엇을 고르는지"를 말한다.
                        말풍선에서 방금 물어본 것을 라벨로 한 번 더 반복할 필요가 없다. */}
                      <ChoiceCards
                        options={branchHintOptions}
                        theme={storyTheme}
                        disabled={isLoading || gameSlot !== null}
                        playSfx={sfx.play}
                        // [Phase 3] 이 턴을 답하면 게임(포털)이 뜨는가 — 그때만 카드가 반짝여 기대를 예고.
                        //   onSelect의 게임 게이트와 동일 조건(gameSlotFor 존재)이라 예고=실제가 어긋나지 않는다.
                        anticipateGame={
                          isSproutLevel &&
                          isCompanionChatEnabled() &&
                          gameSlotFor(storyTheme, variationSeed, currentQuestion) !== null
                        }
                        // [S15 · 감사 D-1] 힌트 카드 라벨 낭독 — 읽어주기 ON일 때만.
                        //   탭=명시적 제스처라 auto 게이트 불필요(playQuestion auto=false).
                        //   [2026-08-04] 이미지 카드에도 배지가 뜬다(ChoiceCards 주석 참조) —
                        //   여기서 undefined를 넘기는 것이 배지 노출의 유일한 스위치다.
                        onSpeakLabel={
                          readAloud
                            ? (label) => {
                                unlockAudioOnGesture();
                                void questionAudio.playQuestion(label, false);
                              }
                            : undefined
                        }
                        // [지연] 카드가 뜨는 순간 두 라벨을 순차로 미리 합성 — 탭은 캐시에서 즉시 난다.
                        //   프리페치가 채우는 캐시와 위 playQuestion이 조회하는 캐시가 같아야 하므로
                        //   문자열이 정확히 일치해야 한다(둘 다 stripLeadingEmoji(display) — ChoiceCards가 보장).
                        onPrefetchLabels={
                          readAloud ? (labels) => { void questionAudio.prefetch(labels); } : undefined
                        }
                        onSelect={(option) => {
                          // ── [게임 배선] 슬롯이 있으면 게임을 먼저 띄운다.
                          //    ⚠️ handleSendMessage·setReaction을 **부르지 않는다** — 게임 중
                          //    앱 상태를 정지시켜 TTS 중첩·조각 선행·autosave 오염을 원천 차단한다.
                          //    (타이밍 계약 v3 §1)
                          //    게이트는 GAME_SLOTS 테이블 하나뿐이다 — 비우면 게임이 안 뜬다.
                          if (isSproutLevel && isCompanionChatEnabled()) {
                            const slot = gameSlotFor(storyTheme, variationSeed, currentQuestion);
                            // pendingGameAnswerRef 가드 = 이중 탭 방어(D9). 게임 턴엔 isLoading 인터록이 없다.
                            if (slot && pendingGameAnswerRef.current === null) {
                              // [§11.2 카드 변형] cardIdx = 표시 중 카드쌍에서의 위치(0=A, 1=B).
                              //  - 팔레트 출처(id 보유)일 때만 variant 적용 — Q5 폴백 카드(id 없음)는
                              //    텍스트가 슬롯과 무관하므로 기본 카피로 낸다(§11.4 회귀 0).
                              //  - ⚠️ 암묵 계약: 백엔드 obstaclePlay pair는 위치 고정·비회전
                              //    (companionTemplates.ts branchHintPair — options[0], options[1] 순서 보존).
                              //    회전을 도입하면 이 인덱스가 카드와 어긋난다.
                              const idx = option.id
                                ? branchHintOptions.findIndex((o) => o.value === option.value)
                                : -1;
                              const cardIdx = idx === 0 || idx === 1 ? (idx as 0 | 1) : null;
                              pendingGameAnswerRef.current = {
                                value: option.value,
                                display: option.display,
                                question: currentQuestion,
                              };
                              // [Phase 2] 카드가 문이 된다 — 탭한 카드의 그림·현재 좌표를 포털에 넘긴다.
                              //   카드 DOM은 오버레이가 떠도 챗에 남아 있어(형제 오버레이, D3) 여기서 읽으면 된다.
                              //   폴백 카드(id 없음 → 그림 없음)는 null — 셸이 빛 블룸만으로 강하.
                              const art = choiceCardArt(option);
                              if (art.kind === "image") {
                                const btn = document.querySelector(
                                  `[data-choice-value="${option.value.replace(/["\\]/g, "\\$&")}"]`,
                                );
                                const tile = btn?.querySelector("img") ?? btn;
                                const r = tile?.getBoundingClientRect();
                                setPortalCard({
                                  src: art.src,
                                  from: r && r.width > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : undefined,
                                });
                              } else {
                                setPortalCard(null);
                              }
                              // [파문] 게임 BGM을 포털 1마디 뒤로 미룬다 — 전주와 겹치지 않게.
                              //  ⚠️ 여기(이벤트 핸들러)에서 걸어야 한다. GameStage의 effect는 늦다 —
                              //     React는 자식 mount effect를 부모보다 먼저 실행하므로
                              //     게임의 startGameMusic()이 이미 돌아버린다.
                              //  reduced-motion은 포털이 450ms 하드컷이라 전주도 지연도 쓰지 않는다.
                              const prefersReduced =
                                typeof window !== "undefined" &&
                                window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
                              armGameMusicDelay(prefersReduced ? 0 : PORTAL_MS);
                              // [계측] 게임 시작. `game_skipped`와 짝으로 봐야 뜻이 생긴다 —
                              // 건너뜀이 시작에 육박하면 24슬롯이 몰입 장치가 아니라 방해물이라는 뜻이다.
                              trackFunnel("game_started");
                              setGameSlot(resolveGameSlot(slot, cardIdx));
                              return;
                            }
                          }
                          if (isSproutLevel && isCompanionChatEnabled()) {
                            // [보상 순간 B] 장면 완성(Q2/4/6/8/10) → 중앙 조각 팡(MomentReward) → 하단 트래커에 꽂힘.
                            //   홀수 질문(장면 미완성)은 마스코트 리액션만.
                            const sc = completedSceneIndex(currentQuestion);
                            if (sc != null) {
                              setMoment(sc);
                              // Q10(5번째): 책 탄생 인터스티셜은 조각 착지 후(onLanded) 뜨지만, 완료멘트 지연
                              //   계약(revealFinale @ ~L1730)이 interstitialOpenRef를 동기적으로 요구하므로 지금 세운다.
                              if (sc >= 5) interstitialOpenRef.current = true;
                            } else {
                              setReaction({ r: pickReaction() });
                            }
                          }
                          handleSendMessage(option.value, {
                            source: "hint",
                            displayLabel: option.display,
                          });
                        }}
                      />
                    </div>
                  ) : null}
                </div>
              )}
              {/* 읽어주기 토글은 헤더로 이동(위) — 하단 전용 바 제거로 채팅 공간 확보(2026-07-24 사용자).
                  companion OFF에서만 갈래 힌트 전구 유지. companion ON(무대)은 이 행 자체가 사라진다. */}
              {showBranchHintBulb && !isCompanionChatEnabled() && (
                <div className="flex gap-2 items-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => setBranchHintsOpen((o) => !o)}
                    aria-expanded={branchHintsOpen}
                    aria-label="이야기 갈래 힌트"
                    className={`h-11 w-11 shrink-0 rounded-xl border-border/70 ${
                      branchHintOptions.length === 2 && !branchHintsFetching
                        ? "text-primary border-primary/40 bg-primary/5"
                        : ""
                    }`}
                  >
                    {branchHintsFetching ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <Compass className="h-5 w-5" />
                    )}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      {reaction && <MascotReaction reaction={reaction.r} imageUrl={character?.imageUrl} />}
      {/* [보상 순간 B] 장면 완성 순간 — 중앙에서 조각이 팡(파티클·링·라벨) → 하단 트래커 슬롯으로 날아가 꽂힘.
          착지 순간: '반짝'음 + 트래커 채움. 5번째(Q10)는 착지 후 책 탄생(SceneInterstitial)으로 이어진다. */}
      {isStageMode && moment !== null && (
        // 착지 = 정상은 onLanded(애니 완료), 실패 시 위 안전망 타이머 — 둘 다 landPiece(멱등)로 한 번만.
        // 5번째 착지 → 책 탄생(interstitialOpenRef는 핸들러에서 이미 동기 세팅됨 — 완료멘트 지연 계약).
        <MomentReward sceneIndex={moment} onLanded={() => landPiece(moment)} />
      )}
      {/* ── [게임 배선] 게임 오버레이 ──
           형제 오버레이(fixed z-50)다. 챗 트리를 교체하지 않는다 — 조각 트래커([data-reward-slot])가
           DOM에 남아 있어야 MomentReward의 좌표 조회가 정상이다(보상 순간 B). 게임은 홀수 질문(Q5)이라
           게임 직후 sceneIndex=null → 조각 순간 없음. 조각 연출은 게임 종료 후이니 z 충돌 없다.
           ⚠️ exit 애니메이션을 쓰지 않는다 — 셸이 남은 채 리렌더가 계속되면
              D8의 1회성 가드가 뚫릴 수 있다(복귀의 닫는 괄호는 소리(sfxPortalClose)가 담당, ADR-0016). */}
      {gameSlot !== null && (
        <div className="fixed inset-0 z-50">
          <GameErrorBoundary
            onError={() => {
              // [계측 2026-08-06] 오류 스킵은 아이가 누른 건너뛰기(game_skipped)와 다른 축 —
              // 우리 잘못(렌더 예외·청크 404)의 몫을 따로 센다. 계측 후 기존 정책 그대로 진행.
              trackFunnel("game_error_skipped");
              finishGame();
            }}
          >
            <GameStage
              sparkleArt={gameSlot.sparkleArt}
              rhythmArt={gameSlot.rhythmArt}
              echoArt={gameSlot.echoArt}
              catchArt={gameSlot.catchArt}
              leafArt={gameSlot.leafArt}
              slideArt={gameSlot.slideArt}
              variantParams={gameSlot.variantParams}
              game={gameComponentFor(gameSlot.game)}
              characterSrc={character?.imageUrl}
              obstacleArt={gameSlot.obstacleArt}
              lureArt={gameSlot.lureArt}
              clearTone={GAME_CLEAR_TONE[gameSlot.game]}
              // 진입 시연 — 시범 범위(dodge) 밖이면 null이라 시연 단계가 아예 없다(introDemo.ts)
              introGesture={introGestureFor(gameSlot.game)}
              portalCard={portalCard}
              onContinue={finishGame}
            />
          </GameErrorBoundary>
        </div>
      )}
      {/* [초상 탭-공개] 아이가 아바타를 눌렀을 때만 열린다 — 챗 메시지 0(뜬금없는 등장 불가).
          탭 애니웨어로 닫힘. 로드 실패 시 스스로 닫는다(빈 오버레이 금지). */}
      {portraitOverlayOpen && portraitRevealUrl && (
        <PortraitRevealOverlay
          url={portraitRevealUrl}
          name={character?.name}
          onClose={() => setPortraitOverlayOpen(false)}
        />
      )}

      {interstitialScene !== null && (
        <SceneInterstitial
          theme={storyTheme || "adventure"}
          sceneIndex={interstitialScene}
          /* [2026-08-01 CEO] 무대와 **같은 배경**을 이어받는다 — 아이가 있던 그 장소에서
             책이 태어나야 한다. 종전엔 sceneIndex(피날레=5)가 배경 키까지 겸해서,
             목표 선택으로 갈린 무대에서 이야기를 끝내고 테마 기본 씬5로 튕겼다.
             바로 위 StageBackdrop과 **같은 함수**를 읽으므로 구조적으로 어긋날 수 없다. */
          sceneKey={stageSceneKey({
            theme: storyTheme || "adventure",
            seed: variationSeed,
            answers,
            question: currentQuestion,
          })}
          onDone={() => {
            setInterstitialScene(null);
            interstitialOpenRef.current = false;
            // 풀스크린이 닫힌 뒤에야 보류된 마무리 멘트를 말한다 (탭 스킵·자동 닫힘 공통).
            pendingFinaleRef.current?.();
            pendingFinaleRef.current = null;
          }}
        />
      )}
    </div>
    </>
  );
};

export default StoryStudio;
