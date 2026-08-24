/**
 * gen_appendix_en_draft.ts — 새 테마의 **영어 부록 사전 초안**을 뽑는다.
 *
 * ## 왜 만들었나 (2026-08-24)
 * 가족 43개 표제어를 손으로 썼고 **세 라운드가 걸렸다.** 걸린 것들:
 *   · 그림과 낱말이 어긋남 (주걱 그림에 `spoon`, 초인종 그림에 `bell`)
 *   · 운을 소리로 묶음 (`tiptoe`를 `-ow`에, `stomp`를 `-op`에)
 *   · 배경 안에서 낱말 중복, 분기 꼬리표 소실, 범용 id 불일치
 * 나머지 5테마 × 43개를 같은 방식으로 하면 같은 실수를 다섯 번 더 한다.
 * **기계가 할 수 있는 부분**(규칙 적용·중복·꼬리표·운 검증)을 기계에 넘기고,
 * 사람은 **그림을 보고 판정**만 한다.
 *
 * ## 🔴 이 도구는 초안만 낸다 — 커밋하지 않는다
 * 그림이 그 낱말을 보여 주는지는 **사람이 그림을 열어 봐야** 안다(가족에서 그렇게 셋을 고쳤다).
 * 그래서 `wordDictionaryEn.ts`에 직접 쓰지 않고 **검수표를 낸다**:
 *   · 낱말마다 그림 파일 경로를 함께 적어 사람이 한 장씩 열어 볼 수 있게
 *   · 규칙 위반은 기계가 미리 잡아 표에 표시(운 어미 불일치·중복·꼬리표 누락)
 * 사람이 표를 고친 뒤에야 사전에 옮긴다.
 *
 * ## 기계가 지키는 규칙 (사전 주석과 같은 순서)
 *  ① 그림이 여전히 보여 주는가 — **기계는 못 한다.** 그림 경로를 옆에 적어 사람에게 넘긴다.
 *  ② 교육부 초등 권장 어휘 안인가(ADR-0040) — 목록 대조
 *  ③ 운 가족이 있는가(`rimeBank.ts`) — **철자 어미**로만. 소리로 묶는 것이 이 작업의 주된 실패다.
 *  ④ 한 배경 안에서 낱말이 안 겹치는가 · 분기 꼬리표가 한국어판과 같은가 — 자동 검사
 *
 * 사용: node scripts/gen_appendix_en_draft.ts <theme>        # 예: adventure
 * 산출: <scratch>/appendix-en-<theme>.md  (검수표)
 */
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
/* 그림 링크는 **절대경로**여야 한다 — 검수표가 리포 밖(tmpdir)에 떨어지므로
   상대경로면 링크가 아무 데도 안 간다. 이 도구의 전부가 «사람이 그림을 열어 본다»인데
   링크가 죽으면 기계검사만 남고 ①(그림 일치)이 통째로 빠진다. */
import { resolve } from "node:path";
import { RIME_BANK, isPlayableRime } from "../src/lib/appendix/rimeBank.ts";
import { distinctiveWordsFor, appendixBackgroundsFor } from "../src/lib/appendix/wordDictionary.ts";
import type { WordEntry } from "../src/lib/appendix/appendixTypes.ts";

const VOCAB = "docs/content/en-level/moe-basic-vocab.json";
const ART_DIR = "public/assets/appendix";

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

const theme = process.argv[2];
if (!theme) { console.error("사용: node scripts/gen_appendix_en_draft.ts <theme>"); process.exit(1); }
const OA = loadKey("OPENAI_API_KEY");
if (!OA) { console.error("OPENAI_API_KEY 없음"); process.exit(1); }

const backgrounds = appendixBackgroundsFor(theme);
if (!backgrounds.length) { console.error(`그 테마의 한국어 사전이 없다: ${theme}`); process.exit(1); }

const vocab = JSON.parse(readFileSync(VOCAB, "utf8")) as { elem: string[]; mid: string[] };
const ELEM = new Set(vocab.elem);
const art = new Set(readdirSync(ART_DIR).map((f) => f.replace(".webp", "")));

const bankText = Object.entries(RIME_BANK)
  .filter(([r]) => isPlayableRime(r))
  .map(([r, ws]) => `  -${r}: ${ws.join(" ")}`).join("\n");

const SYS = `You build the ENGLISH edition of a Korean picture-book appendix word list for KOREAN
children aged 4-8 learning English. A parent reads aloud.

🔴 THE PICTURE IS ALREADY DRAWN and it stays — the English edition reuses the same image file.
Your English word must be something **that same picture still shows**. If the Korean is an
ideophone (살금살금 = moving silently), the picture shows a child doing it, so an English action
word fits (tiptoe). If it is an object, the object's name fits.

🔴 RHYME FAMILIES ARE SPELLING FAMILIES, never sound. \`tiptoe\` does NOT belong to \`-ow\`
(it ends in -oe) and \`stomp\` does NOT belong to \`-op\`. A child hunts with their eyes.
Prefer a word whose ending is one of these families — that is what makes it playable in slot 3:
${bankText}
Write the rime WITHOUT a leading dash: "op", not "-op".
If nothing from a family fits the picture, set "rime" to "" — **not every word has to play**,
one word out of five is enough for a round.

Also give:
- "talk": what a parent can ask a child to do with it —
    "fetch" = go find something like it at home (objects, and adjectives that describe things)
    "act"   = show me how you do it (body actions only)
    "share" = tell me about it (sounds, feelings, and words you say)
  ⚠️ Choose by what a child can actually DO, not by part of speech. "brave" is an adjective but
  you cannot fetch a brave thing; "beat" is a verb but a heart beating is not a body action.
- "pos": "noun" | "verb" | "adjective" | "sound" | "phrase"
- "gloss": one short sentence a parent reads when the child gets it right. 6-14 easy words. Speak TO the child.

🔴 Within one background, never reuse the same English word twice.

Return ONLY JSON: {"w":[{"id":"...","w":"...","rime":"...","talk":"...","pos":"...","gloss":"..."}]}
covering every id given.`;

