/**
 * simplify_book_en.ts — 영어 책의 **어려운 낱말만** 다섯 살 낱말로 바꾼다.
 *
 * ## 왜 (2026-08-31)
 * 6테마 48권을 옮기고 재니 새 10쪽 판이 **82.0%**, 옛 15쪽 판이 그보다 높았다. 원인은 번역 규칙이
 * 「희귀 동사 대신 소리말과 반복」을 시키면서 동시에 「대명사 대신 이름 반복」을 시켜, 모델이
 * 문장을 다양하게 쓰려다 어휘가 올라간 것이다. 예외 등재로 덮으면 자가 헐거워진다(판례 #4) —
 * **문장을 고치는 것이 맞다.**
 *
 * ## 무엇을 하는가 — «그 낱말만»
 * 챗 세션의 실사고가 정본이다: **LLM에 쪽을 통째로 주면 문단을 다시 쓴다.** 그래서 이 도구는
 * 쪽을 주되 «바꿀 낱말 목록»을 함께 주고, **그 낱말이 든 줄만** 고치라고 한다. 그리고 결과를
 * 세 가지로 검사해 하나라도 어긋나면 원본을 남긴다:
 *   ① 줄 수 동일  ② 토큰(`%…_ACT%`·`{주인공}`) 집합 동일  ③ 목록 밖 낱말이 줄어들었나
 * ③이 «좋아졌나»를 직접 재므로, 모델이 다른 어려운 낱말로 바꿔치기하면 그 쪽은 버린다.
 *
 * ## 순서
 * 챗 세션이 실측으로 준 순서에서 **⑤ 어휘**에 해당한다(①옮김 → ②사건 → ③대목 → ④목소리 →
 * ⑤어휘 → ⑥모양). 그래서 이 도구는 **뜻이 이미 맞은 뒤에만** 돌린다.
 *
 * 사용:
 *   node scripts/simplify_book_en.ts en                 # 전 테마
 *   node scripts/simplify_book_en.ts en growth magic    # 테마 지정
 *   node scripts/simplify_book_en.ts en --only growth-s0A --pages 10
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";

const DIR = "docs/content/book-prose-candidates";
const VOCAB = "docs/content/en-level/moe-basic-vocab.json";
const ACT_TOKENS = ["%PLAY_ACT%", "%APPROACH_ACT%", "%OBSTACLE_ACT%", "%MID_ACT%", "%CELEBRATE_ACT%", "%SOL1_ACT%", "%HELPER%"];

const argv = process.argv.slice(2);
/**
 * 🔴 플래그의 **값**을 테마로 세면 안 된다 — 첫 판이 `--pages 10`의 `10`을 테마로 읽어
 *    «10-» 으로 시작하는 파일을 찾다가 **0권을 돌고 성공처럼 끝났다**(무음 실패).
 *    그래서 플래그 바로 뒤 인자는 위치 인자에서 뺀다.
 */
const FLAGS_WITH_VALUE = new Set(["--only", "--pages"]);
const positional = argv.filter((a, i) => !a.startsWith("--") && !(i > 0 && FLAGS_WITH_VALUE.has(argv[i - 1])));
const lang = positional[0] ?? "en";
const themes = positional.slice(1);
const onlyIdx = argv.indexOf("--only");
const only = onlyIdx >= 0 ? argv[onlyIdx + 1] : undefined;
const pagesIdx = argv.indexOf("--pages");
const PAGES = pagesIdx >= 0 ? Number(argv[pagesIdx + 1]) : 10;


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

const vocab = JSON.parse(readFileSync(VOCAB, "utf8")) as { elem: string[]; mid: string[] };
const ELEM = new Set(vocab.elem);

/**
 * 목록 안인가 — 게이트(`check_en_word_level.ts`)의 lemma 규칙을 **줄인 형태**로 다시 쓴다.
 * 🔴 여기서 «넉넉하게» 판정하면 안 된다. 이 자는 «고칠 낱말을 고르는» 자이지 «통과시키는» 자가
 *    아니므로, 애매하면 고칠 대상에 넣는 쪽이 안전하다. 최종 판정은 언제나 게이트가 한다.
 */
