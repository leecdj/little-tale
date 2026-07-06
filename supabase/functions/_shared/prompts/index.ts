/**
 * 프롬프트 모듈 인덱스
 * 
 * 모든 프롬프트 모듈을 한 곳에서 export
 */

// Core rules and utilities
export {
  // Character consistency
  buildCharacterConsistencyRules,
  
  // Image prompt rules
  buildImagePromptRules,
  
  // Safety guidelines
  buildSafetyRules,
  
  // Level specifications
  LEVEL_SPECS,
  getLevelGuide,
  
  // Story Bible
  buildStoryBible,
  
  // Personality guide
  PERSONALITY_PATTERNS,
  buildPersonalityGuide
} from "./core.ts";

// Question generation prompts
export {
  PHASE_INTENT_DISTRIBUTION,
  buildQuestionSystemPrompt,
  buildStaticQuestionSystemBase,
  buildStaticHintsSystemBase,
  buildQuestionUserSupplements,
  buildCreativeQuestionGuide,
  buildCreativeHintGuide,
  buildHintCallbackGuide,
  getCrowdSlotInstruction,
  getPhaseDConflictThemeLine,
  type QuestionPromptContext,
  type StoryQuestionUserSuppleContext,
} from "./questions.ts";

// Companion-native question engine
export {
  buildCompanionSystemBase,
  buildCompanionTurnGuide,
  renderCompanionRecent,
  verbatimValueOptionsForBeat,
  // [장면 대본 재설계] V2 — say+slots 계약. 질문·선택지는 코드 렌더(companionTemplates).
  buildCompanionSystemBaseV2,
  buildCompanionTurnGuideV2,
} from "./companionQuestion.ts";

// Summary and title generation prompts
export {
  getTitleGuide,
  getConflictGuide,
  buildSummarySystemPrompt,
  getSummaryToolDefinition,
  type SummaryPromptContext
} from "./summary.ts";

// Storybook generation prompts
export {
  buildStorybookSystemPrompt,
  getStorybookToolDefinition,
  type StorybookPromptContext
} from "./storybook.ts";

// Image generation prompts
export {
  IMAGE_STYLE_TEMPLATE,
  storyBibleReadyForImagePrompt,
  buildImageCharacterBlock,
  buildConsistencyRulesBlock,
  buildCoverImagePrompt,
  buildPageImagePrompt,
  buildInlinePagePrompt,
  generatePagePromptsBatch
} from "./image.ts";

// Animation & Music generation prompts
export {
  buildAnimationMusicSystemPrompt,
  getAnimationMusicToolDefinition,
  type StoryPage as AnimationStoryPage,
  type AnimationScene,
  type MusicSection,
  type AnimationMusicMetadata
} from "./animation.ts";
