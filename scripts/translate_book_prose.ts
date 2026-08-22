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
 *   OPENAI_API_KEY 필요(.env 자동 로드). 산출 = docs/content/book-prose-candidates/<lang>/
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from "node:fs";

const DIR = "docs/content/book-prose-candidates";

/** 옮긴 뒤에도 살아 있어야 하는 것 — 이 목록이 곧 계약이다. */
const ACT_TOKENS = ["%PLAY_ACT%", "%APPROACH_ACT%", "%OBSTACLE_ACT%", "%MID_ACT%", "%CELEBRATE_ACT%", "%SOL1_ACT%"];

/** 언어별 그림책 문체 규칙. 직역을 막는 유일한 장치라 구체적으로 적는다. */
const STYLE: Record<string, string> = {
  en: `Write like a published English picture book for ages 4-8, not like a translation.
- Short lines that carry one image each. Read-aloud rhythm; a child should be able to breathe at every line break.
- Concrete verbs over adjectives. No abstract nouns, no explaining a feeling that the action already shows.
- Sound words follow English convention (splash!, thump!, whoosh!) — never romanised Korean.
- Keep dialogue in quotation marks and keep it short and spoken, the way a child actually talks.
- Do NOT add a moral, a summary line, or an explanation that the Korean does not have.`,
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

const [lang, ...rest] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const onlyIdx = process.argv.indexOf("--only");
const only = onlyIdx > 0 ? process.argv[onlyIdx + 1] : undefined;
if (!lang || !STYLE[lang]) {
  console.error(`사용: node scripts/translate_book_prose.ts <${Object.keys(STYLE).join("|")}> <테마…> [--only s2B]`);
  process.exit(1);
}
const KEY = loadKey("OPENAI_API_KEY");
if (!KEY) { console.error("OPENAI_API_KEY 없음"); process.exit(1); }

const files = readdirSync(DIR)
  .filter((f) => f.endsWith("-15p.json"))
  .filter((f) => rest.length === 0 || rest.some((t) => f.startsWith(`${t}-`)))
  .filter((f) => !only || f.includes(`-${only}-`))
  .sort();

const outDir = `${DIR}/${lang}`;
mkdirSync(outDir, { recursive: true });

const SYSTEM = `You translate a deterministic Korean picture book into ${lang}.

${STYLE[lang]}

🔴 PLACEHOLDERS — the book breaks without them:
- Keep every %..._ACT% placeholder EXACTLY as written, in a position where the sentence still works
  once an action phrase is substituted there. Never translate or rename them.
- Korean name placeholders like {주인공:이는} carry a Korean particle. Write them as {주인공} —
  the bare form — because the target language has no particles. Same for {이름}.
- %HELPER_가% and %HELPER_와% become %HELPER%.
- Keep the SAME NUMBER OF LINES. One Korean line becomes one target line.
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
    .join("\n")
    .replace(/"([^"]*)"/g, "\u201c$1\u201d")   // 직선 → 곡선(한국어 저작과 같은 표기)
    .replace(/'([^']*)'/g, "\u2018$1\u2019")
    .trim();
}

for (const f of files) {
  const src = JSON.parse(readFileSync(`${DIR}/${f}`, "utf8")) as { pages: string[]; label?: string };
  const outPath = `${outDir}/${f}`;
  const pages: string[] = [];
  const issues: string[] = [];
  console.log(`\n── ${f}`);
  for (let i = 0; i < src.pages.length; i++) {
    const ko = src.pages[i];
    // 앞 쪽을 문맥으로 준다 — 이어지는 이야기라 대명사·시제가 흔들리면 안 된다.
    const ctx = `This is page ${i + 1} of 15 of one continuous story.${i > 0 ? `\nThe page before said:\n${pages[i - 1]}` : ""}`;
    let en = await translatePage(ko, ctx);
    // 토큰 패리티 — 한 번 고쳐 달라고 다시 묻고, 그래도 안 맞으면 남겨서 사람이 본다.
    if (tokenPrint(en) !== tokenPrint(ko)) {
      en = await translatePage(ko, `${ctx}\n\nYour previous attempt lost or changed a placeholder. Required placeholders: ${tokenPrint(ko) || "(none)"}`);
    }
    if (tokenPrint(en) !== tokenPrint(ko)) issues.push(`p${i + 1} 토큰 불일치: ${tokenPrint(ko)} ↔ ${tokenPrint(en)}`);
    if (en.split("\n").length !== ko.split("\n").length) issues.push(`p${i + 1} 줄 수 ${ko.split("\n").length}→${en.split("\n").length}`);
    pages.push(en);
    process.stdout.write(`  ✓ p${i + 1}`);
  }
  console.log("");
  writeFileSync(outPath, JSON.stringify({ ...src, language: lang, pages }, null, 1).replace(/\n\s\s"pages"/, '\n "pages"') + "\n");
  console.log(`  저장: ${outPath}`);
  if (issues.length) { console.log(`  ⚠️ ${issues.length}건 — 사람이 봐야 한다`); issues.forEach((x) => console.log(`     ${x}`)); }
}
