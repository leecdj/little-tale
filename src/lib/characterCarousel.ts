/**
 * Pure state rules for the character-selection carousel (1-at-a-time, max 3 styles).
 * No React, no side effects — unit-tested via node:test.
 */

export const MAX_STYLES = 3;

/**
 * Fisher–Yates of [0,1,2] using caller-provided random values (deterministic for tests).
 * In the component, pass [Math.random(), Math.random()].
 */
export function shuffleOrder(randoms: number[]): number[] {
  const arr = [0, 1, 2];
  for (let i = arr.length - 1; i > 0; i--) {
    const r = randoms[arr.length - 1 - i] ?? 0;
    const j = Math.floor(r * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/** ‹ 이전 is visible only when not on the first revealed style. */
export function showPrevButton(pos: number): boolean {
  return pos > 0;
}

/**
 * Right-side button:
 * - 'next'  : an already-seen style is ahead (navigated back) → instant forward, no generation
 * - 'regen' : at the frontier and more styles remain → generate/reveal the next style
 * - 'none'  : all MAX_STYLES seen and at the last one
 */
export function rightButton(revealedCount: number, pos: number): 'next' | 'regen' | 'none' {
  if (pos < revealedCount - 1) return 'next';
  if (revealedCount < MAX_STYLES) return 'regen';
  return 'none';
}
