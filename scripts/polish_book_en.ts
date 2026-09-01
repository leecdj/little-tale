/**
 * 영어 다듬기 — **원어민 문체로 다시 쓰되, 쌓아 둔 것은 안 잃는다.**
 *
 * 🔴 왜 「그냥 재번역」이 아닌가 (2026-09-01 파일럿 실측, nature-s0B):
 * 옛 영어를 안 보여주고 한국어에서 새로 쓰게 했더니 **진짜 고침 1 · 되돌림 6 · 내용 손실 1**이었다.
 * 되돌린 것이 전부 앞선 검수 여섯 라운드가 쌓아 둔 것이었다 —
 *   `Just then` 81줄 통일 → `Then`으로 흩어짐 · `both fists` 36건 → `a fist` · p7 줄 하나 소실.
 * 그런데 **그 여섯 건은 전부 우리 게이트가 이미 잡는 것들**이다. 그래서 버리지 않고 이렇게 짠다:
 *
 *   ① 이미 정해진 답(용어집)을 프롬프트에 박아 **애초에 안 흔들리게** 한다
 *   ② 줄 번호로 주고 번호로 받아 **줄 수가 구조적으로 유지**되게 한다
 *   ③ 돌아온 뒤 **정해진 답과 어긋난 줄은 옛것으로 되돌린다**(자동)
 *   ④ 번호가 안 돌아온 줄·토큰이 깨진 줄도 **옛것을 그대로 둔다**
 *
 * 즉 모델은 «고칠 기회»만 얻고, 흔들 권한은 못 얻는다.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { listProseFiles, proseKeyOf, BOOK_PROSE_DIR } from "./bookProseFiles.ts";

const KEY = process.env.OPENAI_API_KEY;
const PAGES = 10;
const DIR = `${BOOK_PROSE_DIR}/en`;

/** 두 권 이상이 같은 한국어 줄을 쓰면 그 영어는 **이미 합의된 답**이다 — 흔들면 일관성 게이트가 막는다. */
export function buildGlossary(): Map<string, string> {
  const byKo = new Map<string, Map<string, number>>();
  for (const f of listProseFiles(DIR, PAGES)) {
    const koP = `${BOOK_PROSE_DIR}/${f}`;
    if (!existsSync(koP)) continue;
    const ko = (JSON.parse(readFileSync(koP, "utf8")) as { pages: string[] }).pages;
    const en = (JSON.parse(readFileSync(`${DIR}/${f}`, "utf8")) as { pages: string[] }).pages;
    ko.forEach((p, i) => {
      const kl = p.split("\n"), el = (en[i] ?? "").split("\n");
      if (kl.length !== el.length) return;
      kl.forEach((k, j) => {
        const kk = k.trim(), ee = el[j].trim();
        if (!kk || !ee || kk.length < 6) return;
        if (!byKo.has(kk)) byKo.set(kk, new Map());
        const m = byKo.get(kk)!; m.set(ee, (m.get(ee) ?? 0) + 1);
      });
    });
  }
  const g = new Map<string, string>();
  for (const [ko, m] of byKo) {
    const tot = [...m.values()].reduce((a, b) => a + b, 0);
    if (tot < 2) continue;                       // 한 권에만 있는 줄은 자유롭게 다시 써도 된다
    g.set(ko, [...m].sort((a, b) => b[1] - a[1])[0][0]);
  }
  return g;
}


/**
 * 어휘가 나빠지는 줄은 안 받는다 — **단조 보장**: 이 공정은 어휘를 올리거나 유지만 한다.
 *
 * 🔴 왜 (파일럿 실측): 「perched on the end of a thin branch」가
 * 「perched **precariously** at the tip of a **slender** branch」가 됐다. 문장은 좋아졌지만
 * 네 살에게는 어려워졌다. 병행 세션이 챗에서 **3.5%p 하락**을 실측해 경고한 그 축이다.
 *
 * ⚠️ 여기 판정은 `check_en_word_level.ts`의 정식 계산과 **다르다**(예외 집합·표제어 규칙이 없다).
 * 게이트를 대신하지 않는다 — «이 줄이 전보다 어려워졌나»만 거칠게 본다. 최종 판정은 `npm run en-level`.
 */