async function ask(entries: WordEntry[]): Promise<Record<string, Record<string, string>>> {
  const user = entries.map((e) => `${e.id}\t${e.word}\t${e.pos}\t${e.gloss}`).join("\n");
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${OA}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4o", temperature: 0.2, response_format: { type: "json_object" },
      messages: [{ role: "system", content: SYS }, { role: "user", content: user }],
    }),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const got = JSON.parse((await r.json()).choices[0].message.content) as { w: Array<Record<string, string>> };
  return Object.fromEntries((got.w ?? []).map((x) => [x.id, x]));
}

/** 모델이 `-op`처럼 대시를 붙여 오기도 한다 — 은행 키는 대시 없는 어미다. */
function normRime(r: string | undefined): string {
  return (r ?? "").trim().replace(/^-+/, "").toLowerCase();
}

/** 그 낱말이 규칙을 어겼는가 — 기계가 볼 수 있는 것만. */
function flags(w: { w: string; rime: string }, seen: Set<string>, id: string): string[] {
  const out: string[] = [];
  const word = (w.w ?? "").toLowerCase();
  if (!word) out.push("낱말 없음");
  const rime = normRime(w.rime);
  if (rime) {
    /* 🔴 «소리로 묶었나»를 **먼저** 본다 — 그게 이 작업의 주된 실패라 진단이 또렷해야 한다.
       은행에 없는 운은 그다음이다(대개 소리로 묶다가 없는 가족을 지어낸 결과다). */
    if (!word.endsWith(rime)) out.push(`🔴 소리로 묶음 — ${word}는 -${rime}로 안 끝난다`);
    else if (!RIME_BANK[rime]) out.push(`은행에 없는 운 -${rime} (새 가족이면 rimeBank에 먼저 등재)`);
    else if (!isPlayableRime(rime)) out.push(`가족이 4개 미만이라 3장에 안 선다 (-${rime})`);
  }
  if (seen.has(word)) out.push("🔴 이 배경에서 중복");
  if (!ELEM.has(word) && !word.includes(" ")) out.push("교육부 목록 밖 — 그림책 사물·소리말인지 확인");
  if (!art.has(id)) out.push("그림 파일 없음 — 선택기가 이 낱말을 뽑으면 보상이 빈다");
  return out;
}

const lines: string[] = [
  `# 영어 부록 사전 초안 — ${theme}`,
  "",
  "🔴 **이 표는 초안이다. 그대로 커밋하지 않는다.**",
  "낱말이 그 그림이 보여 주는 것인지는 **그림을 열어 봐야** 안다 — 가족에서 그렇게 셋을 고쳤다",
  "(주걱 그림에 `spoon`, 초인종 그림에 `bell`, 고소한에 `sweet`).",
  "",
  "고친 뒤 `src/lib/appendix/wordDictionaryEn.ts`에 옮기고, 테스트가 나머지를 지킨다",
  "(`rhymeCollect.test.ts` — id·분기 패리티·그림 실재·운 철자, `parentTalkEn.test.ts` — 전수 문장).",
  "",
];

for (const background of backgrounds) {
  const pool = [...distinctiveWordsFor(theme, background, 0), ...distinctiveWordsFor(theme, background, 1)];
  const uniq = [...new Map(pool.map((w) => [w.id, w])).values()];
  const got = await ask(uniq);
  const seen = new Set<string>();
  lines.push(`## ${background}`, "", "| 그림 | 한국어 | 영어 | 운 | 갈래 | 뜻 | 기계가 본 것 |", "|---|---|---|---|---|---|---|");
  for (const k of uniq) {
    const g = got[k.id] ?? {};
    const f = flags({ w: g.w ?? "", rime: normRime(g.rime) }, seen, k.id);
    if (g.w) seen.add(g.w.toLowerCase());
    const branch = k.branch === undefined ? "" : ` (분기 ${k.branch})`;
    lines.push(
      `| [${k.id}](${resolve(ART_DIR, `${k.id}.webp`)}) | ${k.word}${branch} | **${g.w ?? "—"}** | ` +
      `${normRime(g.rime) ? `-${normRime(g.rime)}` : "—"} | ${g.talk ?? "—"} | ${g.gloss ?? "—"} | ${f.join(" · ") || "—"} |`,
    );
  }
  lines.push("");
  console.log(`  ${background} — ${uniq.length}개`);
}

/* 🔴 기본값이 리포 루트면 «커밋하지 않는다»는 이 도구의 규약(위 주석)과 어긋난다 —
   `git add -A` 한 번에 초안이 딸려 들어간다. 그래서 기본은 **리포 밖**(tmpdir)이고,
   `.gitignore`에도 `appendix-en-*.md`를 넣어 두 겹으로 막는다(검수 지적 2026-08-24). */
const out = `${process.env.SCRATCH_DIR ?? tmpdir()}/appendix-en-${theme}.md`;
writeFileSync(out, lines.join("\n") + "\n");
console.log(`\n저장: ${out}`);
console.log("⚠️ 그림을 한 장씩 열어 보고 고친 뒤에 사전으로 옮길 것 — 기계는 ①(그림 일치)을 못 본다.");
