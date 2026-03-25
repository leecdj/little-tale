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
 * ChatPhase (A-F): 대화/질문 생성용 6단계 구조
 * - A: 주인공과 세계 설정 (Q1-4)
 * - B: 소망과 변화의 시작 (Q5-8)
 * - C: 새로운 발견 (Q9-12)
 * - D: 갈등과 선택 (Q13-16)
 * - E: 클라이맥스 (Q17-18)
 * - F: 마무리 (Q19-20)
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
  | 'CONFLICT_SEED'; // 작은 문제의 씨앗

// ====================================================================
// 👤 CHARACTER TYPES
// ====================================================================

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
  type?: string;              // 어린이, 동물 등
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
  voiceAndTone: {
    speechStyle: string;      // 반말/따뜻함
    emotionalRange: string;   // 칭찬, 격려
    prohibitedTones: string[]; // 무서움, 폭력
  };
  safetyRules: string[];      // 아동 안전 규칙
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
    role: 'helper' | 'friend' | 'family' | 'magical' | 'obstacle';
    trait: string;
  }[];
  magicalRule?: string;              // 마법 규칙 (1-2개)
  conflictSeed: string;              // 위기의 씨앗
  childPreferences: {
    likes: string[];                 // 좋아하는 것
    dislikes: string[];              // 싫어하는 것
  };
  mustInclude: string[];             // 반드시 반영할 디테일 (최대 5개)
}

// ====================================================================
// 📝 OUTLINE & PAGE TYPES
// ====================================================================

export interface PageOutline {
  page: number;
  phase: ChatPhase;
  beat: string;                      // 한 줄 설명
  emotion: string;                   // 감정 키워드
  abilityMoment?: string;            // 능력 사용 순간 (해당 시)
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

export const CHAT_PHASE_INFO: Record<ChatPhase, { 
  questions: number; 
  focus: string; 
  koreanDesc: string 
}> = {
  A: { questions: 4, focus: 'Character & world setup', koreanDesc: '주인공과 세계 설정' },
  B: { questions: 4, focus: 'Wishes and change', koreanDesc: '소망과 변화의 시작' },
  C: { questions: 4, focus: 'New discoveries', koreanDesc: '새로운 발견' },
  D: { questions: 4, focus: 'Conflict & choices', koreanDesc: '갈등과 선택' },
  E: { questions: 2, focus: 'Climax', koreanDesc: '클라이맥스' },
  F: { questions: 2, focus: 'Warm ending', koreanDesc: '마무리' }
};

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

/**
 * 질문 번호로 ChatPhase 결정
 */
export function getChatPhase(questionNumber: number): ChatPhase {
  if (questionNumber <= 4) return 'A';
  if (questionNumber <= 8) return 'B';
  if (questionNumber <= 12) return 'C';
  if (questionNumber <= 16) return 'D';
  if (questionNumber <= 18) return 'E';
  return 'F';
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
