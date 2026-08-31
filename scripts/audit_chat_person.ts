/**
 * audit_chat_person.ts — **밀리가 «나»라고 말해야 할 자리.**
 *
 * ## 편집장 지적 (2026-09-01)
 * 「어? … 둘 다 **궁금해!**」 → `We are curious about both!`
 * > "이런 거 같은 경우 I'm curious about both잖아. 이런 걸 we로 하는 거는 이상한데"
 *
 * 맞다. 그건 **밀리 자신의 감정**이다. 목소리 공정(`audit_chat_voice`)이
 * 「밀리는 we/you라고 말한다」를 감정에까지 밀어붙여 **밀리를 지웠다** — 자기 반응을 가진
 * 친구가 아니라 공동 행동을 읊는 서술자가 됐다.
 *
 * ## 가르는 규칙 (편집장 판정 2026-09-01 — «I, 밀리가 했다»)
 * 🔴 **밀리는 1인칭으로 말한다.** 아이가 카드를 탭하면 **밀리가 그 일을 하고** 아이에게 알려 준다.
 * ① 한국어에 주어가 없으면 → **I**. 감정도 행동도 마찬가지다.
 * ② 한국어가 **「우리」**라고 말하면 → **we**. 명시적인 것만 남긴다.
 * ③ 한국어가 **「너」**를 부르면 → **you**.
 * ④ 따옴표 안 다른 인물의 말은 건드리지 않는다.
 *
 * 🔴 판정 전에는 전부 we로 밀어붙여 **밀리가 사라졌다** — 자기 목소리를 가진 친구가 아니라
 *    공동 행동을 읊는 서술자가 됐다. 실측: 결과 버블 157개가 "We…"로 시작했는데
 *    한국어에 「우리」가 실제로 있는 것은 **39개뿐**이었다.
 *
 * 사용: node scripts/audit_chat_person.ts <lang> [테마…] [--dry]
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { chatKindOf } from "./chatKind.ts";
import { turnOf, TURN_ROLE } from "./chatTurn.ts";

const args = process.argv.slice(2);
const lang = args.find((a) => !a.startsWith("--")) ?? "en";
const themes = args.filter((a) => !a.startsWith("--")).slice(1);
const DRY = args.includes("--dry");
const FILE = `docs/content/chat-i18n/${lang}.json`;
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

const SYSTEM = `Milli, a companion character, is talking OUT LOUD to a child in a Korean story-chat
that has been translated into ${lang}. You are checking ONE thing: **who the sentence is about.**

# THE MISTAKE YOU ARE FIXING
A previous pass was told "Milli says we and you" and pushed it too far — it turned **Milli's own
feelings** into "we", which erases her as a character.

  Korean: 「어? … 둘 다 궁금해!」  (no subject — but the curiosity is MILLI'S)
  Wrong:  "We are curious about both!"
  Right:  "I'm curious about both!"

# HOW TO TELL — the rule (editor's ruling, 2026-09-01)
🔴 **Milli speaks in the first person. She says "I".**
The child taps a card; Milli is the one who does it and tells the child what happened.

① No subject in the Korean → **I**. Both for feelings AND for actions.
   「둘 다 궁금해!」 → "I'm curious about both!"
   「막대를 쭉 뻗었어. 앗!」 → "I stretched out the stick. Oh no!"
② The Korean actually says **우리** → **we**. That is explicit; keep it.
   「우리가 해냈어!」 → "We did it!"   「우리 어떻게 갈까?」 → "How should we go?"
③ The Korean addresses the child (**너**) → **you**.
   「너도 같이 하면」 → "if you join me"
④ Another character speaks inside quotation marks → leave their words alone.

🔴 Before this ruling a pass turned everything into "we", which made Milli disappear —
she became a narrator of joint action instead of a friend with her own voice.
**Default to "I" unless the Korean says 우리 or 너.**

# CHANGE NOTHING ELSE
Same events, same objects, same sound words, same order, same emoji.
Keep {이름} / {주인공} exactly. Do not add or remove sentences.
🔴 The hero has no gender — never he/she/they for {주인공}.

# OUTPUT
Each line has a NUMBER. Return ONLY a flat JSON object:
  {"1": {"ok": true}}
  {"2": {"ok": false, "fix": "...", "why": "..."}}   ← "why" in KOREAN, one short clause
Return every number. No prose, no fence.`;

type Row = { key: string; ko: string; en: string; kind: string };
type Verdict = { ok: boolean; fix?: string; why?: string };

async function review(rows: Row[]): Promise<Record<string, Verdict>> {
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: MODEL, temperature: 0.1, response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: rows.map((b, i) =>
            `${i + 1}. [${b.kind}]\n   KOREAN:  ${b.ko}\n   ENGLISH: ${b.en}`).join("\n") },
      ],
    }),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const raw = JSON.parse((await r.json()).choices?.[0]?.message?.content ?? "{}") as Record<string, unknown>;
  const out: Record<string, Verdict> = {};
  rows.forEach((b, i) => { const v = raw[String(i + 1)]; if (v && typeof v === "object") out[b.key] = v as Verdict; });
  return out;
}

/** 밀리가 말하는 줄만. 카드 조각은 모양 계약이 지배한다. */
const SPOKEN = new Set(["result", "bubble", "question", "greeting", "summary"]);
/** we/our/us가 든 줄 — 인칭이 잘못 정해졌을 수 있는 자리. */
const HAS_WE = /\bwe\b|\bwe're\b|\bour\b|\bus\b/i;

