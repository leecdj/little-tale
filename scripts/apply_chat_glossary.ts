/**
 * apply_chat_glossary.ts — 편집장이 고른 이름 하나로 **전 코퍼스를 통일**한다.
 *
 * ## 왜 (편집장 지적 2026-09-02)
 * > "힌트에서는 mat라고 하고 질문에서는 blanket이라고 하고… 이어지지 않는 것들이 많다"
 *
 * 영어 저작이 줄 단위로 이뤄져 같은 사물이 매번 다시 이름 붙었다. 「토끼」는 카드·버블
 * 양쪽에서 `bunny`/`rabbit`이 섞였고, **버블 자체가 반반**이라 «카드를 버블에 맞춘다»가
 * 성립하지 않았다. 그래서 이름을 편집장이 정하고(`en-glossary-verdict.json`) 전 코퍼스에 편다.
 *
 * ## 🔴 왜 기계 치환이 아닌가
 * 「마법사」→`the wizard grandma`는 **인물을 가리킬 때만**이다. 「마법사 **탑**」(배경)에
 * 그걸 넣으면 「the wizard grandma 탑」이 된다. 같은 한국어 낱말이 다른 것을 가리키는 자리는
 * 모델이 문맥으로 가려야 한다 — 그래서 줄마다 «이 자리가 그 사물인가»를 먼저 묻는다.
 *
 * ## 🔴 카드 모양 계약을 함께 건다
 * 2026-09-01에 소리말을 살리다 `value`를 `!`로 끝내 **모양 계약 18건**을 깼다. 카드 필드는
 * 프레임에 꽂히는 파편이라 주어도 종결부호도 없어야 한다 — 그 규율을 프롬프트에 싣는다.
 *
 * 사용: node scripts/apply_chat_glossary.ts <lang> [--dry]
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

const data = JSON.parse(readFileSync(FILE, "utf8")) as Record<string, { ko: string; en: string }>;
const verdictRaw = JSON.parse(readFileSync(`docs/content/chat-glossary/${lang}-verdict.json`, "utf8")) as Record<string, unknown>;
/**
 * 🔴 **그 이름을 넣으면 안 되는 자리** (검수 적발 2026-09-02).
 *
 * 테마 울타리(아래)는 «그 사물이 사는 테마»를 한국어로 알아내는데, 「지팡이」는 magic의
 * **마법 지팡이**와 nature의 **나뭇가지 지팡이**에 둘 다 있다. 그래서 울타리가 nature까지
 * 덮었고, 모델이 「나뭇가지 지팡이를 짚자」를 `Use a stick as a magic wand!`로 만들었다 —
 * **마법이 없는 테마에 마법 지팡이가 들어갔다.**
 *
 * 텍스트만 되돌리면 이 스크립트를 다시 돌리는 날 같은 자리가 다시 뒤집힌다.
 * 그래서 데이터에 못을 박는다 — 키 접두사로 적고, 그 자리는 job으로 만들지 않는다.
 */
const EXCLUDE = (verdictRaw._exclude ?? {}) as Record<string, string[]>;
const verdict = Object.fromEntries(
  Object.entries(verdictRaw).filter(([k]) => !k.startsWith("_")),
) as Record<string, string | null>;
const cands = JSON.parse(readFileSync(`docs/content/chat-glossary/${lang}-candidates.json`, "utf8")) as Array<{ ko: string; names: string[] }>;

const kindOf = (k: string) => k.endsWith(".display") ? "display" : k.endsWith(".value") ? "value"
  : k.endsWith(".qFrag") ? "qFrag" : k.endsWith(".label") ? "label" : "spoken";
