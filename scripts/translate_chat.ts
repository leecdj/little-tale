/**
 * translate_chat.ts — 챗 문구를 그 언어로 옮긴다(기계 초벌). **확정본이 아니다.**
 *
 * `translate_palette_book.ts`의 챗 판. 나눈 이유: 키 체계(`chatI18nKeys`)·출력 형식
 * (`{키:{ko,en}}`)·문장 모양 계약이 전부 다르다. 같은 스크립트에 플래그로 얹으면
 * 두 계약이 한 프롬프트에서 섞인다.
 *
 * ## 산출물은 «검수 대기» 상태다
 * 여기서 나온 것은 편집장 편집판(`review-editor.html`)으로 올라가고, 회신을 반영해야 확정이다.
 * 기계 초벌을 그대로 굽지 않는다 — `book-rewrite` 스킬이 책에서 이미 정한 규율이다.
 *
 * ## 원문을 함께 적는다
 * 출력이 `{ "<키>": { "ko": "<지금 한국어>", "en": "<번역>" } }`다. 생성기가 `ko`를 팔레트와
 * 대조해 다르면 그 줄을 버린다 — 한국어를 고쳤는데 옛 번역이 남는 «확신에 찬 오역»을 막는다.
 *
 * 사용: node scripts/translate_chat.ts <lang> [테마…]
 *       node scripts/translate_chat.ts en family
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { walkChatStrings } from "../supabase/functions/_shared/prompts/chatI18nKeys.ts";
import { chatKindOf, KIND_CONTRACT, type ChatKind } from "./chatKind.ts";

const OUT_DIR = "docs/content/chat-i18n";
const MODEL = "gpt-4o";   // ⚠️ 절대룰 #2 — 모델 변경은 caching 영향 분석 후 별도 스프린트

function loadKey(name: string): string | undefined {
  if (process.env[name]) return process.env[name];
  if (existsSync(".env")) {
    for (const line of readFileSync(".env", "utf8").split("\n")) {
      const m = line.match(new RegExp(`^${name}=["']?([^"'\n]+)["']?`));
      if (m) return m[1];
    }
  }
  return undefined;
}

const [lang, ...themes] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (!lang) { console.error("사용: node scripts/translate_chat.ts <lang> [테마…]"); process.exit(1); }
const KEY = loadKey("OPENAI_API_KEY");
if (!KEY) { console.error("OPENAI_API_KEY 없음"); process.exit(1); }

/** `--limit N` = 앞 N개만. 전량을 돌리기 전에 **품질을 먼저 보라고** 있는 문이다. */
const limitArg = process.argv.find((a) => a.startsWith("--limit="));
const LIMIT = limitArg ? Number(limitArg.split("=")[1]) : Infinity;
/** `--only=display,value` = 그 종류만. 한 종류의 모양이 의심스러울 때 좁혀 본다. */
const onlyArg = process.argv.find((a) => a.startsWith("--only="));
const ONLY = onlyArg ? new Set(onlyArg.split("=")[1].split(",")) : undefined;

/**
 * `--missing` = 이미 옮긴 것은 건너뛰고 **빠진 것만**.
 * 모델이 배치 하나를 통째로 안 돌려주는 일이 실제로 있다(가족 662개 중 153개 누락, 2026-08-31).
 * 전량 재실행하면 이미 검수한 문장까지 바뀌므로, 빠진 것만 다시 부른다.
 */
const MISSING_ONLY = process.argv.includes("--missing");
const already: Set<string> = MISSING_ONLY && existsSync(`${OUT_DIR}/${lang}.json`)
  ? new Set(Object.keys(JSON.parse(readFileSync(`${OUT_DIR}/${lang}.json`, "utf8"))))
  : new Set();

const entries = walkChatStrings()
  .filter((e) => !themes.length || themes.some((t) => e.key.startsWith(`${t}.`)))
  .map((e) => ({ ...e, kind: chatKindOf(e.key) }))
  .filter((e) => !ONLY || ONLY.has(e.kind))
  .filter((e) => !already.has(e.key))
  .slice(0, LIMIT);
console.log(`옮길 문구 ${entries.length}개${themes.length ? ` (${themes.join(", ")})` : " (전 테마)"}`);

