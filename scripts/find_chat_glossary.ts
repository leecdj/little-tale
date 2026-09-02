/**
 * find_chat_glossary.ts — **같은 것을 두 이름으로 부르는 자리**를 찾는다.
 *
 * ## 왜 (편집장 지적 2026-09-02)
 * > "힌트에서는 mat라고 하고 질문에서는 blanket이라고 하고, 힌트에서는 bunny인데 질문에서는
 * >  rabbit이라고 하는 등 이어지지 않는 것들이 많이 보인다"
 *
 * 실제로 그렇다. 표본 실측:
 *   「토끼」  카드 rabbit 28 · bunny 8   /  버블 rabbit 36 · bunny 45
 *   「곰인형」 카드 teddy 10 · bear 9    /  버블 teddy 32 · bear 32
 *   「돗자리」 카드 mat 6 · blanket 4    /  버블 mat 20
 *
 * 🔴 **카드만의 문제가 아니다.** 「토끼」는 버블 자체가 반반이라 «카드를 버블에 맞춘다»가
 * 성립하지 않는다. 번역이 줄 단위로 이뤄져 **같은 사물이 매번 다시 선택된 것**이고,
 * 코퍼스 전체에 낱말 표가 없다는 뜻이다.
 *
 * 등장인물에는 그 표가 이미 있다(`check_chat_cast.ts` — 참새는 언제나 `little bird`).
 * 이 스크립트는 그 표를 **일반 명사로 넓히기 위한 후보**를 낸다.
 *
 * ## 무엇을 하나
 * 카드 `label`의 한국어(계약상 명사구)를 사물 사전으로 삼아, 그 사물이 든 모든 줄의 영어를
 * 모아 모델에게 **「이 사물을 영어로 뭐라 부르고 있나」**를 뽑게 한다. 이름이 둘 이상이면 후보다.
 *
 * 🔴 **기계로는 못 센다.** 「하이파이브」를 낱말로 쪼개면 `high`·`five` 둘로 세어 갈림처럼
 *    보인다(첫 판에 92종 중 대부분이 그런 오탐이었다). 무엇이 «한 이름»인지는 의미 판단이다.
 *
 * 🔴 **산출물을 `docs/content/chat-i18n/`에 두지 말 것.** 그 폴더는 «언어 저작 파일» 전용이고
 *    `gen_chat_i18n.ts`가 **그 안의 모든 .json을 언어 파일로 읽는다**(`readdirSync(DIR)`).
 *    2026-09-02에 판정 JSON을 거기 뒀다가 생성기가 그걸 언어로 읽고 죽었다.
 *    이 공정의 자리는 `docs/content/chat-glossary/`다.
 *
 * 사용: node scripts/find_chat_glossary.ts <lang>
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const lang = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "en";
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

const data = JSON.parse(readFileSync(FILE, "utf8")) as Record<string, { ko: string; en: string }>;
const CARD = new Set(["display", "value", "qFrag", "label"]);
const kindOf = (k: string) => k.endsWith(".display") ? "display" : k.endsWith(".value") ? "value"
  : k.endsWith(".qFrag") ? "qFrag" : k.endsWith(".label") ? "label" : "spoken";

/**
 * 사물 사전 = 카드 label의 한국어를 **낱말로 쪼갠 것**.
 *
 * 🔴 통째로 쓰면 안 된다 — label은 「곰인형 **구하기**」·「돗자리 **주인 찾기**」처럼 동작이
 *    붙은 구라서, 정작 문제가 된 순수 명사(「곰인형」·「돗자리」)가 사전에서 빠진다
 *    (2026-09-02 첫 판이 그래서 편집장이 짚은 mat/blanket을 놓쳤다).
 * 동작으로 끝나는 덩어리(~하기·~찾기·~기)는 사물이 아니라 뺀다.
 * 로마자가 섞인 것(고유명)은 캐스트 표 소관이라 뺀다.
 */
const things = new Set<string>();
for (const [k, v] of Object.entries(data)) {
  if (kindOf(k) !== "label" || !v.ko?.trim()) continue;
  for (const raw of v.ko.trim().split(/\s+/)) {
    const ko = raw.replace(/[^가-힣]/g, "");
    if (ko.length < 2 || /기$/.test(ko)) continue;
    things.add(ko);
  }
  const whole = v.ko.trim();
  if (whole.length >= 2 && !/[a-zA-Z]/.test(whole) && !/기$/.test(whole)) things.add(whole);
}

