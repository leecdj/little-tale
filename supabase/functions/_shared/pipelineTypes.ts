/**
 * pipelineTypes.ts
 * ─────────
 * Little Tale pipeline 전용 타입 정의
 *
 * 영감 출처:
 *   - re:feel config.py: CharacterAppearance, EmotionPalette, VisualStyle
 *   - Little Tale 고유: SideCharacterInfo, PageContext, StoryAnalysis
 */

import type { WriterLevel, StoryTheme, ChatPhase } from "./types.ts";

// ─── 캐릭터 외모 (re:feel character_lock 영감) ────

/**
 * Vision API로 portrait에서 추출한 외모 JSON.
 * 모든 필드 필수 — 이미지 prompt lock block 주입에 사용.
 *
 * 주의: 작은 스키마의 `CharacterAppearance` (types.ts)는
 * MainCharacter 등록용으로 별개. 두 타입을 혼동하지 말 것.
 */
export interface PortraitAppearance {
  hair: string;
  eyes: string;
  face: string;
  build: string;
  outfit: string;
  accessories: string;
  signature: string;
  fullDescription: string;
  /**
   * 원형 아바타용 **정규화 얼굴 상자** (0..1). 유일한 소비처는 화면(`AvatarPortrait`)이고,
   * 이미지 프롬프트(`buildCharacterLockBlock`)에는 **절대 들어가지 않는다** — 좌표는 외형이 아니다.
   *
   * 왜 여기 사는가: 초상을 만든 같은 Vision 콜이 이미 이 JSON을 뱉고 있고, 이 JSON은
   * `visualAnchor.appearance`로 **이야기와 함께 저장**된다. 즉 새 콜·새 저장소·새 지연이 0이고,
   * 이어하기에서도 상자가 그대로 돌아온다.
   * 없을 수 있다 — 옛 초상, 모델이 필드를 빠뜨린 경우, 검증 탈락. 그때는 픽셀 폴백(`faceCrop.ts`).
   */
  faceBox?: { x: number; y: number; w: number; h: number };
}

/**
 * 캐릭터 lock 블록 — 이미지 prompt에 주입
 * re:feel의 build_character_lock_block 동등물
 */
export interface CharacterLockBlock {
  characterId: string;
  name: string;
  appearance: PortraitAppearance;
  signatureFeatures: string[];
  artStyleVariant: 'pixar' | 'anime' | 'crayon';
}

// ─── 사이드 캐릭터 (Little Tale 고유) ─────────

/**
 * 사이드 캐릭터 (사이드 친구, 가족, 동물 등)
 * 페이지별 등장 추적 + 외형 lock
 */
export interface SideCharacterInfo {
  characterId: string;
  name: string;
  role: 'family' | 'friend' | 'mentor' | 'animal' | 'magic' | 'other';
  relationship: string;
  appearance: PortraitAppearance;
  firstAppearancePage: number;
  appearancePages: number[];
  personality?: string;
}

// ─── 비주얼 스타일 (re:feel styles.py 영감) ─────

/**
 * 3 스타일 정의 — character + page variant
 */
export type VisualStyleId = 'pixar' | 'anime' | 'crayon';

export interface VisualStyle {
  styleId: VisualStyleId;
  label: {
    ko: string;
    en: string;
  };
  characterPrompt: string;
  pagePrompt: string;
  negativePrompt: string;
  consistencyAnchors: string[];
}

// ─── 감정 팔레트 (re:feel 직접 영감) ────────────

export type Emotion =
  | 'curious' | 'happy' | 'excited' | 'calm'
  | 'sad' | 'angry' | 'fearful' | 'surprised'
  | 'determined' | 'hopeful' | 'thoughtful' | 'relieved';

/**
 * 감정 → 색감/조명 매핑
 * re:feel의 NEGATIVE_CONFLICTS 매트릭스 영감
 */
export interface EmotionPalette {
  emotion: Emotion;
  palette: {
    primary: string;
    secondary: string;
    accent: string;
  };
  mood: string;
  lightingTone: string;
  visualMetaphors: string[];
}

// ─── 페이지 컨텍스트 (Little Tale 20p 고유) ────

/**
 * 페이지 생성 컨텍스트
 * outline20의 각 페이지를 본편 글/이미지에 활용
 */
export interface PageContext {
  pageNumber: number;
  phase: ChatPhase;
  storyAct: 1 | 2 | 3 | 4 | 5;
  tensionLevel: number;
  visualMood: 'setup' | 'rising' | 'climax' | 'resolution';
  beat: string;
  emotion: Emotion;
  nextPageHook: boolean;
  presentCharacters: string[];
  sideCharacterIds?: string[];
  // ── STORY_GEN_V2 확장 필드 (optional). ──
  pageRole?: import("./types.ts").PageRole;
  causalLink?: string;
  thematicElement?: string;
}

// ─── 답변 분석 (re:feel 영향) ────────────────

/**
 * 사용자 답변 (15 Q&A) 분석 결과
 * LLM + TS 검증으로 구조화
 */
export interface StoryAnalysis {
  // 답변에서 추출한 키 요소
  locations: string[];
  protagonists: string[];
  sideCharacters: string[];
  objects: string[];
  actions: string[];
  emotions: Emotion[];

  // 4-quadrant 감정 분류 (re:feel 직접)
  primaryArousal: 'high' | 'low';
  primaryEnergyDirection: 'inward' | 'outward';

  // visual metaphors (re:feel 직접)
  visualMetaphors: string[];

  // 사용자 답변의 핵심 (factPack.mustInclude 기반)
  mustInclude: string[];

  // 답변에서 추출한 dream/conflict
  dream: string;
  conflictSeed: string;
}

// ─── Pipeline 상태 ──────────────────────────

export interface PipelineState {
  currentPhase: 'questioning' | 'analyzing' | 'composing' | 'writing' | 'imaging' | 'complete';
  completedSteps: string[];
  pendingSteps: string[];
  errors: PipelineError[];
  retries: Record<string, number>;
}

export interface PipelineError {
  step: string;
  errorType: 'network' | 'llm' | 'validation' | 'safety' | 'other';
  message: string;
  pageNumber?: number;
  timestamp: number;
}

// ─── 통합 컨텍스트 ───────────────────────────

/**
 * 전체 pipeline 활용 컨텍스트
 * 각 단계에서 받아서 사용
 */
export interface LittleTaleContext {
  // 사용자 입력
  level: WriterLevel;
  theme: StoryTheme;
  language: 'ko' | 'en';
  bookLanguage?: 'ko' | 'en';

  // 캐릭터
  mainCharacter: CharacterLockBlock;
  sideCharacters: SideCharacterInfo[];

  // 스토리
  analysis: StoryAnalysis;
  pages: PageContext[];

  // 비주얼
  visualStyle: VisualStyle;
  emotionPalettes: EmotionPalette[];

  // pipeline
  state: PipelineState;
}