const SYSTEM = `You translate the spoken script of a Korean children's story-chat into ${lang}.
A companion character named Milli talks to the child; the child answers by tapping picture cards.

# WHO READS THIS  🔴 the single most important rule
The reader is **a Korean child aged 4-8 who is LEARNING English** — not a native speaker.
A Korean five-year-old knows a few hundred English words; an American five-year-old knows thousands.
So:
- Stay inside the **most common ~800 English words** a Korean elementary curriculum teaches.
  (A machine gate measures this afterwards and fails below 85%.)
- Concrete objects that the picture already shows are allowed even if uncommon
  (sofa, teddy, ladybug, flour) — the picture teaches the word.
  Abstract words are NOT allowed that way (obstacle, thankfully, eventually).
- 🔴 **Do not simplify by deleting the picture.** If a sentence is hard, do not drop what happens —
  **split it into two short sentences.** Keeping the image matters more than keeping one sentence.
- Short sentences. A parent reads these aloud.

# SOUND LIKE ENGLISH, NOT LIKE A TRANSLATION
Do not carry over Korean word order or Korean sentence rhythm. Write what an English picture book
would actually say. Korean onomatopoeia is fine to render as English sound words (Whoosh! Crunch!).

# SHAPE — each line has a kind, and the kind decides the shape
Fragments get substituted into fixed frames. Wrong shape = broken sentence.
${(Object.entries(KIND_CONTRACT) as [ChatKind, string][]).map(([k, v]) => `- ${k}: ${v}`).join("\n")}

# NAMES
Keep {이름} and {주인공} EXACTLY as written — they are the child's and hero's names.
- 🔴 **한국어에 없는 것을 더하지 않는다.** 소리말도 마찬가지다 — 「알려 주자」에 `hop hop!`을
  붙이면 없던 소리가 생긴다(실제로 adventure 여섯 줄에 토끼 뛰는 소리가 지어져 있었다).
  한국어에 소리말이 있으면 살리고, 없으면 만들지 않는다.
- 🔴 **대명사는 가리킬 것이 같은 줄에 있어야 한다.** `let's tell them`은 누구인지 없다 —
  한국어가 「토끼」를 말하면 영어도 `the rabbit`이라고 부른다.
If you see a name placeholder with a Korean particle ({주인공:이가}, {이름:호격} …), write the
bare {주인공} / {이름} instead. English has no particles; "Byeoli이가" is what happens otherwise.

# OUTPUT
Each input line starts with a NUMBER. Return ONLY a flat JSON object keyed by those numbers:
{"1": "<translation>", "2": "<translation>", ...}
🔴 Use the numbers, not the dotted keys — dotted keys make you nest the object and the result is lost.
Return every number you were given. No prose, no markdown fence.`;

type E = { key: string; ko: string; kind: ChatKind };

async function translateBatch(batch: E[]): Promise<Record<string, string>> {
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: batch.map((e, i) => `${i + 1}. [${e.kind}] ${e.ko}`).join("\n") },
      ],
    }),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const j = await r.json();
  const raw = JSON.parse(j.choices?.[0]?.message?.content ?? "{}") as Record<string, unknown>;
  // 번호 → 그 배치의 키. 모델이 그래도 중첩해 오면 한 겹 펼쳐 본다(안전망).
  const flat: Record<string, string> = {};
  const walk = (o: unknown) => {
    if (!o || typeof o !== "object") return;
    for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
      if (typeof v === "string") flat[k] = v;
      else walk(v);
    }
  };
  walk(raw);
  const out: Record<string, string> = {};
  batch.forEach((e, i) => { const v = flat[String(i + 1)]; if (typeof v === "string") out[e.key] = v; });
  return out;
}

const SIZE = 25;
const out: Record<string, { ko: string; [l: string]: string }> = {};
let done = 0;
for (let i = 0; i < entries.length; i += SIZE) {
  const batch = entries.slice(i, i + SIZE) as E[];
  let got: Record<string, string> = {};
  for (let attempt = 1; attempt <= 3; attempt++) {
    try { got = await translateBatch(batch); break; }
    catch (err) {
      if (attempt === 3) { console.error(`\n  배치 실패(건너뜀): ${(err as Error).message}`); }
      else await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
  let kept = 0;
  for (const e of batch) {
    const v = got[e.key];
    if (typeof v !== "string" || !v.trim()) continue;
    out[e.key] = { ko: e.ko, [lang]: v.trim(), en: v.trim() };
    kept++;
  }
  // 모델이 배치를 통째로 안 돌려주는 일이 있다 — 조용히 지나가면 «다 옮겼다»고 착각한다.
  if (kept < batch.length) {
    process.stdout.write(`\r  ⚠️ 배치 ${i / SIZE + 1}: ${batch.length}개 중 ${kept}개만 회신 (--missing으로 재시도)\n`);
  }
  done += batch.length;
  process.stdout.write(`\r  ${done}/${entries.length}`);
}
console.log("");

mkdirSync(OUT_DIR, { recursive: true });
const path = `${OUT_DIR}/${lang}.json`;
const prev = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
writeFileSync(path, JSON.stringify({ ...prev, ...out }, null, 1) + "\n");
const missing = entries.filter((e) => !out[e.key]).length;
console.log(`저장: ${path} — ${Object.keys(out).length}개${missing ? ` · 누락 ${missing}개(사람이 봐야 한다)` : ""}`);
console.log("다음: node scripts/gen_chat_i18n.ts  →  편집판 아티팩트로 편집장 검수");
