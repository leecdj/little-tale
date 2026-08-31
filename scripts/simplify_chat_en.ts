/**
 * simplify_chat_en.ts — 어휘 게이트가 «어렵다»고 지목한 낱말을 **쉬운 말로 다시 옮긴다.**
 *
 * ## 왜 사람이 아니라 기계가 먼저 하나
 * 게이트가 잡는 것은 «이 낱말이 교육부 초등 권장 어휘 800 밖이다»라는 **측정 가능한 사실**이다.
 * 그건 기계가 고칠 수 있다. 편집장이 판정할 것은 그다음 — «그래서 이 문장이 좋은가»다.
 * 138종을 손으로 바꾸게 하면 검수가 아니라 노동이 된다.
 *
 * ## 🔴 쉽게 만들다 그림을 죽이지 않는다
 * 낱말을 줄이는 게 아니라 **문장을 짧게 나눈다**(ADR-0040 · theme-pipeline.md:88).
 * 그래서 프롬프트가 «같은 일이 일어나야 한다»를 먼저 못박는다.
 *
 * 사용: node scripts/simplify_chat_en.ts [lang] [--rounds=3]
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { chatKindOf, KIND_CONTRACT } from "./chatKind.ts";

const lang = process.argv.find((a) => !a.startsWith("--") && a !== process.argv[0] && a !== process.argv[1]) ?? "en";
const ROUNDS = Number(process.argv.find((a) => a.startsWith("--rounds="))?.split("=")[1] ?? 3);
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

type Gate = { pct: number; limit: number; off: { word: string; n: number }[] };
function measure(): Gate {
  try {
    const out = execFileSync("node", ["scripts/check_en_word_level.ts", "--scope", "chat", "--lang", lang, "--json"],
      { encoding: "utf8" });
    return JSON.parse(out.trim().split("\n").pop()!);
  } catch (e) {
    // 미달이면 종료코드 1이라 execFileSync가 던진다 — stdout은 그대로 쓸 수 있다.
    const out = (e as { stdout?: string }).stdout ?? "";
    return JSON.parse(out.trim().split("\n").pop()!);
  }
}

const SYSTEM = (banned: string[]) => `You rewrite English lines from a children's story-chat so a
Korean child aged 4-8 who is LEARNING English can read them.

# THE ONLY CHANGE YOU MAY MAKE
Replace words that are too hard with words a Korean elementary curriculum teaches.
🔴 **The same thing must still happen.** Do not delete an action, an object, or a sound to make a
line simpler. If a line gets hard to simplify, SPLIT IT INTO TWO SHORT SENTENCES instead —
keeping the picture matters more than keeping one sentence.

# BANNED IN THIS PASS (each one is outside the curriculum list)
${banned.join(", ")}
Use ordinary everyday words instead. Sound words (Whoosh! Crunch!) and names are always fine.

# SHAPE — do not change it
${Object.entries(KIND_CONTRACT).map(([k, v]) => `- ${k}: ${v}`).join("\n")}
Keep {이름} and {주인공} exactly. Keep a leading emoji exactly.

# OUTPUT
Each input line starts with a NUMBER. Return ONLY a flat JSON object: {"1": "...", "2": "..."}.
Return every number. No prose, no fence.`;

type Row = { key: string; ko: string; en: string; kind: string };

async function rewrite(batch: Row[], banned: string[]): Promise<Record<string, string>> {
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: MODEL, temperature: 0.2, response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM(banned) },
        { role: "user", content: batch.map((b, i) =>
            `${i + 1}. [${b.kind}] KOREAN: ${b.ko}\n   ENGLISH NOW: ${b.en}`).join("\n") },
      ],
    }),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const raw = JSON.parse((await r.json()).choices?.[0]?.message?.content ?? "{}") as Record<string, unknown>;
  const flat: Record<string, string> = {};
  const walk = (o: unknown) => {
    if (!o || typeof o !== "object") return;
    for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
      if (typeof v === "string") flat[k] = v; else walk(v);
    }
  };
  walk(raw);
  const out: Record<string, string> = {};
  batch.forEach((b, i) => { const v = flat[String(i + 1)]; if (typeof v === "string" && v.trim()) out[b.key] = v.trim(); });
  return out;
}

for (let round = 1; round <= ROUNDS; round++) {
  const gate = measure();
  console.log(`\n라운드 ${round} — 지금 ${gate.pct}% (기준선 ${gate.limit}%) · 목록 밖 ${gate.off.length}종`);
  if (gate.pct + 0.05 >= gate.limit) { console.log("✅ 기준선 통과 — 더 돌릴 필요 없다"); break; }

  const banned = gate.off.map((o) => o.word);
  const bannedRe = new RegExp(`\\b(${banned.map((w) => w.replace(/[^a-z]/gi, "")).filter(Boolean).join("|")})`, "i");
  const data = JSON.parse(readFileSync(FILE, "utf8")) as Record<string, { ko: string; en: string }>;
  const rows: Row[] = Object.entries(data)
    .filter(([, v]) => typeof v.en === "string" && bannedRe.test(v.en))
    .map(([key, v]) => ({ key, ko: v.ko, en: v.en, kind: chatKindOf(key) }));
  console.log(`  다시 옮길 문장 ${rows.length}개`);
  if (!rows.length) { console.log("  고칠 대상이 없다 — 남은 낱말은 사람이 판정해야 한다"); break; }

  const SIZE = 20;
  let changed = 0;
  for (let i = 0; i < rows.length; i += SIZE) {
    const batch = rows.slice(i, i + SIZE);
    try {
      const got = await rewrite(batch, banned.slice(0, 60));
      for (const b of batch) {
        const v = got[b.key];
        if (v && v !== b.en) { data[b.key] = { ...data[b.key], en: v, [lang]: v }; changed++; }
      }
    } catch (err) { console.error(`  배치 실패: ${(err as Error).message}`); }
    process.stdout.write(`\r  ${Math.min(i + SIZE, rows.length)}/${rows.length}`);
  }
  writeFileSync(FILE, JSON.stringify(data, null, 1) + "\n");
  console.log(`\n  ${changed}개 갱신`);
}

const final = measure();
console.log(`\n최종 ${final.pct}% (기준선 ${final.limit}%) · 남은 목록 밖 ${final.off.length}종`);
if (final.off.length) console.log(`  상위: ${final.off.slice(0, 15).map((o) => `${o.word}(${o.n})`).join(", ")}`);
