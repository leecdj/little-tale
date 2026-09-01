/**
 * translate_book_prose.ts — 결정론 한국어 책을 **그 나라 그림책 문체로** 옮긴다.
 *
 * ## 왜 번역인가 (편집장 확정 2026-08-22)
 * 챗은 전부 한국어로 진행하고, 책만 아이가 고른 언어로 나간다. 책 본문은 이미 **결정론**이므로
 * (LLM 0콜, `companionBookProse.ts`) 새로 저작할 이유가 없다 — **그 한국어 책을 옮기면 된다.**
 * 옮긴 결과도 결정론 테이블이 되므로 라이브에서 LLM은 여전히 0콜이다.
 *
 * ## 토큰이 전부다
 * 산문에는 아이 선택이 꽂히는 자리(`%PLAY_ACT%` 등)와 이름 자리가 박혀 있다. 하나라도 잃으면
 * **그 언어 책에서만 아이의 선택이 사라진다.** 그래서 번역은 «문장을 옮기는 일»이 아니라
 * «토큰을 지킨 채 문장을 옮기는 일»이다. 규칙 셋:
 *   ① `{주인공:이는}`·`{주인공:이가}` 같은 **조사 토큰은 전부 `{주인공}` 하나로 접는다.**
 *      영어엔 조사가 없고, `subNameTokens`가 `{주인공}`을 조사 없이 이름으로 바꾼다(코드 변경 0).
 *   ② `%HELPER_가%`·`%HELPER_와%` → `%HELPER%` (같은 이유. 치환부가 이 토큰을 알아야 한다)
 *   ③ 나머지 `%…_ACT%` 는 **그대로** 둔다. 꽂히는 조각의 영어판은 팔레트 쪽에서 따로 옮긴다.
 * 줄바꿈은 호흡의 단위라 **줄 수를 유지**한다.
 *
 * ## 문체
 * 직역하면 «번역된 한국 동화»가 되지 그 나라 그림책이 안 된다. 영어 그림책의 관습을 규칙으로 준다 —
 * 짧은 절, 소리 내어 읽는 리듬, 의성어는 영어 관습(bang·splash), 4~8세 어휘.
 *
 * 사용:
 *   node scripts/translate_book_prose.ts <lang> <테마…>          # 예: en family
 *   node scripts/translate_book_prose.ts en family --only s2B     # 한 권만
 *   node scripts/translate_book_prose.ts en family --pages 10     # 저작 중인 장수를 명시(컷오버 전 10쪽)
 *   OPENAI_API_KEY 필요(.env 자동 로드). 산출 = docs/content/book-prose-candidates/<lang>/
 *
 * ## 원문 스냅샷 (2026-08-31 · 챗 영어화 세션의 실사고에서 가져옴)
 * 출력에 쪽별 `sourceKo`(번역 당시 한국어)를 함께 저장한다. 한국어가 뒤에 바뀌면 옛 영어가 새 한국어에
 * **조용히 재부착**된다 — orphan보다 나쁜 «확신에 찬 오역». 생성기(gen_book_prose --lang en)가
 * 현행 한국어와 대조해 다르면 그 쪽을 버리고 stale로 보고한다. 조용히 버리지 않는 것이 요점이다.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { BOOK_PAGE_COUNT, BOOK_PROSE_DIR, listProseFiles } from "./bookProseFiles.ts";

const DIR = BOOK_PROSE_DIR;

/** 옮긴 뒤에도 살아 있어야 하는 것 — 이 목록이 곧 계약이다. */
const ACT_TOKENS = ["%PLAY_ACT%", "%APPROACH_ACT%", "%OBSTACLE_ACT%", "%MID_ACT%", "%CELEBRATE_ACT%", "%SOL1_ACT%"];

