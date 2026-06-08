/**
 * pageRepair.ts — pure helpers for the batch quality-repair gate.
 * No runtime imports: the LLM call and re-validation are performed by the
 * edge handler, which feeds scores back into mergeByScore. The "never ship
 * worse" invariant lives in mergeByScore and is unit-tested.
 */

export interface RepairTarget { pageNumber: number; storyText: string; issues: string[]; }

interface MinimalReport {
  pages: Array<{ pageNumber: number; storyText: string; qualityScore: number; issues: string[] }>;
}

/**
 * Union of (a) pages scoring below threshold and (b) extra flagged page numbers
 * (register/copy-paste). extraIssues are appended to each extra-flagged page.
 */
export function selectRepairTargets(
  report: MinimalReport,
  threshold: number,
  extraFlaggedPageNumbers: number[],
  extraIssues: string[],
): RepairTarget[] {
  const byNumber = new Map<number, RepairTarget>();
  for (const p of report.pages) {
    if (p.qualityScore < threshold) {
      byNumber.set(p.pageNumber, { pageNumber: p.pageNumber, storyText: p.storyText, issues: [...p.issues] });
    }
  }
  for (const pn of extraFlaggedPageNumbers) {
    const src = report.pages.find((p) => p.pageNumber === pn);
    if (!src) continue;
    const existing = byNumber.get(pn) ?? { pageNumber: pn, storyText: src.storyText, issues: [...src.issues] };
    for (const ei of extraIssues) if (!existing.issues.includes(ei)) existing.issues.push(ei);
    byNumber.set(pn, existing);
  }
  return [...byNumber.values()].sort((a, b) => a.pageNumber - b.pageNumber);
}

export function buildRepairInstructions(targets: RepairTarget[]): string {
  return targets
    .map((t) =>
      `── 페이지 ${t.pageNumber} ──\n` +
      `문제: ${t.issues.join(", ") || "품질 미달"}\n` +
      `현재 글:\n${t.storyText}`,
    )
    .join("\n\n");
}

export function mergeByScore(
  originals: Array<{ pageNumber: number; storyText: string; score: number }>,
  repaired: Array<{ pageNumber: number; storyText: string; score: number }>,
): { pages: Array<{ pageNumber: number; storyText: string }>; replaced: number[] } {
  const repairedByNum = new Map(repaired.map((r) => [r.pageNumber, r]));
  const replaced: number[] = [];
  const pages = originals.map((o) => {
    const r = repairedByNum.get(o.pageNumber);
    if (r && r.score > o.score) {
      replaced.push(o.pageNumber);
      return { pageNumber: o.pageNumber, storyText: r.storyText };
    }
    return { pageNumber: o.pageNumber, storyText: o.storyText };
  });
  return { pages, replaced };
}