const rx = (s: string) => new RegExp(`\\b${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");

/** 고쳐야 할 줄 — 같은 키가 여러 사물에 걸리면 한 번만(먼저 걸린 사물 기준). */
type Job = { key: string; ko: string; en: string; kind: string; thing: string; want: string; others: string[] };
const jobs = new Map<string, Job>();
for (const [thing, want] of Object.entries(verdict)) {
  if (thing.startsWith("_") || !want) continue;
  const c = cands.find((x) => x.ko === thing);
  if (!c) { console.error(`후보에 없는 사물: ${thing}`); continue; }
  const others = c.names.filter((n) => n.toLowerCase() !== want.toLowerCase());

  /**
   * 🔴 **한국어 부분문자열만으로 잡으면 절반을 놓친다** (검수 적발 2026-09-02).
   * 「마법사 할머니」는 카드 한국어가 대개 「**할머니**랑 연잎 길을 만들자!」처럼 짧게 부른다.
   * `ko.includes("마법사 할머니")`를 요구했더니 그런 줄이 job으로 잡히지도 않아,
   * magic 테마 한 인물이 **여섯 이름**(Grandma·Granny·grandma·the grandma·magic grandma·
   * the wizard grandma)으로 남았다 — 편집장이 지적한 바로 그 증상이 그대로였다.
   *
   * 그래서 두 걸음으로 잡는다:
   *   ① 한국어로 그 사물이 확실히 나오는 줄 → **그 사물이 사는 테마**를 알아낸다
   *   ② 그 테마 안에서 **영어에 다른 이름이 보이는** 줄까지 넓힌다
   *
   * ⚠️ 테마로 울타리를 치는 이유: `Grandma`는 family 테마에도 있고 **그쪽은 진짜 할머니**다.
   *    영어만 보고 넓히면 남의 테마 인물을 마법사로 바꿔 버린다.
   *    울타리 안에서도 «이 자리가 그 사물인가»는 모델이 한 번 더 거른다.
   */
  const themes = new Set<string>();
  for (const [key, row] of Object.entries(data)) {
    if (row.ko?.includes(thing)) themes.add(key.split(".")[0]);
  }
  const skipPrefixes = EXCLUDE[thing] ?? [];
  for (const [key, row] of Object.entries(data)) {
    if (jobs.has(key) || !row.en) continue;
    if (skipPrefixes.some((p) => key.startsWith(p))) continue;   // 넣으면 안 되는 자리
    const byKo = !!row.ko?.includes(thing);
    const byTheme = themes.has(key.split(".")[0]);
    if (!byKo && !byTheme) continue;
    if (rx(want).test(row.en)) continue;                       // 이미 그 이름을 쓴다
    if (!others.some((o) => rx(o).test(row.en))) continue;      // 다른 이름도 안 쓴다 = 무관
    jobs.set(key, { key, ko: row.ko, en: row.en, kind: kindOf(key), thing, want, others });
  }
}
const list = [...jobs.values()];
console.log(`고칠 줄 ${list.length}개${DRY ? " [dry]" : ""}`);

const SYSTEM = `You are unifying the English names of things in a children's story-chat (ages 4-8).

For each line you get: the KOREAN source, the current ENGLISH, the THING in Korean, and the ONE
English name that was chosen for that thing. Rewrite the English so it calls that thing by the
chosen name — changing nothing else.

# WHEN TO LEAVE IT ALONE
🔴 The same Korean word can point at something else. 「마법사」in 「마법사 탑」is a *wizard's tower*,
   not the wizard grandma herself. If this line's Korean does NOT mean that thing, return
   {"skip": true} — do not force the name in.

# FIELD SHAPES — the line must still fit its frame
  label   — a NOUN PHRASE naming a thing.
  display — the card face a child reads. Very short. Keeps its leading emoji EXACTLY. Ends with !
  qFrag   — BASE-FORM verb phrase, NO SUBJECT. Dropped into \`Should we ___, or ___?\`
  value   — PAST-TENSE verb phrase, NO SUBJECT. Dropped into \`We ___!\`
            🔴 qFrag and value never end with . ! or ? — the frame supplies it.
  spoken  — one or two sentences Milli says out loud. Full sentences with subjects.

# KEEP
- Everything except the name. Same event, same sound words, same emoji, same length feel.
- Articles and number must still be right: "the rabbit", "two rabbits" — not "the rabbit s".
- \`{이름}\` / \`{주인공}\` placeholders exactly as they are.

Return ONLY this JSON, keyed by the number:
  {"1": {"fix": "..."}, "2": {"skip": true}}
No prose, no fence.`;

type Verdict2 = { fix?: string; skip?: boolean };
async function ask(batch: Job[]): Promise<Record<number, Verdict2>> {
  const user = batch.map((j, i) =>
    `${i + 1}. FIELD: ${j.kind}\n   THING (Korean): ${j.thing}  →  CHOSEN NAME: ${j.want}\n   KOREAN:  ${j.ko}\n   ENGLISH: ${j.en}`,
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
  const out: Record<number, Verdict2> = {};
  batch.forEach((_, i) => { const v = raw[String(i + 1)]; if (v && typeof v === "object") out[i] = v as Verdict2; });
  return out;
}

/** display의 앞머리 이모지 — 모델이 떨어뜨리면 되돌린다(카드 그림과 짝이다). */
const leadEmoji = (s: string): string => {
  const m = s.match(/^(\p{Extended_Pictographic}(️|‍\p{Extended_Pictographic})*\s*)/u);
  return m ? m[1] : "";
};

const fixes: Array<{ key: string; kind: string; thing: string; ko: string; before: string; after: string }> = [];
const skipped: Job[] = [];
const refused: Job[] = [];
const SIZE = 8;
for (let i = 0; i < list.length; i += SIZE) {
  const batch = list.slice(i, i + SIZE);
  try {
    const got = await ask(batch);
    batch.forEach((j, bi) => {
      const v = got[bi];
      if (!v || v.skip) { skipped.push(j); return; }
      let after = (v.fix ?? "").trim();
      if (!after || after === j.en) { skipped.push(j); return; }
      if (j.kind === "display") {
        const want = leadEmoji(j.en);
        if (want && !after.startsWith(want.trim())) after = want + after.replace(/^\p{Extended_Pictographic}+\s*/u, "");
      }
      /**
       * 🔴 **고른 이름이 실제로 들어갔는지 확인한다.** 안 들어갔으면 통일이 안 된 것이고,
       *    모델이 딴 말을 했다는 뜻이라 적용하지 않는다(사람이 볼 자리로 보낸다).
       */
      if (!rx(j.want).test(after)) { refused.push(j); return; }
      // 카드 파편은 종결부호로 끝나지 않는다 — 프레임이 붙인다(2026-09-01 18건 사고).
      if ((j.kind === "qFrag" || j.kind === "value") && /[.!?]$/.test(after)) after = after.replace(/[.!?]+$/, "");
      fixes.push({ key: j.key, kind: j.kind, thing: j.thing, ko: j.ko, before: j.en, after });
      if (!DRY) data[j.key] = { ...data[j.key], en: after, [lang]: after };
    });
  } catch (e) { console.error(`\n  배치 실패(${i}): ${(e as Error).message}`); }
  process.stdout.write(`\r  ${Math.min(i + SIZE, list.length)}/${list.length} · 고침 ${fixes.length} · 건너뜀 ${skipped.length} · 거절 ${refused.length}   `);
}
console.log("");
if (!DRY) writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");

const esc = (s: string) => s.replace(/\|/g, "·");
/**
 * 🔴 **`--dry`는 아무것도 안 남겨야 한다** (검수 적발 2026-09-02).
 * 보고서 쓰기가 `DRY` 밖에 있어서, 확인용 `--dry` 한 번이 **과거 실제 적용 이력**
 * (#1416이 통일한 24줄의 전/후 로그)을 「0줄 적용」으로 덮어썼다. git log에는 남아 있지만
 * 문서만 보는 사람에게는 그 이력이 사라진다 — 마른 실행이 젖어 있으면 안 된다.
 */
if (!DRY) writeFileSync(`docs/content/chat-glossary/${lang}-applied.md`, [
  `# 낱말 통일 반영 (${lang})`,
  ``,
  `편집장 판정(\`${lang}-glossary-verdict.json\`)대로 **${fixes.length}줄**을 한 이름으로 모았다.`,
  `건너뜀 ${skipped.length}줄(그 자리는 다른 것을 가리킨다) · 거절 ${refused.length}줄(고른 이름이 안 들어가 적용 안 함).`,
  ``,
  `| 사물 | 종류 | 한국어 | 전 | 후 |`,
  `|---|---|---|---|---|`,
  ...fixes.map((f) => `| ${f.thing} | ${f.kind} | ${esc(f.ko).slice(0, 40)} | ${esc(f.before)} | **${esc(f.after)}** |`),
  ``,
  ...(refused.length ? [`## 🔴 고른 이름이 안 들어가 적용하지 않은 것`, ``,
    `| 사물 | 원하는 이름 | 현재(유지) |`, `|---|---|---|`,
    ...refused.map((j) => `| ${j.thing} | ${j.want} | ${esc(j.en)} |`), ``] : []),
].join("\n"));
console.log(`고침 ${fixes.length} · 건너뜀 ${skipped.length} · 거절 ${refused.length} · 보고서: docs/content/chat-glossary/${lang}-applied.md`);
