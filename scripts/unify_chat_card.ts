/**
 * unify_chat_card.ts — **같은 한국어 카드 줄은 같은 영어를 갖는다.**
 *
 * ## 왜 (실측 2026-09-01)
 * 「만세 점프」는 6개 테마에 **같은 한국어로** 존재한다. 그런데 영어는 여섯 갈래였다 —
 * `Hooray Jump` · `Jump for joy` · `Jump for Joy` · `hop-hop hooray jump` …
 * 아이가 테마를 바꿔 다시 놀면 **같은 카드가 다른 이름으로 나온다.**
 * 결정론 저작의 기본 계약(같은 입력 → 같은 출력)이 번역에서 깨진 자리다.
 *
 * 규모: 같은 한국어가 2곳 이상인 카드 줄 100종 중 **81종이 갈려 있었고**(감사 전),
 * `audit_chat_card`가 카드를 한 장씩 보느라 **86종으로 늘렸다**. 카드 단위 공정은 이 축을
 * 구조적으로 볼 수 없다 — 그래서 뒤에 이 공정을 둔다(어휘·모양처럼 «여미는 쪽»이 뒤).
 *
 * ## 무엇을 고르나
 * ① 여럿이 쓰는 표현이 있으면 **다수결** — 이미 그게 사실상의 표준이다.
 * ② 동수면 **모델이 둘 중 하나를 고른다**(새로 짓지 않는다 — 후보 밖으로 나가면 그건 재저작이다).
 *
 * 🔴 **새 문장을 만들지 않는다.** 이 공정의 권한은 «있는 것 중 고르기»까지다.
 *    저작을 바꾸는 것은 `audit_chat_card`의 일이고, 여기서 둘을 겹치면 되돌림이 생긴다.
 *
 * 사용: node scripts/unify_chat_card.ts <lang> [--dry]
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const args = process.argv.slice(2);
const lang = args.find((a) => !a.startsWith("--")) ?? "en";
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

/**
 * 그 카드가 **어느 자리**의 카드인가 (`play` · `celebrate` · `farewell` · `bye` …).
 *
 * 🔴 같은 한국어라도 **자리가 다르면 다른 영어가 맞다.** 「허리를 굽혀 꾸벅 인사하자!」가
 * 작별 자리에서는 `say goodbye`, 고마움 자리에서는 `say thank you`다 — 그걸 하나로 묶으면
 * 통일이 아니라 **오역**이 된다(2026-09-01 dry에서 실제로 그렇게 묶일 뻔했다).
 * 그래서 통일의 단위는 «같은 한국어»가 아니라 **«같은 자리의 같은 한국어»**다.
 */
const roleOf = (key: string): string => {
  const parts = key.split(".");
  parts.pop();                                   // kind
  while (parts.length && /^(\d+|[ab])$/.test(parts[parts.length - 1])) parts.pop();
  const last = parts[parts.length - 1] ?? "";
  return last.replace(/\d+$/, "");               // bye0 · bye1 → bye (같은 자리다)
};

const kindOf = (k: string): string | null =>
  k.endsWith(".display") ? "display" : k.endsWith(".value") ? "value"
  : k.endsWith(".qFrag") ? "qFrag" : k.endsWith(".label") ? "label" : null;

const data = JSON.parse(readFileSync(FILE, "utf8")) as Record<string, { ko: string; en: string }>;

/** (종류 + 한국어) → 영어 → 그 영어를 쓰는 키들 */
const groups = new Map<string, Map<string, string[]>>();
for (const [k, v] of Object.entries(data)) {
  const kind = kindOf(k);
  if (!kind || !v.ko?.trim() || !v.en?.trim()) continue;
  const g = `${kind}\u001f${roleOf(k)}\u001f${v.ko.trim()}`;
  if (!groups.has(g)) groups.set(g, new Map());
  const m = groups.get(g)!;
  if (!m.has(v.en)) m.set(v.en, []);
  m.get(v.en)!.push(k);
}

