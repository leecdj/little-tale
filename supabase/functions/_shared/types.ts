/**
 * Little Tale 공통 타입 정의
 * 
 * 모든 Edge Function에서 사용하는 타입을 중앙 관리합니다.
 * - ChatPhase (A-F): 대화용 6단계 구조
 * - StoryAct (1-5): 스토리북 생성용 5막 구조
 * - WriterLevel: 새싹/튼튼 레벨
 * - Character 관련 타입
 * - FactPack, StoryBible 등
 */

import type { BookLanguage, StoryTheme } from "./constants.ts";

// ====================================================================
// 📊 PHASE & ACT SYSTEMS
// ====================================================================

/**
 * ChatPhase (A-F): 대화/질문 생성용 6단계 (기·승·전·결 흐름을 6등분)
 * 총 질문 수(예: 10, 15)에 맞춰 `getChatPhase`가 비율로 단계를 나눔.
 */
export type ChatPhase = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

/**
 * StoryAct (1-5): 스토리북 생성용 5막 구조
 * - Act 1: 도입 (pp.1-4)
 * - Act 2: 모험 시작 (pp.5-8)
 * - Act 3: 시련 (pp.9-14)
 * - Act 4: 클라이맥스 (pp.15-17)
 * - Act 5: 결말 (pp.18-20)
 */
export type StoryAct = 1 | 2 | 3 | 4 | 5;

/**
 * WriterLevel: 아이 레벨
 * - sprout: 새싹 작가 (4-6세)
 * - strong: 튼튼 작가 (6-8세)
 */
export type WriterLevel = 'sprout' | 'strong';

// ====================================================================
// 🎯 QUESTION INTENT (질문 의도)
// ====================================================================

/**
 * QuestionIntent: 질문 목적 태깅
 */
export type QuestionIntent =
  | 'WORLD'          // 배경/장소
  | 'CHARACTER'      // 성격/소품/능력
  | 'RELATION'       // 누구와 함께?
  | 'ACTION'         // 무엇을 할까?
  | 'EMOTION'        // 기분/두려움/용기
  | 'CHOICE'         // 선택/갈림길 (strong 레벨)
  | 'MAGIC_RULE'     // 마법 규칙
  | 'CONFLICT_SEED'  // 작은 문제의 씨앗
  | 'DISCOVERY'      // 새 발견, 신비
  | 'CHALLENGE';     // 성장 도전, 시련

// ====================================================================
// 👤 CHARACTER TYPES
// ====================================================================

/** 세계관·조연 규칙 분류 (generate-images / generate-story-pages) */
export type CharacterWorldType = "human" | "animal" | "fantasy" | "custom";

export interface CharacterAppearance {
  age?: string;
  hair?: string;
  eyes?: string;
  clothing?: string;
  height?: string;
  skinTone?: string;
  specialFeature?: string;
  accessories?: string[];
}

export interface CharacterVoice {
  tone?: string;
  speechPattern?: string;
  catchphrase?: string;
}

export interface CharacterBehavior {
  habitual?: string[] | string;
  emotional?: string[] | string;
  interactionStyle?: string;
}

/**
 * MainCharacter: 통합 캐릭터 타입
 * (기존 MainCharacter와 CharacterInfo를 통합)
 */
export interface MainCharacter {
  name: string;
  description?: string;
  personality?: string;
  dream?: string;
  /** 레거시: child, rabbit, … (프론트 Character.type) */
  type?: string;
  /** 세계관 분류 — 없으면 type/customTypeDescription으로 추론 */
  characterType?: CharacterWorldType;
  /** 영문/코드 종 식별 (예: rabbit, human) */
  species?: string;
  /** 한국어 또는 표시용 종 이름 */
  speciesKo?: string;
  /** 직접 입력 캐릭터 설명 — 있으면 custom 세계관 */
  customTypeDescription?: string;
  /** 캐릭터 시그니처 아이템 (리본, 지팡이 등) */
  signatureItem?: string;
  traits?: string[];          // 성격 특성 (brave, shy, curious 등)
  ability?: string;           // 특별한 능력
  imageUrl?: string;
  appearance?: CharacterAppearance;
  voice?: CharacterVoice;
  behavior?: CharacterBehavior;
}

