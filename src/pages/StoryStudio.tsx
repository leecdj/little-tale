import { WIDE_CARD_BOARD_W } from "@/lib/stageWideCards";
import { readChildPhoto, CHILD_PHOTO_STYLE_IDX } from "@/lib/childPhotoStore";
import { cn } from "@/lib/utils";
import { useNightChrome } from "@/hooks/useNightChrome";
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
import { StagePieceBoard } from "@/components/studio/StagePieceBoard";
import { StageTapCue } from "@/components/studio/StageTapCue";
import { StageMilli } from "@/components/studio/StageMilli";
import { stageCardsVisible } from "@/lib/stageCardsVisible";
import { isLivingStageEnabled } from "@/lib/livingStageFlag";
import { choiceCardArt } from "@/lib/choiceCardArt";
import { planMoment } from "@/lib/sceneProgress";
import { MomentReward, MOMENT_DURATION_MS } from "@/components/ui/MomentReward";
import { piecesForQuestion } from "@/lib/rewardPieces";
// [2026-09-16] Q3 페이월의 «고른 카드 한 줄» — 아이가 고른 카드를 그대로 쓴다(미리보기 대기 화면과 같은 추출 규칙).
import { selectTheaterPieces, theaterPiecesFromMessages } from "@/lib/pieceTheater";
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
import { companionFallbackChoices } from "@/lib/companionBranchFallback";
import { companionWrapUpText } from "@/lib/companionWrapUp";
import { buildStoryQuestionPairsForApi } from "@/lib/storyQuestionPairs";
import { defaultReadAloud } from "@/lib/questionReadAloud";
import { fallbackSpeechText, lastSpeechCandidate } from "@/lib/ttsFallbackGate";
import { shouldOpenTitleDialog } from "@/lib/finaleTitleGate";
import { useQuestionAudio } from "@/hooks/useQuestionAudio";
import { useReopenKey } from "@/hooks/useReopenKey";
import { useBubbleSequencer } from "@/hooks/useBubbleSequencer";
import { unlockAudioOnGesture, isAudioUnlocked, armUnlockOnFirstGesture } from "@/lib/audioUnlock";
import { shouldAskStartGesture } from "@/lib/chatStartGate";
import { ChatSoundNotice } from "@/components/ChatSoundNotice";
import { ChatStartGate } from "@/components/ChatStartGate";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from "react";
import * as React from "react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { BuiltInCharacter } from "@/lib/characterModels";
import { convertToBuiltInCharacter } from "@/lib/builtInCharacter";
import { Character, toEdgeCharacterPayload, type StoryBible as BookStoryBible, type FactPack, type PageOutline, type ConsistencyChecks, type PortraitAppearance, createStoryBible } from "@/lib/bookTypes";
import { pickRandomStyleIdx, generatePortrait } from "@/lib/portraitGeneration";
import { isPendingPortrait } from "@/lib/portraitOutcome";
import { saveStory, updateSavedStory, getSavedStories, SavedStory } from "@/lib/storyStorage";
import {
  resolveAutoResumeStoryId,
  AUTO_RESUME_MARKER_KEY,
  resolveRestoreChoicePrompt,
  hasResumableProgress,
  resolveRestoreChoiceOptions,
  resolveCharacterPortraitUrl,
  resolveCharacterFaceBox,
  resolveReplayPlan,
  dropReplayedQuestion,
  hasUnconsumedCharacterReveal,
  hasDeliveredCharacterReveal,
  hasUnconsumedOffer,
  heldQuestionNumber,
} from "@/lib/storyResume";
import { stageLightsDown } from "@/lib/stageRevealDim";
import { shouldGuardStudioExit, shouldInterceptBrowserBack } from "@/lib/studioExitGuard";
import { shouldDuckBgm } from "@/lib/bgmDucking";
import { isTtsCircuitOpen } from "@/lib/ttsCircuit";
import {
  retrySayBubbles,
  toChildSafeMessage,
  shouldAutoRetryFirstQuestion,
  FIRST_QUESTION_AUTO_RETRY_DELAY_MS,
} from "@/lib/errorInWorld";
import { supabase } from "@/integrations/supabase/client";
import { uploadAnchorImage } from "@/lib/uploadStoryImage";
// [ADR-0053] 초안(로그인 전) 층 — 벽이 걷힌 상태에서만 켜진다.
import { resolveDraftMode } from "@/lib/draftMode";
import { isWallLifted, readServerGateOn } from "@/lib/wallLifted";
import { isChatPaywallCopyEnabled } from "@/lib/chatPaywallFlag";
import { saveDraftPortrait, loadDraftPortrait, clearDraftPortrait, type DraftPortrait } from "@/lib/draftPortrait";
import { uploadPortraitToStorage } from "@/lib/uploadPortrait";
import { CHAT_LOGIN_RETURN_KEY, CHAT_LOGIN_RETURN_TO, paidInThisSession, serializeChatLoginReturn, shouldReopenPaywallOnReturn } from "@/lib/chatLoginReturn";
import { writeStoryHandoff, stripDataUrlPortraits, stripVisualAnchorDataUrl } from "@/lib/sessionHandoff";
import { saveQuickDraft } from "@/lib/quickBookDraft";
import { createInProgressStory, saveProgress as dbSaveProgress, loadInProgress, type ProgressPayload, spendStoryCredit } from "@/lib/storyPersistence";
import { bookAnswers } from "@/lib/companionAnswers";
import type { Json } from "@/integrations/supabase/types";
import { milliHeroFor } from "@/lib/gameHero";
import { getQuestionCountForLevel, CHARACTER_REVEAL_AFTER_QUESTION, CHARACTER_REVEAL_DEADLINE_QUESTION, PORTRAIT_PREFETCH_AFTER_QUESTION } from "@/lib/storyConstants";
import { initialPreviewProgress, nextPreviewProgress } from "@/lib/previewProgress";
import { worldMetaFromPreset } from "@/lib/bookTypes";
import { generateHelperPortrait, type HelperPortrait } from "@/lib/helperPortrait";
import { prefetchPortrait, type PortraitInputs, type PortraitRole } from "@/lib/portraitPrefetch";
import { characterRevealText } from "@/lib/characterRevealCopy";
import { isSummaryUsable } from "@/lib/previewAsync";
import { fetchWithTimeout } from "@/lib/fetchWithTimeout";
import { downscaleDataUrl } from "@/lib/downscaleImage";
import { prewarmTurnAudio } from "@/lib/turnAudioCache";
import { isCompanionChatEnabled } from "@/lib/companionFlag";
import { bubbleSequenceRestarts } from "@/lib/bubbleSequenceGate";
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
import { setGameMusicMuted } from "@/components/games/gameMusic";
import { setGameAudioMuted } from "@/components/games/gameAudio";
import { gameOfferTextFor } from "@/lib/gameOfferCopy";

/**
 * [감사 P0-1] 미리보기 이동 전 BGM 페이드 시간. fastFade 계수(0.15/틱)가 400ms 안에 0에 닿으므로
 * 그 뒤 여유를 조금 둔 값이다 — 옛 포털 뜸(2000ms)과 같은 숫자를 유지해 이동 리듬을 안 바꾼다
 * (ADR-0042로 포털은 사라졌다).
 */
const BGM_LEAVE_FADE_MS = 2000;
import { GAME_FULLBG_SRC } from "@/components/games/gameAssets";
import { stageSceneKey } from "@/lib/backgroundSlots";
import { completedSceneIndex, sceneBgSrc, sceneBgSrcForScene } from "@/lib/sceneProgress";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { readPendingStoryStart } from '@/lib/pendingStoryStart';
import { trackFunnel, funnelSentInSession } from '@/lib/funnelClient';
import { isChatPaywallResponse } from "@/lib/chatPaywallResponse";
import { ChatPaywall } from "@/components/ChatPaywall";
import { useCreditBalance } from "@/hooks/useCreditBalance";
import { shouldSpendCredit } from "@/lib/creditBalance";
import { CheckoutSheet } from "@/components/CheckoutSheet";
import { resolvePayGate } from "@/lib/payStepGate";
import { CHAT_PAY_RETURN_KEY, serializeChatPayReturn } from "@/lib/chatPayReturn";
import { canOpenChatCheckout } from "@/lib/chatCheckoutGate";
import {
  CHAT_CHECKOUT_SAVE_PENDING_TITLE,
  CHAT_CHECKOUT_SAVE_PENDING_DESC,
  CHAT_CHECKOUT_OPEN_FAILED_TITLE,
  CHAT_CHECKOUT_OPEN_FAILED_DESC,
} from "@/lib/paywallCopy";
import { devLang, devPopup, DEV_POPUP_SAMPLE, type DevPopupKey } from "@/lib/devPopupPreview";
import { deterministicTitleSuggestions } from "@/lib/deterministicTitles";
import { m } from "motion/react";
import { buildEdgeHeaders } from "@/lib/edgeHeaders";
import { TTS_SESSION_ID_KEY } from "@/lib/q1VoicePrefetch";
import {
  LETTER_GLOW_MS,
  LETTER_SEQUENCE_MS,
  REVEAL_LOOK_MS,
  REVEAL_NARRATION_EXTRA_CAP_MS,
  TEXT_DELAY_MS,
  letterGlowProgress,
  letterGlowStart,
} from "@/lib/revealLetterTiming";
import { startRevealAdvance, type RevealAdvanceHandle } from "@/lib/revealAdvance";
import { chatShellCopy } from "@/lib/chatShellCopy";

/** [결정 1-C 2026-08-05] `choice`·`skipped` 제거 — 아이가 열지 않아도 편지는 온다. */
type CharacterRevealPhase = "generating" | "done";

/**
 * 편지가 기다리는 동안의 라벨 — 빛만으로 진행률을 말하지 않는다는 계약(3-A)의 텍스트 절반.
 * 티저 시절엔 파이프라인 단계가 라벨을 바꿔 줬지만(이야기 합성→그림), 초상 생성은 단계가
 * 하나뿐이라 문구도 하나다. 저시력·스크린리더 사용자에게 "뭘 기다리는지"가 색으로만 남으면 안 된다.
 */
/**
 * 🔴 상수로 두면 언어를 못 따른다 — 함수로 바꾼다(검수 지적 2026-09-01).
 * 이 문구는 리빌 대기 **내내** 뜨는 진짜 글자다. 컴포넌트 안의 폴백을 번역해 놓고
 * 「다 잡았다」고 보고할 뻔했는데, 그 폴백은 호출부가 항상 값을 채워 넣어 **도달 불가능**이었다.
 */
const revealWaitLabel = (language?: string) => chatShellCopy(language).revealDrawing;

/**
 * 말 → 편지 → 얼굴이 **순서대로** 일어나도록, 카드가 뜬 뒤 공개까지 기다리는 최소 시간.
 * 값과 근거는 `lib/revealLetterTiming.ts` 하나에 있다(화면도 같은 파일을 읽는다).
 * 이보다 짧게 열면 아이는 편지를 본 적이 없다 — 초상이 이미 준비된 흔한 경우에 그림이
 * 그냥 튀어나오던 것이 옛 동작이고, 결정 1-A·3-B가 바꾼 것이 바로 그것이다.
 */
const waitForLetterArrival = (shownAt: number): Promise<void> => {
  const left = LETTER_SEQUENCE_MS - (Date.now() - shownAt);
  return left > 0 ? new Promise((res) => setTimeout(res, left)) : Promise.resolve();
};

/**
 * 리빌 뒤 다음 질문 배달의 결과 (ADR-0037).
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
  /** [ADR-0045] Q1(늦어도 Q2) 답변 직후의 주인공 리빌 편지 / 게임 제안 / 에러 재시도 안내 —
   *  전부 "질문 아님" 마킹(질문-답변 페어링·이어하기 복원이 block 유무로 질문을 판정).
   *  ⚠️ 옛 저장본의 `preview-offer`(티저 편지)·`portrait-reveal`은 이 유니온에서 빠졌지만,
   *  block이 **있기만 하면** 질문으로 안 잡히므로 하위호환은 그대로다 — 옛 카드는 렌더만
   *  안 될 뿐 복원 경로를 깨지 않는다(런칭 전이라 실사용 저장분도 없다). */
  block?: "character-reveal" | "game-offer" | "retry-notice";
  /**
   * [T5·ADR-0037·ADR-0042] 이 실패 버블에 **재시도 버튼**을 붙인다. `block: "retry-notice"`만으로 분기하면 안 된다 —
   * 그 블록은 중간 턴 실패(`recoverTurnInWorld`)에도 쓰이는데 거긴 이전 카드가 복원돼 버튼이 불필요하다.
   * `held-question` = 보류된 다음 질문(편지 뒤 Q5 · 게임 뒤 Q6) 배달이 끝내 실패한 자리 — 둘이 같은 flush를 쓴다.
   * "어떤 재시도인가"를 이름으로 들고 있어야 나중에 섞이지 않는다.
   */
  retryAction?: "first-question" | "held-question";
  /**
   * [ADR-0042] 게임 제안 블록의 입력 — 어느 질문 뒤의 제안인가 + 아이가 고른 카드 위치(변형 §11.2).
   * 복원이 이걸로 슬롯을 다시 만든다(`resolveGameSlot(gameSlotFor(theme, seed, question), cardIdx)`).
   */
  gameOffer?: { question: number; cardIdx: 0 | 1 | null };
  revealPhase?: CharacterRevealPhase;
  revealProgress?: number;
  revealProgressLabel?: string;
  /** [ADR-0045] 편지가 여는 주인공 초상 URL. done인데 비어 있으면 카드는 문구만 남는다. */
  portraitUrl?: string;
  /**
   * [ADR-0045] 리빌 편지가 **보류한 다음 질문 번호**. 자리가 고정이 아니라(Q1 뒤 또는 Q2 뒤)
   * 메시지가 직접 들고 있어야 새로고침 뒤 `heldQuestionNumber`가 되찾을 수 있다.
   */
  characterReveal?: { heldQuestion: number };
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
 * dev 시각 검수용 리빌 시드 — `?_popup=reveal-offer|reveal-wait|reveal-done`.
 * 프로덕션에서는 `devPopup()`이 항상 null이라 빈 배열이다(죽은 코드).
 * 세 얼굴을 각각 띄울 수 있어야 "편지 하나가 도착·대기·개봉을 잇는가"를 눈으로 볼 수 있다.
 * (`reveal-offer` = 막 도착한 순간 = 진행률 바닥.)
 */