function inList(raw: string): boolean {
  let w = raw.toLowerCase().replace(/[’']s$/, "").replace(/n['’]t$/, "");
  if (ELEM.has(w)) return true;
  for (const [suf, cut, add] of [["ies", 3, "y"], ["ied", 3, "y"], ["ily", 3, "y"], ["ing", 3, ""], ["ed", 2, ""], ["es", 2, ""], ["s", 1, ""], ["er", 2, ""], ["est", 3, ""], ["ly", 2, ""]] as Array<[string, number, string]>) {
    if (w.endsWith(suf) && w.length - cut >= 2) {
      for (const c of [w.slice(0, -cut) + add, w.slice(0, -cut), w.slice(0, -cut) + "e"]) if (ELEM.has(c)) return true;
    }
  }
  // 자음 겹침(hopped → hop)
  for (const suf of ["ing", "ed"]) {
    if (w.endsWith(suf) && w.length > suf.length + 2 && w[w.length - suf.length - 1] === w[w.length - suf.length - 2]) {
      if (ELEM.has(w.slice(0, -(suf.length + 1)))) return true;
    }
  }
  return false;
}

/** 그 쪽에서 목록 밖인 낱말들. 토큰·이름 자리는 세지 않는다. */
function hardWords(page: string): string[] {
  const stripped = page.replace(/%[A-Z0-9_]+%/g, " ").replace(/\{[^}]*\}/g, " ");
  const out = new Set<string>();
  for (const m of stripped.matchAll(/[A-Za-z][A-Za-z’']*/g)) {
    const w = m[0];
    if (w.length < 3) continue;
    if (/^[A-Z]/.test(w) && !/^(The|They|Then|There|That|This|When|With|What|Where|Who|And|But|Now|Just|Every|Each|Into|Onto|Over|Under|Only|Even|Still|Soon|Look|Come|Went|Down|Back|Away|Together|Something|Nothing|Everyone|Everything)$/.test(w)) continue; // 고유명 추정
    if (!inList(w)) out.add(w.toLowerCase());
  }
  return [...out];
}

const tokensOf = (s: string) => [...ACT_TOKENS.filter((t) => s.includes(t)), ...(/\{주인공[^}]*\}/.test(s) ? ["{주인공}"] : []), ...(/\{이름[^}]*\}/.test(s) ? ["{이름}"] : [])].sort().join(" ");

const SYSTEM = `You are simplifying the vocabulary of one page of an English picture book for ages 4-8.

🔴 CHANGE ONLY THE LISTED WORDS. Everything else stays byte-identical.
- You are given a page and a list of words that are too hard for a five-year-old.
- Replace each listed word with a word a five-year-old already says at home.
- If a word cannot be simplified without losing the picture (a thing that is drawn), leave it.
- Keep the SAME NUMBER OF LINES. One line in, one line out. Never split or merge lines.
- Keep every %..._ACT% placeholder and every {주인공} exactly as written, in the same line.
- Keep the meaning, the sound words, the punctuation style, and the repetition.
- Do not add a moral, a summary, or an explanation.

🔴 THESE TWO MISTAKES RUIN THE PAGE — the first pass made both:
1. NEVER DELETE A VERB. "The wheels went squeak" must not become "The wheels squeak"; "a cart was in
   the way" must not become "a cart in the way". Every line stays a full sentence with the same tense.
2. "them"/"they" that means TWO PEOPLE ALREADY NAMED ("the two of them", "{주인공} and Mom … they")
   is CORRECT English — LEAVE IT. Never write "the two of {주인공}". The name-repeat rule applies only
   where a pronoun would stand for {주인공} ALONE.

🔴 IF NO SIMPLER WORD MEANS THE SAME THING, LEAVE THE WORD. A wrong-meaning swap is worse than a hard
   word: "empty cart" is not a "blank cart"; a "thick book" is not always a "big book".

Return ONLY the page text. No notes, no numbering.`;

