/**
 * gen_chat_i18n.ts — 언어별 «챗 문구» JSON → Edge가 읽는 TS 테이블.
 *
 * `gen_palette_i18n.ts`와 **같은 계약**이다: 저작은 JSON에서 하고, 소비는 생성된 TS에서 한다.
 * Edge 런타임은 파일을 못 읽으므로 저작물을 모듈로 굽는다. 손으로 두 곳을 고치지 않는다.
 *
 * ## 🔴 저작 JSON은 «번역문»만 담지 않는다 — 한국어 원문을 함께 담는다
 * 에피소드 버블은 경로 키(`family.episodes.0.sense`)를 쓴다. 팔레트를 재배열하면 그 경로가
 * **다른 문장을 가리키게 되는데**, 번역문만 저장하면 옛 영어가 새 한국어에 조용히 재부착된다.
 * 키가 사라지는 것(orphan)보다 나쁘다 — 그건 시끄럽지만 이건 «확신에 찬 오역»이다.
 *
 * 그래서 `{ "<키>": { "ko": "<그때의 한국어>", "en": "<번역>" } }`로 저작하고,
 * 굽는 시점에 `ko`가 지금 팔레트와 **다르면 그 줄을 버린다**(한국어로 폴백) + 목록으로 보고한다.
 * 한국어를 고치면 그 자리의 번역이 자동으로 «다시 옮겨야 할 것»이 된다.
 *
 * 사용: node scripts/gen_chat_i18n.ts [lang…]   (기본 = docs/content/chat-i18n의 전부)
 */
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from "node:fs";
import { walkChatStrings } from "../supabase/functions/_shared/prompts/chatI18nKeys.ts";

const DIR = "docs/content/chat-i18n";
const OUT = "supabase/functions/_shared/prompts/companionChatI18n.ts";
const q = (s: string) => JSON.stringify(s);

/** 지금 팔레트의 «키 → 한국어 원문». 저작이 그때 본 원문과 대조한다. */
const LIVE = new Map(walkChatStrings().map((e) => [e.key, e.ko]));

type Authored = { ko?: string; en?: string; [k: string]: unknown };

if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true });
const langs = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const files = readdirSync(DIR).filter((f) => f.endsWith(".json"));
const use = files.filter((f) => langs.length === 0 || langs.includes(f.replace(".json", "")));

let total = 0;
const stale: string[] = [];
const orphan: string[] = [];
let out = `/**
 * companionChatI18n.ts — **생성물이다.** 손으로 고치지 말 것.
 *   저작 = ${DIR}/<lang>.json · 생성 = node scripts/gen_chat_i18n.ts
 *
 * 챗이 읽는 문구만 담는다(책 조각은 \`companionPaletteI18n.ts\`가 따로 맡는다):
 *   카드 = <optionId>.display / .value / .qFrag / .result / .label
 *   버블 = <theme>.episodes.<seed>.<경로>  (에피소드엔 id가 없다)
 *
 * 키가 없으면 \`undefined\` → 호출부가 **한국어 저작으로 폴백**한다.
 * 한국어 원문이 바뀐 줄은 **여기 안 실린다**(생성기가 버린다) — 옛 번역이 새 문장에
 * 재부착되는 «확신에 찬 오역»을 막기 위해서다.
 */
const TABLE: Record<string, Record<string, string>> = {
`;
for (const f of use) {
  const lang = f.replace(".json", "");
  const data = JSON.parse(readFileSync(`${DIR}/${f}`, "utf8")) as Record<string, Authored | string>;
  out += `  ${q(lang)}: {\n`;
  for (const [key, raw] of Object.entries(data)) {
    const entry: Authored = typeof raw === "string" ? { en: raw } : raw;
    const text = typeof entry[lang] === "string" ? (entry[lang] as string) : entry.en;
    if (typeof text !== "string" || !text.trim()) continue;      // 빈 칸 = 아직 안 옮김 → 폴백
    const live = LIVE.get(key);
    if (live === undefined) { orphan.push(key); continue; }      // 팔레트에서 사라진 키
    if (entry.ko !== undefined && entry.ko !== live) {           // 원문이 바뀌었다 → 버린다
      stale.push(key);
      continue;
    }
    out += `    ${q(key)}: ${q(text.trim())},\n`;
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
if (stale.length) {
  console.log(`\n⚠️  한국어 원문이 바뀌어 **버린** 줄 ${stale.length}개 — 다시 옮겨야 한다:`);
  for (const k of stale.slice(0, 20)) console.log(`   ${k}`);
  if (stale.length > 20) console.log(`   … 외 ${stale.length - 20}개`);
}
if (orphan.length) {
  console.log(`\n⚠️  팔레트에 없는 키 ${orphan.length}개 — 저작이 죽어 있다:`);
  for (const k of orphan.slice(0, 20)) console.log(`   ${k}`);
}