// ====================================================================
// 📚 STORY BIBLE (캐릭터/세계관 고정 메모리)
// ====================================================================

/**
 * StoryBible: 스토리 일관성을 위한 캐릭터/세계관 앵커
 * chat-summary-titles에서 생성되어 generate-story-pages로 전달됨
 */
export interface StoryBible {
  characterAnchor: {
    name: string;
    visualDescription: string;  // 외형/아이덴티티 (영어)
    personality: string;
    traits: string[];
    ability?: string;
    abilityArc?: {
      discovery: string;   // pp.1-6
      practice: string;    // pp.7-14
      mastery: string;     // pp.15-17
    };
  };
  // [2026-07-30 감사 F2] safetyRules·voiceAndTone.prohibitedTones 삭제 — 프롬프트에 주입된 적 없는
  // orphan(안전처럼 보이는 착시). 실제 안전 규칙은 buildSafetyRules(level)가 프롬프트에 직접 주입한다.
  voiceAndTone: {
    speechStyle: string;      // 반말/따뜻함
    emotionalRange: string;   // 칭찬, 격려
  };
  artStyleKit: {
    baseStyle: string;        // 기본 그림체
    palette: string;          // 색상 팔레트
    mood: string;             // 분위기
    negativePrompt: string;   // 금지 요소
  };
}

/**
 * ImageStoryBible: 이미지 생성용 확장 Story Bible
 * generate-images, generate-page-image에서 사용
 */
export interface ImageStoryBible {
  characterName: string;
  characterType?: string;
  visualAnchor: {
    description: string;
    selectedImageUrl: string;
    signatureFeatures: string[];
    artStyle: string;
    /** Vision API로 추출한 외모 JSON (Sprint 1.3) */
    appearance?: {
      hair: string;
      eyes: string;
      face: string;
      build: string;
      outfit: string;
      accessories: string;
      signature: string;
      fullDescription: string;
    };
  };
  behaviorRules?: string[];
  traits: string[];
  ability?: string;
  consistencyRules: string[];
}

// ====================================================================
// 📦 FACT PACK (대화에서 추출된 구조화된 사실)
// ====================================================================

export interface FactPack {
  protagonistGoal: string;           // 주인공의 목표
  dream: string;                     // 꿈
  keyLocations: string[];            // 주요 장소 (최대 3)
  keyCharacters: {                   // 등장인물
    name: string;
    role: 'helper' | 'friend' | 'family' | 'magical' | 'obstacle' | 'mentor' | 'animal' | 'magic' | 'other' | string;
    trait: string;
    /** [helper 세계관 2026-07-18] 사람 형상 전제 조력자 — kin=주인공과 같은 종(가족), peer=같은 세계면 됨. */
    humanForm?: 'kin' | 'peer';
    relationship?: string;           // Sprint 1.4 — 사이드 캐릭터 외형 lock
    appearance?: {
      hair?: string;
      eyes?: string;
      face?: string;
      build?: string;
      outfit?: string;
      accessories?: string;
      signature?: string;
      fullDescription?: string;
    };
  }[];
  magicalRule?: string;              // 마법 규칙 (1-2개)
  conflictSeed: string;              // 위기의 씨앗
  childPreferences: {
    likes: string[];                 // 좋아하는 것
    dislikes: string[];              // 싫어하는 것
  };
  mustInclude: string[];             // 반드시 반영할 디테일 (최대 5개)
  // ── STORY_GEN_V2 (아이입력=뼈대). flag OFF면 미채움(현 동작). ──
  storySpine?: StorySpine;           // 아이 답 → Story Spine 8슬롯 역할 태깅
  protagonistPersonality?: string;   // 성격 → 페이지마다 행동으로
  childElements?: string[];          // 전체 아이 요소 registry (활용률 측정용)
}

