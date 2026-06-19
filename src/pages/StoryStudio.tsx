import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChatBubble } from "@/components/ChatBubble";
import {
  ArrowLeft,
  Send,
  Save,
  BookOpen,
  CheckCircle2,
  Lightbulb,
  Loader2,
  ImageIcon,
  MessageCircle,
} from "lucide-react";
import { DIGITAL_STORY_PRODUCT } from "@/lib/checkoutProduct";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import * as React from "react";
import { useToast } from "@/hooks/use-toast";
import { builtInCharacters, BuiltInCharacter, type BuiltInCharacterId } from "@/lib/characterModels";
import { Character, toEdgeCharacterPayload, type StoryBible as BookStoryBible, type FactPack, type PageOutline, type ConsistencyChecks, type StoryCreationData } from "@/lib/bookTypes";
import { Progress } from "@/components/ui/progress";
import { saveStory, updateSavedStory, SavedStory } from "@/lib/storyStorage";
import { getOrCreateInProgressStory, saveProgress as dbSaveProgress, completeStory as dbCompleteStory, loadInProgress, type ProgressPayload } from "@/lib/storyPersistence";
import type { Json } from "@/integrations/supabase/types";
import { getQuestionCountForLevel, FREE_QUESTION_LIMIT, PREVIEW_AFTER_QUESTION } from "@/lib/storyConstants";
import { stripQuestionForStoryHints } from "@/lib/questionTextForHints";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

type PreviewOfferPhase = "choice" | "generating" | "done" | "skipped";

interface Message {
  id?: string;
  text: string;
  isAI: boolean;
  /** 4번째 질문 직후 채팅 안 미리보기 카드 */
  block?: "preview-offer";
  previewPhase?: PreviewOfferPhase;
  previewProgress?: number;
  previewProgressLabel?: string;
  previewStoryText?: string;
  previewImageUrl?: string;
}

/** 짝수 인덱스=AI 가정은 미리보기 등 연속 AI 메시지에서 깨짐 → 순회로 Q/A만 추출 */
function getLastStoryQuestionMessage(msgs: Message[]): Message | null {
  for (let i = msgs.length - 1; i >= 0; i--) {
    const m = msgs[i];
    if (m.isAI && m.block !== "preview-offer") return m;
  }
  return null;
}

/**
 * story-questions용 이전 답변 목록. 미리보기 카드(block)는 질문으로 치지 않음.
 * `pendingAnswer`: 아직 state에 안 올라간 방금 보낸 사용자 답(맨 마지막 열린 질문용).
 */
function buildStoryQuestionPairsForApi(
  msgs: Message[],
  pendingAnswerForOpenQuestion: string | null,
): Array<{ question: string; answer: string }> {
  const pairs: Array<{ question: string; answer: string }> = [];
  let pendingQ: string | null = null;

  for (const m of msgs) {
    if (m.isAI && m.block !== "preview-offer") {
      pendingQ = m.text;
    } else if (!m.isAI) {
      if (pendingQ !== null) {
        pairs.push({ question: pendingQ, answer: m.text });
        pendingQ = null;
      }
    }
  }
  const pending = pendingAnswerForOpenQuestion?.trim();
  if (pendingQ !== null && pending) {
    pairs.push({ question: pendingQ, answer: pending });
  }
  return pairs;
}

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

/** 결제 직전 sessionStorage용 — data URL 등으로 setItem/JSON 실패 방지 */
function jsonStringifyStoryInProgressForSession(value: unknown): string {
  return JSON.stringify(value, (_key, v) => {
    if (typeof v === "string" && v.startsWith("data:") && v.length > 24_000) {
      return "[stripped-data-url]";
    }
    return v;
  });
}

// Convert custom Character to BuiltInCharacter format
const convertToBuiltInCharacter = (character: Character, title: string, theme: string): BuiltInCharacter => {
  const typeDescriptions: Record<string, string> = {
    'child': '어린이',
    'animal': '동물',
    'dinosaur': '공룡',
    'fairy': '요정',
    'robot': '로봇',
    'wizard': '마법사',
  };

  return {
    id: 'custom' as BuiltInCharacterId,
    name: character.name,
    description: `${typeDescriptions[character.type]} 친구`,
    color: 'from-primary to-secondary',
    emoji: '✨',
    imageUrl: character.avatarImageUrl,
    intro: `${character.name}는 ${typeDescriptions[character.type]} 친구예요. 시그니처 아이템은 ${character.signatureItem}이에요!`,
    personality: '따뜻하고 상냥해요',
    dream: `${theme} 이야기 속에서 멋진 모험을 하고 싶어요!`,
    likes: '새로운 모험, 친구들과 놀기, 재미있는 이야기',
  };
};

const fetchWithTimeout = async (url: string, init: RequestInit, timeoutMs: number) => {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timeoutId);
  }
};

/** Backend 영문 에러 메시지를 사용자 친화 한국어로 변환 */
const friendlyErrorDescription = (rawMessage: string | undefined, fallback: string): string => {
  if (!rawMessage) return fallback;
  // OpenAI 또는 5xx 관련 영문 메시지 → 친화 메시지
  if (/openai/i.test(rawMessage) || /error:\s*5\d\d/i.test(rawMessage) || /API error/i.test(rawMessage)) {
    return "AI가 잠시 멈칫했어요. 다시 시도해주세요.";
  }
  // timeout/abort
  if (/timeout|abort/i.test(rawMessage)) {
    return "응답이 늦어지고 있어요. 다시 시도해주세요.";
  }
  return rawMessage;
};

const DEFAULT_BRANCH_CHOICES: [string, string] = ["앞으로 가볼래!", "여기서 잠깐 볼래!"];

type BranchHintType = "direction" | "answer";