/** 언어별 그림책 문체 규칙. 직역을 막는 유일한 장치라 구체적으로 적는다. */
const STYLE: Record<string, string> = {
  en: `Write AMERICAN English the way a read-aloud picture book for ages 4-8 sounds.
Your reader is five. A grown-up reads it out loud and the child follows along.

🔴 WORD LEVEL — this is the rule that gets broken most, so check every line against it.
- Use words a five-year-old already says at home. If a word would make a parent stop and explain it,
  it is the wrong word — pick the plain one.
- The register to hit is Frog and Toad, Pete the Cat, Llama Llama, Knuffle Bunny. NOT a chapter book,
  NOT a translated folktale, NOT an adult describing a scene.
- 🚫 Never write these or anything like them:
    glided, teetered, wafted, frantically, thankfully, obstacle, exchanged (a look), clenched,
    glanced, crouched, squirmed, lingered, steadied, straightened, companion, peacefully, continued.
  Plain versions instead: slid, wobbled, floated over, in a hurry, phew, the tricky part, looked at
  each other, squeezed, looked, got down low, wiggled, stayed, held it still, stood up, friend,
  quietly, kept going.
- One fancy verb is worse than two plain words. "slid down the hall" beats "glided down the hall".
- 🚫 No grown-up idioms: "we'll be found out", "took a tumble", "made his way", "just then" is fine
  but "meanwhile" is not.
- 🚫 No sentence fragments that a grown-up writes for effect ("Back from the closet with a box.").
  A five-year-old needs a subject and a verb.

RHYTHM
- Most lines are 4 to 9 words. One picture per line. The child breathes at every line break.
- Contractions are natural and welcome (it's, don't, let's, we'll).
- Repeating a word or a line on purpose is a FEATURE of this age band, not a flaw.
- Sound words use English spelling and stand alone: Whoosh! Thump! Splash! Pop! Crash!
  Never romanised Korean.

🔴 THE HERO HAS NO GENDER AND GETS NO PRONOUN — the child invented this character; we do not know
if it is a girl, a boy, or a bear. And to a five-year-old, "they" means several people.
- NEVER write he/she/him/his/her/they/them/their for {주인공}. Repeat {주인공} instead — picture books
  do this all the time ("Pete ran. Pete jumped."). Possessive is {주인공}'s.
- When {주인공} acts together with someone, NAME BOTH ("{주인공} and Mom tiptoed") or say "the two of them".
  A bare "They…" line is forbidden even for two people — the listener cannot see who "they" is.
- Named grown-ups keep their natural pronoun (Mom … her). Animals are "it". This rule is about {주인공}.
- Measured 2026-08-23: the live English books said "he/him/his" 9 times and "she/her" 0 times.

🔴 EVERY LINE NEEDS A SUBJECT. A grown-up writes "Made it across and got the tool." for effect;
a five-year-old needs "They made it across and got the long tool."

SOUND WORDS carry the vividness English can't get from rare verbs. Pick the one a child would
shout, and let it stand alone on its line: Tiptoe! Whoosh! Thump! Plop! Crunch! Wobble!
A flat one ("Step!") wastes the line — that line is the fun.

DIALOGUE
- Keep quotation marks. Keep it short and spoken, the way a child actually talks.
- A child says "I can't reach!" — not "I am unable to reach it."

🚫 Do NOT add a moral, a summary line, or an explanation that the Korean does not have.

⚠️ The Korean original is vivid because Korean has ideophones (살금살금, 뽀송뽀송). English gets
that vividness from SOUND WORDS and REPETITION, not from rarer verbs. When you feel the urge to
reach for an unusual verb, reach for a sound or a repeat instead.`,
  ja: `日本語の絵本（4〜8歳向け）として自然に。直訳しない。一行に一つの絵。擬音は日本語の慣習に従う。`,
  zh: `写成中文图画书（4-8岁）的自然语言，不要直译。一行一个画面。拟声词用中文习惯。`,
};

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

/** 원문의 토큰 지문 — 조사 토큰은 접어서 센다(영어엔 조사가 없으므로 같은 것으로 본다). */
function tokenPrint(page: string): string {
  const acts = ACT_TOKENS.filter((t) => page.includes(t)).sort();
  const hero = /\{주인공[^}]*\}/.test(page) ? ["{주인공}"] : [];
  const child = /\{이름[^}]*\}/.test(page) ? ["{이름}"] : [];
  const helper = /%HELPER[^%]*%/.test(page) ? ["%HELPER%"] : [];
  return [...acts, ...hero, ...child, ...helper].join(" ");
}

