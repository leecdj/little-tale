/**
 * gen_palette_i18n.ts — 언어별 «책 조각» JSON → Edge가 읽는 TS 테이블.
 *
 * Edge 런타임은 파일을 못 읽으므로 저작물(JSON)을 모듈로 굽는다. `gen_book_prose.ts`와 같은 계약이다:
 * **저작은 JSON에서 하고, 소비는 생성된 TS에서 한다.** 손으로 두 곳을 고치지 않는다.
 *
 * 사용: node scripts/gen_palette_i18n.ts [lang…]   (기본 = docs/content/palette-i18n의 전부)
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";

const DIR = "docs/content/palette-i18n";
const OUT = "supabase/functions/_shared/prompts/companionPaletteI18n.ts";
const q = (s: string) => JSON.stringify(s);

const langs = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const files = existsSync(DIR) ? readdirSync(DIR).filter((f) => f.endsWith(".json")) : [];
const use = files.filter((f) => langs.length === 0 || langs.includes(f.replace(".json", "")));

let out = `/**
 * companionPaletteI18n.ts — **생성물이다.** 손으로 고치지 말 것.
 *   저작 = ${DIR}/<lang>.json · 생성 = node scripts/gen_palette_i18n.ts
 *
 * 책에 인쇄되는 조각만 담는다(챗 문구는 언제나 한국어다):
 *   bookFrag = 아이가 고른 행동이 %…_ACT% 자리에 꽂힌다
 *   label    = 조력자가 %HELPER% 자리에 꽂힌다
 *   helpeeName = 구조 대상 이름
 */
type BookI18n = { bookFrag?: string; label?: string; helpeeName?: string };

const TABLE: Record<string, Record<string, BookI18n>> = {
`;
for (const f of use) {
  const lang = f.replace(".json", "");
  const data = JSON.parse(readFileSync(`${DIR}/${f}`, "utf8")) as Record<string, BookI18n>;
  out += `  ${q(lang)}: {\n`;
  for (const [id, v] of Object.entries(data)) {
    const parts = (["bookFrag", "label", "helpeeName"] as const)
      .filter((k) => v[k]?.trim()).map((k) => `${k}: ${q(v[k]!.trim())}`);
    if (parts.length) out += `    ${q(id)}: { ${parts.join(", ")} },\n`;
  }
  out += `  },\n`;
}
out += `};

/** 그 언어의 책 조각. 없으면 undefined → 호출부가 한국어 저작으로 폴백한다. */
export function bookI18n(id: string | undefined, language: string | undefined): BookI18n | undefined {
  if (!id || !language || language === "ko") return undefined;
  return TABLE[language]?.[id];
}
`;
writeFileSync(OUT, out);
const total = use.reduce((n, f) => n + Object.keys(JSON.parse(readFileSync(`${DIR}/${f}`, "utf8"))).length, 0);
console.log(`${OUT} — ${use.length}개 언어 · ${total}개 id`);
