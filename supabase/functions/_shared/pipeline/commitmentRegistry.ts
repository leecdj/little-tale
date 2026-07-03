/**
 * commitmentRegistry.ts — pure helper (no runtime imports).
 * "Chekhov's gun" for child input: every entity the child created (mustInclude
 * details, key characters, key locations) must be introduced somewhere, and the
 * conflict seed must pay off in the climax/resolution (the last third of pages).
 * Misses are fed into the ②-repair gate so the relevant pages get rewritten.
 */

interface CommitmentFactPack {
  mustInclude?: string[];
  keyLocations?: string[];
  keyCharacters?: Array<{ name?: string }>;
  conflictSeed?: string;
}

function normalize(s: string): string {
  return (s ?? "").replace(/[\s.,!?"'’”“·~()\[\]{}]/g, "");
}

/** Distinct, non-empty entities the story must contain. */
export function buildCommitmentEntities(factPack: CommitmentFactPack | undefined): string[] {
  if (!factPack) return [];
  const raw = [
    ...(factPack.mustInclude ?? []),
    ...(factPack.keyLocations ?? []),
    ...((factPack.keyCharacters ?? []).map((c) => c?.name ?? "")),
  ];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const e of raw) {
    const t = (e ?? "").trim();
    if (t && !seen.has(t)) { seen.add(t); out.push(t); }
  }
  return out;
}

export interface CommitmentResult {
  missingEntities: string[];
  conflictSeed: string;
  conflictResolved: boolean;
}

interface GatePage { pageNumber: number; storyText: string }

/**
 * 미리보기 async split 방어: pageRange 밖 페이지를 버린다. tool schema를 범위 크기로 좁혀도
 * LLM이 범위 밖(첫2장) 페이지를 반환할 수 있으니, 파싱 직후 result.pages를 이걸로 clamp해
 * 하류(검증·repair·write-back·출고) 전체가 range 페이지만 보게 한다(첫2장 불변 최종 방어).
 * range 미지정=no-op(full-book 동일).
 */
export function clampPagesToRange<T extends { pageNumber: number }>(
  pages: T[],
  pageRange?: { start: number; end: number },
): T[] {
  if (!pageRange) return pages ?? [];
  return (pages ?? []).filter(
    (p) => Number.isFinite(p?.pageNumber) && p.pageNumber >= pageRange.start && p.pageNumber <= pageRange.end,
  );
}

/**
 * 미리보기 async 2+18 split: commitment/repair 게이트는 "책 전체(1..N)"를 pageNumber 오름차순으로
 * 봐야 slice(len*2/3)="마지막 1/3" payoff 검사가 올바르다. 이번 배치 pages에 priorPages(앞부분
 * 확정 원고)를 합쳐 오름차순 배열을 만든다. pageNumber가 겹치면 이번 배치가 이긴다(정상 흐름에선
 * range-clamp로 겹치지 않는다). priorPages 미제공 시 배치만 반환.
 */
export function combinePagesForGate(
  batchPages: GatePage[],
  priorPages: GatePage[] | undefined,
): GatePage[] {
  const byPage = new Map<number, GatePage>();
  for (const p of priorPages ?? []) {
    if (Number.isFinite(p?.pageNumber)) byPage.set(p.pageNumber, { pageNumber: p.pageNumber, storyText: p.storyText ?? "" });
  }
  for (const p of batchPages ?? []) {
    if (Number.isFinite(p?.pageNumber)) byPage.set(p.pageNumber, { pageNumber: p.pageNumber, storyText: p.storyText ?? "" }); // batch wins
  }
  return [...byPage.values()].sort((a, b) => a.pageNumber - b.pageNumber);
}

/**
 * 합본이 정확히 1..expectedTotal 연속 pageNumber를 오름차순으로 덮는지. false면 slice(len*2/3)
 * 인덱스가 신뢰 불가 → commitment를 skip해야 한다(fail-safe). priorPages 유실로 배치만 남으면 false.
 */
export function isContiguousFullBook(pages: Array<{ pageNumber: number }>, expectedTotal: number): boolean {
  if (!Array.isArray(pages) || pages.length !== expectedTotal) return false;
  for (let i = 0; i < expectedTotal; i++) {
    if (pages[i]?.pageNumber !== i + 1) return false;
  }
  return true;
}

export function checkCommitments(
  pages: Array<{ pageNumber: number; storyText: string }>,
  factPack: CommitmentFactPack | undefined,
): CommitmentResult {
  const entities = buildCommitmentEntities(factPack);
  const conflictSeed = (factPack?.conflictSeed ?? "").trim();

  const allText = normalize(pages.map((p) => p.storyText).join(" "));
  const missingEntities = entities.filter((e) => !allText.includes(normalize(e)));

  // conflict payoff: a meaningful token of the seed must appear in the last third.
  let conflictResolved = true;
  if (conflictSeed) {
    const start = Math.floor(pages.length * 2 / 3);
    const lateText = normalize(
      pages.slice(start).map((p) => p.storyText).join(" "),
    );
    const tokens = conflictSeed.split(/\s+/).map(normalize).filter((t) => t.length >= 2);
    const probes = tokens.length > 0 ? tokens : [normalize(conflictSeed)];
    conflictResolved = probes.some((t) => t && lateText.includes(t));
  }

  return { missingEntities, conflictSeed, conflictResolved };
}