function isBadHintChoiceString(s: string): boolean {
  const u = String(s ?? "").trim();
  if (!u) return true;
  if (/^```/.test(u)) return true;
  if (/^\s*json\s*$/i.test(u)) return true;
  if (/^\[/.test(u)) return true;
  return false;
}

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
): Promise<{ hintsList: [string, string]; hintType: BranchHintType }> {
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
  const fallback = (): { hintsList: [string, string]; hintType: BranchHintType } => ({
    hintsList: [...DEFAULT_BRANCH_CHOICES],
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
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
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
        }),
      },
      25_000,
    );
    const tFirstByte = performance.now();
    console.log(`[FE story-hints Q${currentQuestionNumber}] TTFB=${(tFirstByte - tStart).toFixed(0)}ms`);
    if (!res.ok) return fallback();
    const data = await res.json();
    const list = Array.isArray(data.hintsList)
      ? data.hintsList.map((x: unknown) => String(x).trim()).filter(Boolean)
      : [];
    const cleaned = list.filter((h) => !isBadHintChoiceString(h));
    const ht: BranchHintType = data.hintType === "answer" ? "answer" : "direction";
    if (cleaned.length >= 2) {
      console.log(`[FE story-hints Q${currentQuestionNumber}] TOTAL=${(performance.now() - tStart).toFixed(0)}ms`);
      return { hintsList: [cleaned[0], cleaned[1]], hintType: ht };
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
): Promise<{ hintsList: [string, string]; hintType: BranchHintType }> {
  if (!ctx.character) {
    return { hintsList: [...DEFAULT_BRANCH_CHOICES], hintType: "direction" };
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
  
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const characterId = searchParams.get('character');
  
  // Get character from location state (custom) or builtInCharacters
  const customCharacter = location.state?.character as Character | undefined;
  const storyTitle = location.state?.title as string | undefined;
  const storyTheme = location.state?.theme as string | undefined;
  const storyLanguage = location.state?.language as string | undefined;
  const storyLevel = location.state?.level as string | undefined;
  
  // Check if returning from checkout with payment
  useEffect(() => {
    let resumeTimeoutId: ReturnType<typeof setTimeout> | null = null;

    if (location.state?.hasPaid) {
      setHasPaid(true);
      sessionStorage.setItem('hasPaid', 'true');
      
      // Restore story state and continue conversation
      const saved = sessionStorage.getItem('storyInProgress');
      if (saved) {
        try {
          const data = JSON.parse(saved);
          if (data.messages) setMessages(data.messages);
          if (data.currentQuestion) setCurrentQuestion(data.currentQuestion);
          if (data.answers) setAnswers(data.answers);
          if (data.storyBible) setStoryBible(data.storyBible);
          setIsLoading(false);
          
          // Resume: generate next question after payment
          resumeTimeoutId = setTimeout(() => {
            resumeAfterPayment(data);
          }, 500);
        } catch (e) {
          console.error('Failed to restore story:', e);
        }
      }
    }

    return () => {
      if (resumeTimeoutId) clearTimeout(resumeTimeoutId);
    };
  }, [location.state?.hasPaid]);
  
  const character: BuiltInCharacter | null = customCharacter 
    ? convertToBuiltInCharacter(customCharacter, storyTitle || '', storyTheme || '')
    : (characterId ? builtInCharacters.find(c => c.id === characterId) || null : null);
  
  const [messages, setMessages] = useState<Message[]>([]);
  const [userInput, setUserInput] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [currentQuestion, setCurrentQuestion] = useState(1);
  const [currentStoryId, setCurrentStoryId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Array<{ question: string; answer: string }>>([]);
  const [showTitleSelection, setShowTitleSelection] = useState(false);
  const [storySummary, setStorySummary] = useState('');
  const [titleSuggestions, setTitleSuggestions] = useState<string[]>([]);
  const [selectedTitle, setSelectedTitle] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  // v4.0: Enhanced summary data
  const [factPack, setFactPack] = useState<FactPack | null>(null);
  const [outline20, setOutline20] = useState<PageOutline[]>([]);
  const [storyBible, setStoryBible] = useState<BookStoryBible | null>(() => location.state?.storyBible ?? null);
  const [consistencyChecks, setConsistencyChecks] = useState<ConsistencyChecks | null>(null);
  /** 요약 storyBible로 덮어써도 유지 — 캐릭터 Step2 시각 앵커(초상·화풍). 20p·미리보기 이미지 일관성에 사용 */
  const visualAnchorBibleRef = useRef<unknown>(location.state?.storyBible ?? null);
  // Phase 2: DB write-through — 진행중 동화를 sessionStorage뿐 아니라 DB에도 영속화 (탭닫기/기기변경 복원용)
  const dbStoryIdRef = useRef<string | null>(null);
  const creatingDbRef = useRef(false);
  // Phase 2: MyLibrary '이어하기'로 들어온 진행중 동화 복원을 1회만 수행
  const didResumeRef = useRef(false);

  useEffect(() => {
    const vb = (location.state as { storyBible?: BookStoryBible } | undefined)?.storyBible;
    if (vb && typeof vb === "object" && vb.visualAnchor) {
      visualAnchorBibleRef.current = vb;
    }
  }, [location.state]);
  /** 4번째 질문 직후 미리보기에 쓸 Q&A 스냅샷 (답 3개) */
  const previewEligibleAnswersRef = useRef<Array<{ question: string; answer: string }> | null>(null);
  /** Q3 답 후 미리보기만 보여주고, 선택 뒤 story-questions(Q4) 호출에 쓸 컨텍스트 */
  const pendingQ4AfterPreviewRef = useRef<Array<{ question: string; answer: string }> | null>(null);
  const [hasShownPreviewSample, setHasShownPreviewSample] = useState(false);
  const [showPaymentPrompt, setShowPaymentPrompt] = useState(false);
  const [hasPaid, setHasPaid] = useState(() => sessionStorage.getItem('hasPaid') === 'true');

  useEffect(() => {
    if (hasPaid && showPaymentPrompt) setShowPaymentPrompt(false);
  }, [hasPaid, showPaymentPrompt]);

  /** story-hints 백그라운드 결과(0 또는 2개). 직접입력 왼쪽 전구로만 펼쳐서 사용 */
  const [branchHintOptions, setBranchHintOptions] = useState<string[]>([]);
  const [branchHintType, setBranchHintType] = useState<BranchHintType>("direction");
  const [branchHintsFetching, setBranchHintsFetching] = useState(false);
  // 기본 숨김 — 아이가 먼저 스스로 답하게(공동저자) + 힌트 생성 지연을 가림. 💡 전구 클릭 시 표시(이미 prefetch돼 즉시).
  const [branchHintsOpen, setBranchHintsOpen] = useState(false);
  const branchHintsRequestGenRef = useRef(0);
  const ageGroup: '4-6' | '6-8' =
    storyLevel === 'strong' || storyLevel === '6-8' ? '6-8' : '4-6';
  const writerLevel: 'sprout' | 'strong' = ageGroup === '4-6' ? 'sprout' : 'strong';
  const totalQuestions = getQuestionCountForLevel(writerLevel);
  const freeQuestionLimit = FREE_QUESTION_LIMIT;
  const isSproutLevel = ageGroup === '4-6';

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

  /** 질문 수신 후 story-hints만 백그라운드로 — 로딩 스피너는 질문용만 유지 */
  const prefetchBranchHints = (
    questionPlain: string,
    previousAnswersForCtx: Array<{ question: string; answer: string }>,
  ) => {
    const gen = ++branchHintsRequestGenRef.current;
    setBranchHintsOpen(false); // 새 질문마다 힌트 숨김 — 클릭(💡) 시에만 표시
    setBranchHintsFetching(true);
    setBranchHintOptions([]);
    setBranchHintType("direction");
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
      setBranchHintOptions([res.hintsList[0], res.hintsList[1]]);
      setBranchHintType(res.hintType);
      setBranchHintsFetching(false);
    });
  };

  /** Edge/OpenAI 요청 크기 제한 — data URL·거대 storyBible로 1MB+ 본문이 가면 500·타임아웃 */
  const slimStoryBibleForPreviewApi = (bible: unknown): Record<string, unknown> | undefined => {
    if (!bible || typeof bible !== "object") return undefined;
    const b = bible as Record<string, unknown>;
    const va = b.visualAnchor as Record<string, unknown> | undefined;
    let selectedImageUrl: string | undefined;
    if (va && typeof va.selectedImageUrl === "string") {
      const u = va.selectedImageUrl.trim();
      if (u.startsWith("data:")) selectedImageUrl = undefined;
      else if (u.length > 2000) selectedImageUrl = u.slice(0, 2000);
      else if (u.length > 0) selectedImageUrl = u;
    }
    const slimVa =
      va && typeof va === "object"
        ? {
            description:
              typeof va.description === "string" ? va.description.slice(0, 2000) : undefined,
            signatureFeatures: Array.isArray(va.signatureFeatures)
              ? va.signatureFeatures.slice(0, 15).map((x) => String(x).slice(0, 200))
              : undefined,
            artStyle: typeof va.artStyle === "string" ? va.artStyle.slice(0, 800) : undefined,
            selectedImageUrl,
          }
        : undefined;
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

  /** Q1~Q3를 한 삽화 프롬프트로 합침 + 페이지 API + 이미지 API */
  const runPreviewSamplePipeline = async (
    qa: Array<{ question: string; answer: string }>,
    onLabel: (label: string) => void,
  ): Promise<{ storyText: string; imageUrl: string }> => {
    if (!character) throw new Error("캐릭터 정보가 필요해요");
    if (qa.length < 3) throw new Error("질문/답 3개가 필요해요");

    const anchorBible = visualAnchorBibleRef.current ?? storyBible;
    const previewBiblePayload = slimStoryBibleForPreviewApi(anchorBible);
    const referenceImageUrl = getPreviewReferenceImageUrl();
    const referenceImageDataUrl = pickCharacterPortraitDataUrl(anchorBible, customCharacter);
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

    onLabel("세 가지 이야기를 한 장면으로 합치는 중…");
    const previewRes = await fetchWithTimeout(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-preview-pages`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({
          theme: storyTheme || "adventure",
          bookLanguage: storyLanguage || "ko",
          storyLevel: storyLevel || "sprout",
          character: characterForPreview,
          storyBible: previewBiblePayload,
          allAnswers: slimPreviewAnswers(qa),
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

    const pageSceneDescription = `Single full-bleed children's storybook illustration. Exactly ONE protagonist (the Story Bible hero). No duplicate copies of the main character. No triptych, split panels, or repeated hero figures.\n\n${rawScene}`.slice(
      0,
      12_000,
    );

    onLabel("삽화를 그리는 중… (1~2분 정도 걸릴 수 있어)");
    const imgRes = await fetchWithTimeout(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-images`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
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
    const url = imgData?.imageUrl;
    if (typeof url !== "string" || url.length < 10) {
      throw new Error("이미지 응답 형식이 올바르지 않아요");
    }
    onLabel("완료!");
    return {
      storyText: summaryStoryText || rawScene.slice(0, 800),
      imageUrl: url,
    };
  };

  const flushPendingQ4AfterPreview = React.useCallback(async () => {
    const ctx = pendingQ4AfterPreviewRef.current;
    if (!ctx) return;
    pendingQ4AfterPreviewRef.current = null;
    if (!character) {
      pendingQ4AfterPreviewRef.current = ctx;
      return;
    }

    const nextQuestion = PREVIEW_AFTER_QUESTION;
    setIsLoading(true);
    // Sprint 3.3 진단 — Q4 story-questions latency
    const tStart = performance.now();
    try {
      const response = await fetchWithTimeout(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/story-questions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            previousAnswers: ctx,
            currentQuestionNumber: nextQuestion,
            totalQuestions,
            character: toEdgeCharacterPayload(character, customCharacter),
            storyTheme: storyTheme || "adventure",
            storyLevel: storyLevel || "sprout",
          }),
        },
        45_000,
      );
      const tFirstByte = performance.now();
      console.log(`[FE story-questions Q${nextQuestion}] TTFB=${(tFirstByte - tStart).toFixed(0)}ms`);

      if (!response.ok) {
        pendingQ4AfterPreviewRef.current = ctx;
        if (response.status === 429) {
          toast({
            title: "잠시만 기다려주세요",
            description: "요청이 너무 많습니다. 잠시 후 다시 시도해주세요.",
            variant: "destructive",
          });
        } else if (response.status === 402) {
          toast({
            title: "AI 크레딧 부족",
            description:
              "AI 기능을 사용하려면 크레딧이 필요합니다. Settings → Workspace → Usage에서 크레딧을 충전해주세요.",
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
            title: "오류",
            description: friendlyErrorDescription(errMsg, "질문을 불러오지 못했어요. 다시 시도해주세요."),
            variant: "destructive",
          });
        }
        return;
      }

      const data = await response.json();
      const displayText = stripChoiceLines((data.question || "").trim());

      setMessages((prev) => [
        ...prev,
        {
          id: `ai-q-${nextQuestion}`,
          text: displayText,
          isAI: true,
        },
      ]);
      setCurrentQuestion(4);
      prefetchBranchHints(displayText, ctx);
      // Sprint 3.3 진단 — full latency (TTFB + parse)
      console.log(`[FE story-questions Q${nextQuestion}] TOTAL=${(performance.now() - tStart).toFixed(0)}ms`);
    } catch (error) {
      pendingQ4AfterPreviewRef.current = ctx;
      console.error("flushPendingQ4AfterPreview:", error);
      toast({
        title: "연결 오류",
        description: error instanceof Error ? error.message : "네트워크를 확인해주세요.",
        variant: "destructive",
      });
    } finally {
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
  ]);

  const patchMessageById = (id: string, patch: Partial<Message>) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const handlePreviewOfferSkip = (messageId: string) => {
    setHasShownPreviewSample(true);
    patchMessageById(messageId, {
      previewPhase: "skipped",
      block: undefined,
      text: "알겠어! 그럼 이야기 계속 이어갈게.",
      previewProgress: undefined,
      previewProgressLabel: undefined,
    });
    void flushPendingQ4AfterPreview();
  };

  const handlePreviewOfferGenerate = async (messageId: string) => {
    const qa = previewEligibleAnswersRef.current;
    if (!qa || qa.length < 3) {
      toast({
        title: "아직 프리뷰를 만들 수 없어요",
        description: "질문/답을 3번까지 진행한 뒤 다시 시도해줘.",
        variant: "destructive",
      });
      return;
    }
    patchMessageById(messageId, {
      previewPhase: "generating",
      previewProgress: 4,
      previewProgressLabel: "준비 중…",
    });

    let tick = 4;
    const progressIv = window.setInterval(() => {
      tick = Math.min(tick + 1.1, 92);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId && m.previewPhase === "generating"
            ? { ...m, previewProgress: Math.round(tick) }
            : m,
        ),
      );
    }, 650);

    try {
      const result = await runPreviewSamplePipeline(qa, (label) => {
        patchMessageById(messageId, { previewProgressLabel: label });
      });
      setHasShownPreviewSample(true);
      patchMessageById(messageId, {
        previewPhase: "done",
        previewProgress: 100,
        previewProgressLabel: "완료",
        previewStoryText: result.storyText,
        previewImageUrl: result.imageUrl,
        text: "여기까지 이야기를 한 장으로 그려봤어. 마음에 들면 계속 이야기해도 돼!",
      });
      void flushPendingQ4AfterPreview();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      toast({ title: "삽화 미리보기 생성 실패", description: msg, variant: "destructive" });
      patchMessageById(messageId, {
        previewPhase: "choice",
        previewProgress: 0,
        previewProgressLabel: undefined,
      });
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
        variant: "destructive",
      });
      return;
    }
    const id = `preview-offer-dev-${Date.now()}`;
    previewEligibleAnswersRef.current = qa;
    setMessages((prev) => [
      ...prev,
      {
        id,
        text: "지금까지 만든 이야기를 그림 한 장으로 미리 볼까?",
        isAI: true,
        block: "preview-offer",
        previewPhase: "choice",
      },
    ]);
  };

  // Resume conversation after returning from payment
  const resumeAfterPayment = async (data: StoryCreationData) => {
    if (!character) return;
    const nextQ = (data.currentQuestion || freeQuestionLimit) + 1;
    setIsLoading(true);
    try {
      const previousAnswers = buildStoryQuestionPairsForApi(
        (data.messages || []) as Message[],
        null,
      );

      const response = await fetchWithTimeout(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/story-questions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            previousAnswers,
            currentQuestionNumber: nextQ,
            totalQuestions,
            character: toEdgeCharacterPayload(character, customCharacter),
            storyTheme: storyTheme || 'adventure',
            storyLevel: storyLevel || 'sprout',
          }),
        },
        45_000
      );

      if (response.ok) {
        const responseData = await response.json();
        const displayText = stripChoiceLines((responseData.question || "").trim());
        const isLastQuestionTurn = nextQ === totalQuestions;
        const questionTextForDisplay = isLastQuestionTurn
          ? `이제 마지막 질문이야. 천천히 마무리해보자!\n\n${displayText}`
          : displayText;
        const shouldOfferInlinePreview =
          !hasPaid && nextQ === PREVIEW_AFTER_QUESTION && !hasShownPreviewSample;
        const previewQaOk =
          shouldOfferInlinePreview && previousAnswers.length >= 3
            ? previousAnswers.slice(0, 3)
            : null;
        previewEligibleAnswersRef.current = previewQaOk;
        const previewOfferId = previewQaOk ? `preview-offer-${Date.now()}` : null;

        setMessages((prev) => {
          const nextMsgs: Message[] = [
            ...prev,
            {
              id: `ai-q-${nextQ}`,
              text: questionTextForDisplay,
              isAI: true,
            },
          ];
          if (previewOfferId) {
            nextMsgs.push({
              id: previewOfferId,
              text: "지금까지 만든 이야기를 그림 한 장으로 미리 볼까?",
              isAI: true,
              block: "preview-offer",
              previewPhase: "choice",
            });
          }
          return nextMsgs;
        });
        setCurrentQuestion(nextQ);
        prefetchBranchHints(displayText, previousAnswers);
      } else {
        let detail = "";
        try {
          const errBody = await response.json();
          detail = typeof errBody?.error === "string" ? errBody.error : "";
        } catch {
          /* ignore */
        }
        toast({
          title: "다음 질문을 불러오지 못했어요",
          description:
            detail ||
            (response.status === 429
              ? "요청이 너무 많아요. 잠시 후 다시 시도해주세요."
              : response.status === 402
                ? "AI 크레딧이 부족해요."
                : `잠시 후 다시 시도해주세요. (${response.status})`),
          variant: "destructive",
        });
        setMessages((prev) => [
          ...prev,
          {
            text: "잠깐 연결이 끊겼어. 아래에 답을 한 번 더 보내주면 다시 이어갈게!",
            isAI: true,
          },
        ]);
      }
    } catch (error) {
      console.error('Error resuming story:', error);
      toast({
        title: "연결 오류",
        description: "네트워크를 확인하고 잠시 후 다시 시도해주세요.",
        variant: "destructive",
      });
      setMessages(prev => [...prev, {
        text: '다음 장면으로 이어갈게. 답을 입력해줘!',
        isAI: true,
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  // Generate first question on mount
  const generateFirstQuestion = async () => {
    if (!character) {
      toast({
        title: "캐릭터를 찾을 수 없습니다",
        description: "캐릭터를 먼저 선택해주세요.",
        variant: "destructive",
      });
      navigate('/');
      return;
    }

    try {
      const response = await fetchWithTimeout(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/story-questions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            previousAnswers: [],
            currentQuestionNumber: 1,
            totalQuestions,
            character: toEdgeCharacterPayload(character, customCharacter),
            storyTitle: storyTitle,
            storyTheme: storyTheme,
            storyLevel: storyLevel || 'sprout',
          }),
        },
        45_000
      );

      if (!response.ok) {
        if (response.status === 429) {
          toast({
            title: "잠시만 기다려주세요",
            description: "요청이 너무 많습니다. 잠시 후 다시 시도해주세요.",
            variant: "destructive",
          });
          setMessages([{
            text: `안녕! 나는 ${character.name}야! 🌟 ${character.description}인 나와 함께 멋진 모험을 만들어보자! 어떤 일이 일어났으면 좋겠니?`,
            isAI: true,
          }]);
          return;
        }
        
        if (response.status === 402) {
          toast({
            title: "AI 크레딧 부족",
            description: "AI 기능을 사용하려면 크레딧이 필요합니다. Settings → Workspace → Usage에서 크레딧을 충전해주세요.",
            variant: "destructive",
            duration: 7000,
          });
          setMessages([{
            text: `안녕! 나는 ${character.name}야! 🌟 ${character.description}인 나와 함께 멋진 모험을 만들어보자! 어떤 일이 일어났으면 좋겠니?`,
            isAI: true,
          }]);
          return;
        }
        
        throw new Error("Failed to generate first question");
      }

      const data = await response.json();
      const displayText = stripChoiceLines((data.question || "").trim());
      setMessages([{ text: displayText, isAI: true }]);
      prefetchBranchHints(displayText, []);
    } catch (error) {
      console.error("Error generating first question:", error);
      setMessages([{
        text: `안녕! 나는 ${character.name}야! 🌟 ${character.description}인 나와 함께 멋진 모험을 만들어보자! 어떤 일이 일어났으면 좋겠니?`,
        isAI: true,
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  React.useEffect(() => {
    if (location.state?.hasPaid) return;
    // Phase 2: MyLibrary '이어하기'로 진행중 동화를 들고 들어오면 Q1 새로 만들지 말고 대화 복원
    const resume = location.state?.resumeStory as SavedStory | undefined;
    if (resume && !didResumeRef.current) {
      didResumeRef.current = true;
      if (resume.messages?.length) setMessages(resume.messages);
      if (resume.currentQuestion) setCurrentQuestion(resume.currentQuestion);
      if (resume.answers?.length) setAnswers(resume.answers);
      setCurrentStoryId(resume.id); // 같은 localStorage 동화를 이어서 업데이트
      setIsLoading(false);
      // Phase 2: 결제상태를 DB에서 복원 (탭 닫아 sessionStorage 소실돼도 결제완료면 게이트 재노출 방지)
      void loadInProgress().then((r) => {
        if (r?.payment_status === 'paid') {
          setHasPaid(true);
          sessionStorage.setItem('hasPaid', 'true');
        }
      });
      return;
    }
    generateFirstQuestion();
  }, [location.state?.hasPaid]);

  const handleSendMessage = async (message?: string) => {
    const textToSend = message || userInput;
    if (!textToSend.trim()) return;


    // 미리보기 카드가 맨 아래면 짝수 인덱스 규칙이 깨짐 → 실제 질문 버블만 사용
    const lastStoryQuestion = getLastStoryQuestionMessage(messages);
    const didRecordAnswer = lastStoryQuestion !== null;
    if (didRecordAnswer) {
      setAnswers((prev) => [
        ...prev,
        { question: lastStoryQuestion.text, answer: textToSend },
      ]);
    }

    // Add user message
    const userMessage = { text: textToSend, isAI: false };
    setMessages((prev) => [...prev, userMessage]);
    setUserInput("");
    branchHintsRequestGenRef.current += 1;
    setBranchHintOptions([]);
    setBranchHintsFetching(false);
    setIsLoading(true);

    const rollbackLastUserTurn = () => {
      setMessages((prev) => prev.slice(0, -1));
      if (didRecordAnswer) {
        setAnswers((prev) => prev.slice(0, -1));
      }
      setUserInput(textToSend);
    };

    try {
      const nextQuestion = currentQuestion + 1;
      const pendingAnswers =
        didRecordAnswer && lastStoryQuestion
          ? [...answers, { question: lastStoryQuestion.text, answer: textToSend }]
          : answers;

      // Model C (Phase 3A): 질문은 전부 무료 — Q5 결제 게이트 제거. 결제는 PreviewStory(미리보기 후).
      // (showPaymentPrompt 모달 JSX는 이제 트리거 안 됨 → 죽은 코드, 별도 cleanup 브랜치에서 제거)

      if (nextQuestion > totalQuestions) {
        // All questions completed - show summary and title selection
        const finalWrapUpText = character
          ? `${character.name}와 함께한 모험이 따뜻하게 마무리됐어. 이제 우리 이야기를 예쁜 동화책으로 정리해볼게.`
          : "우리의 모험이 따뜻하게 마무리됐어. 이제 이야기를 예쁜 동화책으로 정리해볼게.";
        
        setMessages((prev) => [
          ...prev,
          {
            text: finalWrapUpText,
            isAI: true,
          },
        ]);
        
        toast({
          title: `${totalQuestions}개 질문 완료!`,
          description: "이야기 요약과 제목을 만들고 있어요...",
        });

        const allAnswers = buildStoryQuestionPairsForApi(
          [...messages, userMessage],
          null,
        ).filter((qa) => qa.answer.trim());

        try {
          // Call chat-summary-titles to get summary and title suggestions
          const summaryResponse = await fetchWithTimeout(
            `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-summary-titles`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
              },
              body: JSON.stringify({
                theme: storyTheme,
                bookLanguage: storyLanguage || 'ko',
                storyLevel: storyLevel || 'sprout',
                character: character ? toEdgeCharacterPayload(character, customCharacter) : null,
                allAnswers,
              }),
            },
            45_000
          );

          if (!summaryResponse.ok) {
            throw new Error("Failed to generate summary and titles");
          }

          const summaryData = await summaryResponse.json();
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
            console.log('=== Story Consistency Checks ===', summaryData.consistencyChecks);
          }
          
          setShowTitleSelection(true);
          setAnswers(allAnswers);
        } catch (error) {
          console.error("Error generating summary:", error);
          toast({
            title: "요약 생성 실패",
            description: "제목을 직접 입력해주세요.",
            variant: "destructive",
          });
          setShowTitleSelection(true);
        } finally {
          setIsLoading(false);
        }
        return;
      }

      // setState 직후 messages는 아직 이전 스냅샷 → 방금 답은 pending으로 넘김
      const previousAnswers = buildStoryQuestionPairsForApi(
        messages,
        didRecordAnswer ? textToSend : null,
      );

      if (!hasPaid && nextQuestion === PREVIEW_AFTER_QUESTION && !hasShownPreviewSample) {
        pendingQ4AfterPreviewRef.current = previousAnswers;
        previewEligibleAnswersRef.current = previousAnswers.slice(0, 3);
        const previewOfferId = `preview-offer-${Date.now()}`;
        setMessages((prev) => [
          ...prev,
          {
            id: previewOfferId,
            text: "지금까지 만든 이야기를 그림 한 장으로 미리 볼까?",
            isAI: true,
            block: "preview-offer",
            previewPhase: "choice",
          },
        ]);
        setIsLoading(false);
        return;
      }

      // Call AI to generate next question
      const response = await fetchWithTimeout(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/story-questions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            previousAnswers,
            currentQuestionNumber: nextQuestion,
            totalQuestions,
            character: character ? toEdgeCharacterPayload(character, customCharacter) : undefined,
            storyTheme: storyTheme || 'adventure',
            storyLevel: storyLevel || 'sprout',
          }),
        },
        45_000
      );

      if (!response.ok) {
        if (response.status === 429) {
          toast({
            title: "잠시만 기다려주세요",
            description: "요청이 너무 많습니다. 잠시 후 다시 시도해주세요.",
            variant: "destructive",
          });
          rollbackLastUserTurn();
          return;
        }
        
        if (response.status === 402) {
          toast({
            title: "AI 크레딧 부족",
            description: "AI 기능을 사용하려면 크레딧이 필요합니다. Settings → Workspace → Usage에서 크레딧을 충전해주세요.",
            variant: "destructive",
            duration: 7000,
          });
          rollbackLastUserTurn();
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
        ? `이제 마지막 질문이야. 천천히 마무리해보자!\n\n${displayText}`
        : displayText;

      setMessages((prev) => [
        ...prev,
        {
          id: `ai-q-${nextQuestion}`,
          text: questionTextForDisplay,
          isAI: true,
        },
      ]);
      setCurrentQuestion(nextQuestion);
      prefetchBranchHints(displayText, previousAnswers);
    } catch (error) {
      console.error("Error generating question:", error);
      toast({
        title: "오류 발생",
        description: friendlyErrorDescription(
          error instanceof Error ? error.message : undefined,
          "질문 생성 중 문제가 발생했어요. 다시 시도해주세요.",
        ),
        variant: "destructive",
      });
      rollbackLastUserTurn();
    } finally {
      setIsLoading(false);
    }
  };

  const progressPercentage = Math.round((currentQuestion / totalQuestions) * 100);
  /** 질문 1~N(마지막 포함) 동안 힌트·직접입력 공존. 요약/제목 단계·결제 모달에서는 숨김 */
  const showBranchHintBulb =
    !isLoading &&
    !showTitleSelection &&
    !showPaymentPrompt &&
    currentQuestion <= totalQuestions;
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Save progress to localStorage
  const saveProgress = () => {
    if (!character) return;

    try {
      if (currentStoryId) {
        // Update existing story
        updateSavedStory(currentStoryId, {
          messages,
          currentQuestion,
          answers,
        });
      } else {
        // Create new saved story
        const id = saveStory({
          character,
          customCharacter,
          storyTitle,
          storyTheme,
          storyLanguage,
          messages,
          currentQuestion,
          answers,
        });
        setCurrentStoryId(id);
      }
    } catch (error) {
      console.error('Failed to save story:', error);
    }
  };

  // Phase 2: 현재 진행 상태를 DB 페이로드로 직렬화 (Q&A 구간 — pages/cover는 완성 시 별도)
  const buildProgressPayload = (): ProgressPayload => ({
    title: storyTitle || '새 이야기',
    theme: storyTheme || '',
    language: storyLanguage || 'ko',
    characterData: (toEdgeCharacterPayload(character, customCharacter) ?? customCharacter ?? {}) as unknown as Json,
    messages: messages as unknown as Json,
    answers: answers as unknown as Json,
    currentQuestion,
    storyBible: (visualAnchorBibleRef.current ?? storyBible ?? null) as unknown as Json,
  });

  // Phase 2: DB write-through. 익명 프로필 없으면(헬퍼가 null 반환) no-op. fire-and-forget.
  const saveProgressToDb = async () => {
    if (!character) return;
    if (!dbStoryIdRef.current && !creatingDbRef.current) {
      creatingDbRef.current = true;
      try {
        dbStoryIdRef.current = await getOrCreateInProgressStory(buildProgressPayload());
      } finally {
        creatingDbRef.current = false;
      }
    }
    if (dbStoryIdRef.current) {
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
    conflict: 'from-orange/10 via-background to-amber/15',
    resolution: 'from-primary/15 via-background to-lilac/10',
    ending: 'from-peach/20 via-lilac/15 to-primary/10',
  };

  return (
    <>

      {/* Payment Prompt Modal */}
      <Dialog open={showPaymentPrompt} onOpenChange={setShowPaymentPrompt}>
        <DialogContent className="max-w-sm mx-4 rounded-2xl p-0 overflow-hidden">
          <div className="bg-gradient-to-br from-primary/15 via-muted/30 to-peach/10 px-6 pt-6 pb-3 flex justify-center">
            <div className="w-28 h-28 rounded-2xl bg-card border border-border/50 shadow-sm flex items-center justify-center">
              <BookOpen className="w-14 h-14 text-primary" aria-hidden />
            </div>
          </div>

          <div className="px-6 pb-6 space-y-4">
            <div className="text-center">
              <DialogHeader className="space-y-1.5">
                <DialogTitle className="text-lg font-bold text-foreground">
                  디지털 동화책(PDF)으로 계속 만들기
                </DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground leading-relaxed">
                  5단계까지 만든 이야기는 그대로 두고, 결제 후 바로 이어서 질문이 계속돼요. 완성되면 PDF 링크를 이메일로 보내드려요.
                </DialogDescription>
              </DialogHeader>
            </div>

            <div className="rounded-xl border border-border/40 bg-muted/20 px-3 py-3">
              <p className="text-sm font-semibold text-foreground mb-2">{DIGITAL_STORY_PRODUCT.name}</p>
              <p className="text-xs text-muted-foreground leading-relaxed">{DIGITAL_STORY_PRODUCT.description}</p>
              <p className="text-lg font-bold text-primary mt-2">₩{DIGITAL_STORY_PRODUCT.price.toLocaleString()}</p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                { label: "PDF 파일", detail: "고해상도 다운로드" },
                { label: "맞춤 삽화", detail: "이야기별 일러스트" },
                { label: "이메일 발송", detail: "링크로 받기" },
                { label: "약 20페이지", detail: "풀컬러 디지털북" },
              ].map((spec, i) => (
                <div key={i} className="flex items-center gap-2 p-2.5 rounded-lg bg-muted/30 border border-border/20">
                  <CheckCircle2 className="w-3.5 h-3.5 text-secondary flex-shrink-0" />
                  <div>
                    <span className="font-semibold text-foreground block">{spec.label}</span>
                    <span className="text-muted-foreground text-[11px]">{spec.detail}</span>
                  </div>
                </div>
              ))}
            </div>

            <DialogFooter className="flex flex-col gap-2 sm:flex-col pt-1">
              {hasPaid ? (
                <>
                  <p className="text-sm text-center text-muted-foreground leading-relaxed px-1">
                    이미 결제가 완료되었어요. 웹뷰 링크와 PDF 파일이 이메일로 전송됩니다. (5~10분 소요)
                  </p>
                  <p className="text-xs text-center text-muted-foreground leading-relaxed px-1">
                    이메일이 오지 않으면 스팸함을 확인해 주세요.
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    className="w-full font-semibold"
                    onClick={() => setShowPaymentPrompt(false)}
                  >
                    확인
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    type="button"
                    onClick={() => {
                      const selectedProduct = DIGITAL_STORY_PRODUCT;
                      const slimBible = slimStoryBibleForPreviewApi(storyBible);
                      const payload = {
                        character: customCharacter
                          ? {
                              ...customCharacter,
                              avatarImageUrl:
                                typeof customCharacter.avatarImageUrl === "string" &&
                                customCharacter.avatarImageUrl.startsWith("data:") &&
                                customCharacter.avatarImageUrl.length > 24_000
                                  ? undefined
                                  : customCharacter.avatarImageUrl,
                            }
                          : undefined,
                        storyTitle,
                        storyTheme,
                        storyLanguage,
                        storyLevel,
                        messages,
                        currentQuestion,
                        answers,
                        storyBible: slimBible ?? storyBible ?? null,
                      };
                      try {
                        sessionStorage.setItem(
                          "storyInProgress",
                          jsonStringifyStoryInProgressForSession(payload),
                        );
                      } catch (e) {
                        console.error("storyInProgress sessionStorage:", e);
                        toast({
                          title: "저장에 실패했어요",
                          description:
                            "브라우저 저장 공간이 부족할 수 있어요. 다른 탭을 닫고 다시 눌러 주세요.",
                          variant: "destructive",
                        });
                        return;
                      }
                      navigate("/checkout", {
                        state: {
                          storyContext: {
                            character: customCharacter,
                            title: storyTitle,
                            theme: storyTheme,
                            language: storyLanguage,
                            level: storyLevel,
                          },
                          selectedProduct,
                        },
                      });
                    }}
                    size="lg"
                    className="w-full bg-gradient-to-r from-primary to-peach text-primary-foreground font-bold shadow-md"
                  >
                    {`₩${DIGITAL_STORY_PRODUCT.price.toLocaleString()} 결제하기`}
                  </Button>
                  <p className="text-[11px] text-center text-muted-foreground">
                    결제 후 이야기를 이어서 완성할 수 있어요
                  </p>
                </>
              )}
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Title Selection Dialog */}
      <Dialog open={showTitleSelection} onOpenChange={setShowTitleSelection}>
        <DialogContent className="max-w-md mx-4 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">우리가 만든 이야기 📖</DialogTitle>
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
                    <button
                      key={idx}
                      onClick={() => { setSelectedTitle(title); setCustomTitle(''); }}
                      className={`w-full flex items-center gap-3 text-left py-3 px-4 rounded-xl border border-border/60 transition-all touch-target active:scale-[0.98] ${
                        selectedTitle === title
                          ? 'bg-primary/8 ring-1 ring-primary/15'
                          : 'bg-card'
                      }`}
                    >
                      <BookOpen className="w-4 h-4 text-primary flex-shrink-0" />
                      <span className="flex-1 text-sm font-medium text-foreground">{title}</span>
                    </button>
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
                  toast({ title: "제목을 선택해주세요", variant: "destructive" });
                  return;
                }

                setShowTitleSelection(false);
                setIsLoading(true);
                toast({ title: "동화책 생성 중", description: "20페이지 동화책을 만들고 있어요..." });

                try {
                  const response = await fetchWithTimeout(
                    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-story-pages`,
                    {
                      method: "POST",
                      headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
                      },
                      body: JSON.stringify({
                        finalTitle, allAnswers: answers,
                        character: character ? toEdgeCharacterPayload(character, customCharacter) : null,
                        theme: storyTheme, bookLanguage: storyLanguage || 'ko',
                        storyLevel: storyLevel || 'sprout',
                        factPack, outline20, storyBible,
                      }),
                    },
                    150_000 // 20p 생성 + ②-repair 재작성까지 충분히 (기존 60s는 짧아 AbortError)
                  );

                  if (!response.ok) {
                    if (response.status === 429) {
                      toast({ title: "잠시만 기다려주세요", description: "요청이 너무 많습니다.", variant: "destructive" });
                      return;
                    }
                    if (response.status === 402) {
                      toast({ title: "크레딧 부족", variant: "destructive" });
                      return;
                    }
                    throw new Error("Failed to generate storybook");
                  }

                  const data = await response.json();
                  const storybook = {
                    title: finalTitle,
                    pages: data.pages?.map((page: any) => ({
                      pageNumber: page.pageNumber, content: page.storyText,
                      imagePrompt: page.sceneDescription,
                      sceneLabel: page.sceneLabel, phase: page.phase,
                    })) || [],
                    coverMetadata: data.coverMetadata,
                  };
                  
                  sessionStorage.setItem('generatedStorybook', JSON.stringify(storybook));
                  sessionStorage.setItem('storyCreationData', JSON.stringify({
                    character, customCharacter, theme: storyTheme, language: storyLanguage,
                    messages, currentQuestion, answers, factPack, outline20, storyBible, consistencyChecks,
                    visualAnchorBible: visualAnchorBibleRef.current ?? null,
                  }));
                  if (character) {
                    sessionStorage.setItem('selectedCharacter', JSON.stringify({ id: character.id, name: character.name, authorName: character.authorName }));
                  }

                  // Phase 2: DB에 완성 표시 (status=completed + 텍스트 페이지). 이미지/cover는 PreviewStory 단계라 범위 외(null).
                  if (dbStoryIdRef.current) {
                    void dbCompleteStory(dbStoryIdRef.current, finalTitle, storybook.pages as unknown as Json, null);
                    // Phase 3C: PreviewStory가 이 완성 row에 이미지 URL을 영속화하도록 id 전달
                    sessionStorage.setItem('dbStoryId', dbStoryIdRef.current);
                  } else {
                    sessionStorage.removeItem('dbStoryId');
                  }

                  toast({ title: "동화책 완성!", description: "멋진 20페이지 동화책이 만들어졌어요!" });
                  setTimeout(() => navigate("/story-studio/preview"), 2000);
                } catch (error) {
                  console.error("Error generating storybook:", error);
                  toast({ title: "오류가 발생했습니다", description: "다시 시도해주세요.", variant: "destructive" });
                } finally {
                  setIsLoading(false);
                }
              }}
              disabled={!customTitle.trim() && !selectedTitle}
              size="lg"
              className="w-full bg-gradient-to-r from-primary to-peach text-primary-foreground font-bold"
            >
              동화책 만들기
              <BookOpen className="ml-2 w-5 h-5" />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className={`h-[100dvh] flex flex-col bg-gradient-to-br transition-all duration-1000 ${stageBackgrounds[stage]} break-keep`}>
      {/* Header — compact, clear progress */}
      <header className="bg-card/90 backdrop-blur-xl border-b border-border/50 z-10">
        <div className="max-w-3xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(-1)}
            className="h-9 w-9 p-0 rounded-xl flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          
          <div className="flex-1 max-w-xs mx-auto">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] text-muted-foreground">질문 {currentQuestion}/{totalQuestions}</span>
              <span className="text-[11px] font-medium text-primary">{progressPercentage}%</span>
            </div>
            <Progress value={progressPercentage} className="h-1.5 bg-muted/40" />
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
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
              onClick={() => { saveProgress(); void saveProgressToDb(); }}
              className="h-9 w-9 p-0 rounded-xl"
            >
              <Save className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden relative">
        <div className="flex-1 flex flex-col">
          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-5 sm:py-6 scroll-smooth">
            <div className="max-w-2xl mx-auto space-y-4 sm:space-y-5">
              {messages.map((msg, idx) => {
                if (msg.block === "preview-offer") {
                  const phase = msg.previewPhase ?? "choice";
                  return (
                    <div
                      key={msg.id ?? `preview-${idx}`}
                      className="flex gap-2.5 sm:gap-3 animate-fade-in justify-start"
                    >
                      <div className="flex-shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-primary/15 to-lilac/15 flex items-center justify-center">
                        <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
                      </div>
                      <div className="flex flex-col gap-1 max-w-[min(100%,36rem)] sm:max-w-[75%]">
                        <span className="text-xs font-medium px-1 text-muted-foreground">
                          Little Tale
                        </span>
                        <div className="px-4 py-3 sm:px-5 sm:py-3.5 rounded-xl rounded-tl-md border border-border/60 bg-card shadow-sm">
                          <p className="text-[15px] sm:text-base leading-relaxed break-keep whitespace-pre-wrap">
                            {msg.text}
                          </p>
                          {phase === "choice" && msg.id && (
                            <div className="flex flex-col sm:flex-row gap-2 mt-4">
                              <Button
                                type="button"
                                className="rounded-xl font-semibold"
                                onClick={() => void handlePreviewOfferGenerate(msg.id!)}
                              >
                                <ImageIcon className="w-4 h-4 mr-2 shrink-0" />
                                미리 이미지 생성해보기
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                className="rounded-xl"
                                onClick={() => handlePreviewOfferSkip(msg.id!)}
                              >
                                그냥 계속 이어가기
                              </Button>
                            </div>
                          )}
                          {phase === "generating" && (
                            <div className="mt-4 space-y-2">
                              <Progress
                                value={msg.previewProgress ?? 0}
                                className="h-2.5 bg-muted/50"
                              />
                              <p className="text-xs text-muted-foreground flex justify-between gap-2">
                                <span>{msg.previewProgressLabel ?? "만드는 중…"}</span>
                                <span>{msg.previewProgress ?? 0}%</span>
                              </p>
                              <p className="text-[11px] text-muted-foreground leading-snug">
                                보통 1~2분 정도 걸릴 수 있어. 조금만 기다려줘!
                              </p>
                            </div>
                          )}
                          {phase === "done" && msg.previewImageUrl && (
                            <div className="mt-4 space-y-3">
                              <div className="rounded-xl overflow-hidden border border-border/60 bg-muted/20 aspect-[4/3]">
                                <img
                                  src={msg.previewImageUrl}
                                  alt="이야기 미리보기 삽화"
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              {msg.previewStoryText ? (
                                <p className="text-sm leading-relaxed text-foreground/90">
                                  {msg.previewStoryText}
                                </p>
                              ) : null}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                }
                return (
                  <ChatBubble
                    key={msg.id ?? idx}
                    message={msg.text}
                    isAI={msg.isAI}
                    characterName={msg.isAI ? undefined : (character?.name || "나")}
                    characterImageUrl={msg.isAI ? undefined : character?.imageUrl}
                  />
                );
              })}
              
              {isLoading && (
                <div className="flex items-center justify-start py-4 gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary/15 to-lilac/15 flex items-center justify-center flex-shrink-0">
                    <div className="w-4 h-4 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
                  </div>
                  <div className="bg-card rounded-xl rounded-tl-md border border-border/60 px-4 py-3 shadow-sm">
                    <div className="flex gap-1.5">
                      <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '0ms' }} />
                      <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '150ms' }} />
                      <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Input Area — safe-bottom for iPhone notch */}
          <div className="border-t border-border/50 bg-card/95 backdrop-blur-sm safe-bottom">
            <div className="max-w-2xl mx-auto px-4 py-3">
              {showBranchHintBulb && branchHintsOpen && (
                <div className="mb-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {branchHintsFetching && branchHintOptions.length < 2 ? (
                    <div className="col-span-full rounded-2xl border border-border/60 bg-muted/30 px-4 py-3 text-sm text-muted-foreground flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                      힌트를 가져오는 중이에요…
                    </div>
                  ) : branchHintOptions.length === 2 ? (
                    <>
                      <p className="col-span-full text-xs font-semibold text-amber-800/90 dark:text-amber-200/90 px-0.5 -mb-1">
                        {branchHintType === "direction"
                          ? "어떻게 할까?"
                          : "이렇게 말해도 돼"}
                      </p>
                      <Button
                        type="button"
                        onClick={() => handleSendMessage(branchHintOptions[0])}
                        className="h-auto min-h-14 py-3.5 px-4 rounded-2xl bg-white border border-orange-300 hover:bg-orange-50 text-foreground text-left justify-start whitespace-normal font-semibold"
                      >
                        <span className="inline-flex items-center justify-center min-w-14 h-7 rounded-full bg-orange-400 text-white text-xs font-bold mr-2">
                          선택 1
                        </span>
                        <span className="text-sm leading-relaxed">{branchHintOptions[0]}</span>
                      </Button>
                      <Button
                        type="button"
                        onClick={() => handleSendMessage(branchHintOptions[1])}
                        className="h-auto min-h-14 py-3.5 px-4 rounded-2xl bg-white border border-orange-300 hover:bg-orange-50 text-foreground text-left justify-start whitespace-normal font-semibold"
                      >
                        <span className="inline-flex items-center justify-center min-w-14 h-7 rounded-full bg-orange-400 text-white text-xs font-bold mr-2">
                          선택 2
                        </span>
                        <span className="text-sm leading-relaxed">{branchHintOptions[1]}</span>
                      </Button>
                    </>
                  ) : (
                    <div className="col-span-full rounded-2xl border border-border/60 bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
                      갈래를 불러오지 못했어요. 잠시 후 전구를 다시 눌러보거나 직접 입력해 주세요.
                    </div>
                  )}
                </div>
              )}
              <div className="flex gap-2 items-end">
                {showBranchHintBulb && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => setBranchHintsOpen((o) => !o)}
                    aria-expanded={branchHintsOpen}
                    aria-label="이야기 갈래 힌트"
                    className={`h-11 w-11 shrink-0 rounded-xl border-border/70 ${
                      branchHintOptions.length === 2 && !branchHintsFetching
                        ? "text-amber-600 border-amber-300/60 bg-amber-50/50"
                        : ""
                    }`}
                  >
                    {branchHintsFetching ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <Lightbulb className="h-5 w-5" />
                    )}
                  </Button>
                )}
                <Input
                  value={userInput}
                  onChange={(e) => setUserInput(e.target.value)}
                  onKeyPress={(e) => e.key === "Enter" && !e.shiftKey && handleSendMessage()}
                  placeholder="답을 입력해주세요..."
                  className="flex-1 h-11 rounded-xl text-[15px]"
                  disabled={isLoading}
                />

                <Button
                  size="icon"
                  onClick={() => handleSendMessage()}
                  disabled={!userInput.trim() || isLoading}
                  className="flex-shrink-0 h-11 w-11 rounded-xl bg-primary hover:bg-primary/90"
                >
                  <Send className="w-4.5 h-4.5" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    </>
  );
};

export default StoryStudio;