/**
 * 토큰 계약은 **대칭이 아니다.**
 * · 아이 선택 슬롯(%…_ACT%)과 조력자는 **정확히 같아야** 한다 — 하나라도 잃으면 아이 선택이 증발한다.
 * · 이름 토큰은 **잃으면 안 되지만 늘어도 된다.** 한국어는 주어를 흘리고 영어는 못 흘리기 때문이다:
 *   「손에서 풍선이 날아가 버렸어요」 → 「one slipped from {주인공}'s hand」가 **맞는 영어**다.
 *   대칭으로 재던 첫 판은 이런 정상 문장 둘을 불일치로 잡았다(2026-08-22 실측).
 */
function tokenMismatch(ko: string, en: string): string | null {
  const req = (p: string) => [...ACT_TOKENS.filter((t) => p.includes(t)).sort(),
    ...(/%HELPER[^%]*%/.test(p) ? ["%HELPER%"] : [])].join(" ");
  if (req(ko) !== req(en)) return `선택 슬롯 [${req(ko)}] ↔ [${req(en)}]`;
  const hasName = (p: string, re: RegExp) => re.test(p);
  if (hasName(ko, /\{주인공[^}]*\}/) && !hasName(en, /\{주인공[^}]*\}/)) return "주인공 이름 자리 소실";
  if (hasName(ko, /\{이름[^}]*\}/) && !hasName(en, /\{이름[^}]*\}/)) return "아이 이름 자리 소실";
  return null;
}

const [lang, ...rest] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const onlyIdx = process.argv.indexOf("--only");
const only = onlyIdx > 0 ? process.argv[onlyIdx + 1] : undefined;
const pagesIdx = process.argv.indexOf("--pages");
/** 저작 중인 장수. 미지정 = 라이브 계약. 컷오버 전 10쪽 저작은 반드시 `--pages 10`으로 명시한다. */
const PAGES = pagesIdx > 0 ? Number(process.argv[pagesIdx + 1]) : BOOK_PAGE_COUNT;
if (!Number.isInteger(PAGES) || PAGES < 1) { console.error("--pages 는 양의 정수"); process.exit(1); }
if (PAGES !== BOOK_PAGE_COUNT) console.log(`ℹ 저작 장수 ${PAGES}쪽 (라이브 계약 ${BOOK_PAGE_COUNT}쪽 — 전환 중)`);
if (!lang || !STYLE[lang]) {
  console.error(`사용: node scripts/translate_book_prose.ts <${Object.keys(STYLE).join("|")}> <테마…> [--only s2B]`);
  process.exit(1);
}
const KEY = loadKey("OPENAI_API_KEY");
if (!KEY) { console.error("OPENAI_API_KEY 없음"); process.exit(1); }

/**
 * 산문에는 캐릭터 이름이 **토큰이 아니라 글자로** 박혀 있다(가족 s0A: 「댕댕이가 꼬리를 흔들었어요」).
 * 번역기는 그 이름의 언어판을 모르므로 한글로 남긴다 — 실측에서 네 쪽에 남았다.
 * 팔레트와 언어판을 짝지어 **결정론 치환**한다. 이래야 본문과 캐스트가 같은 이름을 쓴다.
 */
