/**
 * audit_chat_en.ts — 영어 번역을 **한국어 원문과 한 줄씩 대조**해 고친다.
 *
 * ## 왜 필요한가 (편집장 지적 2026-08-31)
 * 기계 초벌이 «꾸벅꾸벅 졸고 있어»를 `is still tired`로, «솔솔 잠드는 것 같아»를
 * `looks tired`로 옮겼다. 낱말은 쉬웠고 어휘 게이트도 통과했다 — **그런데 일어난 일이 다르다.**
 * 자는 것과 피곤한 것은 다른 사건이고, 그 쪽 그림에는 자는 강아지가 그려져 있다.
 *
 * 어휘 게이트는 «낱말이 어려운가»만 잰다. **«같은 일이 일어나는가»는 아무도 안 보고 있었다.**
 * 이 스크립트가 그 자리다.
 *
 * ## 무엇을 보나
 * ① 사건 일치 — 한국어가 말하는 일이 영어에서도 일어나는가(가장 중요)
 * ② 문법 — 시제·수·관사·전치사
 * ③ 모양 계약 — value=과거형 / qFrag=원형 / label=명사구 …
 * ④ 어휘 — 교육부 초등 권장 어휘(ADR-0040). 쉽게 만들다 사건을 지우지 않는다.
 *
 * ## 산출물
 * 고친 것은 저작 JSON에 반영하고, **무엇을 왜 고쳤는지** 보고서로 남긴다
 * (`docs/content/chat-i18n/<lang>-audit.md`). 편집장이 그 목록으로 판정한다.
 *
 * 사용: node scripts/audit_chat_en.ts <lang> [테마…] [--dry]
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { chatKindOf, KIND_CONTRACT } from "./chatKind.ts";

const args = process.argv.slice(2);
const lang = args.find((a) => !a.startsWith("--")) ?? "en";
const themes = args.filter((a) => !a.startsWith("--")).slice(1);
const DRY = args.includes("--dry");
const FILE = `docs/content/chat-i18n/${lang}.json`;
const MODEL = "gpt-4o";   // ⚠️ 절대룰 #2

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
const KEY = loadKey("OPENAI_API_KEY");
if (!KEY) { console.error("OPENAI_API_KEY 없음"); process.exit(1); }

const SYSTEM = `You are checking an English translation of a Korean children's story-chat, line by line.
The reader is a Korean child aged 4-8 learning English; a parent reads it aloud.

# WHAT YOU ARE LOOKING FOR — in this order
1. 🔴 **DOES THE SAME THING HAPPEN?** This matters more than anything else.
   A real failure we found: 「꾸벅꾸벅 졸고 있어」(is dozing off) became "is still tired".
   Being sleepy and being tired are different events, and the picture shows a SLEEPING dog.
   Check every verb and every object. If the English changed what happens, it is WRONG.
2. **Grammar** — tense, number, articles, prepositions. It must read as correct English.
3. **Shape** — the fragment gets substituted into a fixed frame:
${Object.entries(KIND_CONTRACT).map(([k, v]) => `   - ${k}: ${v}`).join("\n")}
4. **Vocabulary** — stay inside the words a Korean elementary curriculum teaches.
   🔴 If a line is hard to say simply, SPLIT IT INTO TWO SHORT SENTENCES.
   Never delete an action, an object, or a sound to make it simpler.

# HOUSE RULES
- 「댕댕이」 is NOT a proper name — it is an affectionate Korean word for a dog.
  Always render it as **the puppy** (lowercase mid-sentence, "The puppy" at a sentence start).
  Never "Dangdang".
- Keep {이름} and {주인공} exactly as written. Keep a leading emoji exactly.
- Korean sound words may become English sound words (Whoosh! Crunch! Thump!).
- Milli is the companion's name — keep it.

# OUTPUT
Each input has a NUMBER, the Korean, and the current English.
Return ONLY a flat JSON object. For each number give an object:
  {"1": {"ok": true}}                                  ← the English is already right
  {"2": {"ok": false, "fix": "...", "why": "..."}}     ← rewrite it; "why" in KOREAN, one short clause
Return every number. No prose, no fence.`;

type Row = { key: string; ko: string; en: string; kind: string };
type Verdict = { ok: boolean; fix?: string; why?: string };

async function audit(batch: Row[]): Promise<Record<string, Verdict>> {
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: MODEL, temperature: 0.1, response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: batch.map((b, i) =>
            `${i + 1}. [${b.kind}]\n   KOREAN:  ${b.ko}\n   ENGLISH: ${b.en}`).join("\n") },
      ],
    }),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const raw = JSON.parse((await r.json()).choices?.[0]?.message?.content ?? "{}") as Record<string, unknown>;
  const out: Record<string, Verdict> = {};
  batch.forEach((b, i) => {
    const v = raw[String(i + 1)];
    if (v && typeof v === "object") out[b.key] = v as Verdict;
  });
  return out;
}

const data = JSON.parse(readFileSync(FILE, "utf8")) as Record<string, { ko: string; en: string }>;
const rows: Row[] = Object.entries(data)
  .filter(([k]) => !themes.length || themes.some((t) => k.startsWith(`${t}.`)))
  .map(([key, v]) => ({ key, ko: v.ko, en: v.en, kind: chatKindOf(key) }));
console.log(`대조할 문장 ${rows.length}개`);

const SIZE = 15;   // 대조는 판정이라 초벌보다 작게 — 배치가 크면 모델이 대충 본다
const fixes: Array<{ key: string; ko: string; before: string; after: string; why: string }> = [];
for (let i = 0; i < rows.length; i += SIZE) {
  const batch = rows.slice(i, i + SIZE);
  try {
    const got = await audit(batch);
    for (const b of batch) {
      const v = got[b.key];
      if (!v || v.ok || !v.fix?.trim() || v.fix.trim() === b.en) continue;
      fixes.push({ key: b.key, ko: b.ko, before: b.en, after: v.fix.trim(), why: v.why ?? "" });
      if (!DRY) data[b.key] = { ...data[b.key], en: v.fix.trim(), [lang]: v.fix.trim() };
    }
  } catch (err) { console.error(`\n  배치 실패: ${(err as Error).message}`); }
  process.stdout.write(`\r  ${Math.min(i + SIZE, rows.length)}/${rows.length} · 고침 ${fixes.length}`);
}
console.log("");

if (!DRY) writeFileSync(FILE, JSON.stringify(data, null, 1) + "\n");

const report = [
  `# 영어 챗 번역 대조 보고 (${lang}${themes.length ? ` · ${themes.join(", ")}` : ""})`,
  ``,
  `한국어 원문과 한 줄씩 대조해 **${fixes.length}건**을 고쳤다 (전체 ${rows.length}건).`,
  `자동 판정이므로 **편집장 검수 대상**이다 — 특히 «왜»가 납득되는지 봐 주세요.`,
  ``,
  `| 키 | 한국어 | 전 | 후 | 왜 |`,
  `|---|---|---|---|---|`,
  ...fixes.map((f) => `| \`${f.key}\` | ${f.ko.replace(/\|/g, "·")} | ${f.before.replace(/\|/g, "·")} | **${f.after.replace(/\|/g, "·")}** | ${f.why.replace(/\|/g, "·")} |`),
  ``,
].join("\n");
writeFileSync(`docs/content/chat-i18n/${lang}-audit.md`, report);
console.log(`고친 것 ${fixes.length}건 · 보고서: docs/content/chat-i18n/${lang}-audit.md`);
