/**
 * 페이지 끝 hook 검증 + 가이드
 * 짝수 페이지 (2, 4, 6, ..., 18)에 다음 페이지 욕망 유도 hook 권장
 * Sprint 2.3
 */

const HOOK_PATTERNS = [
  '그런데 그때',
  '하지만',
  '바로 그 순간',
  '갑자기',
  '~까?',
  '~지요?',
  '~는데...',
];

export interface HookCheckResult {
  hasHook: boolean;
  detected: string[];
}

export function checkHook(storyText: string): HookCheckResult {
  // `~` 토큰은 어미 패턴 표시 — 매칭 시 제거 후 검색
  const detected = HOOK_PATTERNS.filter(p => storyText.includes(p.replace('~', '')));
  return {
    hasHook: detected.length > 0,
    detected,
  };
}

export function shouldHaveHook(pageNumber: number): boolean {
  return pageNumber % 2 === 0 && pageNumber < 20;
}
