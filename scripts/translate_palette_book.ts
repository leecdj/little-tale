/**
 * translate_palette_book.ts — **책에 꽂히는 조각**만 그 언어로 옮긴다.
 *
 * ## 왜 팔레트 전체가 아닌가 (편집장 확정 2026-08-22)
 * 챗은 언제나 한국어다. 그러니 카드에 **보이는** 문구(`display`·`value`·`qFrag`)는 손대지 않는다.
 * 옮겨야 하는 것은 **책 안에 인쇄되는 것**뿐이다:
 *   · `bookFrag` — 아이가 고른 행동이 `%…_ACT%` 자리에 꽂힌다
 *   · `label`    — 조력자 이름이 `%HELPER%` 자리에 꽂힌다(강아지 → puppy)
 *   · `helpee.name` — 구조 대상 이름이 캐스트·본문에 나온다(댕댕이 → Dangdang)
 * 이걸 안 옮기면 영어 책 한가운데에 한국어 문장이 박힌다(실측: p2 「Byeoli 셋, 둘, 하나…」).
 *
 * ## 이름과 사물의 차이
 * · **고유명**(댕댕이·바둑이)은 **음역**한다 — 아이가 고른 캐릭터라 뜻을 바꾸면 다른 존재가 된다.
 * · **보통명사**(강아지·할머니)는 **번역**한다 — 그건 이름이 아니라 종류다.
 * 판정은 사람이 못 하게 두지 않는다: 둘을 갈라 프롬프트에 명시하고, 결과는 검수표로 낸다.
 *
 * 사용: node scripts/translate_palette_book.ts <lang> [테마…]
 *       node scripts/translate_palette_book.ts en family
 * 산출: docs/content/palette-i18n/<lang>.json  (id → { bookFrag?, label?, helpeeName? })
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { PALETTES_V2 } from "../supabase/functions/_shared/prompts/companionPalette.ts";

const OUT_DIR = "docs/content/palette-i18n";

type Entry = { id: string; ko: string; kind: "bookFrag" | "label" | "helpeeName"; note?: string };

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

/**
 * 팔레트를 **재귀로** 훑어 «책에 인쇄되는 것»만 모은다.
 * 처음엔 알려진 배열만 훑었는데 `episodes[].obstaclePlay.options`·`mids[].options` 안에 있는
 * 조각을 통째로 놓쳤다(가족에서 48개만 잡혔다) — 구조를 외우지 말고 전부 걸어야 한다.
 */
