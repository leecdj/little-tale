/**
 * copyPasteChecker.ts — pure helper (no runtime imports).
 * Flags a page when its storyText contains a verbatim run of >= minRunChars
 * Korean characters taken directly from a child's answer. The goal is to catch
 * "answer pasted into the narrative", not natural short-word reuse.
 */

function normalize(s: string): string {
  return s.replace(/[\s.,!?"'’”“]/g, "");
}

/** Longest common verbatim substring length (on normalized text). */
function longestCommonRun(a: string, b: string): number {
  if (!a || !b) return 0;
  const dp = new Array(b.length + 1).fill(0);
  let best = 0;
  for (let i = 1; i <= a.length; i++) {
    let prev = 0;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev + 1 : 0;
      if (dp[j] > best) best = dp[j];
      prev = tmp;
    }
  }
  return best;
}

export interface CopyPasteFlag { pageNumber: number; runLength: number; }

export function findCopyPastePages(
  pages: Array<{ pageNumber: number; storyText: string }>,
  childAnswers: string[],
  minRunChars = 10,
): CopyPasteFlag[] {
  const answers = childAnswers.map(normalize).filter((a) => a.length >= minRunChars);
  const flags: CopyPasteFlag[] = [];
  for (const page of pages) {
    const text = normalize(page.storyText);
    let worst = 0;
    for (const ans of answers) {
      const run = longestCommonRun(text, ans);
      if (run > worst) worst = run;
    }
    if (worst >= minRunChars) flags.push({ pageNumber: page.pageNumber, runLength: worst });
  }
  return flags;
}