async function buildNameMap(lang: string): Promise<Array<[string, string]>> {
  const i18nPath = `docs/content/palette-i18n/${lang}.json`;
  if (!existsSync(i18nPath)) return [];
  const i18n = JSON.parse(readFileSync(i18nPath, "utf8")) as Record<string, { label?: string; helpeeName?: string }>;
  const { PALETTES_V2 } = await import("../supabase/functions/_shared/prompts/companionPalette.ts");
  const pairs: Array<[string, string]> = [];
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (!node || typeof node !== "object") return;
    const o = node as Record<string, unknown>;
    const id = typeof o.id === "string" ? o.id : undefined;
    if (id && i18n[id]) {
      const helpee = o.helpee as { name?: string } | undefined;
      if (helpee?.name && i18n[id].helpeeName) pairs.push([helpee.name, i18n[id].helpeeName!]);
      if (typeof o.label === "string" && i18n[id].label) pairs.push([o.label, i18n[id].label!]);
    }
    for (const v of Object.values(o)) walk(v);
  };
  walk(PALETTES_V2);
  /* 🔴 반려동물 이름은 팔레트의 label/helpeeName 어디에도 없다 — 산문에만 산다.
     그래서 자동 수집이 못 잡고, 첫 판은 둘 다 「the puppy」로 눌러 **인물을 지웠다**
     (편집장 원어민 검수 2026-09-01: 「7쪽 이후에는 바둑이라는 고유 캐릭터가 사라진다」).
     한 곳에 적어 두고 `check_en_consistency.ts`의 `NAME_MAP`이 결과를 상시 검사한다. */
  if (lang === "en") pairs.push(["바둑이", "Badugi"], ["댕댕이", "Dangdang"]);
  // 긴 이름부터 — 「호랑이 인형」이 「인형」보다 먼저 걸려야 한다.
  return [...new Map(pairs).entries()].sort((a, b) => b[0].length - a[0].length);
}
const NAME_MAP = await buildNameMap(lang);
const subNames = (t: string): string => NAME_MAP.reduce((acc, [ko, en]) => acc.split(ko).join(en), t);

/**
 * 모델이 **캐릭터 이름을 자리표시자로 착각해** 중괄호를 씌우는 일이 있다(실측: `{댕댕이}` → `{Dangdang}`).
 * 그대로 두면 저작 게이트가 «토큰 누수»로 잡고, 실제로 책에 `{Dangdang}`이 그대로 인쇄된다.
 * 허용 토큰이 아닌 중괄호는 벗긴다 — 안에 든 말은 이름이므로 지우면 안 된다.
 */
const KNOWN_BRACE = /^\{(주인공|이름)(:[^}]*)?\}$/;
const stripStrayBraces = (t: string): string =>
  t.replace(/\{[^{}]{1,40}\}/g, (m) => (KNOWN_BRACE.test(m) ? m : m.slice(1, -1)));
/** 안전망 치환이 줄머리에 소문자(the puppy)를 남길 수 있다 — 줄의 첫 글자만 대문자로. 토큰·따옴표로 시작하면 그대로. */
const capLines = (t: string): string =>
  t.split("\n").map((l) => l.replace(/^([a-z])/, (c) => c.toUpperCase())).join("\n");

const files = listProseFiles(DIR, PAGES)
  .filter((f) => rest.length === 0 || rest.some((t) => f.startsWith(`${t}-`)))
  .filter((f) => !only || f.includes(`-${only}-`))
  .sort();

const outDir = `${DIR}/${lang}`;
mkdirSync(outDir, { recursive: true });

const NAME_RULES = NAME_MAP.length
  ? `\n🔴 NAMES — write these EXACTLY (they are how the rest of the book refers to them):\n${NAME_MAP.map(([ko, en]) => `- ${ko} → ${en}`).join("\n")}\n- A Korean pet name IS a proper name. 바둑이 → Badugi. 댕댕이 → Dangdang. Romanise it and keep it.\n  (An earlier pass flattened them to "the puppy" and the character DISAPPEARED from page 7 on —\n  the helper dog and the neighbour's dog became one animal. Editor's native review, 2026-09-01.)\n`
  : "";