/** 아이 답을 역할 태깅한 이야기 뼈대 (STORY_GEN_V2). */
export interface StorySpine {
  goal: string;              // 원하는 것 (Act1 선언, want)
  setup: string;             // 일상·배경
  incitingIncident: string;  // 사건 촉발
  conflict: string;          // 극복할 것 (want↔need)
  attempts: string[];        // Rule of Three (튼튼3/새싹2)
  climax: string;            // 주인공이 직접 해결
  payoff: string;            // goal 회수 (need 승)
  coda: string;              // 여운·circle-back
}

/** 페이지 dramatic 역할 (STORY_GEN_V2). */
export type PageRole =
  | 'exposition' | 'inciting' | 'rising' | 'attempt' | 'setback'
  | 'darkest' | 'climax' | 'falling' | 'resolution' | 'coda';

// ====================================================================
// 📝 OUTLINE & PAGE TYPES
// ====================================================================

export interface PageOutline {
  page: number;
  phase: ChatPhase;
  beat: string;                      // 한 줄 설명
  emotion: string;                   // 감정 키워드
  abilityMoment?: string;            // 능력 사용 순간 (해당 시)
  storyAct?: 1 | 2 | 3 | 4 | 5;      // Pixar Story Spine 5-act
  tensionLevel?: number;             // 1-10 긴장 곡선
  visualMood?: 'setup' | 'rising' | 'climax' | 'resolution';
  nextPageHook?: boolean;            // 페이지 끝 hook (현재 짝수 페이지. V2 홀수 전환=B8 후속 defer)
  // ── STORY_GEN_V2 (optional). flag OFF면 미채움. ──
  pageRole?: PageRole;               // 이 페이지의 dramatic 역할 (결정론 배정)
  causalLink?: string;               // "앞 페이지 결과로" (because-of-that)
  foreshadowing?: { hint: string; payoffPage: number };  // 복선 심기↔회수 (튼튼)
  thematicElement?: string;          // 이 페이지 테마 발현 (themePalette 연동)
}

export interface Outline20 {
  pages: PageOutline[];
}

export interface StoryPage {
  pageNumber: number;
  phase?: string;
  sceneLabel?: string;
  storyText: string;
  sceneDescription: string;
  imagePrompt?: string;              // 하위 호환성
  consistencyTags?: string[];
  hasImage?: boolean;
  emotionTag?: string;
  wordCount?: number;
}

// ====================================================================
// 🔍 CONSISTENCY CHECKS (일관성 검증)
// ====================================================================

export interface ConsistencyChecks {
  hasGoal: boolean;
  hasConflictSeed: boolean;
  hasMagicalRule: boolean;
  hasAbilityArc: boolean;
  allPhaseCovered: boolean;
}

// ====================================================================
// 📊 ENHANCED SUMMARY RESULT (확장된 요약 결과)
// ====================================================================

export interface EnhancedSummaryResult {
  summary_ko: string;
  summary?: string;                  // 하위 호환성
  factPack: FactPack;
  outline20: PageOutline[];
  titleSuggestions: string[];
  consistencyChecks: ConsistencyChecks;
  storyBible: StoryBible;
}

// ====================================================================
// 📖 STORYBOOK RESULT
// ====================================================================

export interface StorybookResult {
  title?: string;
  coverMetadata?: {
    sceneDescription: string;
    styleNotes: string;
  };
  pages: StoryPage[];
  metadata?: {
    level: WriterLevel;
    ageGroup: string;
    totalPages: number;
    storySpreads: number;
    totalImages: number;
    totalWords: number;
    readingTime: string;
  };
}

// ====================================================================
// 📋 PHASE INFO
// ====================================================================

