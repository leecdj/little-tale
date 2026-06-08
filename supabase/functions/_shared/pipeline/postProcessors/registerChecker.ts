/**
 * registerChecker.ts — pure helper (no runtime imports).
 * Korean storybooks should hold ONE register across all pages.
 * "haeyo" = 존댓말 (-어요/-지요/-았어요...), "banmal" = 반말 (-어/-지/-았어...).
 */

export type Register = "haeyo" | "banmal";

const HAEYO = /(?:어요|아요|에요|예요|지요|군요|네요|까요|세요|이에요)[.!?"']?\s*$/;
const BANMAL = /(?:[가-힣]어|[가-힣]아|[가-힣]지|[가-힣]야|[가-힣]대|[가-힣]네)[.!?"']?\s*$/;

function sentences(text: string): string[] {
  return text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
}

/** Dominant register of a single page's text, or null if undecidable. */
export function detectRegister(text: string): Register | null {
  let haeyo = 0, banmal = 0;
  for (const s of sentences(text)) {
    if (HAEYO.test(s)) haeyo++;
    else if (BANMAL.test(s)) banmal++;
  }
  if (haeyo === 0 && banmal === 0) return null;
  return haeyo >= banmal ? "haeyo" : "banmal";
}

export interface RegisterDeviation { pageNumber: number; dominant: Register; pageRegister: Register; }

/** Flags pages whose register differs from the book's dominant register. */
export function findRegisterDeviations(
  pages: Array<{ pageNumber: number; storyText: string }>,
): RegisterDeviation[] {
  const perPage = pages.map((p) => ({ pageNumber: p.pageNumber, reg: detectRegister(p.storyText) }));
  let haeyo = 0, banmal = 0;
  for (const p of perPage) { if (p.reg === "haeyo") haeyo++; else if (p.reg === "banmal") banmal++; }
  if (haeyo === 0 || banmal === 0) return []; // unanimous (or undecidable) → nothing to fix
  const dominant: Register = haeyo >= banmal ? "haeyo" : "banmal";
  return perPage
    .filter((p) => p.reg && p.reg !== dominant)
    .map((p) => ({ pageNumber: p.pageNumber, dominant, pageRegister: p.reg as Register }));
}
