/**
 * 본편 글 페이지 검증 + post-processing 오케스트레이터
 * Sprint 2.3
 *
 * 흐름:
 *   1. generate-story-pages가 LLM으로 본편 글 생성
 *   2. pageWriter.validatePages()가 모든 페이지 검증
 *   3. 5 post-processor 결과 종합
 *   4. ValidationReport 반환
 *   5. (선택) 검증 실패 페이지는 LLM 재호출
 */

import type { WriterLevel } from "../types.ts";
import type { PageContext } from "../pipelineTypes.ts";

import { checkQuotes } from "./postProcessors/quoteInjector.ts";
import { checkSoundWords, validateSoundWords } from "./postProcessors/soundWordEnricher.ts";
import { checkSensoryDescriptions } from "./postProcessors/sensoryEnricher.ts";
import { checkHook, shouldHaveHook } from "./postProcessors/hookGenerator.ts";
import { checkAbstractEmotion } from "./postProcessors/lessonValidator.ts";

export interface PageValidation {
  pageNumber: number;
  storyText: string;

  quotes: { hasQuote: boolean; count: number };
  soundWords: { count: number; valid: boolean; warning?: string };
  sensory: { count: number; isOnlyVisual: boolean };
  hook: { needed: boolean; hasHook: boolean };
  abstractEmotion: { detected: string[]; suggestion: string };

  qualityScore: number;
  issues: string[];
}

export interface PagesValidationReport {
  totalPages: number;
  passedPages: number;
  averageScore: number;
  pages: PageValidation[];
  globalIssues: string[];
}

/**
 * 모든 페이지 검증
 * pageContexts는 향후 emotion-aware 검증에 활용 (Sprint 2.5+)
 */
export function validatePages(
  pages: Array<{ pageNumber: number; storyText: string }>,
  level: WriterLevel,
  pageContexts?: PageContext[],
): PagesValidationReport {
  void pageContexts;
  const validations = pages.map(page => validateSinglePage(page, level));

  const passedPages = validations.filter(v => v.qualityScore >= 60).length;
  const averageScore = validations.length > 0
    ? validations.reduce((sum, v) => sum + v.qualityScore, 0) / validations.length
    : 0;

  const globalIssues: string[] = [];
  const noQuoteCount = validations.filter(v => !v.quotes.hasQuote).length;
  if (pages.length > 0 && noQuoteCount > pages.length / 2) {
    globalIssues.push(`Quote 없는 페이지 ${noQuoteCount}/${pages.length}개 (전체 절반 초과)`);
  }

  const onlyVisualCount = validations.filter(v => v.sensory.isOnlyVisual).length;
  if (pages.length > 0 && onlyVisualCount > pages.length / 2) {
    globalIssues.push(`시각 묘사만 ${onlyVisualCount}/${pages.length}개 (다감각 부족)`);
  }

  const abstractCount = validations.reduce((sum, v) => sum + v.abstractEmotion.detected.length, 0);
  if (abstractCount > 5) {
    globalIssues.push(`추상 감정 단어 총 ${abstractCount}개 (show, don't tell 위반)`);
  }

  return {
    totalPages: pages.length,
    passedPages,
    averageScore,
    pages: validations,
    globalIssues,
  };
}

function validateSinglePage(
  page: { pageNumber: number; storyText: string },
  level: WriterLevel,
): PageValidation {
  const { pageNumber, storyText } = page;

  const quotes = checkQuotes(storyText);
  const soundCheck = checkSoundWords(storyText);
  const soundValid = validateSoundWords(storyText, level);
  const sensory = checkSensoryDescriptions(storyText);
  const hookCheck = checkHook(storyText);
  const hookNeeded = shouldHaveHook(pageNumber);
  const abstract = checkAbstractEmotion(storyText);

  let score = 100;
  if (!quotes.hasQuote) score -= 15;
  if (soundCheck.count === 0 && level === 'sprout') score -= 20;
  if (sensory.isOnlyVisual) score -= 15;
  if (hookNeeded && !hookCheck.hasHook) score -= 10;
  if (abstract.detected.length > 0) score -= abstract.detected.length * 5;

  const issues: string[] = [];
  if (!quotes.hasQuote) issues.push('Quote 없음');
  if (soundValid.warning) issues.push(soundValid.warning);
  if (sensory.isOnlyVisual) issues.push('시각 묘사만');
  if (hookNeeded && !hookCheck.hasHook) issues.push('짝수 페이지 hook 없음');
  if (abstract.detected.length > 0) issues.push(`추상 감정: ${abstract.detected.join(', ')}`);

  return {
    pageNumber,
    storyText,
    quotes: { hasQuote: quotes.hasQuote, count: quotes.quoteCount },
    soundWords: { count: soundCheck.count, valid: soundValid.isValid, warning: soundValid.warning },
    sensory: { count: sensory.count, isOnlyVisual: sensory.isOnlyVisual },
    hook: { needed: hookNeeded, hasHook: hookCheck.hasHook },
    abstractEmotion: { detected: abstract.detected, suggestion: abstract.suggestion },
    qualityScore: Math.max(0, score),
    issues,
  };
}
