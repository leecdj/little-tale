/**
 * audit_chat_voice.ts — **밀리가 아이에게 말을 거는 목소리**로 들리는가.
 *
 * ## 편집장 지적 (2026-08-31)
 * > "채팅에서 밀리가 말 걸고 아이가 선택하는 구조잖아. 이걸 이런 식으로 번역하는 게 맞는지…
 * >  we laughed 이런 게 자연스러운지"
 *
 * 「뒤꿈치를 콩콩! 펭귄처럼 쫑쫑 걸으니 미끄러지지 않았어. 우스워서 깔깔 웃음이 났어!」
 * → `Walked like a bird! Walked without slipping. It was so funny, so we laughed!`
 *
 * 사건도 맞고 문법도 맞는데 **셋이 무너져 있다**:
 * ① 주어가 없다 — 한국어는 지워도 되지만 영어는 안 된다. 「Walked…」가 두 번 반복된다.
 * ② 소리말이 사라졌다 — 콩콩·쫑쫑·깔깔이 전부 증발했다(`voice-bible.md` B1·B2).
 * ③ 인과가 한 호흡에 안 닫힌다 — 파편 셋으로 흩어졌다(A3).
 * 그리고 그림(🐧 펭귄)이 어휘를 맞추려다 `bird`로 죽었다.
 *
 * ## 자
 * 이 감사는 `docs/content/voice-bible.md`의 규칙을 **영어로 옮겨** 건다.
 * 그 문서가 한국어 저작의 자이므로, 번역도 같은 자를 받아야 한 목소리가 된다.
 *
 * 사용: node scripts/audit_chat_voice.ts <lang> [테마…] [--dry]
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

const SYSTEM = (role: string) => `You are polishing the VOICE of a children's story-chat in ${lang}.

# WHO IS TALKING
A companion character named **Milli** is talking TO a child, out loud, right now.
She is not a narrator reporting events — she is a friend who was just there with the child and is
telling them what the two of them did. The child answers by tapping picture cards.
The reader is a Korean child aged 4-8 learning English, and a parent reads Milli's lines aloud.

# WHERE WE ARE
${role}

# THE THREE THINGS THAT BREAK (all seen for real)
1. 🔴 **English cannot drop the subject.** Korean can.
   "Walked like a bird! Walked without slipping." → every sentence needs a subject:
   "We waddled like a penguin, and we did not slip!"
2. 🔴 **Keep the sound words.** Korean 「콩콩·쫑쫑·깔깔」 carry the fun, and they kept vanishing.
   Put an English sound word where the Korean has one — "Tap, tap!" "Whoosh!" "Ha ha!"
   One per line, not more. A sound word may stand in for a whole clause.
3. 🔴 **Close the cause and the effect in ONE breath.**
   "We did X, and Y happened!" — not three broken pieces. Then at most ONE short feeling sentence.

# ALSO
- Show a feeling by what a body does, not by naming it ("we laughed and laughed" > "we were happy").
- Do not name the child. Milli says "we" and "you".
- Keep it short. A parent says these out loud.

# DO NOT UNDO WORK ALREADY DONE
- The events were checked against the Korean. **Keep the same thing happening** — same objects,
  same actions, same order. If a picture word is in the Korean (a penguin, a teddy), keep it.
- Vocabulary must stay simple (a Korean elementary curriculum's words). If a line gets hard,
  **split it into two short sentences** — never delete an action, an object, or a sound.
- Keep {이름} / {주인공} exactly. Keep a leading emoji exactly. Milli is a name.
- 🔴 **한국어에 없는 것을 더하지 않는다.** 소리말도 마찬가지다 — 「알려 주자」에 `hop hop!`을
  붙이면 없던 소리가 생긴다(실제로 adventure 여섯 줄에 토끼 뛰는 소리가 지어져 있었다).
  한국어에 소리말이 있으면 살리고, 없으면 만들지 않는다.
- 🔴 **대명사는 가리킬 것이 같은 줄에 있어야 한다.** `let's tell them`은 누구인지 없다 —
  한국어가 「토끼」를 말하면 영어도 `the rabbit`이라고 부른다.

# OUTPUT
Each line has a NUMBER. Return ONLY a flat JSON object:
  {"1": {"ok": true}}
  {"2": {"ok": false, "fix": "...", "why": "..."}}   ← "why" in KOREAN, one short clause
Return every number. No prose, no fence.`;

type Row = { key: string; ko: string; en: string; kind: string };
type Verdict = { ok: boolean; fix?: string; why?: string };

async function polish(rows: Row[], role: string): Promise<Record<string, Verdict>> {
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: MODEL, temperature: 0.2, response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM(role) },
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

/** 밀리가 **말하는** 줄만 본다. 카드(display·value·qFrag·label)는 모양 계약이 따로 지배한다. */
const SPOKEN = new Set(["result", "bubble", "question", "greeting", "summary"]);