/** 그 사물이 든 줄들 — 카드/버블을 나눠 모은다(어느 쪽이 갈리는지 보이게). */
type Sample = { card: string[]; spoken: string[] };
const samples = new Map<string, Sample>();
for (const ko of things) {
  const s: Sample = { card: [], spoken: [] };
  for (const [k, v] of Object.entries(data)) {
    if (!v.ko?.includes(ko) || !v.en?.trim()) continue;
    (CARD.has(kindOf(k)) ? s.card : s.spoken).push(v.en.trim());
  }
  if (s.card.length + s.spoken.length >= 2) samples.set(ko, s);
}
console.log(`사물 ${things.size}종 · 표본이 2줄 이상인 것 ${samples.size}종`);

const SYSTEM = `You are auditing a children's story-chat translated from Korean to English.

For each KOREAN THING you are given English lines that mention it. Find **what the English calls it**.

Return, for each numbered item:
  "names"   — the distinct English names used for that ONE thing, most frequent first.
              🔴 A name can be several words ("high five", "little bird", "teddy bear") — do NOT
              split a name into its words. Two entries mean the thing is genuinely called two
              different things (rabbit / bunny), not that one name has two words.
  "split"   — true only if "names" has 2+ entries that a child would hear as DIFFERENT things.
              NOT a split: plural vs singular (cloud/clouds) · a word and its -ing/-ed form ·
              capitalisation alone (Grandma/grandma) · "I" vs "we" (that is a separate contract) ·
              a whole sentence quoted as if it were a name.
              A split is when the THING ITSELF has two names: rabbit/bunny, mat/blanket, teddy/bear.
  "recommend" — if split, which ONE name to keep for a 4-8 year old, and why (in KOREAN, short).
              🔴 It MUST be one of the entries in "names", copied exactly. Never Korean, never new.
              Prefer the warmer, more picture-book word when both are correct.

Return ONLY this JSON: {"1": {"names": [...], "split": false}, "2": {"names": [...], "split": true, "recommend": "...", "why": "..."}}
No prose, no fence.`;

type Verdict = { names?: string[]; split?: boolean; recommend?: string; why?: string };

async function ask(batch: string[]): Promise<Record<string, Verdict>> {
  const user = batch.map((ko, i) => {
    const s = samples.get(ko)!;
    const take = (arr: string[], n: number) => [...new Set(arr)].slice(0, n).map((x) => `     ${x}`).join("\n");
    return `${i + 1}. KOREAN THING: ${ko}\n   CARD LINES:\n${take(s.card, 12) || "     (none)"}\n   SPOKEN LINES:\n${take(s.spoken, 12) || "     (none)"}`;
  }).join("\n\n");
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
  const out: Record<string, Verdict> = {};
  batch.forEach((ko, i) => { const v = raw[String(i + 1)]; if (v && typeof v === "object") out[ko] = v as Verdict; });
  return out;
}

/** 그 이름이 카드/버블에서 각각 몇 번 쓰이나 — 판정할 때 어느 쪽이 기준인지 보이게 한다. */
function countName(ko: string, name: string): { card: number; spoken: number } {
  const re = new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
  const s = samples.get(ko)!;
  return { card: s.card.filter((x) => re.test(x)).length, spoken: s.spoken.filter((x) => re.test(x)).length };
}

const splits: Array<{ ko: string; names: string[]; counts: Record<string, { card: number; spoken: number }>; recommend: string; why: string }> = [];
const list = [...samples.keys()];
const SIZE = 8;
for (let i = 0; i < list.length; i += SIZE) {
  const batch = list.slice(i, i + SIZE);
  try {
    const got = await ask(batch);
    for (const ko of batch) {
      const v = got[ko];
      if (!v?.split || !v.names || v.names.length < 2) continue;
      const counts: Record<string, { card: number; spoken: number }> = {};
      for (const n of v.names) counts[n] = countName(ko, n);
      splits.push({ ko, names: v.names, counts, recommend: v.recommend ?? v.names[0], why: v.why ?? "" });
    }
  } catch (e) { console.error(`\n  배치 실패(${i}): ${(e as Error).message}`); }
  process.stdout.write(`\r  ${Math.min(i + SIZE, list.length)}/${list.length}종 · 갈림 ${splits.length}   `);
}
console.log("");

splits.sort((a, b) => {
  const t = (x: typeof a) => Object.values(x.counts).reduce((s, c) => s + c.card + c.spoken, 0);
  return t(b) - t(a);
});
writeFileSync(`docs/content/chat-glossary/${lang}-candidates.json`, JSON.stringify(splits, null, 2) + "\n");
console.log(`갈림 ${splits.length}종 · docs/content/chat-glossary/${lang}-candidates.json`);
for (const s of splits.slice(0, 12)) {
  const c = s.names.map((n) => `${n}(카드${s.counts[n].card}·버블${s.counts[n].spoken})`).join("  vs  ");
  console.log(`  ${s.ko.padEnd(10)} ${c}   → 추천: ${s.recommend}`);
}
