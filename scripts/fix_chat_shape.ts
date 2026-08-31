/**
 * fix_chat_shape.ts — 모양 계약 위반을 고친다. **두 갈래로 나눠서.**
 *
 * ① 기계가 확실한 것: 문장 한가운데 조각(value·qFrag·background)의 첫 글자 소문자화.
 *    판단이 아니라 규칙이라 LLM을 안 쓴다(쓰면 뜻까지 흔든다).
 * ② 언어 판단이 필요한 것: 시제(value=과거형 / qFrag=원형). 이건 LLM에 맡기되
 *    **시제만** 바꾸라고 못박는다 — 낱말·사건을 건드리면 앞서 한 의미 감사가 무효가 된다.
 *
 * 사용: node scripts/fix_chat_shape.ts [lang]
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { chatKindOf } from "./chatKind.ts";

const lang = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "en";
const FILE = `docs/content/chat-i18n/${lang}.json`;
const MODEL = "gpt-4o";

function loadKey(n: string): string | undefined {
  if (process.env[n]) return process.env[n];
  if (existsSync(".env")) for (const l of readFileSync(".env", "utf8").split("\n")) {
    const m = l.match(new RegExp(`^${n}=["']?([^"'\n]+)["']?`)); if (m) return m[1];
  }
  return undefined;
}
const KEY = loadKey("OPENAI_API_KEY");
if (!KEY) { console.error("OPENAI_API_KEY 없음"); process.exit(1); }

const PAST = new Set(["was","were","had","did","went","came","got","said","saw","made","took","gave","found",
  "held","stood","sat","ran","felt","kept","left","told","thought","brought","began","broke","caught","chose",
  "fell","flew","forgot","grew","heard","hid","knew","lost","met","paid","rode","rose","sang","slept","spoke",
  "spent","stuck","swam","swung","threw","woke","wore","won","wrote","drew","slid","shook","crept","knelt",
  "ate","blew","shone","put","let","cut","hit","set","read","lit","hung","dug","spun","leapt","sped",
  "spread","shut","split","burst","cost","hurt","quit","cast","beat"]);
/** 첫 «동사» — 앞에 붙은 부사(-ly)를 건너뛴다. «softly held»를 원형으로 오판하던 자리다. */
const first = (s: string) => {
  const ws = s.trim().toLowerCase().split(/\s+/).map((w) => w.replace(/[^a-z]/g, "")).filter(Boolean);
  for (const w of ws) { if (!w.endsWith("ly")) return w; }
  return ws[0] ?? "";
};
const isPast = (s: string) => { const w = first(s); return w.endsWith("ed") || PAST.has(w); };

const data = JSON.parse(readFileSync(FILE, "utf8")) as Record<string, { ko: string; en?: string }>;

// ── ① 첫 글자 소문자화 (기계 규칙) ────────────────────────────────────────────
let lowered = 0;
for (const [key, v] of Object.entries(data)) {
  const en = v.en?.trim(); if (!en) continue;
  const kind = chatKindOf(key);
  if (kind !== "value" && kind !== "qFrag" && kind !== "background") continue;
  // 첫 «글자»만 내린다. 고유명(Milli·Mom)이 첫 낱말이면 건드리지 않는다.
  const m = en.match(/^([^A-Za-z]*)([A-Z])(\w*)/);
  if (!m) continue;
  const word = (m[2] + m[3]).toLowerCase();
  const PROPER = ["milli", "mom", "dad", "grandma", "grandpa", "byeoli", "ruby"];
  if (PROPER.includes(word)) continue;
  const fixed = m[1] + m[2].toLowerCase() + en.slice(m[0].length - m[3].length);
  if (fixed !== en) { data[key] = { ...v, en: fixed, [lang]: fixed }; lowered++; }
}
console.log(`① 첫 글자 소문자화: ${lowered}개`);

// ── ② 시제 (언어 판단) ────────────────────────────────────────────────────────
type Row = { key: string; ko: string; en: string; want: "past" | "base" };
const rows: Row[] = [];
for (const [key, v] of Object.entries(data)) {
  const en = v.en?.trim(); if (!en) continue;
  const kind = chatKindOf(key);
  if (kind === "value" && !isPast(en)) rows.push({ key, ko: v.ko, en, want: "past" });
  if (kind === "qFrag" && isPast(en)) rows.push({ key, ko: v.ko, en, want: "base" });
}
console.log(`② 시제를 고칠 것: ${rows.length}개`);

const SYSTEM = `You fix ONLY THE VERB FORM of short English phrases from a children's story-chat.

🔴 **Change nothing else.** Not a word, not an object, not a sound. The meaning was already checked
against the Korean by a previous pass — if you reword it, that work is destroyed.

- want "past": rewrite as a PAST-TENSE verb phrase. It goes into \`We ___!\` → "We tiptoed past the sofa!"
- want "base": rewrite as a BASE-FORM verb phrase. It goes into \`Should we ___?\` → "Should we look under the pillow?"

Start with a lowercase letter (these sit mid-sentence) unless the first word is a name.
Keep {이름} / {주인공} exactly.

Each input has a NUMBER. Return ONLY a flat JSON object keyed by those numbers:\n{"1": "...", "2": "..."}. Return every number. No prose, no fence.\n(The word "json" must appear here — the API requires it for json_object mode.)`;

async function fix(batch: Row[]): Promise<Record<string, string>> {
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: MODEL, temperature: 0, response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: batch.map((b, i) =>
            `${i + 1}. want=${b.want}\n   KOREAN: ${b.ko}\n   NOW: ${b.en}`).join("\n") },
      ],
    }),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status}`);
  const raw = JSON.parse((await r.json()).choices?.[0]?.message?.content ?? "{}") as Record<string, unknown>;
  const out: Record<string, string> = {};
  batch.forEach((b, i) => { const v = raw[String(i + 1)]; if (typeof v === "string" && v.trim()) out[b.key] = v.trim(); });
  return out;
}

let fixed = 0;
for (let i = 0; i < rows.length; i += 20) {
  const batch = rows.slice(i, i + 20);
  try {
    const got = await fix(batch);
    for (const b of batch) { const v = got[b.key]; if (v && v !== b.en) { data[b.key] = { ...data[b.key], en: v, [lang]: v }; fixed++; } }
  } catch (e) { console.error(`  배치 실패: ${(e as Error).message}`); }
  process.stdout.write(`\r  ${Math.min(i + 20, rows.length)}/${rows.length}`);
}
console.log(`\n② 시제 고침: ${fixed}개`);
writeFileSync(FILE, JSON.stringify(data, null, 1) + "\n");
