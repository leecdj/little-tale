/**
 * [게임화 1단계] 컨페티 색 = 토큰 런타임 참조 — 새 hex 금지 (스펙 §6)
 * tokenColorList는 순수(테스트 대상), confettiColors가 DOM 래퍼.
 */

const TOKEN_NAMES = ["--sky", "--lilac", "--peach", "--mint", "--primary"];

export function tokenColorList(read: (name: string) => string): string[] {
  return TOKEN_NAMES.map((n) => read(n).trim())
    .filter(Boolean)
    .map((hsl) => `hsl(${hsl})`);
}

export function confettiColors(): string[] {
  const style = getComputedStyle(document.documentElement);
  return tokenColorList((n) => style.getPropertyValue(n));
}
