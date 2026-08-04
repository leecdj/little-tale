/**
 * gen_book_prose.ts — 후보 JSON 48권 → companionBookProse.ts 생성.
 *
 * 저작은 docs/content/book-prose-candidates/*-15p.json 에서 하고(게이트가 그 파일을 본다),
 * 엔진이 읽는 테이블은 여기서 만든다. **손으로 두 곳을 고치지 않는다** — 후보를 고치고 이걸 돌린다.
 *
 *   node scripts/gen_book_prose.ts
 */
import { readFileSync, writeFileSync } from "node:fs";

const THEMES = ["adventure", "family", "friendship", "growth", "magic", "nature"] as const;
const DIR = "docs/content/book-prose-candidates";
const OUT = "supabase/functions/_shared/prompts/companionBookProse.ts";
const q = (s: string) => "`" + s.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${") + "`";

let out = `/**
 * companionBookProse.ts — 책 15장 결정론 저작 테이블 (LLM 0콜).
 *
 * ⚠️ **생성물이다.** 손으로 고치지 말 것 — 저작은 ${DIR}/*-15p.json 에서 하고
 *    \`node scripts/gen_book_prose.ts\` 로 다시 만든다. 게이트도 그 후보 파일을 본다.
 *
 * 48경로(6테마 × 4시드 × 2분기) × 15장.
 * 규격(2026-08-04 확정): 4막 15장 · 무대 4단계 · 후렴 3자리 · 13장 회수.
 *
 * p1·p2도 **분기별로 다르다** — p1 마지막 줄이 아이가 고른 목표를 가리키고(24시드 전부),
 * 가족 s1·s2는 p2까지 갈린다. 그래서 전 페이지를 (theme, seed, branch)로 잡는다.
 */
import { paletteV2For } from "./companionPalette.ts";

/** [theme][seed][branch] = 15장. 미저작이면 null. */
const BOOK_PAGES: Record<string, Record<number, Array<string[] | null>>> = {
`;
for (const th of THEMES) {
  out += `  ${th}: {\n`;
  for (let s = 0; s < 4; s++) {
    out += `    ${s}: [\n`;
    for (const br of ["A", "B"]) {
      const d = JSON.parse(readFileSync(`${DIR}/${th}-s${s}${br}-15p.json`, "utf8")) as { pages: string[]; background: string };
      if (d.pages.length !== 15) throw new Error(`${th} s${s}${br}: ${d.pages.length}장 (15 아님)`);
      out += `      [ // ${th} s${s}${br} — ${d.background}\n`;
      d.pages.forEach((p, i) => { out += `        /* p${i + 1} */ ${q(p)},\n`; });
      out += `      ],\n`;
    }
    out += `    ],\n`;
  }
  out += `  },\n`;
}
out += `};

/** 배경 이름 → 시드. 팔레트가 진실이므로 여기 복제하지 않는다. */
function seedOfBackground(theme: string, background: string): number {
  return paletteV2For(theme)?.backgrounds?.indexOf(background) ?? -1;
}

function pagesOf(theme: string, seed: number, branch: number): string[] | null {
  if (seed < 0) return null;
  return BOOK_PAGES[theme]?.[seed]?.[branch] ?? null;
}

/** p1(무대 도착). 분기마다 마지막 줄이 다르다 — branch를 꼭 넘길 것. */
export function introProseFor(theme: string, background: string, branch = 0): string | null {
  return pagesOf(theme, seedOfBackground(theme, background), branch)?.[0] ?? null;
}

/** p2(놀이). 대개 분기 공통이지만 가족 s1·s2는 갈린다. */
export function playProseFor(theme: string, background: string, branch = 0): string | null {
  return pagesOf(theme, seedOfBackground(theme, background), branch)?.[1] ?? null;
}

/** p3~p15 본문 13칸. 계약은 옛 20장 때와 같다(호출부 무변경) — 길이만 18→13. */
export function bookBodyProseFor(theme: string, seed: number, branch: number): string[] | null {
  return pagesOf(theme, seed, branch)?.slice(2) ?? null;
}
`;
writeFileSync(OUT, out);
console.log(`${OUT} — 48경로 × 15장 생성`);
