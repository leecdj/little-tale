/**
 * audit_chat_connective.ts — **한국어 연결어미를 「When…」으로 직역하지 않는다.**
 *
 * ## 편집장 지적 (2026-09-01)
 * 「소파 밑이 너무 깜깜해! 손전등을 **비추니**~ 곰인형이 저 끝에 꽉 끼어 있어.」
 * → `It's so dark under the sofa! When I shine the light, the teddy is stuck at the end.`
 * > "실제로는 shine the light을 하니까 stuck 되어 있더라, 이렇게 해야 하잖아. 직역하면 안 되지"
 *
 * 두 가지가 무너졌다:
 * ① **시제** — 「비추니」는 «비췄더니»(끝난 동작)인데 `shine`(현재)이 됐다.
 *    그러면 «비출 때마다 그렇다»는 일반 규칙이 된다 — 이야기가 아니라 설명문이다.
 * ② **발견의 박자** — 「-니/-더니/-자」는 «했더니 **이런 게 있더라**»는 **발견**을 연다.
 *    `When A, B`는 조건문이라 그 박자가 죽는다. 영어는 대시나 and로 그 순간을 연다.
 *
 * ## 자
 * 한국어 연결어미(-니·-더니·-자·-는데)가 든 줄에서 영어가 `When …`으로 열리거나
 * 현재형으로 서술하면 다시 짠다. **사건·낱말은 그대로** 두고 **연결만** 고친다.
 *
 * 사용: node scripts/audit_chat_connective.ts <lang> [테마…] [--dry]
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { chatKindOf } from "./chatKind.ts";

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

const SYSTEM = `You are fixing ONE thing in the English of a Korean children's story-chat:
**a Korean connective ending was translated word-for-word as "When …", and it flattened the story.**

# THE REAL FAILURE
  Korean:  「소파 밑이 너무 깜깜해! 손전등을 비추니~ 곰인형이 저 끝에 꽉 끼어 있어.」
  Wrong:   "It's so dark under the sofa! When I shine the light, the teddy is stuck at the end."
  Right:   "It's so dark under the sofa! I shone the light — and there was the teddy, stuck way at the end!"

Two things broke:
① **Tense.** 「비추니」 is a finished action ("I shone it"), not a habit. "When I shine…" makes it a
   general rule — that is an explanation, not a story. Narration is PAST.
② **The beat of discovery.** 「-니 / -더니 / -자」 opens a discovery: *I did it, and look what was there.*
   "When A, B" is a condition and kills that beat. English opens it with a dash, or with "and there…",
   or by simply putting the two clauses side by side.

# WHAT TO CHANGE
- Only the **connective and the tense**. Same events, same objects, same sound words, same order.
- Do not add or remove a sentence's content. You may split one sentence into two short ones.
- Keep {이름} / {주인공} and any leading emoji exactly.
- 🔴 **한국어에 없는 것을 더하지 않는다.** 소리말도 마찬가지다 — 「알려 주자」에 `hop hop!`을
  붙이면 없던 소리가 생긴다(실제로 adventure 여섯 줄에 토끼 뛰는 소리가 지어져 있었다).
- 🔴 **대명사는 가리킬 것이 같은 줄에 있어야 한다.** `let's tell them`은 누구인지 없다.
- Milli speaks in the first person ("I"); she says "we" only where the Korean says 우리.
- Simple words only (a Korean elementary curriculum's vocabulary).

Some "When …" sentences are perfectly fine English and carry no discovery beat — leave those alone.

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

/** 「-니·-더니·-자·-는데」가 든 한국어 + 「When…」이나 현재형으로 서술한 영어. */
const KO_CONNECTIVE = /(으?니까?|더니|자마자|았?자|었?자|는데|은데)[\s,~!]/;
const EN_SUSPECT = /\bWhen\b/i;

const data = JSON.parse(readFileSync(FILE, "utf8")) as Record<string, { ko: string; en: string }>;
const rows: Row[] = Object.entries(data)
  .filter(([k]) => !themes.length || themes.some((t) => k.startsWith(`${t}.`)))
  .filter(([, v]) => v.en?.trim() && EN_SUSPECT.test(v.en) && KO_CONNECTIVE.test(v.ko))
  .map(([key, v]) => ({ key, ko: v.ko, en: v.en, kind: chatKindOf(key) }));
console.log(`연결어미 직역 의심 ${rows.length}개`);

const fixes: Array<{ key: string; ko: string; before: string; after: string; why: string }> = [];
for (let i = 0; i < rows.length; i += 12) {
  const batch = rows.slice(i, i + 12);
  try {
    const got = await review(batch);
    for (const b of batch) {
      const v = got[b.key];
      if (!v || v.ok || !v.fix?.trim() || v.fix.trim() === b.en) continue;
      fixes.push({ key: b.key, ko: b.ko, before: b.en, after: v.fix.trim(), why: v.why ?? "" });
      if (!DRY) data[b.key] = { ...data[b.key], en: v.fix.trim(), [lang]: v.fix.trim() };
    }
  } catch (e) { console.error(`\n  배치 실패: ${(e as Error).message}`); }
  process.stdout.write(`\r  ${Math.min(i + 12, rows.length)}/${rows.length} · 고침 ${fixes.length}`);
}
console.log("");
if (!DRY) writeFileSync(FILE, JSON.stringify(data, null, 1) + "\n");
writeFileSync(`docs/content/chat-i18n/${lang}-audit-connective.md`, [
  `# 영어 챗 **연결어미** 보고 (${lang})`, ``,
  `「-니·-더니·-자」를 「When…」으로 직역해 **발견의 박자**가 죽은 자리를 고쳤다 — **${fixes.length}건** / ${rows.length}개.`, ``,
  `| 키 | 한국어 | 전 | 후 | 왜 |`, `|---|---|---|---|---|`,
  ...fixes.map((f) => `| \`${f.key}\` | ${f.ko.replace(/\|/g, "·")} | ${f.before.replace(/\|/g, "·")} | **${f.after.replace(/\|/g, "·")}** | ${f.why.replace(/\|/g, "·")} |`),
  ``,
].join("\n"));
console.log(`고친 것 ${fixes.length}건 · 보고서: docs/content/chat-i18n/${lang}-audit-connective.md`);