type Split = { kind: string; role: string; ko: string; variants: Array<[string, string[]]> };
const splits: Split[] = [];
for (const [g, m] of groups) {
  if (m.size < 2) continue;
  const [kind, role, ko] = g.split("\u001f");
  splits.push({ kind, role, ko, variants: [...m.entries()] });
}
console.log(`같은 한국어인데 영어가 갈린 것: ${splits.length}종${DRY ? " [dry]" : ""}`);

/** 후보 중 하나를 고른다. 새 문장은 만들지 않는다 — 고르는 것만이 이 공정의 권한이다. */
async function pick(s: Split): Promise<string> {
  const options = s.variants.map(([en], i) => `${i + 1}. ${en}`).join("\n");
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: MODEL, temperature: 0, response_format: { type: "json_object" },
      messages: [{
        role: "system",
        content: `You pick the best existing English for a choice card in a children's story-chat (ages 4-8).

The four card fields have shapes:
  label   — a NOUN PHRASE. display — the card face, very short, ends with !
  qFrag   — BASE-FORM verb phrase, NO SUBJECT.  value — PAST-TENSE verb phrase, NO SUBJECT.

Prefer the option that: keeps the Korean's sound word · uses the word a picture book uses ·
fits the field's shape · is shortest when two are equally good.

🔴 **Pick one of the numbered options. Do not write a new one.**

⚠️ The word "JSON" must appear here — OpenAI refuses \`response_format: json_object\` without it
   (that is why every tie fell back to the first option on 2026-09-01).
Return only this JSON: {"pick": <number>}`,
      }, {
        role: "user",
        content: `FIELD: ${s.kind}\nWHERE IN THE STORY: ${s.role}\nKOREAN: ${s.ko}\n\nOPTIONS\n${options}`,
      }],
    }),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const raw = JSON.parse((await r.json()).choices?.[0]?.message?.content ?? "{}") as { pick?: number };
  const i = Number(raw.pick) - 1;
  return s.variants[i]?.[0] ?? s.variants[0][0];
}

const changes: Array<{ kind: string; ko: string; from: string; to: string; keys: string[]; how: string }> = [];
let done = 0;
for (const s of splits) {
  // ① 다수결 — 최다 표가 단독이면 그것이 사실상의 표준이다(모델을 부르지 않는다).
  const sorted = [...s.variants].sort((a, b) => b[1].length - a[1].length);
  let winner = sorted[0][0];
  let how = "다수결";
  if (sorted.length > 1 && sorted[0][1].length === sorted[1][1].length) {
    try { winner = await pick(s); how = "동수 — 모델 선택"; }
    catch (e) { console.error(`\n  선택 실패(${s.ko}): ${(e as Error).message}`); how = "동수 — 실패, 첫 후보"; }
  }
  for (const [en, keys] of s.variants) {
    if (en === winner) continue;
    changes.push({ kind: s.kind, ko: s.ko, from: en, to: winner, keys, how });
    if (!DRY) for (const k of keys) data[k] = { ...data[k], en: winner, [lang]: winner };
  }
  done++;
  process.stdout.write(`\r  ${done}/${splits.length}종 · 통일 ${changes.length}건   `);
}
console.log("");
if (!DRY) writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");

const esc = (s: string) => s.replace(/\|/g, "·");
const lines = changes.reduce((a, c) => a + c.keys.length, 0);
writeFileSync(`docs/content/chat-i18n/${lang}-audit-card-unify.md`, [
  `# 영어 챗 카드 **통일** 보고 (${lang})`,
  ``,
  `같은 한국어인데 영어가 갈린 **${splits.length}종**을 한 표현으로 모았다 (${lines}줄).`,
  `🔴 이 공정은 **있는 후보 중에서 고르기만** 한다 — 새 문장을 만들지 않는다.`,
  ``,
  `| 종류 | 한국어 | 버린 것 | 남긴 것 | 줄 | 어떻게 |`,
  `|---|---|---|---|---|---|`,
  ...changes.map((c) => `| ${c.kind} | ${esc(c.ko)} | ~~${esc(c.from)}~~ | **${esc(c.to)}** | ${c.keys.length} | ${c.how} |`),
  ``,
].join("\n"));
console.log(`통일 ${changes.length}건 · ${lines}줄 · 보고서: docs/content/chat-i18n/${lang}-audit-card-unify.md`);
