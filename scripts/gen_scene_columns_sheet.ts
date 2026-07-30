/**
 * gen_scene_columns_sheet.ts — [T7 S2] CEO 검수 표 생성기.
 *   저작된 장면 고정 컬럼(companionSceneColumns.ts)을 **실제 파이프라인 산출물**(buildAuthoredBookOutputs의
 *   outline20.sceneSpec) 기준으로 에피소드×페이지×배경·소품·표정 HTML 표로 뽑는다 — 소스 테이블이 아니라
 *   조립 결과를 보여주므로 배선 누락도 표에서 드러난다(빈 칸 = 미저작 or 미배선).
 *   API 콜 0회 (결정론 조립만).
 *
 * 사용: node scripts/gen_scene_columns_sheet.ts [출력.html]
 *   기본 출력 = scene-columns-sheet.html (cwd)
 */
import { writeFileSync } from "node:fs";
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { buildAuthoredBookOutputs } from "../supabase/functions/_shared/prompts/companionBook.ts";
import { sceneColumnsFor } from "../supabase/functions/_shared/prompts/companionSceneColumns.ts";
import type { SceneSpec } from "../supabase/functions/_shared/prompts/companionSceneSpec.ts";

const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"];
const THEME_KO: Record<string, string> = {
  adventure: "모험", magic: "마법", family: "가족", friendship: "우정", growth: "성장", nature: "자연",
};
const outPath = process.argv[2] ?? "scene-columns-sheet.html";

function buildBook(theme: string, seed: number, pick: 0 | 1) {
  const answers: QaPair[] = [];
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(answers, theme, seed);
    const t = renderAuthoredTurn({ q, theme, seed, childName: "민준", heroName: "별이", state });
    const c = t.choices[q === 3 ? pick : 0];
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  return buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: answers, childName: "민준", heroName: "별이" });
}

const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

let sections = "";
let episodeCount = 0;
let missingRows = 0;

for (const theme of THEMES) {
  let themeBlock = "";
  for (let seed = 0; seed < 4; seed++) {
    for (const pick of [0, 1] as const) {
      if (!sceneColumnsFor(theme, seed, pick)) continue; // 미저작 에피소드는 표에서 제외(전수 완료 시 0개)
      episodeCount++;
      const book = buildBook(theme, seed, pick);
      const title = (book.titleSuggestions as string[])[0];
      const rows = (book.outline20 as Array<{ page: number; beat?: string; sceneSpec?: SceneSpec }>).map((r) => {
        const s = r.sceneSpec;
        // props는 페이지 선택(무대 희소 시 정당하게 없음) — 미저작 판정은 scenery 기준만
        const cols = s && s.scenery;
        if (!cols) missingRows++;
        const cast = (s?.cast ?? [])
          .map((c) => `<span class="ref ${c.ref}">${esc(c.ref)}</span> ${esc(c.name)} <b>${esc(c.expression)}</b>`)
          .join("<br>");
        const props = (s?.props ?? []).map((p) => `<li>${esc(p)}</li>`).join("");
        return `<tr${cols ? "" : ' class="miss"'}>
<td class="pg">${r.page}</td>
<td class="cast">${cast}</td>
<td class="scenery">${esc(s?.scenery ?? "⚠️ 미저작")}</td>
<td class="props">${props ? `<ul>${props}</ul>` : "—"}</td>
<td class="beat">${esc(s?.action ?? r.beat ?? "")}</td>
</tr>`;
      }).join("\n");
      themeBlock += `<details open><summary><b>${esc(THEME_KO[theme])} 시드${seed} ${pick === 0 ? "A" : "B"}</b> · 《${esc(title)}》 · 무대: ${esc((book.factPack as { keyLocations?: string[] }).keyLocations?.[0] ?? "")}</summary>
<table>
<thead><tr><th>p</th><th>등장·표정</th><th>배경(scenery)</th><th>소품(props)</th><th>장면(action)</th></tr></thead>
<tbody>${rows}</tbody>
</table></details>`;
    }
  }
  if (themeBlock) sections += `<h2>${esc(THEME_KO[theme])} (${esc(theme)})</h2>${themeBlock}`;
}

writeFileSync(outPath, `<!doctype html><meta charset="utf-8">
<title>T7 장면 고정 컬럼 검수 표</title>
<style>
body{font-family:system-ui;margin:24px;background:#fcfbf8;color:#222;line-height:1.5}
h1{font-size:20px} h2{font-size:17px;margin:28px 0 8px;border-bottom:2px solid #e8e2d5;padding-bottom:4px}
summary{cursor:pointer;padding:6px 0;font-size:14px}
table{border-collapse:collapse;width:100%;margin:6px 0 18px;font-size:12.5px}
th,td{border:1px solid #e3ddd0;padding:5px 7px;vertical-align:top;text-align:left}
th{background:#f4efe4} .pg{font-weight:700;width:24px} .cast{width:130px;white-space:nowrap}
.scenery{width:24%;color:#4a5} .props{width:30%} .props ul{margin:0;padding-left:16px}
.beat{color:#666;font-size:12px}
.ref{display:inline-block;padding:0 4px;border-radius:3px;font-size:10.5px;background:#eef}
.ref.hero{background:#ffe9c7}.ref.helper{background:#dcefff}.ref.helpee{background:#ffe1ee}
tr.miss td{background:#fff3f3}
</style>
<h1>T7 장면 고정 컬럼 — CEO 검수 표 (에피소드 ${episodeCount}개 · 페이지별 배경·소품·표정)</h1>
<p>표정 = 기존 결정론 테이블(EMOTIONS+역할표) · 배경/소품 = 이번 저작 컬럼. <b>빨간 행 = 미저작/미배선(${missingRows}건)</b>.
검수 관점: ①소품 디자인이 이야기와 맞는가 ②같은 소품이 전 페이지 같은 문장인가 ③아이 선택으로 바뀌는 물건이 잘못 고정되지 않았는가.</p>
${sections}`);

console.log(`[done] ${outPath} — 에피소드 ${episodeCount}개, 미저작 행 ${missingRows}건`);
