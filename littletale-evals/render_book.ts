/**
 * render_book.ts — 결정론 저작 책 로컬 렌더러 (LLM 0콜, 생성 비용 0)
 *
 * 동화책은 사전정의 결정론(2026-07-11 제품 확정)이라 API 호출 없이
 * 저작 코퍼스에서 그대로 렌더한다. scripts/gen_book_preview.ts:37-45와 동일한
 * 완주 시뮬레이션 (q3에서 A/B 목표 분기, 그 외 첫 선택지).
 *
 * 사용 (리포 루트 기준 상대 import — run_eval.py가 subprocess로 호출):
 *   node littletale-evals/render_book.ts --theme adventure --seed 0 --pick A --child 지호 --hero 토토
 * 출력(stdout): JSON { title, pages: [{page, storyText}], meta }
 */
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { buildAuthoredBookOutputs } from "../supabase/functions/_shared/prompts/companionBook.ts";

function arg(name: string, dflt: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : dflt;
}

const theme = arg("theme", "adventure");
const seed = Number(arg("seed", "0"));
const pick: 0 | 1 = arg("pick", "A").toUpperCase() === "B" ? 1 : 0;
const childName = arg("child", "지호");
const heroName = arg("hero", "토토");

const answers: QaPair[] = [];
for (let q = 1; q <= 10; q++) {
  const state = deriveGameStateV2(answers, theme, seed);
  const t = renderAuthoredTurn({ q, theme, seed, childName, heroName, state });
  const c = t.choices[q === 3 ? pick : 0];
  answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
}

const book = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: answers, childName, heroName });
const outline = book.outline20 as Array<{ page: number; storyText?: string }>;
const pages = outline.map((o) => ({ page: o.page, storyText: o.storyText ?? null }));

console.log(
  JSON.stringify({
    title: (book.titleSuggestions as string[] | undefined)?.[0] ?? null,
    pages,
    meta: { theme, seed, pick: pick === 1 ? "B" : "A", childName, heroName },
  }),
);
