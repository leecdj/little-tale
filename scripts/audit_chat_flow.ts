/**
 * audit_chat_flow.ts — **아이가 따라갈 수 있는 흐름인가.**
 *
 * ## 왜 (편집장 2026-09-02)
 * > "실제로 채팅과 카드가 내용이 easy to follow, engaging하도록 잘 이어지게 번역됐는지 전수 조사해"
 *
 * 앞선 공정들은 **한 줄씩** 봤다 — `audit_chat_card`는 카드 안의 네 필드를,
 * `audit_chat_voice`는 밀리의 말을, `apply_chat_glossary`는 사물의 이름을.
 * 그런데 아이가 보는 것은 줄이 아니라 **한 화면의 흐름**이다:
 *
 *   [내가 고른 카드] → [그래서 이렇게 됐어] → [그런데 이런 일이] → [어떻게 할까?] → [카드 둘]
 *
 * 이 다섯이 한 호흡으로 이어져야 아이가 따라온다. 줄 단위 감사는 그 이음매를 **구조적으로
 * 볼 수 없다** — 각 줄이 다 옳아도 이어붙이면 어긋날 수 있기 때문이다.
 *
 * ## 무엇을 보나 (셋)
 * ① **이어짐** — 고른 카드와 그 결과가 같은 사건인가. 새 사건이 설명 없이 튀어나오지 않는가.
 * ② **따라가기** — 4~8세가 한 번 듣고 무슨 일인지 아는가. 대명사가 가리킬 것이 화면에 있는가.
 * ③ **고르고 싶은가** — 카드 둘이 **서로 다른 재미**를 약속하는가. 둘 다 같은 말이면 고를 이유가 없다.
 *
 * ## 왜 BFS인가
 * 카드를 고를 때마다 다음 화면이 갈린다. 대표 경로 하나만 보면 갈래의 대부분을 안 본 것이다.
 * `seed_turn_tts`와 같은 상태 dedupe BFS로 **도달 가능한 화면 전부**를 만든다.
 *
 * 사용: node scripts/audit_chat_flow.ts <lang> [테마…] [--limit N]
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";

const args = process.argv.slice(2);
const lang = args.find((a) => !a.startsWith("--")) ?? "en";
const li = args.indexOf("--limit");
const LIMIT = li >= 0 ? Number(args[li + 1]) || 0 : 0;
const themes = args.filter((a, i) => !a.startsWith("--") && !(li >= 0 && i === li + 1)).slice(1);
const MODEL = "gpt-4o";   // ⚠️ 절대룰 #2

function loadKey(n: string): string | undefined {
  if (process.env[n]) return process.env[n];
  if (existsSync(".env")) for (const l of readFileSync(".env", "utf8").split("\n")) {
    const m = l.match(new RegExp(`^${n}=["']?([^"'\n]+)["']?`)); if (m) return m[1];
  }
  return undefined;
}
const KEY = loadKey("OPENAI_API_KEY");
if (!KEY) { console.error("OPENAI_API_KEY 없음"); process.exit(1); }

const THEMES = themes.length ? themes : ["adventure", "magic", "friendship", "family", "growth", "nature"];
const SEEDS = [0, 1, 2, 3];
const QUESTIONS = 10;
const NAME = { childName: "Mina", heroName: "Toto" };

/**
 * 한 화면 + **직전 화면**. prev를 빼면 모델이 「그 토끼가 어디서 나왔나」를 알 수 없어
 * 정상적인 이음매를 «새 사건»으로 오판한다(2026-09-02 첫 판이 그랬다).
 */
type Scene = { id: string; theme: string; q: number; prevSay: string[]; prevQuestion: string; picked: string | null; say: string[]; question: string; cards: string[] };
const scenes = new Map<string, Scene>();