const data = JSON.parse(readFileSync(FILE, "utf8")) as Record<string, { ko: string; en: string }>;
const byTurn = new Map<number, Row[]>();
for (const [key, v] of Object.entries(data)) {
  if (themes.length && !themes.some((t) => key.startsWith(`${t}.`))) continue;
  if (!v.en?.trim()) continue;
  const kind = chatKindOf(key);
  if (!SPOKEN.has(kind)) continue;
  const t = turnOf(key);
  if (!byTurn.has(t)) byTurn.set(t, []);
  byTurn.get(t)!.push({ key, ko: v.ko, en: v.en, kind });
}
const total = [...byTurn.values()].reduce((a, r) => a + r.length, 0);
console.log(`밀리가 말하는 줄 ${total}개 (대목 ${byTurn.size}개)`);

const fixes: Array<{ key: string; turn: number; ko: string; before: string; after: string; why: string }> = [];
const SIZE = 12;
for (const t of [...byTurn.keys()].sort((a, b) => a - b)) {
  const rows = byTurn.get(t)!;
  const role = `${TURN_ROLE[t]?.name ?? "?"} — ${TURN_ROLE[t]?.en ?? ""}`;
  for (let i = 0; i < rows.length; i += SIZE) {
    const batch = rows.slice(i, i + SIZE);
    try {
      const got = await polish(batch, role);
      for (const b of batch) {
        const v = got[b.key];
        if (!v || v.ok || !v.fix?.trim() || v.fix.trim() === b.en) continue;
        fixes.push({ key: b.key, turn: t, ko: b.ko, before: b.en, after: v.fix.trim(), why: v.why ?? "" });
        if (!DRY) data[b.key] = { ...data[b.key], en: v.fix.trim(), [lang]: v.fix.trim() };
      }
    } catch (e) { console.error(`\n  ${TURN_ROLE[t]?.name} 배치 실패: ${(e as Error).message}`); }
  }
  process.stdout.write(`\r  ${TURN_ROLE[t]?.name ?? t} 끝 · 누적 ${fixes.length}   `);
}
console.log("");
if (!DRY) writeFileSync(FILE, JSON.stringify(data, null, 1) + "\n");

const report = [
  `# 영어 챗 **목소리** 보고 (${lang}${themes.length ? ` · ${themes.join(", ")}` : ""})`,
  ``,
  `밀리가 아이에게 말 거는 목소리로 들리는지 보고 **${fixes.length}건**을 고쳤다 (말하는 줄 ${total}개).`,
  `자 = \`docs/content/voice-bible.md\` — 주어 생략 금지 · 소리말 보존(B1·B2) · 인과 한 호흡(A3).`,
  ``,
  `| 대목 | 키 | 한국어 | 전 | 후 | 왜 |`,
  `|---|---|---|---|---|---|`,
  ...fixes.map((f) => `| ${TURN_ROLE[f.turn]?.name ?? f.turn} | \`${f.key}\` | ${f.ko.replace(/\|/g, "·")} | ${f.before.replace(/\|/g, "·")} | **${f.after.replace(/\|/g, "·")}** | ${f.why.replace(/\|/g, "·")} |`),
  ``,
].join("\n");
writeFileSync(`docs/content/chat-i18n/${lang}-audit-voice.md`, report);
console.log(`고친 것 ${fixes.length}건 · 보고서: docs/content/chat-i18n/${lang}-audit-voice.md`);