function devPopupRevealSeed(key: DevPopupKey | null, language?: string): Message[] {
  const shell = chatShellCopy(language);
  if (key === "reveal-offer") {
    return [{
      id: "dev-reveal",
      text: characterRevealText(language),
      isAI: true,
      block: "character-reveal",
      revealPhase: "generating",
      revealProgress: 8,
      revealProgressLabel: shell.letterArrived,
    }];
  }
  if (key === "reveal-wait") {
    return [{
      id: "dev-reveal",
      text: characterRevealText(language),
      isAI: true,
      block: "character-reveal",
      revealPhase: "generating",
      revealProgress: 62,
      revealProgressLabel: chatShellCopy(language).revealDrawing,
    }];
  }
  if (key === "reveal-done") {
    return [{
      id: "dev-reveal",
      text: "",
      isAI: true,
      block: "character-reveal",
      revealPhase: "done",
      revealProgress: 100,
      portraitUrl: DEV_POPUP_SAMPLE.portraitUrl,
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
          // language 없음 — story-hints는 저작 팔레트를 안 쓰는 LLM 잔존 경로다(스키마 주석 참조).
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
  /* [2026-10-09 편집장 «채팅 화면 제외 상단 이런 거는 전부 밤»] 틀(상단 바·소리 안내)만 밤 — 무대·말풍선·카드·조각은
     낮 그대로(DESIGN.md §3-N «틀은 밤, 내용은 낮»). 폰 상단바 색도 밤 상단 바와 이어지게. */
  useNightChrome();
  // loading을 함께 받는다 — 결제 시트를 여는 판정(`resolvePayGate`)이 세션 해석 전에는
  // 로그인 여부를 false로 계산하기 때문이다(PreviewStory의 감사 P0-5와 같은 축).
  const { isLoggedIn, loading: authLoading } = useAuth();
  /**
   * [ADR-0053] 이 세션은 초안인가 라이브인가.
   *
   * `"draft"` = 로그인 전이고 벽이 걷힌 상태 → 서버에 아무것도 만들지 않고 브라우저에 쌓는다.
   * `"live"` = 오늘과 같은 경로(로그인했거나, 벽이 서 있어 여기 올 수 없는 상태).
   * `"wait"` = 세션 해석 중 — **`live`로도 `draft`로도 취급하지 않는다**(둘 다 조용히 틀린다).
   *
   * 🔴 `wallLifted`가 프런트 플래그 하나가 아닌 이유는 `wallLifted.ts`에 있다 —
   *    게이트의 진실은 Edge 시크릿이고, 확인 전에는 벽을 유지한다(fail-closed).
   */
  const draftMode = resolveDraftMode({
    authLoading,
    isLoggedIn,
    wallLifted: isWallLifted({
      frontFlag: isChatPaywallCopyEnabled(),
      serverGateOn: readServerGateOn(),
    }),
  });
  /**
   * 위 판정의 ref 사본. 콜백 deps에 `draftMode`를 넣으면 **세션이 확정되는 순간**
   * (`wait` → `live`/`draft`) 그 콜백들이 통째로 재생성되는데, 그중 하나가
   * `ensurePortraitUrl`이고 그건 리빌 진행 중에 바뀌면 안 된다.
   */
  const draftModeRef = useRef(draftMode);
  // 🔴 [검수 지적 2026-09-03] 렌더 본문에서 대입하지 않는다(React 규율: 렌더 중 부수효과 금지).
  //    이 ref를 읽는 곳(`ensurePortraitUrl`·프리페치 가드 둘)은 전부 사용자 조작이나 네트워크
  //    응답 뒤라, layout effect 시점이면 언제나 최신값이다.
  useLayoutEffect(() => { draftModeRef.current = draftMode; }, [draftMode]);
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
    // dev `?_popup=reveal-offer|reveal-wait|reveal-done` — 봉투 3단계를 실제 생성 없이 그대로 띄운다.
    // 이 카드는 실플레이 + 초상 생성을 거쳐야만 도달해 화면 검수가 사실상 불가능하다
    // (팝업 7종을 같은 이유로 devPopupPreview가 이미 해결했다 — 같은 패턴·같은 DEV 가드).
    // ⚠️ 언어를 안 넘긴다 = 한국어. 이 자리는 **첫 렌더**라 서버 응답(`chatLanguage`)이 아직 없고,
    //    아이가 아니라 개발자만 보는 하네스다(`?_popup=`, DEV 가드). 추측한 언어로 그리면
    //    «검수용 화면»과 «실제 화면»이 달라져 하네스가 거짓말을 한다.
    devPopupRevealSeed(devPopup()),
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
/** dev 팝업 샘플 — `?_lang=en`이면 영어 짝을 쓴다(화면이 앞뒤가 맞아야 판정이 된다). */
const devSample = () => (devLang() === "en" ? DEV_POPUP_SAMPLE.en : DEV_POPUP_SAMPLE);

  const devPopupKey = devPopup();
  const [showTitleSelection, setShowTitleSelection] = useState(devPopupKey === 'title');
  const [showSaveLoginDialog, setShowSaveLoginDialog] = useState(devPopupKey === 'save');
  /** [이탈 가드] 답변≥1에서 뒤로가기 오탭 시 확인 — 4-6세 오탭=세션 소실 방지 (studioExitGuard.ts) */
  const [showExitConfirm, setShowExitConfirm] = useState(devPopupKey === 'exit');
  // 제목 팝업은 요약·후보 제목이 본문이라, 비어 있으면 검수할 화면이 사실상 없다 → 샘플 주입.
  const [storySummary, setStorySummary] = useState(
    devPopupKey === 'title' ? devSample().summary : '',
  );
  const [titleSuggestions, setTitleSuggestions] = useState<string[]>(
    devPopupKey === 'title' ? [...devSample().titleSuggestions] : [],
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
        resolveCharacterFaceBox(customCharacter, storyBible),
      )
    : null;
  // Phase 2: DB write-through — 진행중 동화를 sessionStorage뿐 아니라 DB에도 영속화 (탭닫기/기기변경 복원용)
  const dbStoryIdRef = useRef<string | null>(null);
  /**
   * [Q3 챗 페이월] `story-questions` 403(chat_paywall_required) 수신 시 연다.
   * 🔴 이 상태가 true인 동안 재시도·폴백 분기(`recoverTurnInWorld`·`companionFallbackChoices`)로
   *    빠지면 안 된다 — 그게 이 게이트를 무력화하는 우회로다. 화면은 Task 4·5에서 마운트된다.
   */
  const [chatPaywallOpen, setChatPaywallOpen] = useState(
    // [ADR-0053] dev 검수 하네스 `?_popup=chat-paywall`. 이 화면은 **Edge 시크릿이 꺼져 있어
    //   프런트만으로는 도달 불가**라(403이 안 온다), 켜기 전 육안·왕복 검수의 유일한 입구다.
    //   프로덕션에서는 `devPopup()`이 항상 null이므로 종전과 byte-동일하다.
    //
    /**
     * 🔴 **로그인 왕복에서 돌아왔으면 벽이 선다** (편집장 결정 A · 2026-10-06).
     *
     * 종전엔 돌아와도 안 떴다 — 부모가 **카드를 다시 탭해 403 을 다시 받아야** 했다.
     * 설계검토가 센 **열 걸음 중 7번**이고, 로그인하러 나갔다 온 사람에게 그 탭은
     * 「왜 또 눌러야 하지」다.
     *
     * 🔴 **마운트 시점 초기값으로 넣는다 — effect 가 아니다.** effect 로 열면 ⑴한 프레임
     *    벽 없는 챗이 보이고 ⑵그 사이 다른 턴 로직이 돌 수 있다. 라우트 진입마다 새
     *    마운트이므로(이 파일 566행 주석) 초기값이 정확히 한 번 평가된다.
     *
     * ⚠️ `shouldReopenPaywallOnReturn` 이 판정을 쥔다 — 「돌아왔는가」와 「벽을 만난
     *    적이 있는가」 둘을 다 요구한다. 숫자를 여기서 비교하지 않는다(순수 함수로 잠근다).
     */
    () => devPopup() === "chat-paywall" ||
      shouldReopenPaywallOnReturn(
        location.state as { reopenPaywallAtQ?: unknown } | null,
        /* 🔴 결제 교차검증(검수 FAIL 반영) — 같은 키를 `hasPaid` state 도 읽지만(:1046)
           그 선언이 여기보다 **뒤**라 초기값에서 못 쓴다. 키를 복제하지 않으려고
           `paidInThisSession()` 한 곳을 둘이 공유한다. */
        paidInThisSession(),
      ),
  );
  /** 페이월 패널에서 부모가 결제로 넘어갔는가 — 시트(`CheckoutSheet`)의 open. */
  /**
   * 이용권 잔량 (묶음 Task 9). 🔴 **아이 화면에 그리지 않는다** — 재화를 세어 보여주면
   * 수집 루프가 생긴다(ADR-0064 결정 2). 여기서는 오직 «벽을 띄울까 / 한 장 쓸까» 판정에만 쓴다.
   */
  const { balance: creditBalance, refresh: refreshCreditBalance } = useCreditBalance();

  const [checkoutOpen, setCheckoutOpen] = useState(
    // [dev 검수 2026-10-06] `?_popup=chat-checkout` — **챗 변형**의 결제 시트를 그대로 연다.
    // 묶음(1·3·5권) 화면은 이 변형에서만 라이브와 같은 문구를 쓴다(`pay-checkout` 은 레거시다).
    // 🔴 `canOpenChatCheckout` 가드를 건너뛰므로 DB 책 없이도 열린다 — 검수 전용이고,
    //    프로덕션 번들에서는 `devPopup()` 이 항상 null 이라 종전과 byte-동일하다.
    () => devPopup() === "chat-checkout",
  );
  /**
   * [Fix round 2 — Important] `openChatCheckout`이 `saveProgressToDb()`를 기다리는 동안 —
   * 참이면 `ChatPaywall`의 결제 버튼이 스피너로 바뀌고 눌리지 않는다. 이 state가 없던
   * 동안엔(Fix round 1이 그 await를 추가했을 때) 그 대기가 화면에 전혀 안 보였다 — 느린
   * 회선에서 버튼이 죽은 것처럼 보이고, 재탭은 `openingChatCheckoutRef` 가드가 조용히
   * 삼켰다. 돈을 쓰기로 결정하는 그 순간의 무반응이 가장 비싼 실패 모양이다.
   */
  const [chatCheckoutPending, setChatCheckoutPending] = useState(false);
  /**
   * [Fix round 2 — "also fix"] `CheckoutSheet`를 재오픈 때만 강제 리마운트하는 key.
   * `useLayoutEffect`(그 파일)가 명시적으로 나열한 셋(`adultVerified`·`payEmailError`·
   * `requiresConsent`)은 이미 페인트 전에 리셋되지만, 나열되지 않은 `agreedTerms`·`isPaying`은
   * 그 효과 밖이다 — 재오픈 시 남아 있으면 안 되는데 아무도 지우지 않는다. `key`는 나열이
   * 아니라 **인스턴스 자체**를 새로 만들어 이 축을 한 줄로 덮는다(닫힘 전이는 건드리지
   * 않는다 — `useReopenKey` 상단 주석).
   */
  const checkoutRemountKey = useReopenKey(checkoutOpen);
  /**
   * 🔴 [은퇴 2026-09-16] 여기 있던 **부모 게이트 재무장 장치 둘**(`chatPaywallGateKey` =
   * `useReopenKey(!checkoutOpen)` · `chatPaywallGateFailTick`)을 걷었다.
   *
   * 그 둘은 `ChatPaywall`이 **`passed`(덧셈 통과) 상태를 들고 있던 시절**의 장치다 —
   * 「부모가 풀고 → 시트가 열리고 → 취소」하면 `passed`가 true로 남아 다음에 화면을 만지는
   * 아이가 결제 버튼에 원탭으로 닿았고, 리마운트로 그걸 지웠다.
   *
   * 편집장 지시로 순서가 «가격 먼저 → 결제하기를 누르면 그때 어른 확인»으로 바뀌면서
   * **`ChatPaywall`에 상태가 하나도 안 남았다.** 리마운트해도 리셋할 것이 없으니 이 둘은
   * 아무것도 지키지 않는 장치가 됐다(검수 지적 2026-09-16). 결제 게이트 주변에 **죽은
   * 방어 장치**를 남기면 다음 사람이 그것을 진짜 방어로 오인해, 진짜 방어를 건드린다.
   *
   * ⚠️ **지금 진짜 방어는 `CheckoutSheet` 안에 있다** — 그 컴포넌트의
   *    `useLayoutEffect([open, adultVerifiedInitially])`가 **열릴 때마다** `adultVerified`를
   *    `adultVerifiedInitially`(=false)로 되돌린다. 그래서 취소하고 다시 열면 부모 게이트를 처음부터
   *    다시 받는다. 그 성질을 잠그는 것은 `chatPaywallFlow.test.tsx`의
   *    「시트를 취소하고 다시 열면 어른 확인을 처음부터 다시 받는다」이고, 이 화면이
   *    `adultVerifiedInitially`를 **안 넘기는지**는 `chatPaywallRenderWiring.test.ts` ⑯이 잠근다.
   */
  /**
   * 🔴 페이월에 **막힌 그 질문**. 결제가 끝나면 이걸 `heldQuestionRef`로 올려
   * `flushHeldQuestion`이 같은 요청을 다시 쏜다 — 재개 경로를 새로 만들지 않는다.
   *
   * `heldQuestionRef`에 곧바로 담지 않는 이유(Task 3의 계약을 그대로 지킨다): 그 ref는
   * 리빌·게임이 끝나면 **결제와 무관하게** flush된다. 결제 전에 담아 두면 그 flush가
   * 조용히 다시 403을 받아, 아이 화면엔 아무 일도 안 일어난 채 요청만 나간다.
   * 결제 성공이라는 단 하나의 사건에서만 옮겨 담는다.
   *
   * ⚠️ 메시지 배열에서 되도출할 수 없는 자리다 — `heldQuestionNumber`는 마지막 AI 메시지가
   *    블록(리빌 편지·게임 제안)일 때만 번호를 준다. Q3 답변 직후의 페이월은 그 조건이
   *    아니라서, 여기 안 담아 두면 결제 후 재개할 번호를 아무도 모른다.
   */
  const chatPaywallHeldRef = useRef<{ question: number; ctx: Array<{ question: string; answer: string }> } | null>(null);
  /**
   * 🔴 [Fix round 3 — 계측 단위, 2026-08-31] 챗 페이월 3단(`shown`·`gate_passed`·`dismissed`)이
   * **같은 단위로 세지도록** 묶는 dedup 스코프. 값은 «이 이야기» 하나다.
   *
   * 무엇이 문제였나 — `trackFunnel`의 기본 dedup 키는 **단계 이름**이라 잠금 단위가 «탭 세션»이다
   * (`funnelClient.ts` — `SENT_KEY_PREFIX + (dedupKey ?? stage)`). 그래서 한 탭에서 이야기 A의
   * 페이월을 보고 그만둔 뒤 이야기 B를 만들어 페이월을 다시 만나면, `shown`은 잠겨 있어 **안
   * 세고** `gate_passed`는 (아직 안 쏘였으므로) 센다 — 분모 1 · 분자 1 = 통과율 100%인데
   * 실제로는 두 번 보고 한 번 푼 것이다. **분자와 분모가 다른 것을 세는** 상태였다.
   * (같은 이야기를 새로고침·이어하기로 다시 여는 경우는 종전 키로도 이미 1회였다 —
   *  sessionStorage 잠금이 그 재진입을 흡수한다. 그건 회귀가 아니라 유지된다.)
   *
   * 스코프는 **페이월이 뜨는 순간 얼려서** 세 단계가 같은 문자열을 쓴다. 열린 뒤에 DB row가
   * 생겨(`saveProgressToDb`) `dbStoryIdRef`가 채워져도 분자만 다른 스코프로 새지 않는다.
   * 폴백 순서: DB row id → 로컬 저장 id → `"new"`(둘 다 없는 첫 턴 — 종전과 같은 탭 단위).
   *
   * ⚠️ 여전히 **하한**이다(`new_chat_after_preview`와 같은 규율): 잠금이 sessionStorage라
   *    탭을 닫았다 다시 들어오면 같은 이야기라도 다시 센다. 그건 dedup 키로 못 고친다 —
   *    `docs/DASHBOARD.md`의 읽는 법에 그대로 적어 뒀다.
   */
  const chatPaywallFunnelScopeRef = useRef<string>("chat_paywall:new");
  /**
   * 페이월 노출 계측 — **403 분기 셋이 공유하는 유일한 자리**.
   * 스코프를 얼리는 것과 발화가 한 줄에 묶여 있어야 한다: 갈라 두면 세 분기 중 하나가
   * 스코프 갱신을 빠뜨려 분모가 이전 이야기의 키로 잠긴다.
   */
  /**
   * 🔴 **스코프 동결만** — `shown` 은 쏘지 않는다 (검수 FAIL 반영 2026-10-06).
   *
   * 독립 검수가 찾은 것: 로그인 복귀로 벽이 다시 열리는 경로는 `chatPaywallOpen=true` 를
   * 만드는 **네 번째** 자리인데 스코프를 안 얼렸다. 그러면 분모는 원래 스코프
   * (`chat_paywall:<storyId>`)에 남고 분자(`gate_passed`)는 기본값 `chat_paywall:new` 로
   * 쏘여서 ⑴원래 스코프가 **「shown=1·gate_passed=0」 영구 미전환**으로 오독되고
   * ⑵`new` 스코프에 **분모 없는 유령 분자**가 생긴다.
   *
   * 재노출에 `shown` 을 다시 쏘지 않는 이유: 같은 이야기의 벽을 **두 번 센 것**이 되어
   * 분모가 부푼다(dedup 은 서버가 스코프로 하므로 같은 스코프면 안 세지만, 스코프가 아직
   * 안 얼린 시점이라 그 보장이 없다). **이미 센 벽을 다시 세지 않는다.**
   */
  const freezeChatPaywallScope = () => {
    chatPaywallFunnelScopeRef.current =
      `chat_paywall:${dbStoryIdRef.current ?? currentStoryIdRef.current ?? "new"}`;
  };
  const trackChatPaywallShown = () => {
    freezeChatPaywallScope();
    void trackFunnel("chat_paywall_shown", `chat_paywall_shown:${chatPaywallFunnelScopeRef.current}`);
  };
  /**
   * 🔴 **로그인 복귀로 벽이 다시 열렸을 때의 뒤처리** (검수 FAIL 반영 2026-10-06). 둘을 한다.
   *
   * ⑴ **history 슬롯을 1회성으로 소모한다.** `location.state` 는 읽어도 사라지지 않아
   *    브라우저 back 으로 **몇 번이든 되살아난다** — 그러면 결제를 끝낸 뒤 back 한 부모에게
   *    벽이 다시 선다. `replace` 로 그 자리의 state 를 비워 **되살아날 값을 없앤다.**
   * ⑵ **퍼널 스코프를 얼린다**(위 함수). 복원이 이야기 id 를 채운 뒤여야 맞는 값이 나오므로
   *    effect 에서 한다 — 마운트 초기값 자리에서는 `dbStoryIdRef` 가 아직 null 이다.
   */
  const paywallReopenHandledRef = useRef(false);
  useEffect(() => {
    if (paywallReopenHandledRef.current) return;
    const st = location.state as { reopenPaywallAtQ?: unknown } | null;
    if (!st || st.reopenPaywallAtQ === undefined) return;
    paywallReopenHandledRef.current = true;
    freezeChatPaywallScope();
    const { reopenPaywallAtQ: _consumed, ...rest } = st as Record<string, unknown>;
    navigate(location.pathname, { replace: true, state: rest });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** [Fix round 1 — Critical] `openChatCheckout` 더블탭 가드 — DB row 생성 대기 중 재진입 방지. */
  const openingChatCheckoutRef = useRef(false);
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
    /**
     * 🔴 [ADR-0053 §2.2] **네 번째 지점 — 리빌 편지 카드의 그림.**
     *
     * 로컬 저장분은 dataURL을 네 곳에서 벗겨낸다: `storyStorage.ts:61`(character.imageUrl) ·
     * `:70`(avatarImageUrl) · `:83`(visualAnchor.selectedImageUrl) · `:97`
     * (`messages[].portraitUrl`, 정의는 `sessionHandoff.ts:34`). 위 셋은 이 함수가 이미 덮는데
     * **네 번째는 안 덮고 있었다** — 그래서 초안 복원 뒤 나머지는 멀쩡한데 **편지 그림만 빈다**
     * (설계검토 H-M8. S3의 실제 실패 모양이다).
     *
     * 선택자가 `m.portraitUrl`이 아니라 `revealPhase === "done"`인 이유: 복원 시점에는 그
     * 필드가 이미 `undefined`로 벗겨져 있어 그것으로 고르면 **아무것도 안 걸린다.**
     * 카드가 "얼굴을 보여 준 상태"라는 사실은 `revealPhase`가 들고 있다.
     */
    setMessages((prev) => {
      let changed = false;
      const next = prev.map((m) => {
        if (m.revealPhase !== "done" || m.portraitUrl === url) return m;
        changed = true;
        return { ...m, portraitUrl: url };
      });
      return changed ? next : prev;
    });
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

  /**
   * [ADR-0045] 초상이 **지금 이미 준비돼 있는가** — 리빌 자리를 Q1로 당길지의 유일한 근거.
   *
   * state가 아니라 ref인 이유: 판정 지점이 `handleSendMessage` 안쪽, 여러 `await` 뒤다.
   * state를 읽으면 그 클로저가 잡은 렌더 시점의 값이라, 답을 고르는 사이에 초상이 도착해도
   * "아직 없음"으로 읽혀 리빌이 Q2로 밀린다(가장 흔한 타이밍이 정확히 그 창이다).
   */
  const portraitUrlRef = useRef<string | null>(null);
  /**
   * 아직 로컬 기록 id가 없어 IndexedDB에 못 쓴 초안 초상. 아래 effect가 id가 생기는 순간 쓴다.
   * (초상은 진입 직후에 굽는데 `currentStoryId`는 Q1 답변 뒤 자동저장에서 생긴다 — 순서가 어긋난다.)
   */
  const pendingDraftPortraitRef = useRef<Omit<DraftPortrait, "localStoryId"> | null>(null);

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
    /**
     * 🔴 [ADR-0053 · 검수 지적 2026-09-03] **세션 해석 전에는 시작하지 않는다.**
     *
     * `customCharacter`는 `location.state`에서 **첫 렌더에 이미 값이 있고**(:593) 이 effect의
     * deps는 그것뿐이라, 그대로 두면 마운트 첫 커밋에서 돈다. 그런데 이 화면의 `useAuth()`는
     * 자기만의 훅 인스턴스라 첫 렌더의 `authLoading`이 **항상 true**이고, 그래서
     * `draftMode`가 결정론적으로 `"wait"` → `allowDraft`가 **언제나 false**가 된다.
     *
     * 그 결과가 무엇인지가 중요하다 — 무세션 사용자는 Gemini+Vision을 **이미 태운 뒤**
     * `resolvePortraitOutcome`이 throw하고, 그 실패를 `ensurePortraitUrl` 폴백이 **두 번째
     * 생성**으로 메운다. 즉 §2.8이 그토록 막으려던 «무료 구간 유료 이미지 1장»(S10)이
     * **바로 옆에서 두 배로 샌다**. 게다가 두 번째 생성은 리빌이 열릴 때라
     * «Q1 즉시 리빌»(ADR-0045)이 항상 죽는다.
     *
     * ⚠️ `draftModeRef.current`로 바꾸는 것으로는 **안 고쳐진다** — 그 ref도 마운트 시점엔
     *    같은 `"wait"`을 들고 있다. 고칠 자리는 «무엇을 읽느냐»가 아니라 «언제 시작하느냐»다.
     *
     * 대가는 초상 착수가 세션 해석만큼 늦어지는 것인데, 그건 `getSession()`의
     * localStorage 읽기 한 번이다(서버 왕복 아님 — `auth.ts`가 `getUser`를 안 쓰는 이유와 같다).
     */
    if (draftMode === "wait") return;

    /* [2026-10-10] 아이 사진 주인공은 3D 한 화풍 — 쪽 그림도 같은 슬롯으로(`CHILD_PHOTO_STYLE_IDX`). */
    const styleIdx = readChildPhoto() ? CHILD_PHOTO_STYLE_IDX : pickRandomStyleIdx(Math.random());
    portraitStyleIdxRef.current = styleIdx;

    // 시각앵커 bible 구성(초상 URL 빈값, artStyle=styleIdx). StoryStudio가 소유.
    if (!visualAnchorBibleRef.current) {
      const bible = createStoryBible(c, "", styleIdx);
      visualAnchorBibleRef.current = bible;
      setStoryBible((prev) => prev ?? bible);
    }

    // [ADR-0053] 초안이면 세션 없이도 성공한다 — 업로드를 건너뛰고 dataURL을 받는다.
    //   판정을 `draftMode`로 넘기는 이유는 `portraitOutcome.ts`에 있다(세션의 일시적 부재를
    //   초안으로 오독하면 로그인 사용자가 조용히 망가진다).
    const allowDraft = draftMode === "draft";
    portraitPromiseRef.current = generatePortrait(c, portraitUuidRef.current, styleIdx, { allowDraft })
      .then((r) => {
        const shown = isPendingPortrait(r) ? r.dataUrl : r.url;
        patchPortraitUrl(shown, r.appearance);
        // [ADR-0045] "준비됨"의 기록 — 이 한 줄이 리빌을 Q1에서 열지 Q2로 미룰지를 가른다.
        // 실패는 이 then에 안 오므로 ref는 null로 남고, 리빌은 마감 자리(Q2)에서 기다린다.
        portraitUrlRef.current = shown;
        if (isPendingPortrait(r)) {
          // 초안 보관 — 이게 없으면 **새로고침 한 번에 주인공이 사라진다**(로컬 저장분은
          // base64를 벗겨내므로 대화만 돌아오고 얼굴은 안 돌아온다).
          //
          // 🔴 [검수 지적 2026-09-03] **여기서 바로 저장하면 거의 항상 실패한다.**
          //    `currentStoryIdRef`는 Q1 답변 뒤 디바운스 자동저장이 `saveStory()`로 만들 때
          //    처음 채워지는데(:2248·:3165), 초상은 그보다 한참 앞선 진입 직후에 굽는다.
          //    그러면 `localStoryId`가 빈 문자열이 되고 `saveDraftPortrait`의 H15 가드가
          //    **조용히** 쓰기를 거부한다 — 내가 만든 가드가 내 저장을 막는 모양이다.
          //    그래서 레코드를 ref에 들고 있다가 **id가 생기는 순간** 아래 effect가 쓴다.
          pendingDraftPortraitRef.current = {
            dataUrl: r.dataUrl,
            characterUuid: portraitUuidRef.current,
            styleIdx,
            appearance: r.appearance,
            savedAt: Date.now(),
          };
          const idNow = currentStoryIdRef.current;
          if (idNow) void saveDraftPortrait({ localStoryId: idNow, ...pendingDraftPortraitRef.current });
        }
        return shown;
      })
      .catch((e) => { console.warn("[portrait] background gen failed:", e); throw e; });
    // `draftMode`가 deps에 있어야 «wait → live/draft» 전이에서 이 effect가 다시 돈다.
    // 위 `portraitPromiseRef` 가드가 이중 착수를 막으므로 재실행은 안전하다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customCharacter, draftMode]);

  /**
   * [ADR-0053 · 검수 지적] **로컬 기록 id가 생기는 순간 초안 초상을 쓴다.**
   *
   * 순서가 어긋나 있다 — 초상은 챗 진입 직후에 굽고, `currentStoryId`는 Q1 답변 뒤
   * 디바운스 자동저장이 `saveStory()`로 만든다. 그 사이에 저장을 시도하면 `localStoryId`가
   * 비어 H15 가드에 **조용히** 막히고, 재시도가 없어 그 초상은 **영영 기록되지 않는다**
   * (= 새로고침하면 편지·아바타가 빈다, S3 위반).
   *
   * `put`은 멱등이라 두 번 써도 무해하다 — 실패하는 것보다 한 번 더 쓰는 쪽이 싸다.
   */
  useEffect(() => {
    const id = currentStoryId;
    const rec = pendingDraftPortraitRef.current;
    if (!id || !rec) return;
    void saveDraftPortrait({ localStoryId: id, ...rec });
  }, [currentStoryId]);

  /**
   * [ADR-0053 §2.2] **새로고침 복원 — 초상만 초안에서 되읽는다.**
   *
   * 대화·답변은 로컬 저장분(`storyStorage`)이 이미 무세션으로 돌려주는데, **초상만 안 돌아온다** —
   * 그 저장이 base64를 일부러 벗겨내기 때문이다(`storyStorage.ts:61·70·83·97`, 2026-07-08
   * quota 실사고). 그래서 초안 슬롯에서 되읽어 `patchPortraitUrl`로 **네 지점 전부**에 다시 꽂는다.
   *
   * 없으면 아무 일도 안 한다 — 그 세션은 백그라운드 생성이 맡는다(초안이 막힌 브라우저의 정상 경로).
   *
   * ⚠️ `portraitStyleIdxRef`는 **비어 있을 때만** 채운다. 이어하기 세션은 이 값을 일부러 null로
   *    두는데(자동저장이 DB의 원래 화풍 배정을 덮지 않도록 — 같은 파일 ref 주석), 복원이
   *    무조건 채우면 화풍별 결제율 통계가 이 세션 값으로 오염된다.
   */
  useEffect(() => {
    const id = currentStoryId;
    if (!id || portraitUrlRef.current) return;
    // 🔴 시각앵커에 이미 초상이 있으면(DB 이어하기·결제 복귀) 낡은 초안으로 덮지 않는다.
    //    `portraitUrlRef`는 새 마운트에서 null로 시작하므로 그것만으로는 못 막는다 —
    //    백그라운드 생성 effect가 같은 이유로 `existing`을 따로 보는 것과 같은 가드다.
    const existingAnchor = (visualAnchorBibleRef.current as
      { visualAnchor?: { selectedImageUrl?: string } } | null)?.visualAnchor?.selectedImageUrl;
    if (existingAnchor && existingAnchor.trim().length > 0) return;
    let cancelled = false;
    void loadDraftPortrait(id).then((rec) => {
      // 그 사이 백그라운드 생성이 끝났으면 그쪽이 이긴다(더 새 값이다).
      if (cancelled || !rec || portraitUrlRef.current) return;
      patchPortraitUrl(rec.dataUrl, rec.appearance as PortraitAppearance | undefined);
      portraitUrlRef.current = rec.dataUrl;
      portraitUuidRef.current = rec.characterUuid;
      if (portraitStyleIdxRef.current === null) portraitStyleIdxRef.current = rec.styleIdx;
    });
    return () => { cancelled = true; };
  }, [currentStoryId, patchPortraitUrl]);

  /** 이번 세션에서 이미 몰기 시작한 리빌 카드 id — 복원 감시(아래 effect)의 중복 착수 방지. */
  const drivenRevealCardsRef = useRef<Set<string>>(new Set());
  /**
   * [ADR-0037·0042·0044] 보류된 **다음 질문** — 리빌 편지(Q1 또는 Q2 답 → 다음 질문 보류)와
   * 게임 제안(Q5 답 → Q6 보류)이 같은 자리를 쓴다. 동시에 둘이 보류되는 일은 없다
   * (리빌은 Q2까지, 게임은 Q5). 1회성 — flush가 비운다.
   * 새로고침으로 소실되면 `flushHeldQuestion`이 메시지 배열(`heldQuestionNumber`)과 answers로 되찾는다.
   */
  const heldQuestionRef = useRef<{ question: number; ctx: Array<{ question: string; answer: string }> } | null>(null);
  /** 최신 `deliverHeldQuestion`을 담는다 — finishGame(빈 deps로 identity 고정, D8)이 이 ref로 부른다. */
  const deliverHeldQuestionRef = useRef<((attempt?: number) => Promise<void>) | null>(null);
  /** flushHeldQuestion 진행 중 가드 — 더블탭 이중 fetch 방지 */
  const flushingPendingQuestionRef = useRef(false);
  /**
   * [ADR-0037·0044] 주인공이 열린 뒤 다음 질문을 여는 **문**. 버튼이 사라진 자리를 이 게이트가 맡는다.
   * 판정 로직은 `lib/revealAdvance.ts`(주입 가능·테스트가 경로를 실제로 실행한다).
   */
  const revealAdvanceRef = useRef<RevealAdvanceHandle | null>(null);
  /** 배달 실패 후 조용한 1회 재시도 타이머 — 언마운트에서 걷어야 유령 fetch가 안 남는다. */
  const revealAdvanceRetryTimerRef = useRef<number | null>(null);
  /** 이 세션에서 리빌이 이미 일어났는가 — 두 번 열지 않는다(Q1에서 열렸으면 Q2에선 안 뜬다). */
  const [hasShownCharacterReveal, setHasShownCharacterReveal] = useState(false);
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
  /**
   * [Q1 무음] 이번 버블 묶음의 **음성 take 경계**(서버 `turnSplit`). 상태가 아니라 ref인 이유:
   * 재생 effect의 deps는 `[sayBubbles]` 하나여야 한다(경계를 deps에 넣으면 같은 버블로 재생이
   * 두 번 돈다). 버블과 **한 몸**이라 항상 `applySayBubbles`로 같이 세팅한다 — 따로 두면
   * 앞 턴의 경계가 남아 엉뚱한 자리에서 갈린다.
   */
  const sayBubblesSplitRef = useRef(0);
  /**
   * [영어 챗 P5] **서버가 이 턴을 실제로 어느 언어로 지었나**(응답 `chatLanguage`).
   *
   * 🔴 아이가 고른 `storyLanguage`로 갈리면 안 된다 — `EN_CHAT` 플래그는 **Edge 시크릿**이라
   * 프런트가 모른다. 플래그 OFF면 서버는 한국어를 보내는데 프런트 문구만 영어가 되어
   * 한 화면에서 언어가 갈린다(실측 재현 2026-09-01: 「Just then, 마법사 할머니 and …」).
   * 그래서 판정은 서버 한 곳에서만 하고 프런트는 **결과를 받아 쓴다**.
   *
   * 상태가 아니라 ref인 이유는 `sayBubblesSplitRef`와 같다 — 렌더 직전 문구를 고를 때만
   * 읽고, deps에 넣으면 같은 턴이 두 번 그려진다. 필드가 없으면 `ko`(하위 호환).
   */
  /* dev 검수용 `?_lang=en`이 초기값을 준다 — 서버 응답이 오면 그 값이 이긴다.
     프로덕션에서는 `devLang()`이 항상 null이라 종전과 byte-동일하다. */
  const chatLanguageRef = useRef<string>(devLang() ?? "ko");
  /** 서버가 준 언어를 받아 둔다 — 응답을 푸는 모든 자리에서 부른다. */
  const applyChatLanguage = (v: unknown) => {
    chatLanguageRef.current = typeof v === "string" && v.trim() ? v.trim() : "ko";
  };
  /** 시퀀서가 지금 물고 있는 버블 묶음 — 재시작 판정의 기준(아래 effect가 갱신한다). */
  const prevSayBubblesRef = useRef<string[]>([]);
  /** 버블 묶음과 take 경계를 **함께** 갈아끼운다. 버블만 바꾸는 경로를 만들지 말 것. */
  const applySayBubbles = (bubbles: string[], splitAt = 0) => {
    sayBubblesSplitRef.current = splitAt;
    // [번쩍임 2026-08-29] 카드 게이트는 **버블이 바뀌는 이 커밋에서** 닫는다. 예전처럼
    //   아래 effect(=페인트 뒤)에서 닫으면, 응답이 도착한 커밋이 isLoading=false·새 카드 2장·
    //   choicesReady=true(직전 턴 잔상)를 동시에 갖게 돼 **다음 턴 카드가 1~2프레임 그려졌다
    //   사라진다** — 하단 슬래브 높이가 통째로 튀어 대화가 «번쩍»한다. 판정은 effect와
    //   같은 함수로 한다(bubbleSequenceGate 머리 주석 = 왜 같아야 하는지).
    if (bubbleSequenceRestarts({
      companionOn: isCompanionChatEnabled(),
      next: bubbles,
      playing: prevSayBubblesRef.current,
    })) {
      setChoicesReady(false);
    }
    setSayBubbles(bubbles);
  };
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
  //
  // 🔴 **음성 네임스페이스는 세션 내내 이 값 하나다** (2026-08-28 라이브 결함으로 확정).
  //    종전엔 네 호출부가 `currentStoryId ?? ttsSessionIdRef.current`를 썼는데,
  //    `currentStoryId`는 **세션 도중에 생긴다**(로그인 게이트 도입 후 Q1보다 먼저 생긴다).
  //    그 순간 선굽기가 쓴 `q1pre-…`와 재생이 조회하는 `story_…`가 갈려
  //    **Q1만 캐시 미스 → 콜드 7.3초 → 대기 상한 초과 → 무음**이 됐다
  //    (Q2부터 멀쩡한 이유 = 이름 없는 턴은 전역 `t{n}/`이라 storyId와 무관).
  //    스토리지에 같은 해시가 두 네임스페이스에 각각 합성된 흔적이 남아 그걸로 확정했다.
  //    `sessionStorage`에 있어 로그인 리다이렉트(전체 페이지 로드)도 살아남는다.
  //    ⚠️ 대가 = 이름 든 음성이 스토리 삭제로 회수되지 않는다(ADR-0041 Consequences·BACKLOG).
  const ttsSessionIdRef = useRef(
    (() => {
      try {
        const fromPrefetch = sessionStorage.getItem(TTS_SESSION_ID_KEY);
        if (fromPrefetch) return fromPrefetch;
      } catch { /* 프라이빗 모드 — 아래 폴백 */ }
      return `pre-${crypto.randomUUID()}`;
    })(),
  );

  const sfx = useSfx({ startUnmuted: true });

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
  /* 🔴 [살아 있는 무대] 조각이 «어느 칸»으로 날아가고 «무엇»이 날아가는가.
     null = 지금 경로(보석 5개 트래커). 값이 있으면 보드 칸이 착지 자리다. */
  const [momentSlot, setMomentSlot] = useState<number | null>(null);
  const [momentArt, setMomentArt] = useState<string | null>(null);
  /** 🔴 이번 착지가 «마지막»인가 — 책 탄생이 여기 걸린다. 조각 번호(5)와 다른 값이다. */
  const [momentFinale, setMomentFinale] = useState(false);
  const [piecesFilled, setPiecesFilled] = useState(0);
  // 이어하기(resume) 복원 시 트래커 초기 채움 — 질문 Q까지 답한 짝수(장면완성) 개수 = floor((Q-1)/2), 0~5 클램프.
  //   (Q3→1, Q5→2, Q10→4). 복원 지점(DB·localStorage)에서 setPiecesFilled(piecesForQuestion(q)).

  /** 조각 착지 처리(트래커 채움·수집음, 5번째면 책 탄생). 멱등 — onLanded와 안전망 타이머가 공유하되 한 번만 발화. */
  /* 🔴 `finale` 을 «인자로» 받는다 — `landed >= 5` 로는 못 판단한다(검수 FAIL 2026-09-30 ×2).
     매 질문 모드에서 조각 번호는 Q9·Q10 이 둘 다 5라, 조각 번호로 잠그면 Q9 에서
     책 탄생이 터진다. 「몇 번째 조각인가」와 「이게 마지막인가」는 다른 값이다.
     판정은 `planMoment`(순수·유닛테스트 있음)가 한다. */
  const landPiece = useCallback((landed: number, finale: boolean) => {
    setPiecesFilled((prev) => Math.max(prev, landed));
    setMoment((m) => (m === landed ? null : m));
    if (finale) {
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
    const fin = momentFinale;
    const t = window.setTimeout(() => landPiece(landed, fin), MOMENT_DURATION_MS + 500);
    return () => window.clearTimeout(t);
  }, [moment, momentFinale, landPiece]);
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
   * [ADR-0042] 게임이 열려 있나 — finishGame의 1회성 가드(D8). 자동 복귀·피날레 탭·건너뛰기·오류가
   * 겹쳐 두 번 불려도 Q6를 한 번만 배달한다. `setGameSlot(slot)` 직전에 true.
   */
  const gameOpenRef = useRef(false);
  /** [ADR-0042] 이번 제안에서 이미 골랐나(게임하기/건너뛰기) — 버튼 잠금 + 더블탭 방어. 새 제안이 뜨면 false. */
  const [gameOfferDecided, setGameOfferDecided] = useState(false);
  /** 위 상태의 **동기** 거울 — 두 버튼이 같은 프레임에 눌려도(멀티터치) 상태 커밋 전에 두 핸들러가 모두 통과하지 못하게(reviewer 경고 2026-08-28). */
  const gameOfferDecidedRef = useRef(false);

  const questionAudio = useQuestionAudio({
    storyId: ttsSessionIdRef.current,
    enabled: readAloud,
    // [보안 8단계 P0-4] 이름 든 문장을 전역 TTS 캐시에서 분리하기 위한 판정용.
    childName: customCharacter?.authorName ?? undefined,
  });

  // [버그②] 마무리 멘트 낭독 완료 전 제목 팝업 방지 — 낭독·요약 이중 게이트.
  // companion: 마무리 멘트를 버블 경로로 승격 → 시퀀서 onAllDone이 낭독 완료를 알린다.
  // OFF: 낭독은 questionAudio 폴백이라 시퀀서 신호가 없음 → 낭독 게이트를 미리 열어 기존
  //   (요약 완료 즉시 팝업) 동작을 그대로 보존.
  // 🔴 [2026-10-07] `finaleNarrationDoneRef`·8초 백스톱을 **걷었다** — 팝업이 마무리 낭독을
  //    기다리지 않는다(근거 = `finaleTitleGate.ts` 머리 주석: 최대 19초였고 그 소리는 늘 무음이었다).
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
        summaryDone: finaleSummaryDoneRef.current,
      })
    ) {
      finalePendingRef.current = false;
      setShowTitleSelection(true);
    }
  };
  // D7: 버블 시퀀서 — companion ON + sayBubbles 있을 때만 활성화
  const bubbleSequencer = useBubbleSequencer({
    storyId: ttsSessionIdRef.current,
    enabled: readAloud,
    // [보안 8단계 P0-4] 이름 든 문장을 전역 TTS 캐시에서 분리하기 위한 판정용.
    childName: customCharacter?.authorName ?? undefined,
    onAllDone: () => {
      setChoicesReady(true);
      // 🔴 [2026-10-07] 낭독 완료는 더 이상 팝업을 열지 않는다 — 요약만 기다린다.
      //    여기서 한 번 더 부르는 것은 **요약이 낭독보다 늦게 끝난 경우**의 보험이다
      //    (요약 쪽 완료에서도 같은 함수를 부른다 — 멱등).
      if (finalePendingRef.current) maybeOpenTitleDialog();
    },
    onReveal: (count) => {
      // 도착음(팔레트 ④)은 2026-08-03 폐지 — 답이 왔다는 사실은 버블 등장과 낭독이 이미 알린다.
      setRevealedBubbleCount(count);
    },
  });

  // D7: sayBubbles가 새로 바뀌면 시퀀서 시작 (companion ON이고 버블 있을 때)
  useEffect(() => {
    // 재시작 판정은 applySayBubbles와 **같은 함수**로 한다 — 카드 게이트를 닫는 쪽(applySayBubbles)과
    //   여는 쪽(시퀀서 onAllDone)의 조건이 갈리면 게이트가 닫힌 채 굳는다.
    if (!bubbleSequenceRestarts({
      companionOn: isCompanionChatEnabled(),
      next: sayBubbles,
      playing: prevSayBubblesRef.current,
    })) {
      return;
    }
    prevSayBubblesRef.current = sayBubbles;
    // 새 버블 도착 → reveal 초기화 (choices 숨김은 applySayBubbles가 이미 같은 커밋에서 했다)
    setRevealedBubbleCount(0);
    // 기존 질문 TTS 중단 (버블 TTS가 대체)
    questionAudio.stop();
    // [ADR-0037] 다음 질문이 이미 왔다 = 게이트는 할 일을 마쳤다. 남은 타이머를 걷지 않으면
    //   뒤늦게 터져 질문을 한 번 더 배달한다.
    clearRevealAdvance();
    bubbleSequencer.playBubbles(sayBubbles, sayBubblesSplitRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sayBubbles]);

  /**
   * [ADR-0037] 진행 게이트 언마운트 정리 — 남겨두면 화면을 떠난 뒤 타이머가 터져
   * `flushHeldQuestion`이 돈다(유령 질문 + 유령 fetch).
   */
  useEffect(() => clearRevealAdvance, []);


  const lastSpokenRef = useRef<string>("");
  useEffect(() => {
    // 순수 게이트가 발화 판정을 담당(ttsFallbackGate). 핵심 불변식: 버블 시퀀서가 낭독한
    // (sayBubbles 보유) 메시지는 폴백이 재발화하지 않는다 — 티저 삽입으로 sayBubbles가
    // 비워져 가드가 해제돼도 이전 질문이 다시 낭독되지 않도록.
    // 후보 선택은 lastSpeechCandidate — 리빌 편지(block: character-reveal)에서 순회를 멈추고,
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
  /**
   * 🔴 [Fix round 3 — 2026-08-31] `const freeQuestionLimit = FREE_QUESTION_LIMIT;`를 지웠다.
   *
   * 읽는 곳이 **0곳**이었다(대입만 있고 소비 0 — Model C 전환 때 게이트가 미리보기로
   * 옮겨가며 남은 잔해다). 그런데 이 브랜치가 «무료 구간»이라는 개념을 되살리면서,
   * 화면에 «무료 질문 한도 = 5»가 살아 있는 것처럼 보이는 상태가 됐다 —
   * 실제 경계는 서버 상수 `CHAT_PAYWALL_FIRST_PAID_Q`(첫 유료 질문) 하나다.
   * 죽은 5와 살아 있는 4가 같은 화면에 있으면 다음 사람이 어느 쪽을 고칠지 알 수 없다.
   *
   * **상수 자체는 안 지웠다** — `storyConstants.ts`에 자기 정합성 가드(sprout 문항 수보다
   * 작아야 한다)와 함께 남아 있고, 그 파일에 은퇴 표시를 적었다. 여기서 지운 것은
   * «이 화면이 그 값을 쓴다»는 **거짓 신호**뿐이다.
   */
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
   * [ADR-0042] 슬롯이 있는 턴이 시작되면(= 이 턴에 답하면 게임 제안이 뜬다) 청크·배경을 미리 받는다.
   * 아이리스(450ms)엔 로딩을 가릴 구간이 없다 — 슬롯은 탭 **전에** 이미 알 수 있으므로(`gameSlotFor`)
   * 여기서 준비가 끝난다. 아이가 한마디를 듣고 버튼을 누르는 시간이 그 여유를 더 준다.
   */
  /**
   * [2026-10-11 «게임 고장으로 건너뜀» 대응] 이 이야기에서 뜰 게임 코드를 **챗을 여는 순간 전부** 받아 둔다.
   * 그 턴에만 받으면, 챗 도중(수 분 사이) 새 버전을 배포했을 때 옛 게임 파일이 서버에서 사라져 404 → 게임이 통째로 건너뛰어졌다
   * (`game_error_skipped`). 한 번 받은 모듈은 브라우저가 기억하므로 뒤의 배포와 무관하다. 게임 파일은 작다.
   */
  useEffect(() => {
    if (!isSproutLevel || !isCompanionChatEnabled() || !storyTheme) return;
    for (let q = 1; q <= 10; q++) {
      const s = gameSlotFor(storyTheme, variationSeed, q);
      if (s) prefetchGame(s.game);
    }
  }, [isSproutLevel, storyTheme, variationSeed]);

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
    //   (`ensureHelperPortraitStarted`). helpee는 **무료 구간 본문**에 실제로 나오므로 유지한다
    //   — 표지는 ADR-0045로 본문 1쪽 그림이 됐지만, 그 1쪽을 포함한 무료 페이지가 여전히
    //   조연을 그린다(소비처 = PreviewStory `takePrefetchedPortrait("helpee", …)`).
    // helpee — ⚠️ PreviewStory는 traitByWorld를 주인공 세계관으로 해석하고 **world 컨텍스트를
    //   넘기지 않는다**. 여기서 다르게 부르면 다른 초상이 나와 재사용이 무의미해진다.
    if (c.helpee?.name) {
      const w: "human" | "animal" = world === "human" ? "human" : "animal";
      const helpeeTrait = (c.helpee as { traitByWorld?: Record<string, string> }).traitByWorld?.[w]
        ?? c.helpee.trait ?? "";
      const inputs: PortraitInputs = { name: c.helpee.name, trait: helpeeTrait, artStyle };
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
    /**
     * [Q1 무음] 서버가 정한 **음성 take 경계** — 이름 든 앞머리 버블 수(없으면 undefined).
     * 클라가 세지 않는다: 씨더가 구워 둔 꼬리를 다른 경계로 조회하면 캐시가 통째로 빗나간다.
     */
    inlineTurnSplit?: number,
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
      // 🔴 **결정성 계약**: 아래 `storyId`는 `useBubbleSequencer`에 넘기는 것과 **글자 그대로
      //    같아야** 한다. 다르면 선굽기가 데운 키를 재생이 조회하지 못해 워밍이 통째로 무효가
      //    되고 **같은 턴을 두 번 합성**한다(지갑은 이미지와 공유).
      //    (q1VoicePrefetch가 같은 이유로 같은 경고를 달고 있다 — 2026-07-11 실사고.)
      //    ⚠️ 종전엔 `childName`도 이 계약에 묶여 있었는데 **2026-10-07에 인자째 빠졌다** —
      //    챗 턴에는 이름이 안 들어가므로 서버가 알 필요가 없다(turnAudioCache 주석).
      void prewarmTurnAudio(
        ttsSessionIdRef.current,
        inlinePrewarmTurns,
      ).catch(() => { /* 선굽기 실패는 무해 — 본 흐름이 스스로 합성한다 */ });
    }
    if (Array.isArray(inlineSayBubbles) && inlineSayBubbles.length > 0) {
      applySayBubbles(inlineSayBubbles, inlineTurnSplit ?? 0);
      // reveal/choicesReady 리셋은 useEffect(sayBubbles)에서 담당
    } else {
      applySayBubbles([]);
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

  /**
   * [ADR-0045] 주인공 초상 URL을 **보장**해서 돌려준다 — 리빌 편지가 열 대상.
   *
   * 세 갈래를 하나로 모은다: ①이미 있으면(이어하기·복원) 그대로 ②챗 진입 시 착수된 백그라운드
   * 생성이 돌고 있으면 그걸 기다린다 ③둘 다 없으면(실패했거나 built-in 프리셋) 그 자리서 생성.
   * ③까지 실패하면 던진다 — 호출부가 편지를 조용히 거두고 이야기를 잇는다(`abandonRevealCard`).
   *
   * 옛 `ensurePortraitReady`(void 반환)를 대체한다. URL을 돌려주는 이유는 소비처가 바뀌었기
   * 때문이다 — 예전엔 "미리보기 생성 전에 초상이 있기만 하면" 됐지만, 이제 초상 자체가 화면에 뜬다.
   */
  const ensurePortraitUrl = React.useCallback(async (): Promise<string> => {
    const existing = (visualAnchorBibleRef.current as { visualAnchor?: { selectedImageUrl?: string } } | null)
      ?.visualAnchor?.selectedImageUrl;
    if (existing && existing.trim().length > 0) return existing.trim();
    if (portraitPromiseRef.current) {
      try { return await portraitPromiseRef.current; }
      catch { /* 백그라운드 실패 → 아래 폴백 */ }
    }
    if (!customCharacter) throw new Error("초상을 만들 캐릭터가 없어요");
    // 폴백: 지금 생성(편지의 '그리는 중' 빛이 대기 표시).
    // 배정 전(null)이면 종전과 같은 기본 슬롯 0 — 이 경로는 화풍 통계에 기록하지 않는다.
    const styleIdx = portraitStyleIdxRef.current ?? 0;
    // [ADR-0053] 백그라운드와 같은 규율 — 초안이면 dataURL로 성공한다.
    const r = await generatePortrait(customCharacter, portraitUuidRef.current, styleIdx, {
      allowDraft: draftModeRef.current === "draft",
    });
    const shown = isPendingPortrait(r) ? r.dataUrl : r.url;
    patchPortraitUrl(shown, r.appearance);
    if (isPendingPortrait(r)) {
      // 백그라운드 경로와 **같은 규율** — id가 없으면 ref에 들고 있다가 생기는 순간 쓴다
      // (`localStoryId`가 비면 H15 가드에 조용히 막힌다).
      pendingDraftPortraitRef.current = {
        dataUrl: r.dataUrl,
        characterUuid: portraitUuidRef.current,
        styleIdx,
        appearance: r.appearance,
        savedAt: Date.now(),
      };
      const idNow = currentStoryIdRef.current;
      if (idNow) void saveDraftPortrait({ localStoryId: idNow, ...pendingDraftPortraitRef.current });
    }
    return shown;
  }, [customCharacter, patchPortraitUrl]);

  /** 보류된 다음 질문(편지 뒤 Q5 · 게임 뒤 Q6 — ADR-0042) 해제 — 결과 반환. 실패 복구는 호출부
   * (`deliverHeldQuestion` — 조용한 1회 재시도 → 재시도 버튼) 소관이다(ADR-0037).
   *
   * 🔴 `error`를 함께 돌려주는 이유: 호출부가 **재시도로 풀릴 실패인지** 판정해야 한다
   *    (`shouldAutoRetryFirstQuestion`). boolean만 주면 혼잡(429)에도 자동 재시도가 돌아
   *    부하를 더한다 — 이 리포가 T5에서 이미 금지한 것이다(errorInWorld.ts).
   * `busy`는 실패가 아니라 **이미 다른 호출이 처리 중**이라는 뜻이다. 이걸 실패로 세면
   *    더블탭에서 선행 호출이 성공하는 동안 재시도 안내가 떠 버린다.
   *
   * ctx 소스 2단: ① ref(세션 내 캐시) ② answers 상태 재구성 — 이어하기/새로고침 재진입 시
   * ref가 소실돼 진행이 무반응이 되는 고아 상태 방지 (2026-07-11 리뷰 지적). */
  const flushHeldQuestion = React.useCallback(async (): Promise<FlushResult> => {
    if (flushingPendingQuestionRef.current) return { ok: false, busy: true }; // 더블탭 이중 fetch 가드
    // 보류 번호: ref(세션 내) → 메시지 배열(새로고침 뒤). 둘 다 없으면 보류된 것이 없다.
    const nextQuestion =
      heldQuestionRef.current?.question ?? heldQuestionNumber(messages);
    if (nextQuestion === null) return { ok: true };
    const nextAlreadyDelivered = messages.some((m) => m.id === `ai-q-${nextQuestion}`);
    const ctx =
      heldQuestionRef.current?.ctx ??
      (!nextAlreadyDelivered && answers.length >= nextQuestion - 1
        ? answers.slice(0, nextQuestion - 1)
        : null);
    if (!ctx) return { ok: nextAlreadyDelivered }; // 이미 배달됐으면 "성공" — 진행 상태만 정리
    const held = { question: nextQuestion, ctx };
    heldQuestionRef.current = null;
    if (!character) {
      heldQuestionRef.current = held;
      // 정체 불명으로 남긴다 = 자동 재시도 금지(fail-closed) — 캐릭터가 없는 건 2초로 안 풀린다.
      return { ok: false };
    }

    flushingPendingQuestionRef.current = true;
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
            language: storyLanguage || "ko",
            variationSeed,
            ...(dbStoryIdRef.current ? { storyId: dbStoryIdRef.current } : {}),
          }),
        },
        45_000,
      );
      const tFirstByte = performance.now();
      console.info(`[FE story-questions Q${nextQuestion}] TTFB=${(tFirstByte - tStart).toFixed(0)}ms`);

      if (!response.ok) {
        if (await isChatPaywallResponse(response)) {
          // 🔴 폴백·재시도 금지 — 여기서 recoverTurnInWorld()나 폴백 카드로 빠지면
          //    아이가 결제 없이 진행하거나 무한 재시도에 갇힌다. `ok: true`로 돌려주는 이유:
          //    이 결과는 `deliverHeldQuestion`(1544 부근)도 소비하는데, `ok: false`면 그쪽이
          //    "다시 시도" 버블을 **추가로** 띄운다 — 결제 모달 뒤에 재시도 버튼이 깔리는
          //    이중 UI가 된다. 여기서 이미 화면을 다 보여줬으니 그쪽엔 "처리 끝"으로 보고한다.
          //    heldQuestionRef도 세우지 않는다 — 세우면 이 질문이 다음 flush 시도 때
          //    조용히 다시 403을 받는다(메시지 배열에서 재도출 가능하므로 안전하게 버릴 수 있다).
          // [Task 8] 막힌 턴을 담아 둔다 — 결제가 끝나면 `flushHeldQuestion`이 이 번호로
          //   같은 요청을 다시 쏜다(재개 경로 신설 금지). 이 자리는 메시지 배열에서
          //   되도출되지 않는다 — `heldQuestionNumber`는 블록 메시지에서만 번호를 준다.
          await openPaywallOrSpendCredit(held);
          return { ok: true };
        }
        heldQuestionRef.current = held;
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
      applyChatLanguage((data as { chatLanguage?: unknown }).chatLanguage);
      prefetchBranchHints(displayText, ctx, data.hints, data.hintType, Array.isArray(data.sayBubbles) ? data.sayBubbles : undefined, Array.isArray(data.prewarmTurns) ? data.prewarmTurns : undefined, typeof data.turnSplit === "number" ? data.turnSplit : undefined);
      // Sprint 3.3 진단 — full latency (TTFB + parse)
      console.info(`[FE story-questions Q${nextQuestion}] TOTAL=${(performance.now() - tStart).toFixed(0)}ms`);
      return { ok: true };
    } catch (error) {
      heldQuestionRef.current = held;
      console.error("flushHeldQuestion:", error);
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
   * [ADR-0045] 초상을 끝내 못 만든 경우 — **조용히** 편지를 거두고 다음 질문으로.
   *
   * 아이에게 에러를 읽히는 것이 이 자리에서 가장 나쁜 결과다(초상이 없으면 없는 대로 이야기는
   * 계속돼야 한다). 아바타는 이미 그 얼굴이거나 폴백이므로 잃는 정보도 없다.
   */
  const abandonRevealCard = (messageId: string) => {
    trackFunnel("reveal_failed"); // 편지를 끝내 못 받은 아이 — offered 대비 비율이 이 경로의 실패율
    // 카드가 사라지는데 문구 낭독("작가님의 동화 주인공을 만나봐!")만 남으면 유령 목소리다 —
    //   명시적으로 끊는다. 다음 질문 버블이 곧 src를 갈아치우긴 하지만 그 도착에 기대지 않는다.
    questionAudio.stop();
    setHasShownCharacterReveal(true);
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
    void flushHeldQuestion();
  };

  /** 주인공을 카드에 확정 표시 (성공 경로 공통). */
  const finishRevealCard = (messageId: string, portraitUrl: string) => {
    // 분자 — offered 대비 비율이 곧 "편지가 도착한 아이 중 얼굴까지 본 비율".
    trackFunnel("reveal_opened");
    setHasShownCharacterReveal(true);
    patchMessageById(messageId, {
      revealPhase: "done",
      revealProgress: 100,
      revealProgressLabel: chatShellCopy(chatLanguageRef.current).revealDone,
      portraitUrl,
      // done 카드에서는 초대 문구를 비운다 — 얼굴과 이름만 남는다
      //   (CharacterRevealParcel이 text 비면 초대 <p>를 렌더하지 않음).
      text: "",
    });
    // [감사 P0-1] 첫 "내 주인공" 공개 — 아이가 만든 것의 첫 등장인데 무음·무모션이면
    // 감정 볼륨이 보상 위계 최하위(카드 탭)보다 낮아진다. 조각이 트래커에 박히는 순간과 같은
    // '반짝'을 준다 — 에셋 추가 0(기존 fragment-embed 재사용). 실패는 무음 통과(fail-open).
    sfx.play("fragment-embed");
    // 상한에 걸린 stall(ended 유실)의 꼬리만 여기서 자른다 — 다음 질문 버블과 두 목소리 금지.
    //   정상 경로에서는 `waitForIdle`이 이미 기다렸으므로 이 stop()은 무음에 닿는다.
    questionAudio.stop();
    // [ADR-0037] 얼굴을 보는 시간이 끝나면 다음 질문이 온다 — 버튼은 여기서 사라졌다.
    armRevealAdvance();
  };

  /**
   * [ADR-0037 → ADR-0045] 주인공이 열린 뒤 다음 질문까지 — "계속 이야기하기" 버튼을 대신하는 게이트.
   *
   * 2026-07-11에 자동 진행을 지운 이유는 **감상 시간이 0초**였기 때문이지 자동 진행 자체가
   * 아니었다. 그래서 "즉시"가 아니라 **아이가 본 뒤**에 연다. 리빌에는 읽어줄 산문이 없으므로
   * 신호는 보는 시간 하나다(사유·이력 = `revealAdvance.ts`).
   */
  const armRevealAdvance = () => {
    clearRevealAdvance(); // 복원 재무장 등으로 두 벌이 겹치지 않게(타이머 누수 방지)
    revealAdvanceRef.current = startRevealAdvance({
      lookMs: REVEAL_LOOK_MS,
      setTimer: (fn, ms) => window.setTimeout(fn, ms),
      clearTimer: (id) => window.clearTimeout(id),
      onAdvance: () => {
        revealAdvanceRef.current = null;
        void deliverHeldQuestion();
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
  const deliverHeldQuestion = async (attempt = 0): Promise<void> => {
    const result = await flushHeldQuestion();
    if (result.ok || result.busy) return;
    // attempt는 `shouldAutoRetryFirstQuestion`의 계약(0회차만 자동)에 맞춘 0-base다.
    if (shouldAutoRetryFirstQuestion(result.error, attempt)) {
      revealAdvanceRetryTimerRef.current = window.setTimeout(() => {
        void deliverHeldQuestion(attempt + 1);
      }, FIRST_QUESTION_AUTO_RETRY_DELAY_MS);
      return;
    }
    setMessages((prev) => {
      // 버튼을 여러 번 눌러 실패해도 안내가 쌓이지 않게 — 항상 한 장만 남는다.
      const withoutNotice = prev.filter((m) => m.retryAction !== "held-question");
      return [
        ...withoutNotice,
        {
          id: `held-question-retry-${Date.now()}`,
          // 실패 원인은 flush 안에서 토스트로 이미 말했다. 여기 문구는 **아이 채널**이라
          // 원문·상태코드가 새지 않는 고정 문장을 쓴다(errorInWorld 화이트리스트 규율).
          text: toChildSafeMessage(null, undefined, chatLanguageRef.current),
          isAI: true,
          block: "retry-notice" as const,
          retryAction: "held-question" as const,
        },
      ];
    });
  };
  // finishGame(빈 deps로 identity 고정, D8)이 최신 클로저를 부르게 한다 — 매 렌더 갱신.
  deliverHeldQuestionRef.current = deliverHeldQuestion;

  /** 재시도 버튼 — 안내를 걷고 처음부터 다시 배달한다(다시 실패하면 안내가 되돌아온다). */
  const retryHeldQuestion = () => {
    unlockAudioOnGesture(); // 탭 제스처 — 다음 질문 버블 자동재생 보장
    setMessages((prev) => prev.filter((m) => m.retryAction !== "held-question"));
    void deliverHeldQuestion();
  };

  /** 게이트 해제 — 화면을 떠나거나, 다음 턴이 왔거나, 다시 무장할 때. 남은 타이머는 유령 질문이 된다. */
  const clearRevealAdvance = () => {
    revealAdvanceRef.current?.cancel();
    revealAdvanceRef.current = null;
    if (revealAdvanceRetryTimerRef.current !== null) {
      window.clearTimeout(revealAdvanceRetryTimerRef.current);
      revealAdvanceRetryTimerRef.current = null;
    }
  };

  /**
   * [2차 조정 2026-08-05] **대상이 이미 준비된 경우에도 편지가 빛나게 한다.**
   *
   * 증상: 초상이 답변 시간 안에 다 그려지면(가장 흔한 경우) 이 경로로 들어와 진행률을 한 번도
   * 패치하지 않는다 — 편지는 바닥값(`lit` 0.2)으로 어둡게 떠 있다가 그냥 열린다.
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
          revealPhase: "generating",
          revealProgress: letterGlowProgress(now, shownAt),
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
   * 편지를 띄우고 주인공이 올 때까지 지킨다 — 아이의 탭 없이 **카드가 뜨는 즉시** 호출된다(1-C).
   *
   * ⚠️ 오디오 언락을 여기서 하지 않는다. 옛 경로는 봉투 탭이 제스처였지만 이제 탭이 없다 —
   *    대신 **직전 답변**(`handleSendMessage` 첫 줄 `unlockAudioOnGesture()`)이 이미 언락한
   *    뒤라 문구 낭독·다음 질문 버블은 그대로 소리를 낸다. 제스처 콜스택 밖에서 부르면
   *    iOS가 거부하므로 "부르면 손해는 없다"가 아니라 **부르지 않는 것이 맞다**.
   */
  const handleCharacterRevealOpen = async (
    messageId: string,
    attempt = 1,
    progressFloor = 0,
    /** 카드가 화면에 붙은 시각 — 재시도가 순서 대기를 처음부터 다시 세지 않도록 넘겨받는다. */
    cardShownAt?: number,
  ) => {
    if (attempt === 1) drivenRevealCardsRef.current.add(messageId); // 복원 감시가 같은 카드를 또 몰지 않도록

    const promise = ensurePortraitUrl();
    // 프라미스가 거부돼도 여기서 unhandled rejection이 되지 않게 한다 — 아래 race와 try 두 곳이
    //   같은 프라미스를 보는데, race 쪽은 실패를 null로 삼키므로 핸들러가 하나뿐인 셈이 된다.
    promise.catch(() => {});

    // 이미 준비돼 있으면(챗 진입 시 착수된 생성이 답변 시간 안에 끝난 흔한 경우) 곧장 결과로 —
    // 다만 **말 → 편지 → 얼굴의 순서만큼은 보장한다**(LETTER_SEQUENCE_MS). 얼굴이 0초 만에
    // 튀어나오면 아이는 편지를 본 적이 없고, 이 자리의 사건성이 사라진다.
    // (resolved 프라미스의 .then은 마이크로태스크라 setTimeout(0) 매크로태스크보다 먼저 실행된다.)
    const shownAt = cardShownAt ?? Date.now();
    const ready = await Promise.race([
      promise.then((r) => r, () => null),
      new Promise<undefined>((res) => setTimeout(() => res(undefined), 0)),
    ]);
    if (ready) {
      await glowToFull(messageId, shownAt);
      // 공개는 낭독 끝을 기다린다 — 문구("작가님의 동화 주인공을 만나봐!")가 문장 중간에 잘리지
      //   않게. 낭독이 없으면(읽어주기 OFF·TTS 실패·잠금) 즉시 통과하고, stall은 상한이 자른다.
      //   최후 방어는 finishRevealCard의 stop()이다.
      await questionAudio.waitForIdle(REVEAL_NARRATION_EXTRA_CAP_MS);
      finishRevealCard(messageId, ready);
      return;
    }

    // 진행 중 — 초상 생성은 스트리밍 신호가 없으므로 실단계 체크포인트가 하나도 없다.
    //   그래서 크롤은 "착수 전" 구간의 천장(`previewSegmentCeil(0)` = 40)까지만 올라가고
    //   거기서 멈춘다 — **다음 실단계를 앞질러 주장하지 않는다**는 계약(previewProgress.ts)을
    //   그대로 지킨다. 나머지 빛은 완료 순간 `finishRevealCard`가 100으로 채운다.
    //   ⚠️ 재시도는 되감지 않는다 — 아이 눈에 편지가 다시 어두워지면 "처음부터"로 읽힌다.
    let crawl = Math.max(progressFloor, initialPreviewProgress(0));
    patchMessageById(messageId, {
      revealPhase: "generating",
      revealProgress: Math.round(crawl),
      revealProgressLabel: revealWaitLabel(chatLanguageRef.current),
    });
    const progressIv = window.setInterval(() => {
      crawl = nextPreviewProgress(crawl, 0);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId && m.revealPhase === "generating"
            ? { ...m, revealProgress: Math.round(crawl), revealProgressLabel: revealWaitLabel(chatLanguageRef.current) }
            : m,
        ),
      );
    }, 450);

    try {
      const url = await promise;
      await waitForLetterArrival(shownAt);
      await questionAudio.waitForIdle(REVEAL_NARRATION_EXTRA_CAP_MS); // 공개는 낭독 끝을 기다린다(빠른 경로와 같은 이유)
      finishRevealCard(messageId, url);
    } catch (e) {
      console.warn(`[reveal] 초상 준비 실패(${attempt}회차):`, e);
      // 실패한 프라미스는 비워, 재시도가 새로 생성되게 한다.
      portraitPromiseRef.current = null;
      window.clearInterval(progressIv);
      // [1-C] 자동 재시도 1회 — 편지는 이미 화면에 떠 있으므로 아이 눈에는 계속 기다리는 것뿐이다.
      //   진행률은 되감지 않는다(단조 증가 계약) — 새 크롤이 현재 값에서 이어 붙는다.
      if (attempt === 1) {
        // 편지는 이미 그만큼 화면에 있었다 — `shownAt`을 넘겨 순서 대기를 다시 세지 않는다
        // (안 넘기면 재시도 성공 후 2초를 더 기다려 편지가 멈춘 것처럼 보인다).
        await handleCharacterRevealOpen(messageId, 2, crawl, shownAt);
        return;
      }
      abandonRevealCard(messageId);
    } finally {
      window.clearInterval(progressIv);
    }
  };

  /** 개발용: 채팅에 리빌 편지 삽입 후 동일 경로 */
  const openDevCharacterReveal = () => {
    const id = `character-reveal-dev-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id,
        text: characterRevealText(chatLanguageRef.current),
        isAI: true,
        block: "character-reveal",
        revealPhase: "generating",
      },
    ]);
    // 라이브와 같은 문법 — 검수 화면에서도 편지가 스스로 도착하고 스스로 열린다.
    void handleCharacterRevealOpen(id);
  };

  /**
   * [1-C 복원 방어] 아직 안 열린 편지 카드를 **다시 몬다**.
   *
   * 새로고침·책장 이어하기로 돌아오면 저장분에 미완성 편지(`generating`)가 그대로 남는다.
   * 그 카드를 굴리던 프라미스는 그 탭과 함께 죽었으므로 아무도 다시 시작하지 않는다 —
   * 탭할 것이 없는 카드라 되살리지 않으면 **막다른 카드**가 된다.
   *
   * 재료는 답변이 아니라 **초상**이다(ADR-0045) — `ensurePortraitUrl`이 복원본의 시각앵커에서
   * 꺼내거나, 없으면 그 자리서 다시 굽는다. 즉 옛 티저와 달리 "재료 부족으로 못 되살림"이 없다.
   */
  useEffect(() => {
    // dev 팝업(`?_popup=reveal-*`)은 **정지 화면을 보라고** 심은 시드다 — 되살리면 그 자리에서
    // 경로가 돌아 검수 대상이 사라진다(성공 시 done, 실패 시 카드 제거).
    if (devPopupKey) return;
    const stale = messages.find(
      (msg) =>
        msg.block === "character-reveal" &&
        msg.revealPhase !== "done" &&
        !!msg.id &&
        !drivenRevealCardsRef.current.has(msg.id),
    );
    if (!stale?.id) return;
    void handleCharacterRevealOpen(stale.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 핸들러는 매 렌더 새 클로저라 넣으면 매 렌더 재실행된다(가드는 drivenRevealCardsRef)
  }, [messages, devPopupKey]);

  /**
   * [ADR-0037 복원 방어] **이미 열렸지만 아직 소비되지 않은** 편지 카드를 다시 몬다.
   *
   * 위 감시가 막는 것은 `generating`으로 멈춘 카드다. 버튼이 있던 시절엔 `done` 카드가 복원돼도
   * 탭이 탈출구였다 — 그 버튼을 없앤 지금, **얼굴까지 다 나온 카드**가 새 막다른 지점이다
   * (아이가 초상을 보다가 새로고침하면 정확히 이 상태가 저장된다). 진행 게이트는 메모리에만
   * 있었으므로 탭과 함께 죽는다.
   *
   * "소비됨"의 판정은 저장 필드가 아니라 **메시지 배열**이 진실이다(`hasUnconsumedCharacterReveal`):
   * 편지 뒤에 block 없는 AI 질문이 있으면 이미 배달된 것이다. 플래그를 따로 저장하면 자동저장이
   * 그 순간에 안 돌았을 때 조용히 어긋난다.
   */
  useEffect(() => {
    if (devPopupKey) return;
    const opened = messages.find(
      (msg) =>
        msg.block === "character-reveal" &&
        msg.revealPhase === "done" &&
        !!msg.id &&
        !drivenRevealCardsRef.current.has(msg.id), // 이 세션이 몬 카드 = 게이트가 이미 살아 있다
    );
    if (!opened?.id) return;
    if (!hasUnconsumedCharacterReveal(messages)) return; // 다음 질문이 이미 있다 = 소비됨
    drivenRevealCardsRef.current.add(opened.id); // 매 렌더 재무장 방지
    armRevealAdvance();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 핸들러는 매 렌더 새 클로저(가드는 drivenRevealCardsRef)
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
        text: toChildSafeMessage(err, undefined, chatLanguageRef.current),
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
            language: storyLanguage || "ko",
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
      applyChatLanguage((data as { chatLanguage?: unknown }).chatLanguage);
      prefetchBranchHints(displayText, [], data.hints, data.hintType, Array.isArray(data.sayBubbles) ? data.sayBubbles : undefined, Array.isArray(data.prewarmTurns) ? data.prewarmTurns : undefined, typeof data.turnSplit === "number" ? data.turnSplit : undefined);
    } catch (error) {
      console.error("Error generating first question:", error);
      showFirstQuestionFailure(error);
    } finally {
      // [T5] 자동 재시도를 걸어둔 경우엔 로딩을 끄지 않는다 — 끄면 아이가 빈 화면을 보고,
      // 2초 뒤 질문이 튀어나오는 깜빡임이 된다. "아무 일도 없었던 것처럼"이 이 경로의 계약이다.
      if (!autoRetryScheduled) setIsLoading(false);
    }
  };

  // [T5] 타이머·버튼이 최신 클로저를 부르도록 매 렌더 갱신 (finishGame ↔ deliverHeldQuestionRef와 같은 패턴)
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
    /* 🔴 **언어를 가장 먼저 되살린다**(검수 지적 2026-09-02).
       이 경로는 완주한 이야기에도 쓰이는데(아래 `answers.length >= totalQuestions` 분기가
       제목 팝업을 연다), 그때는 서버 왕복이 없어 언어를 받을 자리가 **아예 없다**.
       빠뜨리면 영어로 10문항을 끝낸 아이가 새로고침 한 번에 한국어 팝업을 본다.
       ⚠️ `resume.storyLanguage`(아이가 고른 값)를 쓰면 안 된다 — 플래그 OFF일 때
          버블은 한국어인데 틀만 영어가 된다. 저장된 **서버 판정값**만 쓴다. */
    applyChatLanguage(resume.chatLanguage);
    if (resume.messages?.length) setMessages(resume.messages);
    // [2026-08-31 검수] 편지가 이미 배달된 이야기면 그 사실을 복원한다 — 이 플래그는
    //   «아이가 이미 만난 얼굴인가»이고, 마스코트 리액션이 그 판정으로 열린다.
    //   복원이 이걸 빠뜨리면 새로고침 한 번에 Q3·Q5·Q7·Q9 리액션이 세션 내내 죽는다(무증상).
    if (hasDeliveredCharacterReveal(resume.messages)) setHasShownCharacterReveal(true);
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
        /**
         * 🔴 **결제가 확정되면 벽을 닫는다** (검수 FAIL 반영 2026-10-06).
         *
         * 이 재조회의 목적이 원래 「탭 닫아 sessionStorage 소실돼도 결제완료면 게이트
         * 재노출 방지」인데, 종전엔 `hasPaid` 만 세우고 **벽의 열림 상태는 안 만졌다.**
         * 렌더가 `{chatPaywallOpen && <ChatPaywall/>}` 로 `hasPaid` 와 **독립**이라,
         * 로그인 복귀가 벽을 연 뒤 이 조회가 「이미 결제됨」을 확정해도 벽이 그대로 서 있었다.
         * 세션 1차 방어(`paidInThisSession`)가 못 잡는 경로 — **다른 기기·탭에서 결제** — 가
         * 여기서 닫힌다.
         */
        setChatPaywallOpen(false);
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
      ? resolveReplayPlan(resume.messages, resume.answers, totalQuestions)
      : null;
    if (replay) {
      void replayPendingTurn(resume, replay);
      return;
    }
    // [ADR-0042] 제안 상태로 복원되면 버튼은 낭독 없이 즉시(choicesReady 초기값 true). 잠금만 풀어 둔다.
    if (hasUnconsumedOffer(resume.messages, "game-offer")) {
      gameOfferDecidedRef.current = false;
      setGameOfferDecided(false);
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
            language: resume.storyLanguage || storyLanguage || "ko",
            variationSeed:
              typeof resume.variationSeed === "number"
                ? ((resume.variationSeed % 4) + 4) % 4
                : undefined,
            ...(dbStoryIdRef.current ? { storyId: dbStoryIdRef.current } : {}),
          }),
        },
        45_000,
      );
      if (!response.ok) {
        if (await isChatPaywallResponse(response)) {
          // 🔴 폴백·재시도 금지 — 여기서 `throw`로 떨어지면 아래 catch가 `restoreSavedCards(resume)`로
          //    스냅샷 강등(=폴백 카드 경로)한다. 결제 게이트 응답에 그 강등을 태우면 새로고침으로
          //    Q7까지 직행하며 결제 없이 진행할 수 있다 — 이 분기가 막는 바로 그 우회로다.
          // [Task 8] 막힌 턴을 담아 둔다 — 결제가 끝나면 `flushHeldQuestion`이 이 번호로
          //   같은 요청을 다시 쏜다(재개 경로 신설 금지). 이 자리는 메시지 배열에서
          //   되도출되지 않는다 — `heldQuestionNumber`는 블록 메시지에서만 번호를 준다.
          await openPaywallOrSpendCredit({ question: plan.questionNumber, ctx: qa });
          return;
        }
        throw new Error(`story-questions ${response.status}`);
      }
      const data = await response.json();
      const displayText = stripChoiceLines((data.question || "").trim());
      if (!displayText) throw new Error("empty question");

      setMessages((prev) => [
        ...dropReplayedQuestion(prev, plan.dropIndex),
        buildAiQuestionMessage(`ai-q-${plan.questionNumber}`, displayText, data.sayBubbles),
      ]);
      setCurrentQuestion(plan.questionNumber);
      setPiecesFilled(piecesForQuestion(plan.questionNumber));
      // [영어 챗 P5] 복원 경로도 같은 자리에서 받는다 — 빠뜨리면 새로고침 뒤 한 턴 동안
      //   프런트 문구만 한국어로 돌아간다(서버 버블은 영어인데).
      applyChatLanguage((data as { chatLanguage?: unknown }).chatLanguage);
      prefetchBranchHints(
        displayText,
        qa,
        data.hints,
        data.hintType,
        Array.isArray(data.sayBubbles) ? data.sayBubbles : undefined,
        Array.isArray(data.prewarmTurns) ? data.prewarmTurns : undefined,
        typeof data.turnSplit === "number" ? data.turnSplit : undefined,
      );
      if (plan.questionNumber >= PORTRAIT_PREFETCH_AFTER_QUESTION) startPortraitPrefetch(data.cast);
      /**
       * 🔴 [ADR-0053 §2.8] **초안에서는 조연 초상을 굽지 않는다.**
       *
       * 이 호출은 `PORTRAIT_PREFETCH_AFTER_QUESTION`(=8) 게이트 **밖**에 있고, 서버는 목표가
       * 정해지는 **Q3**에 이 필드를 싣는다(`story-questions` "왜 Q3에 확정 가능한가"). 즉
       * 무료 구간에서 두 번째 유료 이미지가 구워진다. 그런데 세션이 없으면
       * `generateHelperPortrait`가 **이미지를 다 구운 뒤** `null`을 반환한다
       * (`helperPortrait.ts:87-89` — 돈은 쓰고 결과는 버린다).
       *
       * 더 나쁜 것: 그 null-resolve promise가 캐시되어(`portraitPrefetch.ts:53-61`)
       * `PreviewStory`의 `takePrefetchedPortrait(...) ?? generateHelperPortrait(...)`에서
       * **entry가 존재하므로 `??`가 발동하지 않는다** → 결제 후 표지 조연이 참조 없이
       * 그려질 수 있다(**절대룰 #8**).
       *
       * 결제할 때는 이미 `live`이므로 그때 폴백이 정상 동작한다 — 프리페치는 결제 시점 지연을
       * 숨기려는 장치이고, 초안 사용자는 아직 거기 없다.
       */
      if (draftModeRef.current !== "draft" && data.coverHelpee) startPortraitPrefetch({ helpee: data.coverHelpee });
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
    const willResume = !didResumeRef.current && (!!resume || !!autoResumeStoryRef.current);
    /**
     * 🔴 [오디오 시작 관문 2026-07-31 · **복원 경로까지 확장 2026-09-05**]
     * 언락이 없으면 **아무것도 시작하지 않는다.**
     *
     * 언락은 모듈 변수라 전체 페이지 로드로 소멸한다(`audioUnlock.ts`). 카카오 로그인은
     * 전체 페이지 리다이렉트라 홈 "시작" 탭의 언락(`HomePage.tsx` handleStartStory)이 통째로
     * 사라진 채 여기 도착한다. 그대로 시작하면 iOS가 음성·진입 BGM을 거부하고, 아이가
     * 답하려 탭하는 순간에야 풀려 **"첫 턴만 무음, 다음 턴부터 정상"** 이 된다(CEO 실기기 관측).
     * iOS 정책상 복귀 후엔 제스처 1회 없이 소리를 낼 방법이 없으므로 여기서 받는다.
     *
     * 🔴 **이 검사가 복원 두 갈래보다 뒤에 있었다** — 그래서 복원 경로는 관문을 한 번도 만나지
     *    못하고 return으로 빠져나갔다. ADR-0053이 로그인을 챗 한복판(Q3)으로 옮기면서 그
     *    복원 경로가 흔한 길이 됐고, 「Q1 소리가 날 때도 안 날 때도 있다」의 한 갈래가 이것이다.
     *    순서가 곧 계약이라 판정을 `shouldAskStartGesture` 한 곳으로 뺐다(그 파일 주석).
     *
     * ⚠️ `armUnlockOnFirstGesture`(위)만으로는 부족하다 — 그건 "첫 제스처를 기다리는" 장치인데
     * 버블 음성과 BGM은 **제스처보다 먼저** 나야 한다. 그래서 시작 자체를 관문 뒤로 미룬다.
     * 정상 경로(홈→SPA)는 이미 언락돼 있어 이 분기에 들어오지 않는다 = 추가 마찰 0.
     */
    if (
      shouldAskStartGesture({
        audioUnlocked: isAudioUnlocked(),
        hasTurnToStart: willResume || !didStartFirstQuestionRef.current,
      })
    ) {
      setNeedsStartGesture(true);
      return;
    }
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
    didStartFirstQuestionRef.current = true;
    generateFirstQuestion();
  }, [location.state?.hasPaid, needsStartGesture]);

  // D2: 자유입력 제거 — message는 항상 선택지 value. source는 항상 "hint".

  /**
   * [ADR-0042] 게임 종료 — 피날레 홀드 자동 복귀·피날레 탭·건너뛰기(게임 안)·렌더 오류 전부 여기로.
   * 답은 **카드 탭 때 이미 확정**됐다(아이 버블·answers). 여기서 하는 일은 셸을 닫고 보류된 Q6를 배달하는 것뿐.
   *
   * ⚠️ useCallback 빈 deps로 identity를 고정한다 — 인라인 화살표로 넘기면 GameStage effect가
   *    부모 리렌더마다 재발화하는 되먹임이 생긴다(계약 D8). 최신 클로저는 ref로 부른다
   *    (빈 deps 클로저가 갇히면 stale 상태로 다음 질문을 계산하던 2026-07-19 버그의 재발 방지).
   */
  const finishGame = useCallback(() => {
    if (!gameOpenRef.current) return;
    gameOpenRef.current = false;
    /**
     * 🔴 **「…」를 먼저 세우고 게임을 닫는다** (편집장 ④, 2026-10-07).
     *
     * 편집장: 「게임 끝나고 나면 **이전 버블 게임하기가 있다가 다시 사라졌다가 … 나왔다가**
     * 버블이 나오는데 로딩 시간이 걸린다.」 그 네 장면이 그대로 코드였다 —
     *
     *     ① `setGameSlot(null)`  → 게임이 걷히고 **옛 「게임하기」 제안 버블**이 다시 보인다
     *     ② 그다음 `deliverHeldQuestion()` 이 `setIsLoading(true)` → 「…」
     *     ③ 서버 왕복
     *     ④ 새 버블
     *
     * ①이 보이는 이유는 **순서**다. 질문을 가져오는 일이 게임을 닫은 **뒤**에 시작하므로,
     * 그 사이 한 커밋 동안 아이는 「방금 누른 버튼」을 다시 본다 — 눌러도 되나 싶은 화면이다.
     *
     * 그래서 **같은 커밋에서** 기다림을 먼저 선언한다. React 가 둘을 한 번에 그리므로
     * 게임이 걷히는 그 프레임에 이미 「…」가 서 있고, 옛 제안 버블이 혼자 보이는 창이 없다.
     *
     * ⚠️ `setIsLoading(true)` 는 `flushHeldQuestion` 도 부른다 — **멱등**이라 두 번 불러도
     *    같다. 여기서 먼저 부르는 것은 «그 프레임»을 위해서지 상태를 바꾸려는 게 아니다.
     * 💡 더 나아가 **게임이 도는 동안 미리 가져오는** 길이 있다(게임은 ~45초다). 다만 그러면
     *    낭독이 게임 소리 위에 겹칠 수 있어 «가져오기»와 «들려주기»를 갈라야 한다 — 별건이다.
     */
    setIsLoading(true);
    setGameSlot(null);
    void deliverHeldQuestionRef.current?.();
  }, []);

  /**
   * [ADR-0042] [게임하기] — 제안 버블 아래 버튼. 슬롯은 제안 메시지의 (question, cardIdx)로 다시 만든다
   * (복원 뒤에도 같은 슬롯·같은 카드 변형). 슬롯이 없어졌으면(테이블 변경) 조용히 이야기로 — 막히지 않는다.
   * 열림 효과음은 없다 — 게임 BGM 첫 마디가 도착의 소리다(ADR-0016 개정 원칙 유지). 지연(armGameMusicDelay)도 없다.
   */
  const handleGameOfferPlay = (offer: { question: number; cardIdx: 0 | 1 | null }) => {
    if (gameOfferDecidedRef.current || gameOfferDecided || gameSlot !== null) return;
    gameOfferDecidedRef.current = true;
    unlockAudioOnGesture();
    setGameOfferDecided(true);
    const slot = gameSlotFor(storyTheme, variationSeed, offer.question);
    if (!slot) {
      void deliverHeldQuestion();
      return;
    }
    gameOpenRef.current = true;
    // [계측] 수락. `game_offered`가 분모, 이것과 `game_declined`가 분자다.
    trackFunnel("game_started");
    setGameSlot(resolveGameSlot(slot, offer.cardIdx));
  };

  /** [ADR-0042] [건너뛰기] — 게임 없이 Q6. `game_skipped`(게임 안에서 나감)와 다른 축으로 센다. */
  const handleGameOfferDecline = () => {
    if (gameOfferDecidedRef.current || gameOfferDecided) return;
    gameOfferDecidedRef.current = true;
    unlockAudioOnGesture();
    setGameOfferDecided(true);
    trackFunnel("game_declined");
    void deliverHeldQuestion();
  };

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
    applySayBubbles([]);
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
          /* `text`와 `sayBubbles`는 **같은 말이어야 한다** — 하나만 언어를 따르면
             화면(text)과 낭독(sayBubbles)이 서로 다른 말을 한다. */
          text: retrySayBubbles(chatLanguageRef.current)[0],
          isAI: true,
          sayBubbles: retrySayBubbles(chatLanguageRef.current),
          block: "retry-notice" as const,
        },
      ]);
      // 시퀀서는 메시지 필드가 아니라 전역 sayBubbles state로 구동 — finale 패턴과 동일 페어링
      // (이거 없으면 버블이 무음·즉시 노출로 떨어져 "조용한 소멸"이 재현됨. 리뷰 지적)
      applySayBubbles(retrySayBubbles(chatLanguageRef.current));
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
          ? companionWrapUpText(storyTheme, wrapChildName, chatLanguageRef.current)
          : character
          ? `${character.name}와 함께한 모험이 따뜻하게 마무리됐어. 이제 우리 이야기를 예쁜 동화책으로 정리해볼게.`
          : "우리의 모험이 따뜻하게 마무리됐어. 이제 이야기를 예쁜 동화책으로 정리해볼게.";

        // [버그②] 제목 팝업을 마무리 멘트 낭독 완료 후로 — 낭독·요약 이중 게이트 활성화.
        const finaleBubbleMode = isCompanionChatEnabled();
        finalePendingRef.current = true;
        finaleSummaryDoneRef.current = false;
        // 🔴 [2026-10-07] 낭독 게이트가 사라졌으므로 ON/OFF 가 같은 경로다 —
        //    두 경우 모두 «요약 완료 즉시 팝업».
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
        if (finaleBubbleMode) applySayBubbles([finalWrapUpText]);
        // 🔴 [2026-10-07] 낭독 8초 백스톱을 **걷었다.** 그 타이머는 「낭독 신호가 안 오면
        //    8초 뒤 팝업을 허락한다」였는데, 이제 팝업이 낭독을 아예 안 기다리므로 지킬 것이
        //    없다. 갇힘 방지는 요약 쪽이 맡는다 — 요약은 성공·실패 양쪽에서 `summaryDone`을
        //    켠다(실패 시 결정론 제목 폴백).
        };
        if (interstitialOpenRef.current) pendingFinaleRef.current = revealFinale;
        else revealFinale();

        // 와이드 화면(인터스티셜)이 완성을 축하하는 경로에선 토스트 생략 — 그 위에 겹쳐 뜨던
        //   "완료" 팝업 제거(2026-07-22). 인터스티셜이 없는 경로는 이 토스트가 유일한 "요약 중"
        //   피드백이라 유지. 조건은 인터스티셜 발생 게이트(isSproutLevel && companion, 아래 onSelect
        //   :2497/:2520)와 정확히 동일해야 한다 — 안 그러면 strong+companion에서 피드백 0건(절대룰 #5).
        if (!(isSproutLevel && isCompanionChatEnabled())) {
          toast({
            title: chatShellCopy(chatLanguageRef.current).allQuestionsDone.replace("{total}", String(totalQuestions)),
            description: chatShellCopy(chatLanguageRef.current).makingSummary,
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

      // [ADR-0045 주인공 리빌] Q1에 답한 직후 — 초상이 **이미 준비돼 있으면** 그 자리에서 편지를
      //   띄운다. 아니면 마감 자리(Q2 답 직후)에서 준비 여부와 무관하게 띄우고, 편지가
      //   '그리는 중' 빛으로 기다린다(결정 3-A). 어느 쪽이든 다음 질문은 보류된다.
      //
      //   ⚠️ 준비 판정은 **ref**를 읽는다(`portraitUrlRef`) — 이 지점은 여러 await 뒤라
      //      state를 읽으면 답을 고르는 사이에 도착한 초상을 못 본다(가장 흔한 타이밍이 그 창이다).
      const answeredForReveal = nextQuestion - 1;
      const revealDue =
        answeredForReveal === CHARACTER_REVEAL_DEADLINE_QUESTION ||
        (answeredForReveal === CHARACTER_REVEAL_AFTER_QUESTION && portraitUrlRef.current !== null);
      if (!hasShownCharacterReveal && revealDue && !hasUnconsumedCharacterReveal(messages)) {
        heldQuestionRef.current = { question: nextQuestion, ctx: previousAnswers };
        const revealId = `character-reveal-${Date.now()}`;
        // [2차 조정 2026-08-05] 답하자마자 문구가 붙으면 아이가 방금 고른 것을 볼 새가 없다.
        //   한 박자 쉰다 — `isLoading`이 아직 true라 그 동안 **타이핑 점**이 남아,
        //   빈 화면이 아니라 "친구가 뭔가 쓰는 중"으로 읽힌다.
        await new Promise((res) => setTimeout(res, TEXT_DELAY_MS));
        setMessages((prev) => [
          ...prev,
          {
            id: revealId,
            text: characterRevealText(chatLanguageRef.current),
            isAI: true,
            block: "character-reveal",
            revealPhase: "generating",
            // 자리가 고정이 아니므로 **보류 번호를 카드가 들고 간다** — 새로고침 뒤
            //   `heldQuestionNumber`가 이걸로 되찾는다(ADR-0045).
            characterReveal: { heldQuestion: nextQuestion },
          },
        ]);
        trackFunnel("reveal_offered"); // 이 사건의 분모 — opened와의 차이가 "얼굴을 못 본 아이"
        setIsLoading(false);
        // [1-C 2026-08-05] 묻지 않고 바로 착수한다 — 편지가 도착하는 그 순간이 곧 공개 준비다.
        //   대개 초상은 이미 준비돼 있어(챗 진입 시 착수) 연출만 지나면 열린다.
        void handleCharacterRevealOpen(revealId);
        return;
      }

      // [ADR-0042 게임 제안] 슬롯이 있는 질문에 답한 직후 — 다음 질문(Q6)을 보류하고 한마디 + 버튼.
      //   편지 보류(위)와 같은 자리·같은 ref다. 답은 이미 확정됐다(아이 버블·answers) — 보류되는 건 fetch뿐이라
      //   게임 중 TTS 중첩·autosave 오염 계약(타이밍 v3)이 그대로 지켜진다. 낭독은 일반 버블 경로(시퀀서)를
      //   타고, 끝나면 choicesReady=true → 버튼이 뜬다(결정 3-B, 카드와 같은 게이트).
      const answeredQuestion = nextQuestion - 1;
      const offerSlot =
        isSproutLevel && isCompanionChatEnabled() && opts?.source === "hint"
          ? gameSlotFor(storyTheme, variationSeed, answeredQuestion)
          : null;
      if (offerSlot && !hasUnconsumedOffer(messages, "game-offer")) {
        heldQuestionRef.current = { question: nextQuestion, ctx: previousAnswers };
        // [§11.2 카드 변형] 표시 중이던 카드쌍에서의 위치(0=A, 1=B). 팔레트 출처(id 보유)일 때만 —
        //   폴백 카드는 텍스트가 슬롯과 무관하므로 기본 연출(§11.4 회귀 0).
        //   ⚠️ 암묵 계약: 백엔드 obstaclePlay pair는 위치 고정·비회전(companionTemplates branchHintPair).
        const idx = pickedOptionId ? optionsBeforeSend.findIndex((o) => o.value === textToSend) : -1;
        const cardIdx: 0 | 1 | null = idx === 0 || idx === 1 ? idx : null;
        gameOfferDecidedRef.current = false;
        setGameOfferDecided(false);
        // [한마디 2026-08-29] 슬롯마다 다른 한 줄 — 이 슬롯의 걸림돌을 부른다(gameOfferCopy).
        //   카드가 아니라 걸림돌을 부르므로 A/B 어느 카드를 골랐든 참말이다.
        const offerText = gameOfferTextFor(storyTheme, variationSeed, chatLanguageRef.current);
        setMessages((prev) => [
          ...prev,
          {
            id: `game-offer-q${answeredQuestion}-${Date.now()}`,
            text: offerText,
            isAI: true,
            block: "game-offer",
            sayBubbles: [offerText],
            gameOffer: { question: answeredQuestion, cardIdx },
          },
        ]);
        applySayBubbles([offerText]);
        trackFunnel("game_offered");
        setIsLoading(false);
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
            language: storyLanguage || "ko",
            variationSeed,
            ...(dbStoryIdRef.current ? { storyId: dbStoryIdRef.current } : {}),
          }),
        },
        45_000
      );

      if (!response.ok) {
        if (await isChatPaywallResponse(response)) {
          // 🔴 폴백·재시도 금지 — 여기서 recoverTurnInWorld()나 폴백 카드로 빠지면
          //    아이가 결제 없이 진행하거나 무한 재시도에 갇힌다. 그 대신 결제 모달을 연다.
          // [Task 8] 막힌 턴을 담아 둔다 — 결제가 끝나면 `flushHeldQuestion`이 이 번호로
          //   같은 요청을 다시 쏜다(재개 경로 신설 금지). 이 자리는 메시지 배열에서
          //   되도출되지 않는다 — `heldQuestionNumber`는 블록 메시지에서만 번호를 준다.
          await openPaywallOrSpendCredit({ question: nextQuestion, ctx: previousAnswers });
          return;
        }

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
      applyChatLanguage((data as { chatLanguage?: unknown }).chatLanguage);
      prefetchBranchHints(displayText, previousAnswers, data.hints, data.hintType, Array.isArray(data.sayBubbles) ? data.sayBubbles : undefined, Array.isArray(data.prewarmTurns) ? data.prewarmTurns : undefined, typeof data.turnSplit === "number" ? data.turnSplit : undefined);
      // [초상 선생성 2026-07-20] 조연 초상을 채팅 중에 미리 그려둔다 — 미리보기에서
      //   초상→페이지 이미지 2번 직렬 대기(~18초)를 없앤다. 설계 §4-A.
      //   data.cast가 없으면(구 edge 배포) 아무 일도 안 하고 현행대로 동작한다 → 배포 순서 무관.
      if (nextQuestion >= PORTRAIT_PREFETCH_AFTER_QUESTION) startPortraitPrefetch(data.cast);
      // [표지=목표 반영 2026-08-01] 표지에 조연이 서는 목표에서만 조연 초상을 **앞당겨** 시작한다.
      //   표지는 Q4 답변 직후 만들어지는데 위 프리페치는 Q8부터라, 그대로면 표지 시점에 참조가 없다.
      //   서버가 이 필드를 그 목표에만 실어 보내므로(story-questions `coverHelpee`) 나머지 세션은
      //   현행대로 Q8이다 — 중도 이탈자 몫 이미지 비용이 늘지 않는다.
      //   ⚠️ 초상은 **표지에 조연을 그릴 자격**이다. 준비 안 되면 티저가 hero 단독으로 폴백한다.
      /**
       * 🔴 [ADR-0053 §2.8] **초안에서는 조연 초상을 굽지 않는다.**
       *
       * 이 호출은 `PORTRAIT_PREFETCH_AFTER_QUESTION`(=8) 게이트 **밖**에 있고, 서버는 목표가
       * 정해지는 **Q3**에 이 필드를 싣는다(`story-questions` "왜 Q3에 확정 가능한가"). 즉
       * 무료 구간에서 두 번째 유료 이미지가 구워진다. 그런데 세션이 없으면
       * `generateHelperPortrait`가 **이미지를 다 구운 뒤** `null`을 반환한다
       * (`helperPortrait.ts:87-89` — 돈은 쓰고 결과는 버린다).
       *
       * 더 나쁜 것: 그 null-resolve promise가 캐시되어(`portraitPrefetch.ts:53-61`)
       * `PreviewStory`의 `takePrefetchedPortrait(...) ?? generateHelperPortrait(...)`에서
       * **entry가 존재하므로 `??`가 발동하지 않는다** → 결제 후 표지 조연이 참조 없이
       * 그려질 수 있다(**절대룰 #8**).
       *
       * 결제할 때는 이미 `live`이므로 그때 폴백이 정상 동작한다 — 프리페치는 결제 시점 지연을
       * 숨기려는 장치이고, 초안 사용자는 아직 거기 없다.
       */
      if (draftModeRef.current !== "draft" && data.coverHelpee) startPortraitPrefetch({ helpee: data.coverHelpee });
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

  const questionProgressPercent = Math.round((currentQuestion / totalQuestions) * 100);
  const isRevealGenerating = messages.some(
    (m) => m.block === "character-reveal" && m.revealPhase === "generating",
  );
  /** 질문 1~N(마지막 포함) 동안 힌트·직접입력 공존. 요약/제목 단계·결제 모달에서는 숨김 */
  const showBranchHintBulb =
    !isLoading &&
    !isRevealGenerating &&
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
          /* 🔴 **갱신에도 싣는다.** 첫 자동저장은 Q1 답변 직후라 서버 응답이 아직 없을 수
             있고, 그때 굳으면 영어 세션이 «ko»로 저장된 채 영원히 안 고쳐진다
             (초상 URL이 같은 이유로 빈 채 굳었던 T1 사고와 같은 모양이다). */
          chatLanguage: chatLanguageRef.current,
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
          /* 서버가 정한 챗 언어. 아이가 고른 `storyLanguage`와 **다른 값**이다 —
             복원할 때 이게 없으면 제목 팝업이 한국어로 굳는다(검수 지적 2026-09-02). */
          chatLanguage: chatLanguageRef.current,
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
    title: storyTitle || chatShellCopy(chatLanguageRef.current).untitledStory,
    theme: storyTheme || '',
    language: storyLanguage || 'ko',
    /* 서버가 정한 챗 언어. 아이가 고른 `language`와 **다른 값**이다 — 책장 「이어하기」는
       이 값 말고는 언어를 알 길이 없다(검수 지적 2026-09-02). */
    chatLanguage: chatLanguageRef.current,
    // authorName(아이 실명)은 **DB 저장분에만** 덧붙인다 — `toEdgeCharacterPayload`는 이름 그대로
    // Edge/LLM 페이로드라 거기 넣으면 아동 실명이 프롬프트·로그로 흘러간다(보안 7단계 정신).
    // 이게 없으면 책장 재열람 시 표지 바이라인이 "어린 작가" 폴백으로 떨어진다(실측 결함).
    characterData: {
      ...((toEdgeCharacterPayload(character, customCharacter) ?? customCharacter ?? {}) as Record<string, unknown>),
      ...(customCharacter?.authorName?.trim() ? { authorName: customCharacter.authorName.trim() } : {}),
    } as unknown as Json,
    messages: stripDataUrlPortraits(messages) as unknown as Json,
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

  /* ─────────────────────── [Q3 챗 페이월] 결제 진입과 재개 ─────────────────────── */

  /**
   * 페이월 패널의 결제 버튼 — **부모 게이트를 이미 통과한 뒤**에만 눌린다(`ChatPaywall`).
   *
   * 🔴 여기서 하는 일이 결제 그 자체는 아니다. 주문 발급·토스·승인은 전부
   *    `CheckoutSheet`가 소유한다(결제 경로 한 벌). 이 함수의 몫은 셋:
   *    ① 세션 방어(`resolvePayGate`) ② **떠나기 전에 이야기를 저장** ③ 돌아올 자리 표식.
   *
   * ② 와 ③ 이 없으면 토스 결제창은 페이지를 통째로 언로드하고, 승인 착지
   * (`/payment/success`)는 이 챗이 존재했다는 사실조차 모른다 — 부모는 결제하고
   * **아직 한 쪽도 없는 책**으로 떨어진다(`chatPayReturn.ts` 상단 주석).
   *
   * 🔴 [Fix round 1 — Critical] **DB row 없이는 절대 시트를 열지 않는다.** `saveProgressToDb`가
   *    fire-and-forget이던 시절엔 `dbStoryIdRef.current`가 아직 null인 채로 `setCheckoutOpen(true)`가
   *    먼저 실행될 수 있었다 — 그러면 `CheckoutSheet`가 `createPaymentOrder(undefined)`를 불러
   *    서버가 **아무 in-progress 행이나** 골라 결제를 그 책에 붙인다(정확히
   *    `chatPaywallGate.ts`의 `verifyChatPaid`가 storyId 없으면 즉시 fail-closed로 막아 둔 그
   *    우회로 — 여기서 열면 게이트를 지어봐야 소용없다). 그래서 이제 `saveProgressToDb()`를
   *    **기다린 뒤**, `canOpenChatCheckout`(dbStoryIdRef.current)로 그 결과를 검증하고 나서만
   *    시트를 연다(`chatCheckoutGate.ts`). row 생성이 끝내 실패하면(프로필 미해석 등) 시트를
   *    열지 않고 페이월 화면을 그대로 유지한다 — 부모가 버튼을 다시 누를 수 있는, **복구 가능한
   *    상태**로 남긴다.
   *
   * 🔴 [Fix round 2 — Important] **그 await엔 화면이 없었다.** round 1이 `saveProgressToDb()`를
   *    기다리게 만들었는데, `ChatPaywall`의 버튼엔 대기 상태가 없어 느린 회선에서 부모가 버튼을
   *    눌러도 몇 초간 **아무 반응이 없었다** — 돈을 쓰기로 결정하는 바로 그 순간의 무반응이다.
   *    재탭도 위 `openingChatCheckoutRef` 가드가 조용히 삼켰다(에러도, 안내도 없이). 그리고
   *    `saveProgress`·`saveProgressToDb`가 (PostgREST 오류는 삼키지만) 클라이언트 예외로
   *    throw하면 그 예외가 아무 데도 안 잡혀 버튼은 "고장난 것처럼" 죽은 채 남았다.
   *    지금은 ① `chatCheckoutPending`으로 버튼을 스피너로 바꾸고 재탭 자체를 못 누르게
   *    하며(`disabled`) ② 전체를 `catch`로 감싸 throw도 복구 가능한 토스트로 뜨게 한다.
   */
  /**
   * [ADR-0053 §2.4] 챗에서 로그인하러 나간다 — **돌아올 자리를 남기고.**
   *
   * 두 곳이 부른다: 페이월의 로그인 버튼(D2 순서)과 `openChatCheckout`의 `login` 갈래
   * (세션이 중간에 끊긴 방어선). 같은 함수를 쓰는 이유는 한쪽만 표식을 심으면
   * **그 경로로 들어온 부모만 책장으로 떨어지기** 때문이다 — 원인을 찾기 어려운 종류다.
   */
  const goToLoginForChat = () => {
    const savedId = currentStoryIdRef.current;
    if (savedId) {
      try {
        sessionStorage.setItem(
          CHAT_LOGIN_RETURN_KEY,
          serializeChatLoginReturn({ savedId, q: currentQuestion }),
        );
      } catch (e) {
        // 표식 실패는 로그인을 막지 않는다 — 착지가 옛 경로(책장)로 갈 뿐이다.
        console.warn("[chat-login] 복귀 표식 저장 실패:", e);
      }
    }
    navigate(`/login?returnTo=${encodeURIComponent(CHAT_LOGIN_RETURN_TO)}`);
  };

  /**
   * [ADR-0053 §2.3 step 2] **초안 초상을 Storage로 올린다.** 올릴 것이 없으면 그냥 참.
   *
   * 🔴 왜 `saveProgressToDb`보다 **앞**이어야 하나 — `buildProgressPayload()`가
   * `visualAnchorBibleRef.current`를 통째로 DB에 싣는다. 그 안의 `selectedImageUrl`이
   * 아직 dataURL이면 **400KB짜리 base64가 `stories.story_bible`에 들어간다**(로컬 저장은
   * `storyStorage`가 벗겨내지만 DB 경로엔 그 sanitizer가 없다). 게다가 그 값은 이미지
   * 앵커로 못 쓴다 — Gemini는 HTTPS로 당긴다(**절대룰 #8**).
   *
   * 실패는 `false`다. 호출부가 결제 시트를 열지 않고 초안도 지우지 않는다(S7).
   */
  const uploadPendingDraftPortrait = async (): Promise<boolean> => {
    const cur = portraitUrlRef.current;
    if (!cur || !cur.startsWith("data:")) return true; // 이미 https이거나 초상이 없다
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user?.id;
    if (!uid) return false;
    const rec = pendingDraftPortraitRef.current;
    const up = await uploadPortraitToStorage(
      cur,
      uid,
      rec?.characterUuid ?? portraitUuidRef.current,
      rec?.styleIdx ?? portraitStyleIdxRef.current ?? 0,
    );
    if (!up.ok) return false;
    // 네 지점 전부에 https URL을 다시 꽂는다(리빌 편지 카드 포함).
    patchPortraitUrl(up.publicUrl, rec?.appearance as PortraitAppearance | undefined);
    portraitUrlRef.current = up.publicUrl;
    pendingDraftPortraitRef.current = null;
    return true;
  };

  const openChatCheckout = async () => {
    // 🔴 세션 해석 전에는 열지 않는다 — `resolvePayGate`가 `wait`을 주는 창이다.
    //    🔴 **근거를 고쳐 적었다(2026-10-07 · 검수 지적).** 종전엔 「ADR-0026이 챗 진입에
    //    로그인을 요구하므로 Q4 시점엔 사실상 항상 `ok`」였는데 **그 ADR은 근거가 아니다** —
    //    ADR-0053이 벽을 Q3 페이월 안으로 옮겨 그 앞 구간은 로그인 없이 지나가고, 편집장이
    //    2026-10-07에 「챗 진입에 로그인을 요구하면 안 된다」로 **확정**했다. 아래 40줄에서
    //    같은 전제를 정정하면서 이 줄을 빼놓아 **한 함수 안에서 자기모순**이 돼 있었다 —
    //    이 PR이 고치는 「사본 방치」와 같은 성격이라 같이 고친다.
    //    지금 `ok`가 흔한 진짜 이유는 **순서**다: 이 시트는 페이월 → 로그인 → 부모 게이트
    //    **뒤**에 열리므로 여기 닿은 사람은 이미 세션이 있다. 근거가 바뀌었을 뿐 방어를
    //    지울 이유는 없다 — 그 순서가 바뀌는 날 조용히 뚫린다. `wait`은 아무것도 안 하고
    //    돌아간다(예약하지 않는다) — 아이가 아니라 부모가 누르는 버튼이라 한 번 더
    //    누르는 것이 자연스럽고, PreviewStory처럼 예약 effect를 하나 더 들일 값을 못 한다.
    const gate = resolvePayGate({ authLoading, isLoggedIn });
    if (gate === "wait") {
      /**
       * 🔴 [점화 Phase 1 Task 5 — Fix round 1, 2026-09-04 코디네이터 지시] 이 route도
       * 시트를 못 연 실패다 — canOpenChatCheckout 가드·catch와 같은 이유로 부모 게이트를
       * 재무장한다. 시나리오: 부모가 덧셈을 풀고(passed=true) → 토큰 갱신 등으로
       * authLoading이 잠깐 true로 튀어 gate가 "wait"이 됨 → 부모가 결제 버튼을 눌러도
       * 여기서 조용히 return(토스트도 없다) → 부모는 "안 눌렸나" 하고 폰을 아이에게
       * 건넴 → 인증이 풀리는 순간 이미 노출돼 있던 같은 결제 버튼을 아이가 원탭 →
       * ₩9,900 시트가 열린다.
       *
       * 🔴 [2026-09-16] **이 경로는 이제 안전하다** — 아이가 그 버튼을 눌러도 열리는 것은
       * `CheckoutSheet`이고, 거기 **부모 게이트가 서 있다**(`adultVerifiedInitially`를 안 넘긴다 · 지금은 곱셈구구, ADR-0056).
       * 종전엔 페이월이 `passed`를 들고 있어서 재무장 tick이 필요했는데, 그 상태가
       * 사라졌다(선언부 자리의 은퇴 주석). 토스트 없는 조용한 return은 그대로 남는다 —
       * 그건 «세션 해석이 곧 끝난다»는 뜻이고, 곧 `step`이 확정돼 화면이 스스로 바뀐다.
       */
      return;
    }
    if (gate === "login") {
      /**
       * 🔴 [Fix round 3 — 2026-08-31] returnTo가 `/story-studio`였다. 그 주소는 **새 이야기**다
       * (`App.tsx`: `:id?`라 id 없는 진입도 "새 이야기"로 게이트한다). 즉 로그인하고 돌아오면
       * Q3까지 만든 이야기가 아니라 **빈 챗**이 뜬다 — 이 화면의 복원은 URL이 아니라
       * `location.state.resumeStory`나 같은 내비게이션 엔트리의 자동복원 마커가 옮기는데
       * (`storyResume.ts` — 하드 내비게이션은 `location.key === "default"`라 자동복원이
       * 꺼진다), 로그인 왕복은 그 둘을 다 잃는다.
       *
       * 그래서 **책장으로 보낸다.** `MyLibrary`의 「이어하기」가 `resumeStory` state를 실어
       * 이 화면을 다시 열어 주는, 이 상황에서 유일하게 실재하는 복구 경로다
       * (`MyLibrary.handleContinue`). `PreviewStory`의 같은 분기도 "책 id가 없으면 책장으로"로
       * 되어 있어 화면 간 규율도 맞는다.
       *
       * 떠나기 전에 저장한다 — 저장 없이 나가면 책장에 이어할 것이 없다("나중에 할게요"
       * 경로가 같은 이유로 저장한다). 자동저장이 이미 돌았어도 마지막 답변 직후의 저장이
       * 실패했을 수 있고, 그 손실이 여기서는 "로그인했더니 이야기가 사라졌다"가 된다.
       *
       * ⚠️ 🔴 **종전 이 자리는 「도달성이 낮다 — ADR-0026이 챗 진입에 로그인을 요구하므로
       *    Q3 시점엔 사실상 항상 세션이 있다」고 적혀 있었다. 그 전제는 더 이상 참이 아니다.**
       *    ADR-0053이 벽을 Q3 페이월 안으로 옮겨 그 앞 구간은 **로그인 없이 지나간다**
       *    (`chatEntryGate.ts`의 `wallLifted`). 편집장이 2026-10-07에 「챗 진입에 로그인을
       *    요구하면 안 된다」로 **확정**했으므로 그 전제는 되살아나지 않는다.
       *    즉 이 분기의 도달성은 낮지 않다 — 벽이 걷힌 구간은 **초안**이고(`draftMode.ts`),
       *    저장은 로그인 때 플러시된다. 그래서 **복구 경로가 아예 없는 것**과 책장에
       *    떨어지는 것의 차이는 종전보다 더 중요해졌다.
       */
      saveProgress();
      void saveProgressToDb();
      /**
       * 🔴 [ADR-0053 §2.4] **위 「책장으로 보낸다」를 대체한다.**
       *
       * 그 처방이 옳았던 이유는 그대로다 — 하드 착지에서는 URL도 `location.state`도
       * 자동복원 마커도 못 쓴다. 바뀐 것은 **착지를 앱 안으로 옮길 수 있게 된 것**이다:
       * `/login`에 내려앉은 뒤 `resumeChatLoginIfPending`이 클라 내비게이션으로 이야기를
       * 실어 보낸다(토스 복귀 `PaymentSuccess.tsx:104-117`과 같은 입구).
       *
       * 그래서 이제 부모는 책장을 거치지 않고 **만들던 자리로** 돌아온다. 표식이 없거나
       * 저장분을 못 찾으면 그 함수가 책장으로 낙하시키므로, 옛 동작이 폴백으로 남는다.
       */
      goToLoginForChat();
      return;
    }
    // 더블탭 가드 — 아래 await 도중 다시 눌리면 row 생성 요청이 두 벌 나갈 수 있다
    // (`saveProgressToDb`의 `creatingDbRef` 가드가 있지만, 그 가드를 거치지 않고 이
    // 함수가 두 번 겹쳐 도는 것 자체를 여기서 막는다). 버튼 자체가 `chatCheckoutPending`
    // 으로 비활성화되므로 이 ref는 그 반영이 늦는 한 프레임을 막는 백스톱이다.
    if (openingChatCheckoutRef.current) return;
    openingChatCheckoutRef.current = true;
    setChatCheckoutPending(true);
    try {
      // 떠나기 전에 이야기를 남긴다. 자동저장이 이미 돌았더라도 한 번 더 부른다 —
      // 마지막 답변 직후의 저장이 실패했을 수 있고, 그 손실이 여기서는 "결제했는데
      // 이야기가 없다"가 된다. 로컬(즉시) → DB(왕복) 순서는 다른 저장 호출부와 같다.
      // 🔴 DB 저장은 이제 **기다린다** — `saveProgressToDb`가 DB row를 만드는 유일한
      //    자리(`dbStoryIdRef.current`를 채운다)이고, 아래 시트를 열기 전에 그 row가
      //    실재해야 한다.
      saveProgress();
      // 🔴 [ADR-0053] 초안 초상을 먼저 올린다 — 아래 `saveProgressToDb`가 storyBible을
      //    통째로 DB에 싣기 때문에, dataURL인 채로 지나가면 base64가 row에 박히고
      //    그 값은 이미지 앵커로도 못 쓴다(절대룰 #8).
      const portraitReady = await uploadPendingDraftPortrait();
      await saveProgressToDb();
      if (!portraitReady || !canOpenChatCheckout(dbStoryIdRef.current)) {
        // [2026-09-04 편집장 확정] 문구 원본은 paywallCopy.ts(CHAT_CHECKOUT_SAVE_PENDING_*).
        toast({
          title: CHAT_CHECKOUT_SAVE_PENDING_TITLE,
          description: CHAT_CHECKOUT_SAVE_PENDING_DESC,
          variant: "destructive",
        });
        /**
         * [은퇴 2026-09-16] 여기 있던 `setChatPaywallGateFailTick`을 걷었다 — 재무장 장치가
         * 통째로 은퇴했다(선언부 자리의 은퇴 주석 참조). 시트를 못 연 실패에서 부모가
         * 다시 눌러야 하는 것은 그대로고, 어른 확인은 **시트가 열릴 때** 받는다.
         */
        return; // 페이월 화면 유지 — chatPaywallOpen은 안 건드린다(부모 게이트만 재무장).
      }
      // 🔴 [ADR-0053 §2.3 step 6] **여기서만 초안을 지운다** — 위 가드를 통과했다는 것은
      //    초상이 Storage에 있고 DB row도 실재한다는 뜻이다. 이보다 앞에서 지우면 실패한
      //    플러시가 되돌아갈 곳을 잃는다(S7). 남겨 두면 반대로 낡은 dataURL이 나중에
      //    멀쩡한 URL 위에 복원될 수 있다.
      void clearDraftPortrait();
      // 돌아올 자리. `savedId`는 방금 `saveProgress`가 세운 로컬 기록 id다. dbStoryId는
      // 위 가드를 통과했으므로 항상 실재한다.
      try {
        const savedId = currentStoryIdRef.current;
        if (savedId) {
          sessionStorage.setItem(
            CHAT_PAY_RETURN_KEY,
            serializeChatPayReturn({ savedId, dbStoryId: dbStoryIdRef.current as string }),
          );
        }
      } catch (e) {
        // 표식 실패는 결제를 막지 않는다 — 착지가 종전 경로(책)로 갈 뿐이다.
        console.warn("[chat-paywall] 복귀 표식 기록 실패 — 결제는 계속:", e);
      }
      setCheckoutOpen(true);
    } catch (e) {
      // 🔴 [Fix round 2] saveProgress·saveProgressToDb가 throw하면(클라 예외·페이로드 오류 —
      //    PostgREST 오류 자체는 각 함수가 이미 삼킨다) 여기서 잡아 **말한다**. 안 잡으면
      //    unhandled rejection으로 죽어 버튼이 이유 없이 고장난 것처럼 보인다.
      console.error("[chat-paywall] 결제 화면 진입 실패:", e);
      // [2026-09-04 편집장 확정] 문구 원본은 paywallCopy.ts(CHAT_CHECKOUT_OPEN_FAILED_*).
      toast({
        title: CHAT_CHECKOUT_OPEN_FAILED_TITLE,
        description: CHAT_CHECKOUT_OPEN_FAILED_DESC,
        variant: "destructive",
      });
      // [은퇴 2026-09-16] 여기 있던 재무장 tick을 걷었다 — 재무장할 상태가 사라졌고,
      // 부모가 다시 눌렀을 때의 어른 확인은 시트가 열리면서 처음부터 받는다.
    } finally {
      openingChatCheckoutRef.current = false;
      setChatCheckoutPending(false);
    }
  };

  /**
   * 결제 완료(mock 경로 = 토스 키 미주입). 토스 경로는 여기 오지 않는다 —
   * 페이지가 언로드되고 `/payment/success` 착지가 위 표식을 보고 챗으로 되돌린다.
   *
   * 🔴 **재개는 `flushHeldQuestion`을 직접 부르지 않는다.** [Fix round 1 — Important 2]
   *    `flushHeldQuestion`은 실패를 토스트로만 알리고 그친다 — 그런데 이 시점엔 이미
   *    `chatPaywallOpen`이 꺼져 입력 영역이 원복돼 있어, 토스트가 사라지고 나면 부모에게
   *    **재시도 수단이 없다**(결제는 끝났는데 챗은 그대로 멈춘 상태). `deliverHeldQuestion`은
   *    같은 flush를 부르되 실패 시 재시도 버블(`retryAction: "held-question"`)을 세운다
   *    (ADR-0037) — Q1 생성 실패·리빌 뒤 재개와 **같은 복구 장치**를 그대로 재사용한다.
   *    서버는 이제 `payment_status='paid'`를 보므로 같은 요청이 통과한다.
   */
  const resumeChatAfterPayment = () => {
    setCheckoutOpen(false);
    setChatPaywallOpen(false);
    /**
     * 🔴 **이 탭이 「이 책은 열렸다」를 아는 자리**(편집장 실측 2026-10-07 — 「결제 후인데 동화책
     *    뒤 페이지가 lock 되어 있다」).
     *
     * ## 종전 주석의 전제가 틀렸다
     * 여기엔 「시트가 sessionStorage 에 이미 세웠고」라고 적혀 있었다. 그건 **결제 시트로 들어온
     * 경우에만** 참이다(`CheckoutSheet` 가 두 자리에서 쓴다). 그런데 이 함수의 호출부는 셋이고,
     * 그중 **이용권 경로(`openPaywallOrSpendCredit`)는 시트를 아예 안 띄운다** — 잔량이 있으면
     * 벽 없이 서버가 조용히 한 장을 쓴다(ADR-0064 결정 2). 그래서 그 경로에서는 아무도 세션
     * 플래그를 안 썼고, `setHasPaid(true)` 는 **이 컴포넌트의 state 하나**만 올렸다.
     *
     * ## 그 한 줄이 비면 무슨 일이 나는가 (실측 2026-10-07 · story 3d1fbef3)
     * 아이가 책을 만들러 가면 `PreviewStory` 는 **새 컴포넌트**다. 거기서 `hasPaidDigital` 의
     * 초기값이 바로 이 세션 플래그다. 비어 있으면 그 화면은 「미결제」로 믿고:
     *   ⑴ 뒤 페이지를 잠그고 페이월을 띄운다(편집장이 본 그 화면)
     *   ⑵ **무료 범위(FREE_PREVIEW_PAGES)까지만 그림을 굽는다** — 4쪽부터는 영영 안 온다.
     *      그래서 책장은 「결제 완료 · 그림을 만들고 있어요」인데 그림이 끝내 안 차고,
     *      열어 보면 자리표시뿐인 «빈 책»으로 읽힌다.
     * DB 는 그동안 `payment_status='paid'` 다(RPC 가 한 트랜잭션에서 마킹한다) — 즉
     * **서버는 샀다고 하고 화면만 안 샀다고 하는** 상태였다. 그 책의 실제 모양이 증거다:
     * 10쪽 글 전부 있고 그림은 1·3쪽(= 무료 범위)에만 있었다.
     *
     * ## 그래서 전제를 지우고 **여기서 직접 쓴다**
     * 호출부가 셋인데 그중 하나만 플래그를 세우는 모양이면, 네 번째 호출부가 생길 때 또 샌다.
     * 이 함수는 이름 그대로 **「이 책은 이제 열렸다」가 참인 자리**이고, 세 호출부가 전부 그렇다
     * (시트 결제 성공 · 이미 결제됨 · 이용권 차감). 시트 경로에서는 같은 값을 다시 쓰는 것이라
     * 무해하다(멱등).
     * ⚠️ 이 키는 **탭 전역**이라 다른 책으로 전염될 수 있는데, 그 방어선은 이미 있다 —
     *    `/preview/:id` 가 DB 에서 미결제를 확인하면 이 플래그를 지운다(`PreviewStory` 의
     *    `if (!dbPaid) sessionStorage.removeItem('hasPaid')`). 즉 진실은 DB 가 쥐고,
     *    이 플래그는 **같은 탭 안에서 화면 사이를 건너가는 전달자**일 뿐이다.
     */
    try { sessionStorage.setItem('hasPaid', 'true'); } catch { /* 스토리지 거부(사생활 모드)는 무해 — state 는 아래가 올린다 */ }
    setHasPaid(true);
    // 막혔던 턴을 `heldQuestionRef`로 올린다 — flush가 소비하면서 비운다.
    if (chatPaywallHeldRef.current) {
      heldQuestionRef.current = chatPaywallHeldRef.current;
      chatPaywallHeldRef.current = null;
    }
    // 표식은 이 탭에서 쓸 일이 끝났다(리다이렉트가 없었으므로 착지도 없다).
    try { sessionStorage.removeItem(CHAT_PAY_RETURN_KEY); } catch { /* 정리성 — 실패 무해 */ }
    void deliverHeldQuestion();
  };

  /**
   * 서버가 403(`chat_paywall_required`)을 줬다 — **벽을 띄울까, 이용권 한 장을 쓸까**.
   *
   * 🔴 **서버는 이용권을 보지 않는다.** `chatPaywallGate` 는 「이 책이 결제됐나」만 보고 403 을
   *    준다. 그래서 묶음을 산 부모의 두 번째 책도 **똑같이 403 이 온다** — 중계가 여기다.
   *    이 함수가 없으면 3권을 사도 두 번째 책에서 다시 결제 화면을 만난다.
   *
   * 🔴 **세 호출부가 전부 이 함수를 통과한다.** 종전엔 같은 다섯 줄이 세 군데 복제돼 있었고,
   *    그 모양이면 차감을 **한 군데만** 붙이는 사고가 난다(그러면 어떤 경로로 막혔느냐에 따라
   *    같은 부모가 어떤 날은 열리고 어떤 날은 벽을 본다). 복제를 먼저 지우고 붙였다.
   *
   * ## 차감이 성공해도 «열렸다»가 두 가지다
   *
   *   `opened`   한 장 빠지고 책이 열렸다
   *   `already`  **이미 열려 있던 책** — 한 장도 안 빠졌다(다른 탭이 먼저 열었거나 두 번 눌렀다)
   *
   * 둘 다 **이야기를 잇는다.** 다른 것은 잔량뿐이라 화면 판정에 영향이 없다.
   *
   * ## 실패는 전부 벽으로 — 그게 안전한 쪽이다
   *
   * `none`(402)은 **정상 분기**다. 화면이 「1권 남음」으로 읽었어도 그 사이 다른 탭이 먼저
   * 썼을 수 있다 — 잔량 판정은 화면이 하고 **진실은 서버가 쥔다.** 벽이 뜨면 결제하면 된다.
   * `error`도 벽이다 — 열어 주는 쪽으로 실패하면 **공짜로 책이 열린다.**
   *
   * ⚠️ `trackChatPaywallShown()` 은 **벽을 실제로 띄울 때만** 부른다. 차감으로 지나간 턴까지
   *    세면 퍼널의 「벽을 봤다」가 부풀고, 전환율이 실제보다 낮게 읽힌다.
   */
  const openPaywallOrSpendCredit = async (
    held: { question: number; ctx: Array<{ question: string; answer: string }> },
  ) => {
    chatPaywallHeldRef.current = held;

    const storyId = dbStoryIdRef.current;
    if (shouldSpendCredit({ creditBalance, dbStoryId: storyId }) && storyId) {
      /* 🔴 **여기서 로딩 표시를 끄지 않는다**(편집장 실측 2026-10-07 「바로 이어지는 게 아니라
         좀 걸린다」). 종전엔 이 함수 맨 위에서 껐는데, 그러면 아직 **왕복이 둘 남은** 채로
         표시가 사라져 화면이 **멈춘 것처럼** 보였다:

           ① Q5 요청 → 403                     (여기까지 왔다)
           ② `spend-credit` 왕복                ← 표시가 꺼진 구간 🔴
           ③ `flushHeldQuestion` 의 Q5 재요청   (여기서 다시 켜진다)

         ②는 실측 80~320ms 지만 모바일 회선에선 더 길고, **아무 표시가 없으면** 아이는
         자기 탭이 먹힌 줄 알고 다시 누른다(4~8세는 화면이 안 바뀌면 반드시 연타한다 —
         `startingRef` 주석의 그 성질). 끄는 것은 **벽을 실제로 띄울 때 한 번**이면 된다. */
      const { result } = await spendStoryCredit(storyId);
      if (result === "opened" || result === "already") {
        // 잔량이 줄었다 — 책장 줄과 다음 턴 판정이 옛 수를 쓰지 않게 다시 읽는다.
        refreshCreditBalance();
        // 🔴 **재개 경로를 새로 만들지 않는다** — 결제가 끝났을 때와 같은 자리를 탄다.
        //    (이 함수가 heldRef 를 올리고 `deliverHeldQuestion` 까지 한다.)
        //    ⚠️ 로딩은 그 안의 `flushHeldQuestion` 이 이어서 켠 채로 유지한다 — 끊김 없음.
        resumeChatAfterPayment();
        return;
      }
    }

    // 벽을 띄우는 순간이 **표시를 끄는 유일한 자리**다 — 벽 자체가 「기다림이 끝났다」는 신호다.
    setIsLoading(false);
    setChatPaywallOpen(true);
    trackChatPaywallShown();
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
          language={chatLanguageRef.current}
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
          ⚠️ 관문이 떠 있는 동안은 렌더하지 않는다 — 안 막으면 관문 뒤에서 **6초 자동소멸
          타이머가 돌아**, 아이가 늦게 탭하면 넛지를 한 번도 못 보고 소진된다. 빨리 탭하면
          반대로 관문 문구("소리가 나와요")와 배너 문구가 곧바로 겹친다.
          🔴 [2026-09-05] 종전 근거는 "배너 z-60 < 관문 z-100"이었는데 **둘 다 z-40이 됐다**
          (전면 레이어는 다이얼로그 층 아래 — DESIGN.md 「레이어 순서」). 이제 겹침을 막는 것은
          z가 아니라 **이 렌더 조건 하나뿐이다.** 지우면 그날로 두 문구가 겹친다. */}
      {readAloud && !needsStartGesture && <ChatSoundNotice language={chatLanguageRef.current} />}

      {/* Title Selection Dialog */}
      <Dialog open={showTitleSelection} onOpenChange={setShowTitleSelection}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            {/* [2026-07-31 CEO 지시] 상단 하드커버 목업(표지 썸네일 + 제목 각인)을 제거했다.
                이전 근거는 "인터스티셜의 그 책이 여기로 이어진다"였지만, 실제 화면에서는
                제목 후보 3개·직접 입력·CTA 위에 96×128 장식이 얹혀 다이얼로그가 길어지고
                시선이 먼저 그림에 붙었다. 표지는 미리보기에서 **진짜 표지**로 보게 된다.
                되살릴 때는 장식이 아니라 실제 표지 자산이 확정된 뒤에. */}
            <DialogTitle className="text-xl font-bold">{chatShellCopy(chatLanguageRef.current).titleDialogHeading}</DialogTitle>
            {storySummary && (
              <DialogDescription className="text-sm mt-2 leading-relaxed">
                {storySummary}
              </DialogDescription>
            )}
          </DialogHeader>

          <div className="space-y-4 py-3">
            <div>
              <Label className="text-sm font-semibold mb-3 block">{chatShellCopy(chatLanguageRef.current).pickTitle}</Label>
              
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
                  {chatShellCopy(chatLanguageRef.current).orWriteYourOwn}
                </Label>
                <Input
                  id="custom-title"
                  placeholder={chatShellCopy(chatLanguageRef.current).titlePlaceholder}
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
                  toast({ title: chatShellCopy(chatLanguageRef.current).pickTitleFirst, variant: "warning" });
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
                /**
                 * [2026-10-11 편집장 «15분도 1분과 결제하는 위치·방식이 똑같다»] 로그인 없이(초안) 끝난 챗 책은 DB에 없다 —
                 * 1분 책과 **같은 초안 기록**을 남겨, 책 화면 잠금에서 «카카오로 계속하고 결제» → 돌아와 DB 책을 만들고
                 * 결제 시트를 연다(`PreviewStory.openPayModal`의 quickDraft 분기 · `persistQuickDraft`). 없으면 결제가 책장으로 새서
                 * 만든 책을 잃는다(실측 2026-10-11: `/login?returnTo=/my-library`).
                 * 초상 dataURL은 빼고(용량) — 업로드는 핸드오프의 비블에서 한다(`quickBookDraft` 머리말).
                 */
                if (draftModeRef.current === "draft" && !dbStoryIdRef.current && customCharacter) {
                  const avatar = (customCharacter as { avatarImageUrl?: string }).avatarImageUrl;
                  const draftBase = {
                    savedAt: Date.now(), title: finalTitle, theme: storyTheme, language: storyLanguage || 'ko', variationSeed,
                    character: { ...customCharacter, avatarImageUrl: avatar?.startsWith('data:') ? undefined : avatar } as unknown as Record<string, unknown>,
                    answers: answers as unknown as Json,
                    factPack: (factPack ?? null) as unknown as Json | null,
                    outline20: (outline20 ?? null) as unknown as Json | null,
                    storyBible: stripVisualAnchorDataUrl(visualAnchorBibleRef.current ?? null) as unknown as Json | null, // 1분 초안과 같이 «시각 비블»(초상·화풍)
                    artStyleIndex: portraitStyleIdxRef.current ?? 0,
                    characterUuid: portraitUuidRef.current,
                  };
                  // 대화 기록도 책장에 같이(초상 dataURL 제외). 세션 용량이 넘치면 기록 없이라도 초안은 남긴다 — 없으면 결제가 책장으로 새서 책을 잃는다.
                  if (!saveQuickDraft(sessionStorage, { ...draftBase, messages: stripDataUrlPortraits(messages) as unknown as Json })) {
                    saveQuickDraft(sessionStorage, draftBase);
                  }
                }
                setIsLoading(false);
                // [감사 P0-1] 무대 BGM 페이드 브리지 — 여기서 곧바로 이동하면 언마운트 cleanup이
                // ctx.close()로 소리를 **하드컷**한다(책이 태어나는 순간에 음악 절벽). 게임 진입과
                // 같은 문법으로 fastFade 재사용: 잠깐 audible=false로 물러난 뒤 이동한다.
                // 이동 자체를 막지 않도록 짧게(뜸 1박)만 기다린다.
                // ⚠️ 타이머는 ref에 담아 언마운트에서 해제한다 — 정리 없이 두면 이 500ms 동안
                //    브라우저 뒤로가기로 떠난 사용자를 고아 타이머가 미리보기로 되끌어온다.
                /* 관리자 «손님 여정» 15분 갈래 — 1분 `quick_book_ready`의 짝. 🔴 이 창에서 «15분 선택»을 거친 사람만 센다:
                   카카오 인앱·로그인 뒤 새 창·책장 «이어하기»로 온 사람까지 세면 «15분 선택 1 → 도착 2»처럼 다음 칸이 더 커진다(편집장 실측 10/11). */
                if (funnelSentInSession("together_mode_chosen")) trackFunnel("together_book_ready");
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
              {chatShellCopy(chatLanguageRef.current).makeTheBook}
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
      {/* 🔴 [불이 꺼진다] 편지가 열리는 동안 무대의 불을 끈다 — 편집장 확정 1-가(2026-10-01).
          「모바일에선 뒤에 아무것도, 데스크탑에서도 작가님만」이 이 한 겹의 일이다.

          · 자리가 **이 트리**인 이유: 보드(z-20)·카드(z-20)·밀리(z-5)·배경막은 전부 이 아래에
            있고, 챗 트리 안(`StudioChatLog`)에서는 보드 위를 덮지 못한다 — 거기 `absolute`의
            기준은 보드 **아래**에서 시작하는 안쪽 칸이다(2026-10-01 실측: y=205).
          · z 는 보드·카드(20)보다 위, 편지(30)보다 아래다. 그래서 편지 하나만 빛 속에 남는다.
          · `pointer-events-none` — 어둡게만 하고 **막지는 않는다**. 15~30초 동안 뒤로 가기와
            소리 끄기가 죽으면 아이가 나가고 싶을 때 못 나간다.
          · 조건은 `stageLightsDown` 하나다. 편지를 띄우는 `StudioChatLog` 가 **같은 함수**를 쓴다 —
            따로 적으면 어둠만 켜져 까만 화면이 되거나, 편지만 떠서 결함이 그대로 돌아온다. */}
      {stageLightsDown({
        stageOn: isStageMode && isLivingStageEnabled(),
        hasUnconsumedReveal: hasUnconsumedCharacterReveal(messages),
        /* 🔴 결제 패널도 **같은 어둠**을 쓴다(편집장 2026-10-05 「편지 나올 때처럼」). */
        paywallOpen: chatPaywallOpen,
      }) && (
        <div
          data-stage-dim
          aria-hidden
          className="ww-stage-dim pointer-events-none absolute inset-0 z-[25]"
        />
      )}

      {/* Header — compact, clear progress */}
      <header className="theme-night bg-card/90 backdrop-blur-xl border-b border-border/50 z-10">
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
                {chatShellCopy(chatLanguageRef.current).questionCounter
                  .replace("{n}", String(currentQuestion)).replace("{total}", String(totalQuestions))}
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
                {chatShellCopy(chatLanguageRef.current).questionCounter
                  .replace("{n}", String(currentQuestion)).replace("{total}", String(totalQuestions))}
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
                  // [ADR-0045] 여기서 진행 게이트를 건드릴 것이 없다 — 리빌 게이트는 낭독이
                  //   아니라 **보는 시간** 하나로 돌아가므로, 소리를 꺼도 다음 질문은 제 시각에 온다.
                  if (sayBubbles.length > 0) {
                    setRevealedBubbleCount(sayBubbles.length);
                    setChoicesReady(true);
                  }
                }
              }}
              aria-pressed={readAloud}
              aria-label={readAloud ? "읽어주기 끄기" : "읽어주기 켜기"}
              // 🔴 hover 색을 **상태 색으로 고정**한다 — 이유는 아래 배경음 버튼 주석 참조.
              className={`h-9 w-9 p-0 rounded-xl touch-target ${readAloud ? "text-primary bg-primary/15 ring-1 ring-inset ring-primary/30 hover:text-primary hover:bg-primary/20" : "text-muted-foreground opacity-75 ring-1 ring-inset ring-border hover:text-muted-foreground hover:bg-muted/50"}`}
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
              className={`h-9 w-9 p-0 rounded-xl touch-target ${sfx.muted ? "text-muted-foreground opacity-75 ring-1 ring-inset ring-border hover:text-muted-foreground hover:bg-muted/50" : "text-primary bg-primary/15 ring-1 ring-inset ring-primary/30 hover:text-primary hover:bg-primary/20"}`}
            >
              <Music className="w-4 h-4" />
            </Button>
            {import.meta.env.DEV && answers.length >= 3 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => openDevCharacterReveal()}
                className="h-9 px-2.5 rounded-xl"
              >
                <ImageIcon className="w-4 h-4 mr-1" />
                <span className="text-[11px] font-medium">{chatShellCopy(chatLanguageRef.current).previewTab}</span>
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

      {/* [살아 있는 무대] 고른 카드 보드 10칸 — 하단 보석 5개(PieceTracker)를 대신한다.
          그건 «몇 개 모았나»만 말하고 아이가 «무엇을» 골랐는지는 안 남는다.

          🔴 자리 = «놀이 영역의 위 가운데». ADR-0060 표는 「위에서 26px」인데, 그 표를 만든
             시안에는 **헤더가 없었다** — 그래서 화면 맨 위가 아니라 «헤더 아래 26px»로 읽는다.
          🔴 흐름에 둔다(겹치지 않는다) — 보드는 세로를 실제로 먹어야 한다.
             말풍선이 보드 아래에서 살아야 하는데, 겹쳐 두면 말풍선이 보드를 뚫고 올라간다.
          플래그 뒤 — OFF 면 지금과 완전히 같다(하단 트래커 그대로). */}
      {/* short:(가로 저높이) 는 세로가 귀하다 — 옆의 PieceTracker·선택카드와 같은 규율. */}
      {isStageMode && isLivingStageEnabled() && (
        <div className="z-20 flex justify-center px-3 pt-[26px] pb-1 short:pt-2 short:pb-0.5">
          <StagePieceBoard
            pieces={theaterPiecesFromMessages(messages)}
            /* 🔴 날아오는 중인 칸은 **도착할 때까지 잠긴 채**다(편집장 2026-10-01).
               `moment` 는 `landPiece` 가 null 로 되돌리고, 연출이 안 끝나도 아래 안전망
               타이머가 강제로 착지시킨다 — 그래서 **칸이 영영 비는 경로가 없다.** */
            pendingSlot={moment !== null ? momentSlot : null}
          />
        </div>
      )}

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
        {/* [살아 있는 무대] 「톡!」 — 위의 «화면 아무 데나 탭»에 **표시**를 붙인다.
            🔴 이 컨테이너 «안»에 두는 것이 설계다. 클릭이 바로 위 `onClick` 하나로 버블링되므로
               버튼에 제 핸들러를 안 단다 — 달면 한 탭이 `skipCurrent` 를 두 번 불러 쉼까지 건너뛴다.
            🔴 보드(위)와 달리 흐름이 아니라 **겹쳐** 둔다. 「톡!」은 세로를 먹으면 안 된다 —
               먹으면 말풍선이 한 줄 밀린다(ADR-0060). 그래서 이 `relative` 안의 절대 배치다. */}
        {/* 🔴 **「톡!」을 지웠다** (편집장 지시 2026-10-06) — 줄이 저절로 이어지므로
            누를 것이 없다. 없는 버튼은 장식이 될 수 없다(2026-10-01 「안 눌러도 넘어가면
            그 버튼은 장식이다」 지적의 해소 — 관문을 만드는 대신 버튼을 지웠다).
            🔴 컴포넌트·스타일·import 는 **지우지 않고 남긴다** — 되돌림이 `false &&` 한 조각이 되게.
            화면 아무 데나 탭 = 지금 줄 건너뛰기는 **그대로**다(바로 위 `onClick`). */}
        {false && isStageMode && isLivingStageEnabled() && (
          <StageTapCue visible={!choicesReady} language={chatLanguageRef.current} />
        )}
        {/* [살아 있는 무대] 밀리가 무대에 선다 — 개편의 마지막 조각.
            🔴 층 순서가 설계다: 배경 영상(뒤) → **밀리 z-5** → 「톡!」 z-8 → 말풍선 띠 z-10 → 보드 z-20.
               밀리가 띠보다 위에 서면 자기 말풍선을 가린다.
            🔴 포즈는 **말풍선이 넘어갈 때 같이 넘어간다**(ADR-0060 확정 규칙).
               그래서 `revealedBubbleCount` 를 그대로 먹인다 — 줄이 하나 열릴 때마다 한 칸 돈다.
               ⚠️ 「어느 포즈를 어디에」 배정표는 아직 없다(로드맵 D4) — 지금은 규칙만 지키는 순번이다. */}
        {isStageMode && isLivingStageEnabled() && (
          <StageMilli
            turn={currentQuestion}
            bubbleIndex={Math.max(0, revealedBubbleCount - 1)}
            /* 🔴 총수를 같이 준다 — 없으면 「마지막 = 질문」 자리가 어긋난다(Q2 는 3 또는 4).
               `sayBubbles` 가 비는 순간(복원·재시도)에는 1로 둬 표의 마지막 칸을 쓰게 한다. */
            bubbleCount={Math.max(1, sayBubbles.length)}
            /* 🔴 `choicesReady`(게이트가 열렸는가)가 아니라 **카드가 실제로 떠 있는가**다.
               아이가 탭하면 카드는 사라지는데 `choicesReady` 는 true 그대로라, 종전엔 밀리가
               «카드 없이 물러난 채로» AI 응답(최대 45s)까지 얼어 있었다(검수 FAIL 2026-09-30).
               아래 카드 렌더 조건과 **같은 함수**를 쓴다 — 두 곳에 따로 적으면 또 어긋난다. */
            cardsUp={stageCardsVisible({
              choicesReady,
              fetching: branchHintsFetching,
              optionCount: branchHintOptions.length,
            })}
          />
        )}
        <div className="flex-1 flex flex-col">
          {/* Messages — [게임화 2단계-피벗] 모든 모드 StudioChatLog. 무대 모드는 채팅 UI 유지 + 풀스크린 테마 배경(StageBackdrop)
              [ADR-0045 결정 2] `portraitRevealable`을 넘기지 않는다 — 초상을 여는 문은 편지 하나다.
              문이 둘이면 4~8세에게 중복 신호이고, 편지가 이미 연 뒤에 아바타 빛이 남으면
              "또 뭐가 있나" 하고 누르게 된다. */}
          <StudioChatLog
              language={chatLanguageRef.current}
            /* [무대 위의 주인공] 리빌 편지가 초상을 **지금 그 무대 위에** 세운다.
               배경 키는 화면 뒤 배경막(StageBackdrop)이 쓰는 것과 **같은 함수**에서 온다 —
               다르면 편지 속 무대와 아이가 실제로 서 있는 무대가 어긋난다. */
            stageSceneSrc={
              isStageMode
                ? sceneBgSrcForScene(
                    storyTheme || "adventure",
                    stageSceneKey({
                      theme: storyTheme || "adventure",
                      seed: variationSeed,
                      answers,
                      question: currentQuestion,
                    }),
                  )
                : undefined
            }
            stageSceneFallbackSrc={isStageMode ? sceneBgSrc(storyTheme || "adventure") : undefined}
            messages={messages}
            sayBubbles={sayBubbles}
            revealedBubbleCount={revealedBubbleCount}
            /* 🔴 읽는 동안에는 띠가 밀리 머리까지 내려와 넓어진다 — 카드가 뜨면 되돌아간다.
               `StageMilli` 와 **같은 값**을 쓴다(`stageCardsVisible`) — 둘이 갈리면
               밀리는 비켰는데 띠는 안 넓어지거나, 그 반대가 된다. */
            cardsUp={stageCardsVisible({
              choicesReady,
              fetching: branchHintsFetching,
              optionCount: branchHintOptions.length,
            })}
            character={character}
            customCharacter={customCharacter}
            theme={storyTheme}
            onStage={isStageMode}
            isLoading={isLoading}
            messagesEndRef={messagesEndRef}
            containerRef={chatContainerRef}
            onRetryFirstQuestion={retryFirstQuestion}
            onRetryHeldQuestion={retryHeldQuestion}
            gameOfferReady={choicesReady}
            gameOfferDecided={gameOfferDecided}
            onGameOfferPlay={handleGameOfferPlay}
            onGameOfferDecline={handleGameOfferDecline}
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
          {/* 🔴 보드가 켜지면 보석 5개는 물러난다 — 둘 다 두면 «진행 표시»가 두 개가 된다.
              플래그 OFF 면 지금 그대로 보석이 남는다(되돌릴 자리가 한 곳이어야 한다). */}
          {isStageMode && !isLivingStageEnabled() && <PieceTracker completed={piecesFilled} language={chatLanguageRef.current} className="pb-4 short:pb-1 pt-0.5" />}

          {/* Input Area — safe-bottom for iPhone notch */}
          {/* D2: 자유입력 제거 — 선택지 카드(choice buttons)가 유일한 입력 수단 */}
          {/* 무대 모드는 위에 조각 트래커가 있어 상단 경계선을 지운다(읽어주기 바 제거로 불필요, 2026-07-24 사용자). */}
          {/* [머티리얼] 무대 모드에서는 이 슬래브의 배경을 없앤다 — 구 bg-card/95는 사실상 흰 판이라
              화면 폭 전체 × 하단 1/3을 덮었다. 장면 배경을 0.78로 열어놓고 그 앞을 가리던 구조.
              슬래브는 **크롬**이고 보여줄 것(카드 그림)은 그 위에 따로 있으므로, 판을 지우고
              카드만 장면 위에 뜨게 한다(2026-07-26 사용자 확정). 무대가 아닌 경로는 배경이
              없으므로 기존 흰 면을 그대로 둔다. */}
          {/* 🔴 **결제 패널은 맨 앞에 선다** — 편집장 2026-10-05 「결제창이 저렇게 겹치면 안 되고
               제일 앞에 있어야 하고」.
               `ChatPaywall` 은 z 도 position 도 없는 **일반 흐름**이라, 무대에서는 절대 배치된
               밀리(z-5)·「톡!」(z-8)·띠(z-10)·보드/카드(z-20)가 전부 그 **위로** 올라탄다.
               그래서 패널이 뜰 때만 이 칸을 올린다 — 어둠(z-25)보다 위, 편지(z-30)와 같은 층.
               ⚠️ 상시로 올리지 않는다: 평소 이 칸은 카드 밑에 있어야 하고, 늘 올려 두면
                  카드와 겹치는 순간 카드가 가려진다. */}
          <div
            className={`safe-bottom ${isStageMode ? "" : "bg-card/95 backdrop-blur-sm border-t border-border/50"}${
              chatPaywallOpen && isStageMode && isLivingStageEnabled() ? " relative z-30" : ""
            }`}
          >
            <div className="max-w-2xl lg:max-w-4xl mx-auto px-4 py-3 short:py-2">
              {/* [Q3 챗 페이월] 결제 게이트가 뜨면 **입력 영역을 대체한다** — 카드가 남아 있으면
                  그게 곧 우회로다(카드 탭 = 다음 턴 요청). 아래 두 분기에 `!chatPaywallOpen`을
                  건 것과 한 쌍이며, 서버 403 없이는 이 상태가 되지 않으므로 플래그 OFF에서는
                  이 블록도 아래 조건도 오늘과 동작이 같다.
                  🔴 화자는 **부모**다 — 아바타·말풍선·아이 호칭 금지(ChatPaywall 상단 주석). */}
              {chatPaywallOpen && (
                <ChatPaywall
                  /* [은퇴 2026-09-16] 여기 있던 재무장 `key`를 걷었다 — `ChatPaywall`에
                     리셋할 상태가 하나도 안 남았다(덧셈이 결제 시트로 갔다). 진짜 방어는
                     `CheckoutSheet`의 `useLayoutEffect`이고, 근거는 선언부 자리의 은퇴 주석. */
                  /* [2026-09-16 편집장 재판정] 초상 액자 대신 «아이가 고른 카드 한 줄»(정지).
                     아이가 이 이야기에서 고른 카드가 곧 증거다 — 새 이미지 생성 0장(카드 아트는
                     로컬 정적 에셋 재사용). Q3 시점이라 보통 3장이고, 0장이면 컴포넌트가 스스로
                     줄을 안 그린다(빈 칸만 있는 줄은 «로딩»으로 읽힌다 — PaywallChosenCards 주석).
                     ⚠️ 공전·별가루류를 여기 되돌리지 말 것 — 기각 판례가 MON-P0-001.md에 있다.
                     ⚠️ 이 prop은 `chatPaywallRenderWiring.test.ts` ⑭의 **창 앵커**이기도 하다 —
                        이름을 바꾸면 그 테스트의 ANCHOR도 함께 고칠 것(유일성 단언이 지킨다). */
                  pieces={selectTheaterPieces(theaterPiecesFromMessages(messages))}
                  onPay={openChatCheckout}
                  pending={chatCheckoutPending}
                  /* [ADR-0053 D2] 로그인 → 부모 게이트 → 결제. 판정은 `resolvePayGate`가
                     이미 하던 것을 그대로 쓴다 — 「결제 전에 로그인이 필요한가」의 단일 소스다.
                     `wait`을 로그인으로 접으면 세션 있는 부모가 첫 프레임에 로그인을 또
                     요구받는다(감사 P0-5). 그래서 세 상태를 그대로 넘긴다. */
                  step={(() => {
                    const g = resolvePayGate({ authLoading, isLoggedIn });
                    return g === "wait" ? "wait" : g === "login" ? "login" : "gate";
                  })()}
                  onLogin={() => {
                    // 나가기 전에 저장한다 — 저장 없이 나가면 돌아와도 이어할 것이 없다.
                    saveProgress();
                    void saveProgressToDb();
                    goToLoginForChat();
                  }}
                  /* 분자(gate_passed·dismissed)를 분모(shown)와 같은 단위로 센다 —
                     근거는 `chatPaywallFunnelScopeRef` 선언부 주석. */
                  funnelScope={chatPaywallFunnelScopeRef.current}
                  onDismiss={() => {
                    // 계측(chat_paywall_dismissed)은 ChatPaywall이 이미 보낸다 — 여기서 또
                    // 보내면 같은 탭 하나가 두 번 세어진다.
                    // 나가기 전에 저장한다 — 안 그러면 "나중에 할게요"가 이야기를 버리는 버튼이 된다.
                    saveProgress();
                    void saveProgressToDb();
                    navigate("/my-library");
                  }}
                />
              )}
              {/* D7: choicesReady = 마지막 버블 완료 후 choices 카드 표시 허가 */}
              {/* [빈 카드칸 2026-08-29] 로더도 카드도 없는 상태(리빌 편지 직후: 게이트는 열렸는데
                  카드는 아직 0장)에서 예전엔 빈 grid가 mb-3만큼 하단을 밀고 4초 서 있었다.
                  보여줄 것이 있을 때만 컨테이너를 그린다 — 아래 두 분기의 조건과 한 쌍이다. */}
              {/* 🔴 조건을 **함수 하나로** 모았다 — 밀리의 물러남이 같은 식을 쓴다(검수 2026-09-30).
                  종전엔 여기와 밀리가 서로 다른 식을 봐서, 탭 직후 카드는 없는데 밀리만 물러나 있었다. */}
              {!chatPaywallOpen && showBranchHintBulb && branchHintsOpen &&
                stageCardsVisible({
                  choicesReady,
                  fetching: branchHintsFetching,
                  optionCount: branchHintOptions.length,
                }) && (
                <div
                  className={
                    isStageMode && isLivingStageEnabled()
                      ? /* 🔴 [무대] 카드는 **확정 시안 자리**에 선다 — ADR-0060 표:
                           폰 좌 20 · 우 20 · 아래에서 24 / 데스크톱 좌 555 · 우 43 · 아래에서 20.

                           종전엔 이 표를 **한 번도 받은 적이 없었다.** 흐름에 그대로 떨어져
                           말풍선 띠와 겹쳤다 — 폰 390×844 실측(2026-10-01): 띠 205~395 ·
                           카드 217~451 → **178px 겹침.** 편집장이 「카드 위치도 이상하고」라고
                           두 번 말한 것이 이것이다.

                           ⚠️ 기준 상자(`offsetParent`)는 보드 **아래**에서 시작하지만 아랫변은
                              화면 아랫변과 같다 — 그래서 `bottom` 값은 시안 숫자 그대로 맞는다.
                              (같은 이유로 `top` 값은 안 맞는다 — 띠가 그 함정에 빠져 있었다.) */
                        "absolute bottom-[24px] left-[20px] right-[20px] z-20 " +
                        "grid grid-cols-1 sm:grid-cols-2 gap-[6px] " +
                        /* 🔴 데스크톱은 **폭을 고정**한다 — `left`+`right` 로만 묶으면 화면이 넓어질수록
                           상자가 넓어지고, 카드가 정사각형이라 **세로로도 자라** 말풍선 띠를 덮는다.
                           실측 2026-10-01: 1280×800 에서 카드 400~780(높이 380) vs 띠 아랫변 483
                           → **83px 겹침**(셋째 말풍선이 68px 가려졌다). 시안 기준(1100)에서만 재서
                           못 봤다. 502 = 시안의 그 폭(555~1057) 그대로이고, 오른쪽 끝 43 도 그대로다. */
                         /* 🔴 데스크톱 카드 폭 — 편집장 2026-10-05 「세로형이 좋아, 그냥 좀더 키우지, 띠를 좀더 줄여서도」.
                            **`md:` 는 502 그대로** 두고, **자리가 있는 화면에서만** 610 으로 키운다(카드 한 장 246→300).
                            세로형 그대로다. 왜 `md:` 로 키우면 안 되는지(아이패드 가로 1024 가 깨졌다)와 높이 조건이
                            왜 붙는지 = `stageWideCards.ts` 주석. 검수 FAIL 로 잡힌 회귀다.
                            ⚠️ 이 값은 띠·「톡!」 큐와 **한 쌍이 아니라 한 셋**이다 — 세 값이 다 그 파일에 모여 있다.
                            실측(1280×800, 610 적용): 카드 위 436 · 띠 아래 420 · 사이 16px · 카드 왼끝 627 > 밀리 464. */
                        `md:bottom-[20px] md:left-auto md:w-[502px] ${WIDE_CARD_BOARD_W} md:right-[43px] md:gap-[10px]`
                      : "mb-3 short:mb-1 grid grid-cols-1 sm:grid-cols-2 gap-2"
                  }
                >
                  {branchHintsFetching && branchHintOptions.length < 2 ? (
                    <div className="col-span-full rounded-2xl border border-border/60 bg-muted/30 px-4 py-3 text-sm text-muted-foreground flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                      {chatShellCopy(chatLanguageRef.current).loadingChoices}
                    </div>
                  ) : branchHintOptions.length === 2 ? (
                    <div className="col-span-full space-y-2">
                      {/* [2026-07-26 사용자] 질문 문구 제거 — 카드 그림이 이미 "무엇을 고르는지"를 말한다.
                        말풍선에서 방금 물어본 것을 라벨로 한 번 더 반복할 필요가 없다. */}
                      <ChoiceCards
                        /* 무대에서는 바깥 상자가 이미 ADR-0060 치수다 — 안쪽에서 또 줄이면 이중이다. */
                        stageSized={isStageMode && isLivingStageEnabled()}
                        options={branchHintOptions}
                        theme={storyTheme}
                        disabled={isLoading || gameSlot !== null}
                        playSfx={sfx.play}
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
                        //
                        // [ADR-0045 · 2026-08-30] 리빌 문구도 **여기서** 같이 굽는다.
                        //   편지가 열리는 시각의 실제 바닥은 초상이 아니라 이 문구의 **낭독 끝**이다
                        //   (`waitForIdle`). 그런데 종전에는 카드가 화면에 붙는 순간에야 합성이
                        //   시작돼, 첫 아이는 발화 전에 합성 1.9초를 통째로 기다렸다(실측).
                        //   카드가 뜬 뒤 아이가 고르는 몇 초가 그 합성을 흡수한다.
                        //   ⚠️ 라벨보다 **뒤**에 붙인다 — prefetch는 순차라, 앞에 두면 아이가
                        //      곧바로 탭했을 때 카드 낭독이 이 문구 뒤로 밀린다.
                        //   ⚠️ 이미 리빌을 본 뒤에는 넣지 않는다(캐시 히트라 무해하지만, 의도를 코드로).
                        onPrefetchLabels={
                          readAloud
                            ? (labels) => {
                                void questionAudio.prefetch(
                                  hasShownCharacterReveal ? labels : [...labels, characterRevealText(chatLanguageRef.current)],
                                );
                              }
                            : undefined
                        }
                        onSelect={(option) => {
                          // [ADR-0042] 카드 탭은 더 이상 게임을 띄우지 않는다 — 답이 먼저 확정되고(아래 handleSendMessage),
                          //   슬롯이 있으면 그 안의 보류 훅이 한마디 + [게임하기][건너뛰기]를 띄운다.
                          if (isSproutLevel && isCompanionChatEnabled()) {
                            // [보상 순간 B] 장면 완성(Q2/4/6/8/10) → 중앙 조각 팡(MomentReward) → 하단 트래커에 꽂힘.
                            //   홀수 질문(장면 미완성)은 마스코트 리액션만.
                            /* 🔴 [살아 있는 무대] 조각은 «매 질문» 날아간다(편집장 확정 2026-09-30).
                               보석 5개는 2·4·6·8·10 만 받았는데 보드는 열 칸이라 리듬이 어긋난다.
                               날아가는 것도 보석이 아니라 «방금 고른 카드»다.
                               🔴 판정은 `planMoment`(순수·유닛테스트)가 한다 — 여기서 손으로 계산하면
                                  「몇 번째 조각인가」와 「마지막인가」가 섞여 Q9 에 책이 터진다. */
                            const plan = planMoment(currentQuestion, isLivingStageEnabled());
                            if (plan != null) {
                              setMoment(plan.sceneIndex);
                              setMomentSlot(plan.slotIndex);
                              setMomentFinale(plan.finale);
                              /* 그림이 없는 카드(id 없음)면 보석이 날아간다 — 폴백을 없애지 않는다. */
                              const cardArt = choiceCardArt(option);
                              setMomentArt(plan.slotIndex !== null && cardArt.kind === "image" ? cardArt.src : null);
                              /* 완료멘트 지연 계약(revealFinale)은 «마지막»에만 세운다. */
                              if (plan.finale) interstitialOpenRef.current = true;
                            } else if (hasShownCharacterReveal) {
                              // [편집장 2026-08-31] **리빌 전에는 리액션이 얼굴을 먼저 보여주지 않는다.**
                              //   리액션은 `character.imageUrl`을 원형으로 띄우는데, Q1 답 직후는
                              //   그 초상이 아직 없거나(백그라운드 생성) 방금 붙은 참이라
                              //   «하얀 동그라미»가 튀었다. 그리고 바로 다음 박자에 같은 얼굴을
                              //   편지가 제대로 데려온다(ADR-0045) — 리허설이 본편을 앞질렀던 셈이다.
                              //   그래서 조건은 «Q1인가»가 아니라 «아이가 이미 만난 얼굴인가»로 건다.
                              //   (리빌은 Q1 또는 마감 Q2에 뜨므로, 이 게이트는 Q3부터 열린다.)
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
              {!chatPaywallOpen && showBranchHintBulb && !isCompanionChatEnabled() && (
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
      {/* [Q3 챗 페이월] 결제 시트 — 미리보기 화면과 **같은 컴포넌트**다(결제 경로 한 벌).
          🔴 [2026-09-16] **어른 확인은 여기서 받는다** — `adultVerifiedInitially`를 안 넘긴다.
          종전엔 `ChatPaywall`이 결제 버튼 앞에서 먼저 받아 「통과 상태로」 열었는데, 편집장
          지시로 순서가 «가격 먼저 → 누르면 어른 확인»으로 바뀌었다(PR #1472). 이제 챗 경로의
          어른 확인은 **이 시트가 유일한 자리**다 — 그 배선은 `chatPaywallRenderWiring` ⑯이 잠근다.
          storyId는 ref로 준다 — sessionStorage의 dbStoryId는 **이전 이야기의 것**일 수 있다
          (이 화면은 핸드오프 때만 그 키를 쓴다). 백업 콜백은 넘기지 않는다: 아직 책이 없다.

          🔴 [Fix round 1 — "flags OFF ⇒ 동일" 보강] `chatPaywallOpen || checkoutOpen`일 때만
          마운트한다. `PreviewStory`와 달리 이 화면은 **플래그가 꺼지면 이 트리 전체가
          영원히 안 열린다** — 그런데 종전처럼 무조건 마운트해 두면 `CheckoutSheet` 내부의
          `useAuth()`가 플래그와 무관하게 매 챗 세션마다 추가로 `getSession()` 호출 + 자체
          `onAuthStateChange` 구독을 하나 더 열고(`useAuth`는 컨텍스트가 아니라 컴포넌트별
          상태다 — `useAuth.ts` 주석), Radix Dialog 루트도 함께 선다. 렌더된 DOM은 이미
          닫힌 상태라 똑같아 보이지만 **런타임은 같지 않다** — "플래그 OFF ⇒ 동일"이 이
          브랜치 전체가 기대는 불변식이라, 여기서도 지킨다. `checkoutOpen`은 항상
          `chatPaywallOpen`이 먼저 켜진 뒤에만 켜지므로(`openChatCheckout`), 이 조건은
          "결제 시트가 필요해진 적이 있다"와 같다 — 열렸다가 결제 성공으로 둘 다 같은 틱에
          꺼지면(`resumeChatAfterPayment`) 그대로 언마운트되어 닫힘 전환 애니메이션은
          생략되지만, 그 순간은 이미 챗으로 복귀하는 더 큰 화면 전환이 겹치는 자리라 무해하다. */}
      {(chatPaywallOpen || checkoutOpen) && (
        <CheckoutSheet
          key={checkoutRemountKey}
          open={checkoutOpen}
          onOpenChange={setCheckoutOpen}
          resolveStoryId={() => dbStoryIdRef.current}
          storyTitle={storyTitle}
          authorName={customCharacter?.authorName}
          /* [점화 Phase 1 Task 2] 챗 페이월 화면 — Q4 시점엔 책이 아직 없어 레거시(즉시인도)
             문구를 못 쓴다. `checkoutProduct.ts`의 `CHECKOUT_VALUE_STACK_CHAT_PAYWALL`·
             `CheckoutSheet.tsx`의 `DIALOG_TITLE_CHAT_PAYWALL` 주석 참조. */
          variant="chatPaywall"
          /* 🔴 [2026-09-16 편집장 지시 · 결정 6] `adultVerifiedInitially`를 **뺐다**(=false).
             종전엔 `ChatPaywall`이 결제 버튼 **앞**에 덧셈을 세워서 두 번 풀지 않게 하려고
             true였는데, 순서가 «가격 먼저 → 누르면 어른 확인»으로 바뀌면서 그 전제가 사라졌다.
             이제 챗 경로의 어른 확인은 **시트가 유일한 자리**다 — true로 되돌리면 결제창이
             어른 확인 없이 열린다(민법 5조 · ADR-0053 D6). `chatPaywallFlow.test.tsx`가 잠근다. */
          onAlreadyPaid={() => {
            // 서버가 "이미 결제된 책"이라고 답한 경우 — 결제창은 안 열렸다. 시트를 닫고
            // 그대로 이야기를 잇는다(책으로 보내지 않는다 — 그 책은 아직 안 쓰였다).
            toast({ title: "이미 결제된 이야기예요", description: "이어서 만들어 볼게요." });
            resumeChatAfterPayment();
          }}
          onPaid={resumeChatAfterPayment}
        />
      )}
      {reaction && <MascotReaction reaction={reaction.r} imageUrl={character?.imageUrl} />}
      {/* [보상 순간 B] 장면 완성 순간 — 중앙에서 조각이 팡(파티클·링·라벨) → 하단 트래커 슬롯으로 날아가 꽂힘.
          착지 순간: '반짝'음 + 트래커 채움. 5번째(Q10)는 착지 후 책 탄생(SceneInterstitial)으로 이어진다. */}
      {isStageMode && moment !== null && (
        // 착지 = 정상은 onLanded(애니 완료), 실패 시 위 안전망 타이머 — 둘 다 landPiece(멱등)로 한 번만.
        // 5번째 착지 → 책 탄생(interstitialOpenRef는 핸들러에서 이미 동기 세팅됨 — 완료멘트 지연 계약).
        <MomentReward
          sceneIndex={moment}
          slotIndex={momentSlot ?? undefined}
          art={momentArt ?? undefined}
          /* 「이야기 조각!」 글자는 무대에서 끈다 — 보드가 이미 «무엇을 골랐나»를 말한다
             (편집장 확정 2026-09-30: 배지 없이). */
          showLabel={momentSlot === null}
          grand={momentFinale}
          onLanded={() => landPiece(moment, momentFinale)}
        />
      )}
      {/* ── [게임 배선] 게임 오버레이 ──
           형제 오버레이(fixed z-50)다. 챗 트리를 교체하지 않는다 — 조각 트래커([data-reward-slot])가
           DOM에 남아 있어야 MomentReward의 좌표 조회가 정상이다(보상 순간 B). 게임은 홀수 질문(Q5)이라
           게임 직후 sceneIndex=null → 조각 순간 없음. 조각 연출은 게임 종료 후이니 z 충돌 없다.
           ⚠️ exit 애니메이션을 쓰지 않는다 — 셸이 남은 채 리렌더가 계속되면
              D8의 1회성 가드가 뚫릴 수 있다(복귀의 닫는 신호는 소리(sfxGameClose)가 담당, ADR-0016·0042). */}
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
              /* [ADR-0048 후속] 게임 주인공 = **밀리**(아이 캐릭터 아님, 편집장 확정 2026-08-30).
                 게임마다 자세가 달라야 하므로 그림은 `gameHero.ts` 한 곳에서 고른다 —
                 달리는 밀리가 기본이고, 표에 등록된 게임만 다른 자세로 떨어진다. */
              characterSrc={milliHeroFor(gameSlot.game)}
              obstacleArt={gameSlot.obstacleArt}
              lureArt={gameSlot.lureArt}
              clearTone={GAME_CLEAR_TONE[gameSlot.game]}
              /* [영어 챗 P5] 게임 화면의 글자 다섯 개도 이 판의 언어를 따른다.
                 🔴 `storyLanguage`가 아니라 **서버가 정한 언어**다 — 플래그는 Edge 시크릿이라
                    프런트가 모른다(챗 문구에서 같은 함정을 재현해 잡았다). */
              language={chatLanguageRef.current}
              // 진입 시연 — 시범 범위(dodge) 밖이면 null이라 시연 단계가 아예 없다(introDemo.ts)
              introGesture={introGestureFor(gameSlot.game)}
              onContinue={finishGame}
            />
          </GameErrorBoundary>
        </div>
      )}
      {interstitialScene !== null && (
        <SceneInterstitial
          language={chatLanguageRef.current}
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