function collect(themes: string[]): Entry[] {
  const out: Entry[] = [];
  const seen = new Set<string>();
  const push = (id: string | undefined, ko: string | undefined, kind: Entry["kind"], note?: string) => {
    if (!id || !ko?.trim()) return;
    const key = `${id}:${kind}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ id, ko: ko.trim(), kind, note });
  };

  const walk = (node: unknown): void => {
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (!node || typeof node !== "object") return;
    const o = node as Record<string, unknown>;
    const id = typeof o.id === "string" ? o.id : undefined;
    if (id) {
      if (typeof o.bookFrag === "string") push(id, o.bookFrag, "bookFrag");
      // 조력자 이름만 옮긴다 — goal·행동 카드의 label은 챗에 보이는 문구라 한국어로 둔다.
      if (id.includes(".helper.") && typeof o.label === "string") {
        push(id, o.label, "label", "조력자 — 보통명사면 번역, 고유명이면 음역");
      }
      const helpee = o.helpee as { name?: string } | undefined;
      if (helpee?.name) push(id, helpee.name, "helpeeName", "구조 대상 이름");
    }
    for (const v of Object.values(o)) walk(v);
  };

  for (const [theme, p] of Object.entries(PALETTES_V2)) {
    if (themes.length && !themes.includes(theme)) continue;
    walk(p);
    /**
     * 제목·요약은 옵션이 아니라 `episodes[seed].titles[branch]`·`summaries[branch]`라 id가 없다.
     * **합성 키**를 쓴다 — 표지와 완주 화면에 인쇄되므로 이것도 «책에 인쇄되는 것»이다.
     * (실측 2026-08-22: 본문만 옮겼더니 영어 책의 제목 셋이 전부 한국어로 남았다.)
     */
    (p.episodes ?? []).forEach((ep: { titles?: string[][]; summaries?: string[] }, seed: number) => {
      for (const br of [0, 1]) {
        (ep.titles?.[br] ?? []).forEach((t, i) => push(`${theme}.ep${seed}.title.${br}.${i}`, t, "bookFrag", "책 제목 — 그 언어 그림책 제목답게"));
        /* 🔴 **요약은 안 옮긴다**(편집장 확정 2026-08-24 — 동화책 진입이 언어 경계, 진입 전은 한국어).
           요약이 뜨는 곳은 «제목 고르기» 팝업 하나이고 그건 진입 **전** 화면이다.
           옮기면 저작기가 안 읽는 데이터를 언어마다 8개씩 만든다(가족 en 8건이 그렇게 고아가 됐다).
           제목은 예외라 위 줄에 남는다 — 아이가 고른 제목이 그 책 표지가 되니까. */
      }
    });
  }
  return out;
}

const [lang, ...themes] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (!lang) { console.error("사용: node scripts/translate_palette_book.ts <lang> [테마…]"); process.exit(1); }
const KEY = loadKey("OPENAI_API_KEY");
if (!KEY) { console.error("OPENAI_API_KEY 없음"); process.exit(1); }

const entries = collect(themes);
console.log(`옮길 조각 ${entries.length}개${themes.length ? ` (${themes.join(", ")})` : " (전 테마)"}`);

const SYSTEM = `You translate fragments of a Korean children's picture book into ${lang}.

Each fragment is one of three kinds:
- "bookFrag": an action clause that gets substituted into a sentence in the book, e.g. after the
  hero's name. Translate it as a natural predicate that reads on from a name — past tense, picture-book
  voice for ages 4-8, no trailing period, no subject pronoun. Keep any %TOKEN% exactly as written.
  EXCEPTION — when the note says it is a book title or a summary, it is NOT a clause: write it as a
  complete, capitalised line. A summary is 3-4 full sentences a parent reads aloud; EVERY sentence
  needs a subject (Korean drops subjects, English cannot — use {주인공} where the Korean implies the hero).
- "label": what a helper character IS. If it is a common noun (강아지 = puppy, 할머니 = grandmother),
  TRANSLATE it. If it is a proper name, transliterate the sound instead.
- "helpeeName": the character being helped. Decide first WHAT KIND of word it is:
  · a COMMON NOUN (곰인형 = teddy bear, 무당벌레 = ladybug, 아기 토끼 = baby rabbit) → TRANSLATE it.
    Transliterating these produces nonsense in the book ("Byeoli saved Mudangbeolle").
  · a PROPER NAME (댕댕이, 바둑이) → TRANSLITERATE the sound (Dangdang, Baduk). Never translate the
    meaning of a name — a child chose this character and a meaning-translation makes it a different one.

🔴 Korean name placeholders ({주인공:이는}, {주인공:이가} …) carry a Korean particle. Write them as
the bare {주인공} — the target language has no particles, and "Byeoli이는" is what happens otherwise.

Return ONLY a JSON object: {"<id>": "<translation>", ...}. No prose, no markdown fence.`;

async function translateBatch(batch: Entry[]): Promise<Record<string, string>> {
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: "gpt-4o",
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM },
        {
          role: "user",
          content: batch.map((e) => `${e.id} [${e.kind}]${e.note ? ` (${e.note})` : ""}: ${e.ko}`).join("\n"),
        },
      ],
    }),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  return JSON.parse(j.choices?.[0]?.message?.content ?? "{}");
}

const result: Record<string, { bookFrag?: string; label?: string; helpeeName?: string }> = {};
const SIZE = 30;
let done = 0;
for (let i = 0; i < entries.length; i += SIZE) {
  const batch = entries.slice(i, i + SIZE);
  const got = await translateBatch(batch);
  for (const e of batch) {
    let v = got[e.id];
    if (!v?.trim()) continue;
    // 제목·요약은 문장이라 첫 글자를 세운다. 조각은 이름 뒤에 붙으므로 건드리지 않는다.
    if (/\.(title|summary)\./.test(e.id) || /\.summary\.\d$/.test(e.id)) {
      v = v.trim().replace(/(^|[.!?]\s+)([a-z])/g, (_m, pre, ch) => pre + ch.toUpperCase());
    }
    // 같은 id가 label과 helpeeName을 함께 가질 수 있으므로 kind로 나눠 담는다.
    result[e.id] = { ...(result[e.id] ?? {}), [e.kind]: v.trim() };
  }
  done += batch.length;
  process.stdout.write(`\r  ${done}/${entries.length}`);
}
console.log("");

mkdirSync(OUT_DIR, { recursive: true });
const path = `${OUT_DIR}/${lang}.json`;
const prev = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
writeFileSync(path, JSON.stringify({ ...prev, ...result }, null, 1) + "\n");
const missing = entries.filter((e) => !result[e.id]?.[e.kind]).length;
console.log(`저장: ${path} — ${Object.keys(result).length}개 id${missing ? ` · 누락 ${missing}개(사람이 봐야 한다)` : ""}`);