const data = JSON.parse(readFileSync(FILE, "utf8")) as Record<string, { ko: string; en: string }>;
const rows: Row[] = Object.entries(data)
  .filter(([k]) => !themes.length || themes.some((t) => k.startsWith(`${t}.`)))
  .filter(([k, v]) => SPOKEN.has(chatKindOf(k)) && v.en?.trim() && HAS_WE.test(v.en))
  .map(([key, v]) => ({ key, ko: v.ko, en: v.en, kind: chatKindOf(key) }));
console.log(`we가 든 밀리 대사 ${rows.length}개`);

const fixes: Array<{ key: string; ko: string; before: string; after: string; why: string }> = [];
for (let i = 0; i < rows.length; i += 14) {
  const batch = rows.slice(i, i + 14);
  try {
    const got = await review(batch);
    for (const b of batch) {
      const v = got[b.key];
      if (!v || v.ok || !v.fix?.trim() || v.fix.trim() === b.en) continue;
      fixes.push({ key: b.key, ko: b.ko, before: b.en, after: v.fix.trim(), why: v.why ?? "" });
      if (!DRY) data[b.key] = { ...data[b.key], en: v.fix.trim(), [lang]: v.fix.trim() };
    }
  } catch (e) { console.error(`\n  배치 실패: ${(e as Error).message}`); }
  process.stdout.write(`\r  ${Math.min(i + 14, rows.length)}/${rows.length} · 고침 ${fixes.length}`);
}
console.log("");
if (!DRY) writeFileSync(FILE, JSON.stringify(data, null, 1) + "\n");

writeFileSync(`docs/content/chat-i18n/${lang}-audit-person.md`, [
  `# 영어 챗 **인칭** 보고 (${lang}${themes.length ? ` · ${themes.join(", ")}` : ""})`, ``,
  `밀리가 «나»라고 말해야 할 자리를 되찾았다 — **${fixes.length}건** (we가 든 대사 ${rows.length}개 중).`,
  `자: 한국어가 「우리」면 we · 주어 없는 **감정·지각**은 I · 주어 없는 **공동 행동**은 we.`, ``,
  `| 키 | 한국어 | 전 | 후 | 왜 |`, `|---|---|---|---|---|`,
  ...fixes.map((f) => `| \`${f.key}\` | ${f.ko.replace(/\|/g, "·")} | ${f.before.replace(/\|/g, "·")} | **${f.after.replace(/\|/g, "·")}** | ${f.why.replace(/\|/g, "·")} |`),
  ``,
].join("\n"));
console.log(`고친 것 ${fixes.length}건 · 보고서: docs/content/chat-i18n/${lang}-audit-person.md`);
