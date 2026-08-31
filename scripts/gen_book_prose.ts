/**
 * gen_book_prose.ts — 후보 JSON 48권 → companionBookProse.ts 생성.
 *
 * 저작은 docs/content/book-prose-candidates/*-<장수>p.json 에서 하고(게이트가 그 파일을 본다),
 * 엔진이 읽는 테이블은 여기서 만든다. **손으로 두 곳을 고치지 않는다** — 후보를 고치고 이걸 돌린다.
 *
 *   node scripts/gen_book_prose.ts
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { BOOK_PAGE_COUNT, PROSE_SUFFIX, proseFileName } from "./bookProseFiles.ts";
import { classifyEnBook } from "./enBookSnapshot.ts";

const THEMES = ["adventure", "family", "friendship", "growth", "magic", "nature"] as const;
/**
 * [번역 2026-08-22] `--lang en` 이면 `<후보>/en/` 을 읽어 `companionBookProse.en.ts` 를 만든다.
 * 챗은 언제나 한국어이고 **책만** 언어가 갈리므로, 언어별 테이블은 이 파일과 같은 모양이면 된다.
 * 아직 안 옮긴 책은 **비워 둔다** — 조립부가 한국어로 폴백하고 그 사실이 보이게 한다
 * (없는 책을 한국어로 채워 넣으면 «번역이 끝났다»고 착각한다).
 */
const langIdx = process.argv.indexOf("--lang");
const LANG = langIdx > 0 ? process.argv[langIdx + 1] : "ko";
const BASE_DIR = "docs/content/book-prose-candidates";
const DIR = LANG === "ko" ? BASE_DIR : `${BASE_DIR}/${LANG}`;
const OUT = LANG === "ko"
  ? "supabase/functions/_shared/prompts/companionBookProse.ts"
  : `supabase/functions/_shared/prompts/companionBookProse.${LANG}.ts`;
const q = (s: string) => "`" + s.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${") + "`";

let out = `/**
 * companionBookProse.ts — 책 ${BOOK_PAGE_COUNT}장 결정론 저작 테이블 (LLM 0콜).
 *
 * ⚠️ **생성물이다.** 손으로 고치지 말 것 — 저작은 ${DIR}/*${PROSE_SUFFIX} 에서 하고
 *    \`node scripts/gen_book_prose.ts\` 로 다시 만든다. 게이트도 그 후보 파일을 본다.
 *
 * 48경로(6테마 × 4시드 × 2분기) × ${BOOK_PAGE_COUNT}장.
 * 규격(2026-08-04 확정): 4막 15장 · 무대 4단계 · 후렴 3자리 · 13장 회수.
 *
 * p1·p2도 **분기별로 다르다** — p1 마지막 줄이 아이가 고른 목표를 가리키고(24시드 전부),
 * 가족 s1·s2는 p2까지 갈린다. 그래서 전 페이지를 (theme, seed, branch)로 잡는다.
 */
import { paletteV2For } from "./companionPalette.ts";

/** [theme][seed][branch] = ${BOOK_PAGE_COUNT}장. 미저작이면 null. */
const BOOK_PAGES: Record<string, Record<number, Array<string[] | null>>> = {
`;
const missing: string[] = [];
/** [스냅샷 2026-08-31] 한국어가 바뀐 뒤 옛 번역이 재부착되는 것을 막는다 — stale은 굽지 않고 여기 모아 보고한다. */
const stale: string[] = [];
const unsnapshotted: string[] = [];
for (const th of THEMES) {
  out += `  ${th}: {\n`;
  for (let s = 0; s < 4; s++) {
    out += `    ${s}: [\n`;
    for (const br of ["A", "B"]) {
      const path = `${DIR}/${proseFileName(`${th}-s${s}${br}`)}`;
      // 언어판은 옮긴 책만 있다 — 없으면 **null로 비워** 조립부가 한국어로 폴백하게 둔다.
      if (!existsSync(path)) { out += `      null, // ${th} s${s}${br} — 미번역\n`; missing.push(`${th} s${s}${br}`); continue; }
      const d = JSON.parse(readFileSync(path, "utf8")) as { pages: string[]; background: string; sourceKo?: string[] };
      if (d.pages.length !== BOOK_PAGE_COUNT) throw new Error(`${th} s${s}${br}: ${d.pages.length}장 (${BOOK_PAGE_COUNT} 아님)`);
      if (LANG !== "ko") {
        // 언어판은 «지금 한국어»를 옮긴 것이어야 한다. 원본이 바뀌었으면 이 권은 비워 한국어로 폴백시킨다.
        const koPath = `${BASE_DIR}/${proseFileName(`${th}-s${s}${br}`)}`;
        const ko = existsSync(koPath) ? (JSON.parse(readFileSync(koPath, "utf8")) as { pages: string[] }).pages : [];
        const v = classifyEnBook(d, ko);
        if (v.kind === "stale") {
          out += `      null, // ${th} s${s}${br} — 🔴 stale: 한국어 p${v.pages.join("·p")} 변경 후 미번역\n`;
          stale.push(`${th} s${s}${br} (p${v.pages.join(",")})`);
          continue;
        }
        if (v.kind === "unsnapshotted") unsnapshotted.push(`${th} s${s}${br}`);
      }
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
console.log(`${OUT} — ${48 - missing.length}/48경로 생성${LANG === "ko" ? "" : ` (언어: ${LANG})`}`);
if (missing.length) console.log(`  미번역 ${missing.length}권 — 조립부가 한국어로 폴백한다: ${missing.slice(0, 6).join(", ")}${missing.length > 6 ? " …" : ""}`);
