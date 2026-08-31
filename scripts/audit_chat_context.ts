/**
 * audit_chat_context.ts — **그 자리에 맞는 영어인가**를 대목 단위로 본다.
 *
 * ## 앞선 감사가 못 잡은 두 부류 (편집장 지적 2026-08-31)
 * `audit_chat_en.ts`는 한 줄씩 봤다. 그래서 두 가지를 놓쳤다:
 *
 * ① **맥락** — Q10(작별)의 「이마를 콩 맞대고 **인사**하자」가 `say hi`가 됐다.
 *    「인사」만 떼면 hi가 맞다. **턴이 뜻을 정한다.**
 * ② **직역** — 「그렇게 신나는 시간이 이어지고 있었어. 바로 그때!」가
 *    `We were having so much fun. Then suddenly!`가 됐다. 문법도 뜻도 맞지만
 *    **영어 그림책은 그렇게 말하지 않는다.**
 *
 * 그래서 이 감사는 **한 대목의 줄들을 함께** 보내고, 그 대목이 이야기에서 하는 일을 알려 준다.
 *
 * ## 안 건드리는 것
 * 이미 통과한 것들 — 사건 일치·모양 계약·어휘 상한. 프롬프트가 그걸 못박고,
 * 실행 뒤 `check_chat_shape` · `check_en_word_level --scope chat`으로 다시 잰다.
 *
 * 사용: node scripts/audit_chat_context.ts <lang> [테마…] [--dry]
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { chatKindOf, KIND_CONTRACT } from "./chatKind.ts";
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

const SYSTEM = (role: string) => `You are reviewing the English script of one MOMENT in a Korean
children's story-chat. A companion named Milli talks; the child answers by tapping picture cards.
The reader is a Korean child aged 4-8 learning English, and a parent reads it aloud.

# WHERE WE ARE IN THE STORY
${role}

Every line below happens AT THIS MOMENT. Judge each one as part of this moment, not on its own.

# WHAT YOU ARE LOOKING FOR
1. 🔴 **Does it fit THIS moment?**
   A real failure: at the goodbye turn, 「인사하자」 was translated "say hi". Alone that is fine —
   here it is wrong, because they are parting. Watch every word whose meaning depends on position:
   greetings, "again", "first", "finally", "already", tense.
2. 🔴 **Would an English picture book actually say this?**
   Another real failure: 「…바로 그때!」 became "Then suddenly!" — correct but stiff, nobody writes that.
   Korean sentence rhythm carried straight across is the thing to catch. Rewrite it the way an
   English picture book opens that beat ("And then—" / "But just then…").
3. Does it flow with the lines around it? No two lines should say the same thing twice.

# DO NOT UNDO WORK ALREADY DONE
- The events were already checked against the Korean. **Keep the same thing happening.**
- Shape is fixed — the fragment is substituted into a frame:
${Object.entries(KIND_CONTRACT).map(([k, v]) => `   - ${k}: ${v}`).join("\n")}
- Vocabulary must stay inside what a Korean elementary curriculum teaches. If a line is hard to say
  simply, SPLIT IT INTO TWO SHORT SENTENCES — never delete an action, object, or sound.
- Keep {이름} / {주인공} exactly. Keep a leading emoji exactly. Milli is a name.
- 🔴 **한국어에 없는 것을 더하지 않는다.** 소리말도 마찬가지다 — 「알려 주자」에 `hop hop!`을
  붙이면 없던 소리가 생긴다(실제로 adventure 여섯 줄에 토끼 뛰는 소리가 지어져 있었다).
  한국어에 소리말이 있으면 살리고, 없으면 만들지 않는다.
- 🔴 **대명사는 가리킬 것이 같은 줄에 있어야 한다.** `let's tell them`은 누구인지 없다 —
  한국어가 「토끼」를 말하면 영어도 `the rabbit`이라고 부른다.
- 「댕댕이」 is not a name — it is "the puppy".

# OUTPUT
Each line has a NUMBER. Return ONLY a flat JSON object:
  {"1": {"ok": true}}
  {"2": {"ok": false, "fix": "...", "why": "..."}}   ← "why" in KOREAN, one short clause
Return every number. No prose, no fence.`;

type Row = { key: string; ko: string; en: string; kind: string };
type Verdict = { ok: boolean; fix?: string; why?: string };

async function review(rows: Row[], role: string): Promise<Record<string, Verdict>> {
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: MODEL, temperature: 0.15, response_format: { type: "json_object" },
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

const data = JSON.parse(readFileSync(FILE, "utf8")) as Record<string, { ko: string; en: string }>;
const byTurn = new Map<number, Row[]>();
for (const [key, v] of Object.entries(data)) {
  if (themes.length && !themes.some((t) => key.startsWith(`${t}.`))) continue;
  if (!v.en?.trim()) continue;
  const t = turnOf(key);
  if (!byTurn.has(t)) byTurn.set(t, []);
  byTurn.get(t)!.push({ key, ko: v.ko, en: v.en, kind: chatKindOf(key) });
}
const total = [...byTurn.values()].reduce((a, r) => a + r.length, 0);
console.log(`대목 ${byTurn.size}개 · 문장 ${total}개`);

const fixes: Array<{ key: string; turn: number; ko: string; before: string; after: string; why: string }> = [];
const SIZE = 14;   // 한 대목이 크면 나눠 보내되, 같은 대목끼리만 묶는다
for (const t of [...byTurn.keys()].sort((a, b) => a - b)) {
  const rows = byTurn.get(t)!;
  const role = `${TURN_ROLE[t]?.name ?? "?"} — ${TURN_ROLE[t]?.en ?? ""}`;
  for (let i = 0; i < rows.length; i += SIZE) {
    const batch = rows.slice(i, i + SIZE);
    try {
      const got = await review(batch, role);
      for (const b of batch) {
        const v = got[b.key];
        if (!v || v.ok || !v.fix?.trim() || v.fix.trim() === b.en) continue;
        fixes.push({ key: b.key, turn: t, ko: b.ko, before: b.en, after: v.fix.trim(), why: v.why ?? "" });
        if (!DRY) data[b.key] = { ...data[b.key], en: v.fix.trim(), [lang]: v.fix.trim() };
      }
    } catch (e) { console.error(`\n  ${TURN_ROLE[t]?.name} 배치 실패: ${(e as Error).message}`); }
  }
  process.stdout.write(`\r  ${TURN_ROLE[t]?.name ?? t} 끝 · 누적 고침 ${fixes.length}   `);
}
console.log("");
if (!DRY) writeFileSync(FILE, JSON.stringify(data, null, 1) + "\n");

const report = [
  `# 영어 챗 **대목 대조** 보고 (${lang}${themes.length ? ` · ${themes.join(", ")}` : ""})`,
  ``,
  `한 줄씩이 아니라 **대목(턴) 단위**로 보고 **${fixes.length}건**을 고쳤다 (전체 ${total}건).`,
  `한 줄씩 보는 감사(\`en-audit.md\`)가 못 잡던 둘을 겨냥한다 — **그 자리에 맞는가**와 **직역이 아닌가**.`,
  ``,
  `| 대목 | 키 | 한국어 | 전 | 후 | 왜 |`,
  `|---|---|---|---|---|---|`,
  ...fixes.map((f) => `| ${TURN_ROLE[f.turn]?.name ?? f.turn} | \`${f.key}\` | ${f.ko.replace(/\|/g, "·")} | ${f.before.replace(/\|/g, "·")} | **${f.after.replace(/\|/g, "·")}** | ${f.why.replace(/\|/g, "·")} |`),
  ``,
].join("\n");
writeFileSync(`docs/content/chat-i18n/${lang}-audit-context.md`, report);
console.log(`고친 것 ${fixes.length}건 · 보고서: docs/content/chat-i18n/${lang}-audit-context.md`);
