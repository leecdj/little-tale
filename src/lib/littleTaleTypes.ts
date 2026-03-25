/**
 * Little Tale - TypeScript Types for Frontend
 * 
 * These types match the AI helper module and database schema.
 */

export type ChatPhase = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export type StoryTheme = 'adventure' | 'friendship' | 'family' | 'courage' | 'growth' | 'kindness';

export type BookLanguage = 'ko' | 'en' | 'ja' | 'zh' | 'es';

export interface MainCharacter {
  name: string;
  description: string; // English, for prompts
  personality: string;
  dream: string;
  traits?: string[];
  ability?: string;
  imageUrl?: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp?: string;
}

export interface QuestionAnswer {
  question: string;
  answer: string;
}

export interface StoryPage {
  pageNumber: number;
  sceneLabel: string;
  storyText: string; // In selected book language
  sceneDescription: string; // English, for future image generation
  imageUrl?: string; // Base64 data URL or hosted URL (Round 2)
  audioUrl?: string; // TTS audio URL (Round 3)
  estimatedReadTime?: number; // Seconds (Round 3)
}

export interface CoverMetadata {
  sceneDescription: string; // English, for future image generation
  styleNotes: string;
  imageUrl?: string; // Base64 data URL or hosted URL (Round 2)
}

// Round 3: Animation and Music Metadata
export interface AnimationScene {
  pageNumber: number;
  imageUrl: string;
  duration: number; // seconds
  transition: 'fade' | 'slide-left' | 'slide-right';
  storyPhase: 'intro' | 'adventure' | 'conflict' | 'climax' | 'resolution' | 'ending';
}

export interface MusicCue {
  timing: number; // seconds
  event: string; // e.g., "mood shift to tension"
}

export interface AnimationMetadata {
  scenes: AnimationScene[];
  totalDuration: number; // seconds
  musicCues: MusicCue[];
}

export interface MusicSection {
  name: string; // e.g., "Gentle Introduction"
  startPage: number;
  endPage: number;
  intensity: number; // 1-10
  tempo: 'slow' | 'medium' | 'fast';
  mood: string; // peaceful, exciting, tense, etc.
  instruments: string[]; // piano, strings, flute, etc.
}

export interface MusicMetadata {
  overallMood: string;
  sections: MusicSection[];
  description: string; // For external music API
}

export type NarratorStyle = 'mom' | 'dad' | 'grandma' | 'grandpa' | 'neutral' | 'child';

// ====================================================================
// v4.0: Enhanced Story Generation Types
// ====================================================================

export type QuestionIntent = 
  | 'WORLD' 
  | 'CHARACTER' 
  | 'RELATION' 
  | 'ACTION' 
  | 'EMOTION' 
  | 'CHOICE' 
  | 'MAGIC_RULE' 
  | 'CONFLICT_SEED';

export interface FactPack {
  protagonistGoal: string;
  dream: string;
  keyLocations: string[];
  keyCharacters: {
    name: string;
    role: 'helper' | 'friend' | 'family' | 'magical' | 'obstacle';
    trait: string;
  }[];
  magicalRule?: string;
  conflictSeed: string;
  childPreferences: {
    likes: string[];
    dislikes: string[];
  };
  mustInclude: string[];
}

export interface PageOutline {
  page: number;
  phase: ChatPhase;
  beat: string;
  emotion: string;
  abilityMoment?: string;
}

export interface StoryBible {
  characterAnchor: {
    name: string;
    visualDescription: string;
    personality: string;
    traits: string[];
    ability?: string;
    abilityArc?: {
      discovery: string;
      practice: string;
      mastery: string;
    };
  };
  voiceAndTone: {
    speechStyle: string;
    emotionalRange: string;
    prohibitedTones: string[];
  };
  safetyRules: string[];
  artStyleKit: {
    baseStyle: string;
    palette: string;
    mood: string;
    negativePrompt: string;
  };
}

export interface ConsistencyChecks {
  hasGoal: boolean;
  hasConflictSeed: boolean;
  hasMagicalRule: boolean;
  hasAbilityArc: boolean;
  allPhaseCovered: boolean;
}

// Legacy interface (for backward compatibility)
export interface ChatSummaryResult {
  summary: string;
  titleSuggestions: string[];
}

// Enhanced v4.0 interface
export interface EnhancedSummaryResult extends ChatSummaryResult {
  summary_ko: string;
  factPack: FactPack;
  outline20: PageOutline[];
  consistencyChecks: ConsistencyChecks;
  storyBible: StoryBible;
}

export interface StoryPagesResult {
  coverMetadata: CoverMetadata;
  pages: StoryPage[];
}

export interface Story {
  id: string;
  child_profile_id: string;
  theme: StoryTheme;
  language: BookLanguage;
  title: string;
  final_title?: string;
  status: 'in-progress' | 'completed' | 'generating';
  character_data: MainCharacter;
  cover_image_url?: string;
  cover_metadata?: CoverMetadata;
  pages?: StoryPage[];
  current_question: number;
  chat_phase: ChatPhase;
  chat_summary?: string;
  answers: QuestionAnswer[];
  messages: ChatMessage[];
  animation_metadata?: AnimationMetadata; // Round 3
  music_metadata?: MusicMetadata; // Round 3
  created_at: string;
  updated_at: string;
}

// Constants for UI
export const THEME_LABELS: Record<StoryTheme, { ko: string; en: string; icon: string }> = {
  adventure: { ko: '모험과 탐험', en: 'Adventure & Exploration', icon: '🗺️' },
  friendship: { ko: '우정과 협력', en: 'Friendship & Cooperation', icon: '🤝' },
  family: { ko: '가족의 사랑', en: 'Family Love', icon: '❤️' },
  courage: { ko: '용기와 도전', en: 'Courage & Challenge', icon: '💪' },
  growth: { ko: '성장과 배움', en: 'Growth & Learning', icon: '🌱' },
  kindness: { ko: '친절과 배려', en: 'Kindness & Care', icon: '✨' }
};

export const LANGUAGE_LABELS: Record<BookLanguage, { name: string; nativeName: string; flag: string }> = {
  ko: { name: 'Korean', nativeName: '한국어', flag: '🇰🇷' },
  en: { name: 'English', nativeName: 'English', flag: '🇺🇸' },
  ja: { name: 'Japanese', nativeName: '日本語', flag: '🇯🇵' },
  zh: { name: 'Chinese', nativeName: '中文', flag: '🇨🇳' },
  es: { name: 'Spanish', nativeName: 'Español', flag: '🇪🇸' }
};

export const PHASE_LABELS: Record<ChatPhase, { ko: string; en: string; emoji: string }> = {
  A: { ko: '주인공 설정', en: 'Character Setup', emoji: '👤' },
  B: { ko: '모험의 시작', en: 'Adventure Begins', emoji: '🚀' },
  C: { ko: '세계관 구축', en: 'World Building', emoji: '🌍' },
  D: { ko: '갈등과 선택', en: 'Conflict & Choice', emoji: '⚔️' },
  E: { ko: '클라이맥스', en: 'Climax', emoji: '⚡' },
  F: { ko: '따뜻한 결말', en: 'Warm Ending', emoji: '🌟' }
};