/**
 * 가이드 Q&A 한 세션당 질문 수 (레벨별).
 * 완성 동화책 페이지 수(20p 등)와 별개 — 혼동 시 버그 원인이 됨.
 */
export const SPROUT_QUESTION_COUNT = 10 as const;
export const STRONG_QUESTION_COUNT = 15 as const;
/** Backward-compat: 새 코드는 getQuestionCountForLevel(level) 사용 권장 */
export const DEFAULT_GUIDED_QUESTION_COUNT = STRONG_QUESTION_COUNT;

export function getQuestionCountForLevel(level: WriterLevel): number {
  return level === 'sprout' ? SPROUT_QUESTION_COUNT : STRONG_QUESTION_COUNT;
}

/**
 * Phase별 공통 필드 (questions 제외) — STRONG/SPROUT 공유.
 */
type ChatPhaseMeta = {
  focus: string;
  koreanDesc: string;
  spineLabel: string;
  spineHint: string;
};

const CHAT_PHASE_BASE: Record<ChatPhase, ChatPhaseMeta> = {
  A: {
    focus: 'Character & world setup',
    koreanDesc: '주인공과 세계 설정',
    spineLabel: 'Once upon a time / 옛날 옛적에',
    spineHint: '도입 — 캐릭터와 일상 세계 소개',
  },
  B: {
    focus: 'Wishes and change',
    koreanDesc: '소망과 변화의 시작',
    spineLabel: 'Every day / 매일같이',
    spineHint: '일상 — 반복되는 평범한 흐름. 작은 소망·궁금증 도입',
  },
  C: {
    focus: 'New discoveries',
    koreanDesc: '새로운 발견',
    spineLabel: 'But one day / 그러던 어느 날',
    spineHint: '변화 시작 — 새 발견·만남·예상치 못한 사건',
  },
  D: {
    focus: 'Conflict & choices',
    koreanDesc: '갈등과 선택',
    spineLabel: 'Because of that / 그래서',
    spineHint: '결과의 연쇄 — 시도와 작은 시련, 망설임',
  },
  E: {
    focus: 'Climax',
    koreanDesc: '클라이맥스',
    spineLabel: 'Because of that (climax) / 그래서, 마침내',
    spineHint: '절정 — 큰 선택·용기·마음의 변화',
  },
  F: {
    focus: 'Warm ending',
    koreanDesc: '마무리',
    spineLabel: 'Until finally / 마침내',
    spineHint: '해결 — 따뜻한 마무리·정리·안심',
  },
};

/**
 * Strong (15문항) Phase 분배: A 1–2, B 3–4, C 5–7, D 8–10, E 11–13, F 14–15
 */
export const CHAT_PHASE_INFO_STRONG: Record<ChatPhase, ChatPhaseMeta & { questions: number }> = {
  A: { questions: 2, ...CHAT_PHASE_BASE.A },
  B: { questions: 2, ...CHAT_PHASE_BASE.B },
  C: { questions: 3, ...CHAT_PHASE_BASE.C },
  D: { questions: 3, ...CHAT_PHASE_BASE.D },
  E: { questions: 3, ...CHAT_PHASE_BASE.E },
  F: { questions: 2, ...CHAT_PHASE_BASE.F },
};

/**
 * Sprout (10문항) Phase 분배: A 1, B 2, C 3–4, D 5–7, E 8–9, F 10
 * Climax(D) 강조, Setup(A/B/F) 압축.
 */
export const CHAT_PHASE_INFO_SPROUT: Record<ChatPhase, ChatPhaseMeta & { questions: number }> = {
  A: { questions: 1, ...CHAT_PHASE_BASE.A },
  B: { questions: 1, ...CHAT_PHASE_BASE.B },
  C: { questions: 2, ...CHAT_PHASE_BASE.C },
  D: { questions: 3, ...CHAT_PHASE_BASE.D },
  E: { questions: 2, ...CHAT_PHASE_BASE.E },
  F: { questions: 1, ...CHAT_PHASE_BASE.F },
};

