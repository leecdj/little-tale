/**
 * openerVariety.ts — pure helpers (no runtime imports).
 * Detects question-opener types from prior question texts so we can
 * pass a per-turn exclusion list and break the "어떤 ~일까?" monotony.
 */

const OPENERS: Array<{ key: string; markers: string[] }> = [
  { key: "어떤", markers: ["어떤"] },
  { key: "어디", markers: ["어디"] },
  { key: "누구", markers: ["누구", "누가"] },
  { key: "왜", markers: ["왜"] },
  { key: "어떻게", markers: ["어떻게"] },
  { key: "만약", markers: ["만약"] },
  { key: "그다음", markers: ["그 다음", "그다음", "다음에는", "다음엔"] },
  { key: "무엇", markers: ["무엇", "뭘", "뭐"] },
];

export function classifyOpener(question: string): string | null {
  const q = question.trim();
  for (const o of OPENERS) {
    if (o.markers.some((m) => q.includes(m))) return o.key;
  }
  return null;
}

export function deriveUsedOpeners(questions: string[]): string[] {
  const seen: string[] = [];
  for (const q of questions) {
    const k = classifyOpener(q);
    if (k && !seen.includes(k)) seen.push(k);
  }
  return seen;
}

/** Returns a prompt line banning any opener already used 2+ times, else "". */
export function buildOpenerExclusion(questions: string[]): string {
  const counts = new Map<string, number>();
  for (const q of questions) {
    const k = classifyOpener(q);
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const overused = [...counts.entries()].filter(([, n]) => n >= 2).map(([k]) => k);
  if (overused.length === 0) return "";
  return `**이미 ${overused.join(", ")} 도입어를 충분히 썼습니다. 이번 질문은 다른 도입어로 시작하세요.**`;
}
