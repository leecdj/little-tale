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
  renderCompanionRecent,
  // [장면 대본 재설계] V2 — say+slots 계약. 질문·선택지는 코드 렌더(companionTemplates).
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

// [10장 전환 · 2026-08-30] Animation & Music 재수출을 **걷었다.**
// 재수출 심볼 6종의 소비처가 리포 전체에 0건인데, 이 barrel은 Edge 5종이 임포트한다 —
// 즉 아무도 안 쓰는 `animation.ts`(구 20장 프롬프트)가 **번들 5개에 실려 배포되고 있었다.**
// 「임포트 0건이라 좀비」라고 적었던 근거가 거짓이었음이 검수에서 드러난 자리다(barrel은
// `"./animation.ts"`라 `prompts/`를 요구하던 가드 정규식을 빠져나갔다). 파일 자체의 삭제는
// Phase 4 정리 몫이고, 여기서는 **배선을 끊어** 그때까지 새 소비처가 생기지 않게 한다.
