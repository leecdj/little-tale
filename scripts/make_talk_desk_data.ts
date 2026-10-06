/**
 * 속마음 질문(책 뒤 2장) 전수 → 편집장 책상용 데이터. 「고치는 화면」이 이 파일 하나만 읽는다.
 *
 *   node scripts/make_talk_desk_data.ts <out.js>     # window.TALK = {…}
 *
 * 🔴 **주소는 `<권코드>/<문항>/<칸>`** 이다(예 `magic-s0A/2/ask1`). 통짜 번호를 쓰면 권이
 *    하나 늘거나 순서가 바뀔 때 되박을 자리가 통째로 밀린다 — 주소에 권을 박아 둔다.
 *
 * 🔴 **성역은 내보내되 고칠 수 없게 한다**: `kind`·`scene.page`·칩 라벨(`when`)은 읽기용으로
 *    같이 싣고(사람이 왜 그 자리인지 알아야 고친다) 입력칸으로는 열지 않는다. `spare`는
 *    렌더되지 않는 저작 후보 풀이라 아예 뽑지 않는다.
 *
 * 🔴 **그 권 전체 산문과 형제 분기 산문을 함께 싣는다.** 화면이 게이트를 **실시간으로** 돌리기
 *    때문이다 — 인용문(“ ”)은 그 권 본문에 글자 그대로 있어야 하고(`quoteCore`), 그 인용문이
 *    형제 분기 산문에도 전부 있으면 `resolveTalkBook`이 두 권을 구분하지 못한다. 사람이 고친
 *    워딩이 이 둘을 깨는 순간 화면에서 바로 보여야, 되박은 뒤 게이트에서 터지지 않는다.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { TALK_BOOKS } from "../src/content/talk/index.ts";
import { appendixBackgroundsFor } from "../src/lib/appendix/wordDictionary.ts";
import type { TalkBook, TalkItem, TalkLine } from "../src/lib/talk/talkTypes.ts";

const THEMES = ["magic", "family", "adventure", "friendship", "growth", "nature"] as const;
const THEME_KO: Record<string, string> = {
  magic: "마법", family: "가족", adventure: "모험", friendship: "우정", growth: "성장", nature: "자연",
};
const KIND_KO: Record<string, string> = {
  wish: "소원", self: "내 마음", other: "남의 마음", together: "함께",
};
const seedOf = (b: { theme: string; background: string }) => appendixBackgroundsFor(b.theme).indexOf(b.background);
const codeOf = (b: TalkBook) => `${b.theme}-s${seedOf(b)}${b.branch}`;

/** 권 제목(「조약돌 보물 지도」)은 테마 파일 주석에만 있다 — 괄호 안 앞말(「샘플북」)을 허용한다. */
function titles(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const t of THEMES) {
    const src = readFileSync(new URL(`../src/content/talk/${t}.ts`, import.meta.url), "utf8");
    for (const m of src.matchAll(/「([^」]+)」\([^)]*`([a-z]+-s\d[AB])`\)/g)) out[m[2]] = m[1];
  }
  return out;
}

/** 10장본 산문 — 쪽별 참조(①이 그 쪽 그림을 말하는지)와 인용문 검사에 둘 다 쓰인다. */
function prosePages(theme: string, seed: number, branch: string): string[] {
  const path = new URL(`../docs/content/book-prose-candidates/${theme}-s${seed}${branch}-10p.json`, import.meta.url);
  try { return JSON.parse(readFileSync(path, "utf8")).pages as string[]; } catch { return []; }
}

const toText = (ln: TalkLine) => ln.map((p) => (typeof p === "string" ? p : p.q)).join("");
/** “…”를 `{q}`로 되접는 규칙 — 화면이 쓰는 것과 **같은 규칙**이라야 왕복이 성립한다. */
export const parseLine = (s: string): TalkLine => {
  const out: (string | { q: string })[] = [];
  let at = 0;
  for (const m of s.matchAll(/“[^”]*”/g)) {
    if (m.index! > at) out.push(s.slice(at, m.index!));
    out.push({ q: m[0] });
    at = m.index! + m[0].length;
  }
  if (at < s.length) out.push(s.slice(at));
  return out;
};

const TITLE = titles();
const broken: string[] = [];
const themes = THEMES.map((theme) => ({
  key: theme,
  ko: THEME_KO[theme],
  books: TALK_BOOKS
    .filter((b) => b.theme === theme)
    .sort((a, b) => seedOf(a) - seedOf(b) || a.branch.localeCompare(b.branch))
    .map((book) => {
      const seed = seedOf(book);
      const pages = prosePages(theme, seed, book.branch);
      const sib = prosePages(theme, seed, book.branch === "A" ? "B" : "A").join("\n");
      const code = codeOf(book);
      return {
        code, bg: book.background, branch: book.branch, title: TITLE[code] ?? "",
        all: pages.join("\n"), sib,
        items: book.items.map((it: TalkItem) => {
          const say = it.say.map(toText);
          const ask = it.ask.map(toText);
          [...say, ...ask].forEach((t, i) => {
            const src = i < say.length ? it.say[i] : it.ask[i - say.length];
            if (JSON.stringify(parseLine(t)) !== JSON.stringify(src)) broken.push(`${code}/${it.n}: ${t}`);
          });
          return {
            n: it.n, kind: it.kind, kindKo: KIND_KO[it.kind], page: it.scene.page,
            prose: pages[it.scene.page - 1] ?? "",
            say, ask, learn: it.help.learn, why: it.help.why,
            chips: it.follow.map((f) => ({ when: f.when, say: f.say })),
          };
        }),
      };
    }),
}));

if (broken.length) {
  console.error(`왕복 불가 ${broken.length}줄 — 평문에 섞인 “ ”가 되박기를 틀어뜨린다:\n${broken.join("\n")}`);
  process.exit(1);
}

const books = themes.flatMap((t) => t.books);
const data = {
  hero: "토리",
  limits: { words: 8, help: 72, chip: 30 },
  counts: { books: books.length, items: books.reduce((s, b) => s + b.items.length, 0) },
  themes,
};
const out = process.argv[2] ?? "/tmp/talk-data.js";
writeFileSync(out, `window.TALK=${JSON.stringify(data)};\n`);
const slots = books.reduce((s, b) => s + b.items.reduce((t, i) => t + i.say.length + 2 + 2 + 3, 0), 0);
console.log(`✅ ${out} · ${data.counts.books}권 · ${data.counts.items}문항 · ${slots}칸 · 제목 미등재 ${books.filter((b) => !b.title).length}권`);