/** Backward-compat: 새 코드는 getChatPhaseInfo(level) 사용 권장 */
export const CHAT_PHASE_INFO = CHAT_PHASE_INFO_STRONG;

export function getChatPhaseInfo(level: WriterLevel) {
  return level === 'sprout' ? CHAT_PHASE_INFO_SPROUT : CHAT_PHASE_INFO_STRONG;
}

export const STORY_ACT_INFO: Record<StoryAct, {
  pages: number[];
  focus: string;
  koreanDesc: string;
}> = {
  1: { pages: [1, 2, 3, 4], focus: 'Introduction', koreanDesc: '도입: 평범한 세계' },
  2: { pages: [5, 6, 7, 8], focus: 'Rising Action', koreanDesc: '상승: 모험의 시작' },
  3: { pages: [9, 10, 11, 12, 13, 14], focus: 'Trials', koreanDesc: '중간점: 발견과 도전' },
  4: { pages: [15, 16, 17], focus: 'Climax', koreanDesc: '갈등: 진짜 도전' },
  5: { pages: [18, 19, 20], focus: 'Resolution', koreanDesc: '결말: 새로운 시작' }
};

// ====================================================================
// 🔧 UTILITY FUNCTIONS
// ====================================================================

export const CHAT_PHASE_ORDER: ChatPhase[] = ["A", "B", "C", "D", "E", "F"];

function totalPlannedPhaseQuestions(level: WriterLevel = 'strong'): number {
  const info = getChatPhaseInfo(level);
  return CHAT_PHASE_ORDER.reduce((s, ph) => s + info[ph].questions, 0);
}

/**
 * 질문 번호로 ChatPhase 결정.
 * - `totalQuestions`가 해당 level의 phase 질문 수 합(sprout=10, strong=15)과 같으면 **누적 구간**을 사용.
 * - 그 외 총 문항은 **6등분 비율**로 근사 (레거시 동작).
 * - level optional (default 'strong'으로 backward compat).
 */
export function getChatPhase(
  questionNumber: number,
  totalQuestions: number = DEFAULT_GUIDED_QUESTION_COUNT,
  level: WriterLevel = 'strong',
): ChatPhase {
  const t = Math.max(1, totalQuestions);
  const q = Math.min(Math.max(1, questionNumber), t);
  const planned = totalPlannedPhaseQuestions(level);
  if (t === planned) {
    let cum = 0;
    const info = getChatPhaseInfo(level);
    for (const ph of CHAT_PHASE_ORDER) {
      cum += info[ph].questions;
      if (q <= cum) return ph;
    }
    return "F";
  }
  const ratio = (q - 0.5) / t;
  if (ratio < 1 / 6) return "A";
  if (ratio < 2 / 6) return "B";
  if (ratio < 3 / 6) return "C";
  if (ratio < 4 / 6) return "D";
  if (ratio < 5 / 6) return "E";
  return "F";
}

/**
 * 페이지 번호로 StoryAct 결정
 */
export function getStoryAct(pageNumber: number): StoryAct {
  if (pageNumber <= 4) return 1;
  if (pageNumber <= 8) return 2;
  if (pageNumber <= 14) return 3;
  if (pageNumber <= 17) return 4;
  return 5;
}

/**
 * 페이지 번호로 감정 결정
 */
export function getEmotionForPage(p: number): string {
  if (p <= 2) return 'peaceful';
  if (p <= 3) return 'curious';
  if (p <= 6) return p % 2 === 0 ? 'determined' : 'excited';
  if (p <= 10) return p % 2 === 0 ? 'surprised' : 'joyful';
  if (p <= 12) return 'worried';
  if (p <= 14) return 'brave';
  if (p <= 17) return 'triumphant';
  if (p <= 19) return 'proud';
  return 'content';
}

// Re-export for convenience
export type { BookLanguage, StoryTheme };
