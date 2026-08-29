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
import { climaxRange, anchorsFor } from "./storyStructure.ts";

import { checkQuotes } from "./postProcessors/quoteInjector.ts";
import { checkSoundWords, validateSoundWords } from "./postProcessors/soundWordEnricher.ts";
import { checkSensoryDescriptions } from "./postProcessors/sensoryEnricher.ts";
import { checkHook, shouldHaveHook } from "./postProcessors/hookGenerator.ts";
import { checkAbstractEmotion } from "./postProcessors/lessonValidator.ts";

/** 한국어 문장수 근사 — 종결부호 그룹 카운트(요./어./다.·!·?·…). 비어있지 않으면 최소 1. */
export function countSentences(text: string): number {
  const t = text.trim();
  if (!t) return 0;
  const m = t.match(/[.!?…]+/g);
  return m ? m.length : 1;
}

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

  const sentenceCount = countSentences(storyText);

  let score = 100;
  if (!quotes.hasQuote) score -= 15;
  if (soundCheck.count === 0 && level === 'sprout') score -= 20;
  if (sensory.isOnlyVisual) score -= 15;
  if (hookNeeded && !hookCheck.hasHook) score -= 10;
  if (abstract.detected.length > 0) score -= abstract.detected.length * 10; // -5→-10 (R2)

  // R2 휴리스틱 (STORY_ACT: 상승·시련 = inciting~위기 풍부 / 절정 밴드 절제) — 15장 앵커(storyStructure) 기반.
  // [감사 P0 2026-08-06] 구값(5-14/15-17)이 15장 책에서 절정(p11)을 "깊은 장면" 버킷으로 오채점하던 결함.
  const [climaxLo, climaxHi] = climaxRange("sprout");
  const isStrongDeep = level === 'strong' && pageNumber >= anchorsFor().inciting + 1 && pageNumber < climaxLo;
  const isClimax = pageNumber >= climaxLo && pageNumber <= climaxHi;
  if (isStrongDeep && sentenceCount < 3) score -= 15;          // 튼튼 깊은 장면 빈약
  if (isClimax && sentenceCount > 6) score -= 12;              // 절정 과길이
  if (isClimax && abstract.detected.length > 0) score -= 10;   // 절정 telling은 더 무겁게

  const issues: string[] = [];
  if (!quotes.hasQuote) issues.push('Quote 없음');
  if (soundValid.warning) issues.push(soundValid.warning);
  if (sensory.isOnlyVisual) issues.push('시각 묘사만');
  if (hookNeeded && !hookCheck.hasHook) issues.push('짝수 페이지 hook 없음');
  if (abstract.detected.length > 0) issues.push(`추상 감정: ${abstract.detected.join(', ')}`);
  if (isStrongDeep && sentenceCount < 3) issues.push('튼튼 깊은 장면 빈약(문장<3)');
  if (isClimax && sentenceCount > 6) issues.push('절정 과길이(문장>6)');
  if (isClimax && abstract.detected.length > 0) issues.push('절정 추상감정(절제 필요)');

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