for (const theme of THEMES) {
  for (const seed of SEEDS) {
    let frontier: Array<{ answers: QaPair[]; picked: string | null; prevSay: string[]; prevQuestion: string }> = [{ answers: [], picked: null, prevSay: [], prevQuestion: "" }];
    for (let q = 1; q <= QUESTIONS; q++) {
      const next: typeof frontier = [];
      const seen = new Set<string>();
      for (const node of frontier) {
        const state = deriveGameStateV2(node.answers, theme, seed);
        const key = `${JSON.stringify(state)}|${node.picked ?? ""}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const t = renderAuthoredTurn({ q, theme, seed, ...NAME, state, language: lang });
        const cards = t.choices.map((c) => c.display);
        const say = t.say.map((s) => s.trim()).filter(Boolean);
        const id = `${theme}.s${seed}.q${q}.${scenes.size}`;
        const sig = `${node.picked ?? ""}${say.join("|")}${t.questionBubble}${cards.join("|")}`;
        if (!scenes.has(sig)) {
          scenes.set(sig, {
            id, theme, q, picked: node.picked, say, question: t.questionBubble, cards,
            prevSay: node.prevSay, prevQuestion: node.prevQuestion,
          });
        }
        for (const c of t.choices) {
          next.push({
            answers: [...node.answers, { question: t.questionBubble, answer: c.value, optionId: c.id }],
            picked: c.display,
            prevSay: say,
            prevQuestion: t.questionBubble,
          });
        }
      }
      frontier = next;
      if (frontier.length > 2048) throw new Error(`frontier 폭주: ${frontier.length}`);
    }
  }
}
let list = [...scenes.values()];
console.log(`도달 가능한 화면 ${scenes.size}개`);
if (LIMIT) list = list.slice(0, LIMIT);
console.log(`판정할 화면 ${list.length}개${themes.length ? ` (${themes.join(", ")})` : ""}`);

const SYSTEM = `You are reading a story-chat as a 4-8 year old would, one screen at a time.

You are given THE SCREEN BEFORE (what Milli had just said), then what the child JUST PICKED
(a card), then what Milli says about it, her question, and the CARDS the child can pick next.

🔴 Read the screen before first. A thing that was introduced THERE is not a new thing here —
   if the previous screen already brought in a rabbit, this screen may say "the rabbit" freely.

Judge THREE things. Be strict — this is read aloud to a child who cannot re-read.

  "follows"  — Does Milli's first line clearly continue the card the child just picked?
               False only if the line answers a DIFFERENT choice than the one picked, or brings in
               something that appears in neither the previous screen nor the picked card.
               A past-tense echo of the picked card ("Let's ask" → "I asked...") is exactly right — true.
               (No picked card = judge the opening on its own.)
  "clear"    — Would a 4-8 year old know what is happening after ONE listen?
               Pronouns must have something on screen to point at. No line should need re-reading.
  "tempting" — Do the cards promise DIFFERENT fun from each other? If both say nearly the same
               thing, or one is obviously the "right" answer, the choice is empty — false.

Answer EVERY screen you are given — one entry per number, no omissions.
Return ONLY this JSON keyed by screen number:
  {"1": {"follows": true, "clear": true, "tempting": true}}
  {"2": {"follows": false, "clear": true, "tempting": true, "why": "<KOREAN, one short clause>", "worst": "<the exact English line that breaks it>"}}

🔴 "why" and "worst" only when something is false. "why" in KOREAN. "worst" copied exactly.
🔴 Judge the ENGLISH as written. Do not imagine a better version.
No prose, no fence.`;

type V = { follows?: boolean; clear?: boolean; tempting?: boolean; why?: string; worst?: string };

async function ask(batch: Scene[]): Promise<Record<number, V>> {
  const user = batch.map((s, i) =>
    `SCREEN ${i + 1}  (${s.theme}, question ${s.q})\n` +
    (s.prevSay.length
      ? `  ── the screen before ──\n${s.prevSay.map((x) => `     ${x}`).join("\n")}\n     ${s.prevQuestion}\n`
      : "") +
    `  JUST PICKED: ${s.picked ?? "(the story is opening)"}\n` +
    `  MILLI SAYS:\n${s.say.map((x) => `     ${x}`).join("\n")}\n` +
    `  QUESTION: ${s.question}\n` +
    `  CARDS:\n${s.cards.map((x) => `     ${x}`).join("\n")}`,
  ).join("\n\n");
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: MODEL, temperature: 0, response_format: { type: "json_object" },
      messages: [{ role: "system", content: SYSTEM }, { role: "user", content: user }],
    }),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const raw = JSON.parse((await r.json()).choices?.[0]?.message?.content ?? "{}") as Record<string, unknown>;
  const out: Record<number, V> = {};
  batch.forEach((_, i) => { const v = raw[String(i + 1)]; if (v && typeof v === "object") out[i] = v as V; });
  return out;
}

type Bad = { scene: Scene; kinds: string[]; why: string; worst: string };
const bad: Bad[] = [];
let judged = 0;
let failed = 0;
/**
 * **화면 하나씩 묻는다.** 3장→2장으로 줄여도 모델이 뒤 화면을 빠뜨렸다(6개 중 3개만 답했다).
 * 한 화면이 이미 «직전 화면 + 고른 카드 + 말 + 질문 + 카드들»이라 읽을 것이 많고,
 * 판정도 셋이다. `audit_chat_card`가 같은 이유로 카드 한 장씩 물었다 — 같은 한계다.
 */
const SIZE = 1;
for (let i = 0; i < list.length; i += SIZE) {
  const batch = list.slice(i, i + SIZE);
  try {
    const got = await ask(batch);
    batch.forEach((s, bi) => {
      const v = got[bi];
      if (!v) return;
      judged++;
      const kinds: string[] = [];
      if (v.follows === false) kinds.push("이어짐");
      if (v.clear === false) kinds.push("따라가기");
      if (v.tempting === false) kinds.push("고르고 싶은가");
      if (kinds.length) bad.push({ scene: s, kinds, why: v.why ?? "", worst: v.worst ?? "" });
    });
  } catch (e) { failed += batch.length; console.error(`\n  배치 실패(${i}): ${(e as Error).message}`); }
  process.stdout.write(`\r  ${Math.min(i + SIZE, list.length)}/${list.length} · 걸림 ${bad.length}   `);
}
console.log("");

const esc = (s: string) => s.replace(/\|/g, "·");
const byKind = (k: string) => bad.filter((b) => b.kinds.includes(k));
writeFileSync(`docs/content/chat-glossary/${lang}-flow-audit.md`, [
  `# 영어 챗 **흐름** 감사 (${lang})`,
  ``,
  `아이가 보는 **한 화면**(고른 카드 → 밀리의 말 → 질문 → 다음 카드들)을 ${judged}개 판정했다.`,
  `줄 단위 감사가 구조적으로 못 보는 **이음매**를 본다.`,
  ``,
  `| 무엇을 봤나 | 걸린 화면 |`,
  `|---|---|`,
  `| 이어짐 — 고른 카드와 그 결과가 같은 사건인가 | ${byKind("이어짐").length} |`,
  `| 따라가기 — 4~8세가 한 번 듣고 아는가 | ${byKind("따라가기").length} |`,
  `| 고르고 싶은가 — 카드 둘이 다른 재미를 약속하는가 | ${byKind("고르고 싶은가").length} |`,
  `| **합계(중복 제외)** | **${bad.length} / ${judged}** |`,
  ``,
  ...["이어짐", "따라가기", "고르고 싶은가"].flatMap((k) => {
    const rows = byKind(k);
    if (!rows.length) return [];
    return [
      `## ${k} — ${rows.length}개`, ``,
      `| 테마 | Q | 고른 카드 | 문제가 된 줄 | 왜 |`,
      `|---|---|---|---|---|`,
      ...rows.slice(0, 60).map((b) =>
        `| ${b.scene.theme} | ${b.scene.q} | ${esc(b.scene.picked ?? "—")} | ${esc(b.worst)} | ${esc(b.why)} |`),
      rows.length > 60 ? `\n(${rows.length - 60}개 더 — JSON 참조)` : ``, ``,
    ];
  }),
].join("\n"));
writeFileSync(`docs/content/chat-glossary/${lang}-flow-audit.json`, JSON.stringify(bad, null, 2) + "\n");
if (failed) console.error(`⚠️ 판정 못 한 화면 ${failed}개 — 배치가 터졌다`);
console.log(`판정 ${judged}개 · 걸림 ${bad.length}개`.replace("개$", "개")+` · 보고서: docs/content/chat-glossary/${lang}-flow-audit.md`);
