/**
 * rewrite_chat_natural.ts — **옮기지 말고, 그 장면의 영어 문장을 쓴다.**
 *
 * ## 왜 새로 만들었나 (편집장 2026-09-01 「너무 직역이라 영어로는 이해가 안 된다」)
 * `translate_chat.ts`는 **한 줄씩** 옮긴다. 그러면 영어가 한국어 문장 구조를 물려받아
 * 낱말은 맞는데 **말이 하는 일**이 달라진다. 편집장이 든 예:
 *
 *     ko  좋아, 그럼 진짜로 같이 젤리 길을 지나가 볼까?   ← 「이제 실제로 하자」는 신남
 *     en  Okay, should we really go past the jelly path?  ← 영어로는 «망설임·의심»
 *
 * 전수로 세니 같은 부류가 널려 있었다: `How should we …?` 110 · `just/a little` 66 ·
 * `Shall we`(격식체) 5 · `It's a big problem` 4.
 *
 * ## 무엇을 바꾸나 — 둘
 * ① **장면을 통째로 준다.** 책 세션이 「쪽이 아니라 권 전체를 주니 달라졌다」고 알려 왔다.
 *    챗은 단위가 «턴»이라 더 심하다 — 한 줄만 보면 「진짜로」가 신남인지 의심인지 알 수 없다.
 *    그래서 에피소드·위기세트 단위(중앙값 14줄)로 묶어 한 번에 준다.
 * ② **옛 영어를 보여 주지 않는다.** 보여 주면 그걸 «고치는» 일이 되어 직역이 바닥에 남는다.
 *    한국어를 «무슨 일이 일어났나»로만 읽고 영어 그림책 문장을 새로 쓰게 한다.
 *
 * ## 안전망은 게이트다 (이 스크립트를 믿지 않는다)
 * 모양(`chat-shape`)·어휘(`en-level-chat`)·등장인물(`chat-cast`)·그림문자·이름 토큰이
 * 전부 기계 검사다. 새로 쓰다가 계약을 깨면 거기서 걸린다. **돌린 뒤 반드시 셋 다 돌릴 것.**
 *
 * 사용: node scripts/rewrite_chat_natural.ts <lang> [테마…] [--only=<묶음>] [--dry]
 *       node scripts/rewrite_chat_natural.ts en family
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { chatKindOf, KIND_CONTRACT, type ChatKind } from "./chatKind.ts";

const OUT = "docs/content/chat-i18n";
const MODEL = "gpt-4o";   // ⚠️ 절대룰 #2 — 모델 변경 금지(prompt caching)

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

const args = process.argv.slice(2);
const [lang, ...themes] = args.filter((a) => !a.startsWith("--"));
if (!lang) { console.error("사용: node scripts/rewrite_chat_natural.ts <lang> [테마…]"); process.exit(1); }
const KEY = loadKey("OPENAI_API_KEY");
if (!KEY) { console.error("OPENAI_API_KEY 없음"); process.exit(1); }
const DRY = args.includes("--dry");
const onlyArg = args.find((a) => a.startsWith("--only="));
const ONLY = onlyArg ? new Set(onlyArg.split("=")[1].split(",")) : undefined;

const FILE = `${OUT}/${lang}.json`;
type Row = { ko: string; en?: string };
const data = JSON.parse(readFileSync(FILE, "utf8")) as Record<string, Row>;

/** 한 «장면» = 에피소드 하나 또는 위기세트 하나. 카드 풀은 그 풀 전체가 한 장면이다. */
function sceneOf(key: string): string {
  const p = key.split(".");
  if (p[1] === "episodes") return `${p[0]}.ep${p[2]}`;
  if (p[1] === "challengeSets") return `${p[0]}.cs${p[2]}`;
  const m = key.match(/^(\w+)\.(cs\d+|ep\d+)\./);
  if (m) return `${m[1]}.${m[2]}`;
  return `${p[0]}.${p[1] ?? ""}`;
}

const scenes = new Map<string, Array<{ key: string; ko: string; kind: ChatKind }>>();
for (const [key, v] of Object.entries(data)) {
  if (!v?.ko || !v.en) continue;                     // 아직 안 옮긴 줄은 이 스크립트가 다루지 않는다
  if (themes.length && !themes.some((t) => key.startsWith(`${t}.`))) continue;
  const s = sceneOf(key);
  if (ONLY && !ONLY.has(s)) continue;
  (scenes.get(s) ?? scenes.set(s, []).get(s)!).push({ key, ko: v.ko, kind: chatKindOf(key) });
}
console.log(`장면 ${scenes.size}개 · 줄 ${[...scenes.values()].reduce((a, b) => a + b.length, 0)}개`);

