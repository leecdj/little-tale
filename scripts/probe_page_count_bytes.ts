/**
 * probe_page_count_bytes.ts — 장수 전환 슬라이스의 «N=15 산출물 무변경» 실측 프로브 (ADR-0047).
 *
 * ## 왜 리포에 남기나
 * 두 벌 병존 전략의 계약은 «상수가 15인 동안 산출물이 한 글자도 안 바뀐다»다. 그런데 이 계약
 * 때문에 **런타임만으로는 배선이 살아 있는지 알 수 없다** — 옛 코드와 새 코드가 같은 글자를
 * 내놓기 때문이다. 그래서 슬라이스마다 이 프로브를 두 브랜치에서 돌려 diff한다.
 *
 * 🔴 **자가검사가 본체다.** 이 전환에서 «byte-동일»을 세 번 헛measure했다 — 프로브가 바뀐 표를
 *    한 번도 안 지나 놓고 «동일»이 떴다. 그래서 마커가 하한 미달이면 종료 코드로 죽는다
 *    (3 = 표본 미달 · 4 = 마커 0 · 5 = 등뼈 미경유). 마커 없이 뜬 «동일»은 증거가 아니다.
 *
 * 사용:
 *   git worktree add /tmp/wt origin/main && cp scripts/probe_page_count_bytes.ts /tmp/wt/
 *   node scripts/probe_page_count_bytes.ts > /tmp/after.txt
 *   (cd /tmp/wt && node scripts/probe_page_count_bytes.ts > /tmp/before.txt)
 *   diff /tmp/before.txt /tmp/after.txt
 *
 * 🔴 **diff 앞에 두 쪽의 종료 코드와 행수를 먼저 봐라.** 프로브가 죽으면 양쪽 다 빈 파일이 되고
 *    diff는 «동일»이라고 답한다 — 그 «동일»을 한 번 보고했다(2026-08-30). 자가검사는 프로브
 *    **안**을 지킬 뿐, 비교하는 쪽의 헛측정은 못 막는다.
 *
 * 상수를 10으로 뒤집고 돌리면 «앵커가 실제로 따라오는가»를 눈으로 본다(예행).
 */
import { buildStorybookSystemPrompt } from "../supabase/functions/_shared/prompts/storybook.ts";
import { buildStoryBible, buildPersonalityGuide } from "../supabase/functions/_shared/prompts/core.ts";
import { buildOutlineRepairInstruction } from "../supabase/functions/_shared/pipeline/postProcessors/outlineRepair.ts";
import { validateOutline, checkForeshadowPayoff, checkDarkestBeat } from "../supabase/functions/_shared/pipeline/postProcessors/outlineValidators.ts";
import { STORYBOOK_PAGE_COUNT } from "../supabase/functions/_shared/storyPageCount.ts";
import { buildFactPackSection } from "../supabase/functions/_shared/prompts/storybook/outlineBlock.ts";
import { buildAuthoredBookOutputs } from "../supabase/functions/_shared/prompts/companionBook.ts";
import { paletteV2For } from "../supabase/functions/_shared/prompts/companionPalette.ts";

const THEMES = ["adventure", "family", "friendship", "growth", "magic", "nature"];
const N = STORYBOOK_PAGE_COUNT;
const out: string[] = [];
let markers = 0;

const spine = {
  goal: "별을 찾는다", setup: "언덕 위", incitingIncident: "별이 떨어졌다",
  conflict: "길이 막혔다", attempts: ["돌아간다", "넘는다"], climax: "손을 뻗는다",
  payoff: "별을 잡았다", coda: "언덕에 다시 앉았다",
};

for (const theme of THEMES) {
  for (const level of ["sprout", "strong"] as const) {
    for (const ability of ["빛을 모으는 손", ""]) {
      const character = { name: "별이", age: 6, personality: "용감하고 다정함", traits: ["호기심"], ability } as never;
      const bible = buildStoryBible(character, level, theme);
      (bible as Record<string, unknown>).spine = spine;
      // 전체 책
      const full = buildStorybookSystemPrompt({
        character, level, theme, language: "ko", finalTitle: `${theme} 이야기`,
        storyGenV2: true, storyBible: bible,
      } as never);
      // 범위 배치
      const range = buildStorybookSystemPrompt({
        character, level, theme, language: "ko", finalTitle: `${theme} 이야기`,
        storyGenV2: true, storyBible: bible, pageRange: { start: 3, end: N },
        priorPages: [{ pageNumber: 1, storyText: "첫 장이에요." }, { pageNumber: 2, storyText: "둘째 장이에요." }],
      } as never);
      const guide = buildPersonalityGuide(character);
      for (const [tag, s] of [["full", full], ["range", range], ["guide", guide]] as const) {
        out.push(`### ${theme}/${level}/${ability ? "A" : "-"}/${tag}\n${s}`);
        if (/climax|클라이맥스|여운|Exactly/.test(s)) markers++;
      }
    }
  }
}