const ELEM_WORDS: Set<string> = new Set(
  (JSON.parse(readFileSync("docs/content/en-level/moe-basic-vocab.json", "utf8")) as { elem: string[]; mid: string[] })
    .elem.concat((JSON.parse(readFileSync("docs/content/en-level/moe-basic-vocab.json", "utf8")) as { mid: string[] }).mid),
);
export function hardWords(line: string): number {
  let n = 0;
  for (const raw of line.toLowerCase().replace(/%[a-z_0-9]+%|\{[^}]*\}/gi, " ").match(/[a-z']+/g) ?? []) {
    const w = raw.replace(/['’]s$/, "");
    if (w.length < 3) continue;
    const forms = [w, w.replace(/(ed|ing|s|ly|er|est)$/, ""), w.replace(/(ed|ing)$/, "e")];
    if (!forms.some((f) => ELEM_WORDS.has(f))) n++;
  }
  return n;
}

const SYSTEM = `You are a native English picture-book writer polishing an existing translation
of a Korean picture book for ages 4-8. You are given, line by line, the Korean and the current English.

**Rewrite only the lines that read like a translation.** Return the rest UNCHANGED.
The events must match the Korean. The words need not.

WHAT A NATIVE EDITOR FOUND IN THIS CORPUS — do not leave these standing:
- literal idiom that means something else  ("saving the day" for 「오늘을 담았어요」 = held this day)
- literal image that is not an English image ("the back felt empty" for 「뒤가 허전해졌어요」)
- word too strong / too weak  ("cried" for 「훌쩍」 = a sniffle · "secret" for 「속마음」 = what's on the mind)
- adjective in an adverb's place  ("rode steady", "smiled proud and tall", "fast went close")
- invented compound  ("forest way", "bike hill")
- adult idiom a child would not say  ("safe and sound")
- Korean word order kept  ("started bravely in the grass" — the place comes first in English)
- vague possession  ("hugged the knees" — whose knees?)
- casual verb for a quiet moment  ("showed up" for 「나타났어요」)

🔴 THINGS YOU MUST NOT TOUCH — the book breaks, or a settled decision is undone:
- %ANY_TOKEN% — keep verbatim, in a spot where the sentence still works when a phrase replaces it.
- {주인공} — keep verbatim. NEVER use he/she/they/them/their for {주인공}; repeat {주인공} instead.
  (The hero has no gender — a child invented this character.)
- Any line listed under SETTLED below — return it EXACTLY as given.
- The number of lines. Return every line number you were given, exactly once.
- Names: Badugi, Dangdang, Mr. Kim — keep them.
- A refrain repeating across pages must stay word-for-word identical.

Return JSON: {"<line number>": "<English line>", ...} for EVERY line number given.`;

async function polishPage(ko: string, en: string, settled: string[]): Promise<Record<string, string>> {
  const kl = ko.split("\n"), el = en.split("\n");
  const body = [
    settled.length ? `SETTLED — return these lines exactly as they are:\n${settled.join("\n")}\n` : "",
    kl.map((k, i) => `${i + 1}.\n  KO ${k}\n  EN ${el[i] ?? ""}`).join("\n"),
  ].join("\n");
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: "gpt-4o", temperature: 0.3, response_format: { type: "json_object" },
      messages: [{ role: "system", content: SYSTEM }, { role: "user", content: body }],
    }),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 160)}`);
  const j = await r.json();
  try { return JSON.parse(j.choices?.[0]?.message?.content ?? "{}"); } catch { return {}; }
}

/** 돌아온 줄을 받을지 결정한다 — 하나라도 걸리면 **옛 줄을 그대로 둔다.** */
export function accept(oldLine: string, next: string | undefined, koLine: string, glossary: Map<string, string>): { line: string; why?: string } {
  if (typeof next !== "string" || !next.trim()) return { line: oldLine, why: "안 돌아옴" };
  /* 모델이 곡선 따옴표를 직선으로 바꿔 돌려준다(파일럿 실측) — 저작 게이트는 곡선을 쓴다.
     거부할 일이 아니라 되돌려 놓으면 되는 자리다. */
  const t = next.trim()
    .replace(/^"/, "\u201C").replace(/"$/, "\u201D")
    .replace(/(^|[\s(])'/g, "$1\u2018").replace(/'(?=[\s.,!?)]|$)/g, "\u2019");
  const tok = (s: string) => (s.match(/%[A-Z_0-9]+%/g) ?? []).sort().join(",");
  if (tok(t) !== tok(oldLine)) return { line: oldLine, why: "토큰이 바뀜" };
  if ((t.match(/\{주인공\}/g) ?? []).length === 0 && /\{주인공\}/.test(oldLine)) return { line: oldLine, why: "이름 사라짐" };
  if (/\b(he|she|him|his|her|they|them|their)\b/i.test(t) && !/\band\b/i.test(t) && /\{주인공\}/.test(t)) {
    return { line: oldLine, why: "주인공에 대명사" };
  }
  /* 🔴 따옴표가 사라졌다(파일럿 실측 2건) — 대사 줄이 서술로 바뀌면 그림책의 목소리가 사라진다. */
  const quoted = (x: string) => /^[“"']/.test(x.trim()) && /[”"']$/.test(x.trim());
  if (quoted(oldLine) !== quoted(t)) return { line: oldLine, why: "따옴표가 바뀜" };
  /* 🔴 원어민 편집자가 **이름을 붙여 지목한 표현**이 다시 들어왔다(`saved the day` 실측).
     프롬프트에 「쓰지 마라」고 적어도 모델은 쓴다 — 받는 쪽에서 막는다. */
  const BANNED = /\bsav(e|ed|ing) the day\b|\bsafe and sound\b|\bshowed up\b|\bwent first\b|\bforest way\b|\bbike hill\b|\bleaf snow\b(?!!)|\bthe handle\b|\bsmiled proud\b|\brode steady\b/i;
  if (BANNED.test(t) && !BANNED.test(oldLine)) return { line: oldLine, why: "지목된 표현이 다시 들어옴" };
  if (hardWords(t) > hardWords(oldLine)) return { line: oldLine, why: "낱말이 어려워짐" };
  /* 🔴 다듬기가 실제로 낸 것들(48권 실측) — 게이트가 잡았지만 **받는 자리에서 막는 게 싸다**.
     ① 「As {주인공} took a step forward,」 문장을 안 닫고 돌려줬다
     ② 「{주인공} held {주인공:의} breath.」 **한국어 조사 토큰을 새로 지어냈다**
     ③ 모호한 소유(the head)를 고치려다 「{주인공} tilted {주인공}'s head」 = 이름 두 번이 됐다 */
  if (/\{주인공:/.test(t)) return { line: oldLine, why: "조사 토큰을 지어냄" };
  if (/[.!?…”"'’]$/.test(oldLine) && !/[.!?…”"'’]$/.test(t)) return { line: oldLine, why: "문장을 안 닫음" };
  if (/\{주인공\}[^\n]*\{주인공\}['’]s/.test(t)) return { line: oldLine, why: "이름 두 번" };
  const settled = glossary.get(koLine.trim());
  if (settled && t !== settled) return { line: settled, why: "정해진 답으로 되돌림" };
  return { line: t };
}

if (import.meta.main) {
  if (!KEY) { console.error("OPENAI_API_KEY 없음"); process.exit(1); }
  const args = process.argv.slice(2);
  const only = args.filter((a) => !a.startsWith("--"));
  const dry = args.includes("--dry");
  const glossary = buildGlossary();
  console.log(`용어집 ${glossary.size}줄 (두 권 이상이 공유하는 한국어 줄의 «정해진 답»)\n`);
  const files = listProseFiles(DIR, PAGES).filter((f) => !only.length || only.some((t) => proseKeyOf(f, PAGES).startsWith(t)));
  let changed = 0, kept = 0;
  const why: Record<string, number> = {};
  for (const f of files) {
    const key = proseKeyOf(f, PAGES);
    const koPath = `${BOOK_PROSE_DIR}/${f}`;
    if (!existsSync(koPath)) continue;
    const ko = (JSON.parse(readFileSync(koPath, "utf8")) as { pages: string[] }).pages;
    const doc = JSON.parse(readFileSync(`${DIR}/${f}`, "utf8")) as { pages: string[]; sourceKo?: string[] };
    process.stdout.write(`── ${key}`);
    for (let p = 0; p < ko.length; p++) {
      const kl = ko[p].split("\n"), el = doc.pages[p].split("\n");
      const settled = kl.map((k, i) => (glossary.has(k.trim()) ? `${i + 1}. ${el[i]}` : "")).filter(Boolean);
      let got: Record<string, string> = {};
      try { got = await polishPage(ko[p], doc.pages[p], settled); }
      catch (e) { process.stdout.write(` ✗p${p + 1}`); continue; }
      const next = el.map((oldLine, i) => {
        const r = accept(oldLine, got[String(i + 1)], kl[i] ?? "", glossary);
        if (r.why) { why[r.why] = (why[r.why] ?? 0) + 1; }
        if (r.line !== oldLine) changed++; else kept++;
        return r.line;
      });
      doc.pages[p] = next.join("\n");
      process.stdout.write(next.some((l, i) => l !== el[i]) ? ` p${p + 1}` : " ·");
    }
    if (!dry) writeFileSync(`${DIR}/${f}`, JSON.stringify(doc, null, 1) + "\n");
    process.stdout.write("\n");
  }
  console.log(`\n고친 줄 ${changed} · 그대로 둔 줄 ${kept}`);
  for (const [k, v] of Object.entries(why)) console.log(`  거부/복구 「${k}」 ${v}`);
  if (dry) console.log("--dry — 파일은 안 썼다");
}
