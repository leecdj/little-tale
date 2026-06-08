/**
 * pageLockSection.ts — derives the CHARACTER LOCK block for a page prompt
 * from a story bible's visualAnchor.appearance. Returns "" when no usable
 * appearance fields exist (so the caller can omit the section cleanly).
 *
 * Pure except for delegating formatting to buildCharacterLockBlock, which
 * itself imports only a type — safe to unit-test under node:test.
 */
import { buildCharacterLockBlock } from "../pipeline/characterLock.ts";

type LooseAppearance = {
  hair?: string; eyes?: string; face?: string; build?: string;
  outfit?: string; accessories?: string; signature?: string;
};

interface LockSectionInput {
  visualAnchor?: { appearance?: LooseAppearance } | undefined;
  characterName?: string;
}

const FIELDS: Array<keyof LooseAppearance> =
  ["hair", "eyes", "face", "build", "outfit", "accessories", "signature"];

export function buildPageLockSection(bible: LockSectionInput | undefined): string {
  const appearance = bible?.visualAnchor?.appearance;
  if (!appearance) return "";
  const hasUsable = FIELDS.some((f) => typeof appearance[f] === "string" && appearance[f]!.trim());
  if (!hasUsable) return "";
  // buildCharacterLockBlock reads exactly these optional string fields.
  return buildCharacterLockBlock(appearance as never, bible?.characterName ?? "the main character");
}