async function simplify(page: string, words: string[]): Promise<string> {
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: "gpt-4o",
      temperature: 0.2,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: `Words that are too hard: ${words.join(", ")}\n\n--- PAGE ---\n${page}` },
      ],
    }),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 160)}`);
  const j = await r.json();
  return String(j.choices?.[0]?.message?.content ?? "")
    .split("\n").map((l) => l.trim()).filter((l) => l.length > 0)
    .filter((l) => !/^-{2,}\s*PAGE\s*-{2,}$/i.test(l))
    .join("\n").trim();
}

const files = readdirSync(`${DIR}/${lang}`)
  .filter((f) => f.endsWith(`-${PAGES}p.json`))
  .filter((f) => themes.length === 0 || themes.some((t) => f.startsWith(`${t}-`)))
  .filter((f) => !only || f.startsWith(`${only}-`))
  .sort();

if (!files.length) { console.error(`❌ 대상 0권 — lang=${lang} themes=[${themes}] only=${only ?? "-"} pages=${PAGES}. 인자를 확인하라(0권을 돌고 성공처럼 끝나는 것을 막는다).`); process.exit(1); }

let totalBefore = 0, totalAfter = 0, kept = 0, rejected = 0;
for (const f of files) {
  const path = `${DIR}/${lang}/${f}`;
  const d = JSON.parse(readFileSync(path, "utf8")) as { pages: string[] };
  const out: string[] = [];
  const notes: string[] = [];
  for (let i = 0; i < d.pages.length; i++) {
    const page = d.pages[i];
    const hard = hardWords(page);
    totalBefore += hard.length;
    if (!hard.length) { out.push(page); continue; }
    let next = page;
    try {
      const cand = await simplify(page, hard);
      const sameLines = cand.split("\n").length === page.split("\n").length;
      const sameTokens = tokensOf(cand) === tokensOf(page);
      const better = hardWords(cand).length < hard.length;
      /**
       * 🔴 문법 가드 — 1차 파일럿이 어려운 낱말을 지우려고 **동사를 지웠다**(「a cart in the way」)
       *    그리고 대명사 규칙을 오해해 「the two of {주인공}」을 만들었다. 낱말 수가 크게 줄면
       *    문장이 잘린 것이고, 그 두 패턴은 그 자리에서 비문이다.
       */
      const cl = cand.split("\n"), pl = page.split("\n");
      const chopped = sameLines && cl.some((l, k) => l.split(/\s+/).length < pl[k].split(/\s+/).length * 0.7);
      const badPron = /of \{주인공\}|\{주인공\} and \{주인공\}/.test(cand);
      if (sameLines && sameTokens && better && !chopped && !badPron) next = cand;
      else { rejected++; notes.push(`p${i + 1} 버림(${!sameLines ? "줄수" : !sameTokens ? "토큰" : chopped ? "문장 잘림" : badPron ? "대명사 오용" : "안 좋아짐"})`); }
      if (next !== page) kept++;
    } catch (e) { notes.push(`p${i + 1} 오류 ${String(e).slice(0, 60)}`); }
    totalAfter += hardWords(next).length;
    out.push(next);
  }
  writeFileSync(path, JSON.stringify({ ...d, pages: out }, null, 1).replace(/\n\s\s"pages"/, '\n "pages"') + "\n");
  console.log(`  ${f} — 어려운 낱말 ${d.pages.reduce((a, p) => a + hardWords(p).length, 0)}종`);
  if (notes.length) console.log(`     ${notes.join(" · ")}`);
}
console.log(`\n쪽 ${kept}개 고침 · ${rejected}개 버림(계약 위반 또는 안 좋아짐)`);
console.log(`어려운 낱말(쪽별 합) ${totalBefore} → ${totalAfter}`);
