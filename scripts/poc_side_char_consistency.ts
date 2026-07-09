/**
 * poc_side_char_consistency.ts — 사이드 인물 일관성 B(텍스트) vs B+(참조초상) 실생성 PoC.
 * spec: docs/superpowers/specs/2026-07-09-side-character-consistency-poc-design.md
 * plan: docs/superpowers/plans/2026-07-09-side-char-consistency-poc.md
 * 실행: node scripts/poc_side_char_consistency.ts [seed=0] [passes=3]  (GEMINI_API_KEY 필요)
 * 제품 파이프라인 미배선 — orphan sideCharacterRegistry 함수를 실험이 소비할 뿐.
 */
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { buildAuthoredBookOutputs } from "../supabase/functions/_shared/prompts/companionBook.ts";

export function simulateFriendshipBook(seed = 0, heroName = "별이", childName = "민준") {
  const theme = "friendship";
  const answers: QaPair[] = [];
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(answers, theme, seed);
    const t = renderAuthoredTurn({ q, theme, seed, childName, heroName, state });
    const c = t.choices[0]; // A 경로 고정
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  const book = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: answers, childName, heroName });
  const keyChars = (book.factPack as { keyCharacters?: Array<{ name: string; role: string }> }).keyCharacters ?? [];
  const helperLabel = keyChars.find((c) => c.role === "helper")?.name ?? "친구";
  return {
    book: book as unknown as { outline20: Array<Record<string, unknown>>; factPack: Record<string, unknown> },
    helperLabel,
    heroName,
  };
}

export function findHelperPages(outline20: Array<Record<string, unknown>>, helperLabel: string) {
  return outline20
    .map((r) => ({ page: Number(r.page), beat: String(r.beat ?? "") }))
    .filter((r) => r.beat.includes(helperLabel));
}
