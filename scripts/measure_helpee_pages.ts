/**
 * measure_helpee_pages.ts — helpee.pages 저작용 **전 답변 분기 합집합** 실측기.
 *
 * 왜: 단일 경로 실측은 mid/helper 분기에서만 등장하는 페이지를 놓친다 — uncast 승격 1차에서
 *   adventure.goal.0 p9(mid0.b 분기 한정 등장)를 단일 샘플이 놓쳐 reviewer 전수 대조로 발견
 *   (2026-07-30). pages가 틀리면 cast 강제 등장/누락 사고("목록의 캐릭터는 반드시 그린다" 계약).
 *
 * 방법: Q3(goal 선택)만 고정하고 나머지 9개 질문을 2^9=512 마스크로 전수 순회,
 *   각 경로의 outline20에서 키워드가 beat|storyText에 등장하는 페이지의 합집합을 구한다.
 *
 * 사용: node scripts/measure_helpee_pages.ts <theme> <seed> <A|B> <키워드>
 *   예: node scripts/measure_helpee_pages.ts adventure 0 A 토끼
 */
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { buildAuthoredBookOutputs } from "../supabase/functions/_shared/prompts/companionBook.ts";

const [theme = "adventure", seedArg = "0", pickArg = "A", keyword = "토끼"] = process.argv.slice(2);
const seed = Number(seedArg);
const pick: 0 | 1 = pickArg.toUpperCase() === "B" ? 1 : 0;

const union = new Set<number>();
const perPageMaskCount = new Map<number, number>();
let paths = 0;

for (let mask = 0; mask < 2 ** 9; mask++) {
  const answers: QaPair[] = [];
  let bit = 0;
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(answers, theme, seed);
    const t = renderAuthoredTurn({ q, theme, seed, childName: "민준", heroName: "별이", state });
    const idx = q === 3 ? pick : (mask >> bit++) & 1;
    const c = t.choices[Math.min(idx, t.choices.length - 1)];
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  const book = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: answers, heroName: "별이" });
  paths++;
  for (const r of book.outline20 as Array<{ page: number; beat?: string; storyText?: string }>) {
    if (((r.storyText ?? "") + " " + (r.beat ?? "")).includes(keyword)) {
      union.add(r.page);
      perPageMaskCount.set(r.page, (perPageMaskCount.get(r.page) ?? 0) + 1);
    }
  }
}

const pages = [...union].sort((a, b) => a - b);
console.log(`${theme}/s${seed}/${pickArg.toUpperCase()} "${keyword}" — ${paths}경로 전수`);
console.log(`pages: [${pages.join(", ")}]`);
for (const p of pages) {
  const n = perPageMaskCount.get(p)!;
  console.log(`  p${p}: ${n}/${paths} 경로 (${n === paths ? "전 분기" : "일부 분기"})`);
}