const SYSTEM = `You write the English script of a story-chat game for children aged 4-8.
A companion named Milli talks to the child; the child answers by tapping picture cards.

# 🔴 THIS IS NOT A TRANSLATION TASK
You are given a Korean scene. Read the WHOLE scene first to understand **what happens**.
Then write what an English storyteller would actually say at each moment.
If the natural English wording differs from the Korean wording, that is CORRECT.
The events must match. The words need not.

# WHAT WENT WRONG LAST TIME — do not repeat it
A previous pass mirrored Korean word-for-word and the lines stopped meaning what they meant:
- 「진짜로 …해 볼까?」 became "should we really …?" — in Korean that is EXCITEMENT
  ("stop talking, let's actually do it"); in English it reads as DOUBT. Opposite.
- 「어떻게 할까?」 became "How should we …?" everywhere. English children say
  "What should we do?" / "How do we get past …?" — vary it to fit the moment.
- 「좀 / 살짝」 became "just / a little" and made every action sound small and unsure.
- 「~할까요?」 became "Shall we …?" — that is adult, formal English. Never use it.
- 「큰일이야!」 became "It's a big problem." — English says "Oh no!"
Korean discourse markers are not words. They are tone. Render the TONE in English.

# THE READER
A Korean child aged 4-8 who is LEARNING English. Stay inside the ~800 most common English
words a Korean elementary curriculum teaches (a machine gate measures this and fails below 86.6%).
Concrete things the picture already shows are allowed (sofa, teddy, ladybug, unicorn, hedgehog) —
the picture teaches the word. Abstract words are not (obstacle, eventually, thankfully).
🔴 If a sentence is hard, do NOT delete what happens — split it into two short sentences.

# MILLI'S VOICE
Warm, excited, in the moment. She is a friend, not a narrator and not a teacher.
Short sentences a parent reads aloud. Sound words are welcome when the Korean has them
(Whoosh! Splash! Crunch!) — but never invent a sound the Korean does not have.

# SHAPE — each line has a kind, and the kind decides its shape
These are fragments dropped into fixed frames. Wrong shape = broken sentence on screen.
${(Object.entries(KIND_CONTRACT) as [ChatKind, string][]).map(([k, v]) => `- ${k}: ${v}`).join("\n")}

# THINGS YOU MUST CARRY OVER EXACTLY
- {주인공} — the hero's name placeholder. Keep it verbatim. Never add a Korean particle.
- %ANY_TOKEN% — keep verbatim.
- A leading emoji on a display line — keep the same emoji, same position.
- The same character stays the same character: a unicorn is a unicorn, an owl is an owl,
  a hedgehog is a hedgehog. Never flatten one into "the animal" or "the bird".
- A pronoun needs something to point at IN THE SAME LINE. The child hears one bubble at a time.
  If the Korean names the fairy, the English names the fairy.
- Narration keeps ONE name for one actor. Never mix {주인공} and "I" for the same person.

# OUTPUT
Each input line starts with a NUMBER. Return ONLY a flat JSON object keyed by those numbers:
{"1": "<english line>", "2": "<english line>", ...}
Return every number you were given. No prose, no markdown fence.`;

async function rewriteScene(scene: string, rows: Array<{ key: string; ko: string; kind: ChatKind }>) {
  const user = `SCENE: ${scene}\nRead all ${rows.length} lines before writing any of them.\n\n`
    + rows.map((r, i) => `${i + 1}. [${r.kind}] ${r.ko}`).join("\n");
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: MODEL, temperature: 0.6, response_format: { type: "json_object" },
      messages: [{ role: "system", content: SYSTEM }, { role: "user", content: user }],
    }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 240)}`);
  const j = await res.json();
  const flat: Record<string, string> = {};
  const walk = (o: unknown) => {
    if (!o || typeof o !== "object") return;
    for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
      if (typeof v === "string") flat[k] = v; else walk(v);
    }
  };
  walk(JSON.parse(j.choices?.[0]?.message?.content ?? "{}"));
  const out: Record<string, string> = {};
  rows.forEach((r, i) => { const v = flat[String(i + 1)]; if (typeof v === "string" && v.trim()) out[r.key] = v.trim(); });
  return out;
}

let done = 0, wrote = 0, missing = 0;
for (const [scene, rows] of scenes) {
  try {
    const got = DRY ? {} : await rewriteScene(scene, rows);
    for (const r of rows) {
      const v = got[r.key];
      if (v) { data[r.key].en = v; wrote++; } else if (!DRY) missing++;
    }
    done++;
    if (done % 10 === 0 || done === scenes.size) {
      console.log(`  ${done}/${scenes.size} 장면 · ${wrote}줄 재저작${missing ? ` · 빠짐 ${missing}` : ""}`);
      if (!DRY) { writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n"); }
    }
  } catch (e) {
    console.error(`  ⚠️ ${scene}: ${(e as Error).message}`);
    missing += rows.length;
  }
}
if (!DRY) writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");
console.log(`\n재저작 ${wrote}줄 · 빠짐 ${missing}줄`);
console.log("🔴 이제 반드시: npm run chat-shape && npm run chat-cast && npm run en-level-chat");