const SYSTEM = `You translate a deterministic Korean picture book into ${lang}.

${STYLE[lang]}
${NAME_RULES}
🔴 THIS IS NOT A WORD-FOR-WORD TASK
Read the WHOLE book first and understand **what happens**. Then write what an English picture-book
writer would actually put on the page at that moment.
**The events must match. The words need not.**

WHAT WENT WRONG LAST TIME — a native picture-book editor read six of these books and found
8–10 of these per book. Do not repeat them:
- 「뒤가 허전해졌어요」 became "the back felt empty" — in English that is a physical description of
  someone's back. The Korean means a feeling that something behind is suddenly gone.
- 「오늘을 담았어요」 became "saving the day" — an English idiom meaning «rescued everyone from
  disaster». The Korean means «held this day, like a photograph».
- 「훌쩍」 became "cried" — far too strong. It is a sniffle.
- 「속마음」 became "secret" — in English that makes it deliberately hidden. It is what is on the mind.
- 「나타났어요」 became "showed up" — casual, as if by accident. Say came into view / appeared.
- 「앞장서서」 became "went first" — that is turn order. It means led the way.
- 「무사하다!」 became "Safe and sound!" — an adult idiom. A child says "Everyone's okay!"
- 「자전거 동산」 became "bike hill" — invented compound. Name it like a place: Bike Hill.
- 「손잡이」 on a bicycle became "the handle". It is the handlebars.
- 「뿌듯하게 웃었어요」 became "smiled proud and tall" — proud is not an adverb here.
- 「~하고 씩씩하게 시작했어요」 + a place became "started bravely in the grass" — the place has to
  come first in English, or the reader asks «started what, inside the grass?»
Korean sentence order and Korean discourse markers are not words. They are tone and focus.
Render the TONE in English and let the word order be English.

🔴 PLACEHOLDERS — the book breaks without them:
- Keep every %..._ACT% placeholder EXACTLY as written, in a position where the sentence still works
  once an action phrase is substituted there. Never translate or rename them.
- Korean name placeholders like {주인공:이는} carry a Korean particle. Write them as {주인공} —
  the bare form — because the target language has no particles. Same for {이름}.
- %HELPER_가% and %HELPER_와% become %HELPER%.
- Keep the SAME NUMBER OF LINES. One Korean line becomes one target line. No blank lines between them.
- Do NOT open this page with the same word the previous page opened with. Korean hides such repeats
  behind different particles (구름은…/구름이…); the target language shows them and the page reads twice.
Return ONLY the translated page text. No notes, no numbering, no quotes around the whole thing.`;

async function translatePage(page: string, ctx: string): Promise<string> {
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: "gpt-4o",
      temperature: 0.4,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: `${ctx}\n\n--- PAGE ---\n${page}` },
      ],
    }),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  return tidy(String(j.choices?.[0]?.message?.content ?? ""));
}

/**
 * 모델이 남기는 습관을 걷는다. 실측(2026-08-22 첫 판): 줄 끝 공백 두 칸(마크다운 줄바꿈 습관)이
 * 전 줄에 붙었고, 따옴표가 곡선·직선으로 섞여 나왔다. 저작 게이트는 곡선을 쓰므로 통일한다.
 */
function tidy(text: string): string {
  return text
    .split("\n")
    .map((l) => l.replace(/[ \t]+$/g, "").trim())
    .filter((l) => l.length > 0)   // 모델이 줄 사이에 빈 줄을 넣는다 — 줄 수가 배가 된다(5→9 실측)
    /**
     * 🔴 사용자 메시지의 구분자를 **첫 줄로 되받아 적는다**(2026-08-31 실측, 가족·모험 20쪽).
     * 권 전체를 문맥으로 주면서 프롬프트가 길어지자 생긴 습관이다 — 그 한 줄 때문에 모든 쪽이
     * «줄 수 +1»이 됐고, 재질의를 해도 같은 자리에서 또 붙였다. 게이트가 아니라 여기서 걷는다.
     */
    .filter((l) => !/^-{2,}\s*PAGE\s*-{2,}$/i.test(l) && !/^\[?p\d+\]?$/i.test(l))
    .join("\n")
    .replace(/"([^"]*)"/g, "\u201c$1\u201d")   // 직선 → 곡선(한국어 저작과 같은 표기)
    /**
     * 🔴 **아포스트로피를 먼저 처리한다** (2026-08-23, 실측 26건).
     * 종전엔 홑따옴표를 통째로 `'…'` 쌍으로 봤다. 그런데 영어 그림책 본문에서 홑따옴표는
     * 거의 전부 **축약·소유격**이고 짝이 없다. `It's Dangdang's birthday` 한 줄에 둘이 있으면
     * 정규식이 `'s Dangdang'`을 인용 한 쌍으로 잡아 **앞쪽을 여는 따옴표로** 바꿨다
     * → `It‘s Dangdang’s`. 라이브 영어 책 120쪽에 26건 박혀 있었다.
     * 글자 사이의 홑따옴표는 무조건 U+2019(’)다. 그걸 먼저 확정하고,
     * 남은 짝만 인용부호로 본다.
     */
    .replace(/(\w)'(\w)/g, "$1\u2019$2")     // 축약·소유격 — don't · Dangdang's
    .replace(/(\w)'(?=\s|$)/g, "$1\u2019")   // 복수 소유격 — the kids'
    .replace(/'([^']*)'/g, "\u2018$1\u2019")
    .trim();
}

