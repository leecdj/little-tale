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