// 🔴 등뼈 블록 — 앞의 buildStorybookSystemPrompt 경로는 factPack.storySpine이 없어 이 블록을
//    **한 번도 안 그린다**(첫 실행에서 등뼈 마커 0으로 드러났다). 직접 부른다.
let spineMarkers = 0;
for (const theme of THEMES) {
  for (const withSpine of [true, false]) {
    for (const seeds of [[] as string[], ["빨간 모자", "작은 돌"]]) {
      for (const pers of ["", "용감함"]) {
        const factPack = {
          goal: "a", setting: "b", childElements: seeds, protagonistPersonality: pers,
          ...(withSpine ? { storySpine: { ...spine, climax: `${theme} 가족을 다시 모음` } } : {}),
        };
        for (const v2 of [true, false]) {
          const s2 = buildFactPackSection({ factPack: factPack as never, v2 });
          out.push(`### factpack/${theme}/${withSpine}/${seeds.length}/${pers ? "P" : "-"}/v2=${v2}\n${s2}`);
          if (/기\(목표, p1-|발단\(p|가장 어두운 순간\(p|전\(절정, p|여운\(p/.test(s2)) spineMarkers++;
        }
      }
    }
  }
}

// 🔴 **조립부(companionBook)** — 위 프롬프트 경로는 이 파일을 한 번도 안 지난다. 인과표·곡선·
//    비트접기가 전부 여기서 합쳐지므로, 전 경로(6테마 × 4시드 × 2분기 × 전 쪽)를 훑는다.
let bookMarkers = 0;
for (const theme of THEMES) {
  const backgrounds = paletteV2For(theme)?.backgrounds ?? [];
  for (let seed = 0; seed < 4; seed++) {
    for (const branch of [0, 1]) {
      const goal = paletteV2For(theme)?.goals?.[0];
      const book = buildAuthoredBookOutputs({
        theme, variationSeed: seed, heroName: "별이",
        allAnswers: [{ question: "q", answer: "a", optionId: goal?.id ?? `${theme}.goal.0` },
                     { question: "b", answer: `${branch}`, optionId: `${theme}.branch.${branch}` }],
        background: backgrounds[seed],
      } as never);
      const rows = (book.outline20 ?? []) as Array<Record<string, unknown>>;
      for (const r of rows) {
        out.push(`### book/${theme}/${seed}/${branch}/p${r.page} ${JSON.stringify(r)}`);
        if (typeof r.causalLink === "string" && r.causalLink.length > 0) bookMarkers++;
      }
    }
  }
}

// 리페어 지시문 — 게이트 조합 전수
const CHECKS = ["foreshadowMissing", "foreshadowPayoffPlacement", "endingMoralizing", "conflictConcreteness"];
for (let m = 1; m < 1 << CHECKS.length; m++) {
  const issues = CHECKS.filter((_, i) => m & (1 << i)).map((check) => ({ check, severity: "gate", message: `${check} 문제` }));
  const s = buildOutlineRepairInstruction(issues as never, [3, 5, 7]);
  out.push(`### repair/${m}\n${s}`);
  if (s.includes("페이지 동화 설계")) markers++;
}

// 검증기 판정 — 복선 회수 쪽을 1..N 전부 훑어 «어디서 통과하나»의 경계를 찍는다
for (let pp = 1; pp <= N; pp++) {
  const outline = Array.from({ length: N }, (_, i) => ({
    page: i + 1, beat: `p${i + 1} 무슨 일이 일어난다`,
    ...(i === 2 ? { foreshadowing: { page: 3, hint: "씨앗", payoffPage: pp } } : {}),
  }));
  const f = checkForeshadowPayoff(outline as never);
  out.push(`### foreshadow/payoff=${pp} → ${f ? f.check : "PASS"}`);
  markers++;
}
for (let p = 1; p <= N; p++) {
  const outline = Array.from({ length: N }, (_, i) => ({ page: i + 1, beat: i + 1 === p ? "다 함께 축하하며 기뻐했다" : "무슨 일" }));
  const d = checkDarkestBeat(outline as never);
  out.push(`### darkest/celebrateAt=${p} → ${d ? `${d.check}@p${d.page}` : "PASS"}`);
  markers++;
}
out.push(`### validateOutline\n${JSON.stringify(validateOutline(Array.from({ length: N }, (_, i) => ({ page: i + 1, beat: `p${i + 1}` })) as never))}`);

if (bookMarkers < 400) { console.error(`✖ 프로브 자가검사: 조립부 인과 마커 ${bookMarkers}건 — 조립 경로를 안 지났다`); process.exit(6); }
if (spineMarkers < 20) { console.error(`✖ 프로브 자가검사: 등뼈 마커 ${spineMarkers}건 — 바뀐 등뼈 블록을 안 지났다`); process.exit(5); }
if (markers < 60) { console.error(`✖ 프로브 자가검사: 마커 ${markers}건 — 바뀐 표를 안 지났다`); process.exit(4); }
if (out.length < 100) { console.error(`✖ 프로브 자가검사: 표본 ${out.length}행 — 하한 미달`); process.exit(3); }
console.error(`자가검사 ✔ 마커 ${markers} · 등뼈 ${spineMarkers} · 조립 ${bookMarkers} · 표본 ${out.length}행`);
console.log(out.join("\n"));