for (const f of files) {
  const src = JSON.parse(readFileSync(`${DIR}/${f}`, "utf8")) as { pages: string[]; label?: string };
  const outPath = `${outDir}/${f}`;
  const pages: string[] = [];
  const issues: string[] = [];
  console.log(`\n── ${f}`);
  // 🔴 권 전체를 문맥으로 준다(2026-08-31 편집장 지적). 앞 쪽만 주면 「소리 나면 들키는데!」의 주어를 몰라
  //    「we'll be found out」처럼 옮긴다 — 들키는 상대(댕댕이)는 3쪽 뒤에 있다. 옮길 쪽은 하나지만 읽는 건 권 전체다.
  const brief = `WHOLE BOOK (Korean, ${src.pages.length} pages) — read it all before translating any page:\n` +
    src.pages.map((p, i) => `[p${i + 1}]\n${p}`).join("\n\n");
  for (let i = 0; i < src.pages.length; i++) {
    const ko = src.pages[i];
    const ctx = `${brief}\n\nYou are translating page ${i + 1} of ${PAGES}.${i > 0 ? `\nYour translation of the page before:\n${pages[i - 1]}` : ""}`;
    let en = capLines(stripStrayBraces(subNames(await translatePage(ko, ctx))));
    /**
     * 줄 수 패리티 — 한 줄 = 한 그림이라 **줄 수가 계약**이다.
     * 2026-08-31: 주인공 대명사를 금지하자(이름 반복) 모델이 문장을 쪼개 6줄이 7줄이 됐다(가족·모험 20쪽).
     * 토큰과 같은 방식으로 한 번 되묻는다 — 그래도 안 맞으면 남겨서 사람이 본다.
     */
    const koLines = ko.split("\n").length;
    if (en.split("\n").length !== koLines) {
      en = capLines(stripStrayBraces(subNames(await translatePage(ko,
        `${ctx}\n\nYour previous attempt had ${en.split("\n").length} lines, but this page must have EXACTLY ${koLines} lines — one Korean line becomes exactly one English line. Do not split a line into two, and do not merge two lines into one. Repeating {주인공} instead of a pronoun must happen INSIDE the existing line.`))));
    }
    // 토큰 패리티 — 한 번 고쳐 달라고 다시 묻고, 그래도 안 맞으면 남겨서 사람이 본다.
    if (tokenMismatch(ko, en)) {
      en = capLines(stripStrayBraces(subNames(await translatePage(ko, `${ctx}\n\nYour previous attempt lost or changed a placeholder. Required placeholders: ${tokenPrint(ko) || "(none)"}`))));
    }
    const mismatch = tokenMismatch(ko, en);
    if (mismatch) issues.push(`p${i + 1} 토큰 불일치 — ${mismatch}`);
    if (en.split("\n").length !== ko.split("\n").length) issues.push(`p${i + 1} 줄 수 ${ko.split("\n").length}→${en.split("\n").length}`);
    pages.push(en);
    process.stdout.write(`  ✓ p${i + 1}`);
  }
  console.log("");
  writeFileSync(outPath, JSON.stringify({ ...src, language: lang, pages, sourceKo: src.pages }, null, 1).replace(/\n\s\s"pages"/, '\n "pages"') + "\n");
  console.log(`  저장: ${outPath}`);
  if (issues.length) { console.log(`  ⚠️ ${issues.length}건 — 사람이 봐야 한다`); issues.forEach((x) => console.log(`     ${x}`)); }
}
