/**
 * 페이지에 Quote (대사) 검증 + 부족하면 가이드 텍스트 추가
 * Sprint 2.3 — pageWriter.ts에서 호출
 */

export interface QuoteCheckResult {
  hasQuote: boolean;
  quoteCount: number;
  suggestion?: string;
}

// Smart quotes (“ ” ‟ „) + straight quotes (" ') + Korean brackets (「」 『』)
// LLM 출력이 일관성 없을 수 있으므로 모두 매칭
const QUOTE_REGEX = /["“”‟„'‘’].*?["“”‟„'‘’]|「.*?」|『.*?』/g;

export function checkQuotes(storyText: string): QuoteCheckResult {
  const matches = storyText.match(QUOTE_REGEX) || [];
  return {
    hasQuote: matches.length > 0,
    quoteCount: matches.length,
  };
}

/**
 * Quote 없는 페이지에 LLM이 후속 보강할 수 있도록 marker 추가
 * (LLM 재호출 방식 또는 fallback 텍스트)
 */
export function suggestQuoteAddition(
  storyText: string,
  characterName: string,
  emotion: string,
): string {
  const check = checkQuotes(storyText);
  if (check.hasQuote) return storyText;

  // 현 단계: 검증만, 삽입은 LLM 재호출 방식 (Sprint 2.5 후속)
  // characterName/emotion은 향후 quote 합성 시 활용 예정
  void characterName;
  void emotion;
  return storyText;
}
