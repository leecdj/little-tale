/**
 * gen_chat_i18n.ts — 언어별 «챗 문구» JSON → Edge가 읽는 TS 테이블.
 *
 * `gen_palette_i18n.ts`와 **같은 계약**이다: 저작은 JSON에서 하고, 소비는 생성된 TS에서 한다.
 * Edge 런타임은 파일을 못 읽으므로 저작물을 모듈로 굽는다. 손으로 두 곳을 고치지 않는다.
 *
 * 사용: node scripts/gen_chat_i18n.ts [lang…]   (기본 = docs/content/chat-i18n의 전부)
 */
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from "node:fs";

const DIR = "docs/content/chat-i18n";
const OUT = "supabase/functions/_shared/prompts/companionChatI18n.ts";
const q = (s: string) => JSON.stringify(s);

if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true });
const langs = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const files = readdirSync(DIR).filter((f) => f.endsWith(".json"));
const use = files.filter((f) => langs.length === 0 || langs.includes(f.replace(".json", "")));

let total = 0;
let out = `/**
 * companionChatI18n.ts — **생성물이다.** 손으로 고치지 말 것.
 *   저작 = ${DIR}/<lang>.json · 생성 = node scripts/gen_chat_i18n.ts
 *
 * 챗이 읽는 문구만 담는다(책 조각은 \`companionPaletteI18n.ts\`가 따로 맡는다):
 *   카드 = <optionId>.display / .value / .qFrag / .result / .label
 *   버블 = <theme>.episodes.<seed>.<경로>  (에피소드엔 id가 없다)
 *
 * 키가 없으면 \`undefined\` → 호출부가 **한국어 저작으로 폴백**한다.
 * 그래서 절반만 옮긴 상태에서도 화면이 안 깨진다.
 */
const TABLE: Record<string, Record<string, string>> = {
`;
for (const f of use) {
  const lang = f.replace(".json", "");
  const data = JSON.parse(readFileSync(`${DIR}/${f}`, "utf8")) as Record<string, string>;
  out += `  ${q(lang)}: {\n`;
  for (const [key, v] of Object.entries(data)) {
    if (typeof v !== "string" || !v.trim()) continue;   // 빈 칸 = 아직 안 옮김 → 폴백
    out += `    ${q(key)}: ${q(v.trim())},\n`;
    total++;
  }
  out += `  },\n`;
}
out += `};

/** 그 언어의 챗 문구. 없으면 undefined → 호출부가 한국어 저작으로 폴백한다. */
export function chatI18n(key: string | undefined, language: string | undefined): string | undefined {
  if (!key || !language || language === "ko") return undefined;
  return TABLE[language]?.[key];
}

/** 그 언어에 실린 키 수 — 커버리지 테스트·진행판이 읽는다. */
export function chatI18nSize(language: string): number {
  return Object.keys(TABLE[language] ?? {}).length;
}
`;
writeFileSync(OUT, out);
console.log(`${OUT} — ${use.length}개 언어 · ${total}줄`);
