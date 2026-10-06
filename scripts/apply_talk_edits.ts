/**
 * 속마음 질문 책상에서 돌아온 「고친 칸」을 `src/content/talk/<theme>.ts`에 되박는다.
 *
 *   node scripts/apply_talk_edits.ts docs/content/talk-desk-returns/<파일>.md [--dry]
 *
 * 돌아오는 줄의 꼴 = `권코드/문항/칸: 새 문장` (칸 = say1·2·3 / ask1·2 / learn / why / chip1~3).
 *
 * 🔴 **손으로 고치지 않는다.** 48권 × 878칸에서 사람이 자리를 세어 붙여 넣으면 한 번은 어긋난다 —
 *    같은 문장("{주인공} 가슴이 쿵쾅쿵쾅 뛰었어.")이 여러 권에 그대로 있어서, 전역 치환은
 *    **남의 권을 고친다**. 그래서 권 → items → 그 문항으로 **범위를 좁힌 뒤** 그 속성만 통째로
 *    다시 적는다.
 *
 * 🔴 **되박은 뒤 모듈을 다시 읽어 대조한다**(`--verify`가 기본). 「파일에 썼다」는 증거가 아니다.
 */
import { readFileSync, writeFileSync } from "node:fs";

type Edit = { code: string; theme: string; n: 1 | 2; key: string; value: string; raw: string };

const Q = (s: string) => JSON.stringify(s);
/** “…”를 `{ q }`로 되접는다 — 책상이 직렬화할 때 쓴 규칙의 역이다. */
function lineTS(s: string): string {
  const parts: string[] = [];
  let at = 0;
  for (const m of s.matchAll(/“[^”]*”/g)) {
    if (m.index! > at) parts.push(Q(s.slice(at, m.index!)));
    parts.push(`{ q: ${Q(m[0])} }`);
    at = m.index! + m[0].length;
  }
  if (at < s.length) parts.push(Q(s.slice(at)));
  return `[${parts.join(", ")}]`;
}

/** 문자열 리터럴을 건너뛰며 짝을 찾는다 — 본문에 `[`·`{`가 섞여 있어도 안 틀린다. */
function matchBracket(src: string, open: number): number {
  const pairs: Record<string, string> = { "[": "]", "{": "}" };
  const close = pairs[src[open]];
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (c === '"') { i++; while (i < src.length && src[i] !== '"') { if (src[i] === "\\") i++; i++; } continue; }
    if (c === src[open]) depth++;
    else if (c === close) { depth--; if (depth === 0) return i; }
  }
  throw new Error("짝을 못 찾았다");
}

/** `prop: <값>`의 값 범위 — 들여쓰기 8칸(문항 속성)에 고정한다. */
function propSpan(src: string, from: number, to: number, prop: string): [number, number] {
  const at = src.indexOf(`\n        ${prop}: `, from);
  if (at < 0 || at > to) throw new Error(`${prop} 속성을 범위 안에서 못 찾았다`);
  const vs = at + `\n        ${prop}: `.length;
  return [vs, matchBracket(src, vs) + 1];
}

const file = process.argv[2];
if (!file) { console.error("회신 파일 경로가 필요하다"); process.exit(1); }
const dry = process.argv.includes("--dry");

const edits: Edit[] = [];
for (const raw of readFileSync(file, "utf8").split("\n")) {
  const m = /^(([a-z]+)-s\d[AB])\/([12])\/(say[123]|ask[12]|learn|why|chip[123]): (.+)$/.exec(raw.trim());
  if (!m) continue;
  /* 🔴 값 안에 또 다른 주소가 보이면 **두 줄이 붙은 것**이다(2026-10-06 실사고 — 회신 파일을
     이어 붙일 때 앞 파일이 줄바꿈으로 끝나지 않아 한 칸이 오염되고 한 칸이 통째로 사라졌다).
     모양이 성립하므로 게이트도 「8어절 초과」로만 보였다 — 원인을 이름으로 부른다. */
  if (/[a-z]+-s\d[AB]\/[12]\/(say[123]|ask[12]|learn|why|chip[123]): /.test(m[5])) {
    console.error(`줄이 붙었다 — 값 안에 또 다른 주소가 있다:\n  ${raw.trim()}`); process.exit(1);
  }
  edits.push({ code: m[1], theme: m[2], n: +m[3] as 1 | 2, key: m[4], value: m[5], raw: raw.trim() });
}
if (!edits.length) { console.error("고친 칸을 한 줄도 못 읽었다 — 회신 형식을 확인하라"); process.exit(1); }

const { TALK_BOOKS } = await import("../src/content/talk/index.ts");
const { appendixBackgroundsFor } = await import("../src/lib/appendix/wordDictionary.ts");
const codeOf = (b: { theme: string; background: string; branch: string }) =>
  `${b.theme}-s${appendixBackgroundsFor(b.theme).indexOf(b.background)}${b.branch}`;

/* 권 단위로 묶는다 — 한 권의 파일 범위를 한 번만 찾으면 된다. */
const byBook = new Map<string, Edit[]>();
for (const e of edits) (byBook.get(e.code) ?? byBook.set(e.code, []).get(e.code)!).push(e);

const touched = new Map<string, string>();   // 테마파일 → 내용
let changed = 0;
const intended: { addr: string; want: string }[] = [];

for (const [code, list] of byBook) {
  const book = TALK_BOOKS.find((b) => codeOf(b) === code);
  if (!book) { console.error(`${code}: 그런 권이 없다`); process.exit(1); }
  const path = `src/content/talk/${book.theme}.ts`;
  let src = touched.get(path) ?? readFileSync(path, "utf8");

  const anchor = `theme: "${book.theme}", background: ${Q(book.background)}, branch: "${book.branch}",`;
  const bs = src.indexOf(anchor);
  if (bs < 0) { console.error(`${code}: 권 머리(${anchor})를 못 찾았다`); process.exit(1); }
  const nextBook = src.indexOf(`\n    theme: "`, bs + anchor.length);
  const bookEnd = nextBook < 0 ? src.length : nextBook;
  const itemsOpen = src.indexOf("[", src.indexOf("\n    items: ", bs));
  const itemsEnd = matchBracket(src, itemsOpen);
  if (itemsEnd > bookEnd) { console.error(`${code}: items 범위가 권을 넘어간다`); process.exit(1); }

  for (const n of [1, 2] as const) {
    const mine = list.filter((e) => e.n === n);
    if (!mine.length) continue;
    const i1 = src.indexOf("\n        n: 1,", itemsOpen);
    const i2 = src.indexOf("\n        n: 2,", itemsOpen);
    const from = n === 1 ? i1 : i2;
    const to = n === 1 ? i2 : itemsEnd;
    if (from < 0 || from > itemsEnd) { console.error(`${code}/${n}: 문항을 못 찾았다`); process.exit(1); }

    const item = book.items[n - 1];
    const say = item.say.map((ln) => ln.map((p) => (typeof p === "string" ? p : p.q)).join(""));
    const ask = item.ask.map((ln) => ln.map((p) => (typeof p === "string" ? p : p.q)).join(""));
    const help = { ...item.help };
    const chips = item.follow.map((f) => ({ ...f }));
    const hit = { say: false, ask: false, help: false, follow: false };

    for (const e of mine) {
      intended.push({ addr: `${code}/${n}/${e.key}`, want: e.value });
      if (e.key.startsWith("say")) {
        const i = +e.key.slice(3) - 1;
        if (i >= say.length) { console.error(`${e.raw}\n  → say 줄이 ${say.length}개뿐이다`); process.exit(1); }
        say[i] = e.value; hit.say = true;
      } else if (e.key.startsWith("ask")) { ask[+e.key.slice(3) - 1] = e.value; hit.ask = true; }
      else if (e.key === "learn" || e.key === "why") { help[e.key] = e.value; hit.help = true; }
      else { chips[+e.key.slice(4) - 1].say = e.value; hit.follow = true; }
      changed++;
    }

    /* 뒤에서 앞으로 바꾼다 — 앞을 먼저 바꾸면 뒤 속성의 자리가 밀린다. */
    const writes: [string, string][] = [];
    if (hit.say) writes.push(["say", `[${say.map(lineTS).join(", ")}]`]);
    if (hit.ask) writes.push(["ask", `[${ask.map(lineTS).join(", ")}]`]);
    if (hit.help) writes.push(["help", `{\n          learn: ${Q(help.learn)},\n          why: ${Q(help.why)},\n        }`]);
    if (hit.follow) writes.push(["follow", `[\n${chips.map((c) => `          { when: ${Q(c.when)}, say: ${Q(c.say)} },`).join("\n")}\n        ]`]);
    const spans = writes.map(([prop, text]) => ({ span: propSpan(src, from, to, prop), text }));
    for (const w of spans.sort((a, b) => b.span[0] - a.span[0]))
      src = src.slice(0, w.span[0]) + w.text + src.slice(w.span[1]);
  }
  touched.set(path, src);
}

if (dry) { console.log(`(미리보기) ${changed}칸 · 파일 ${touched.size}개 — 쓰지 않았다`); process.exit(0); }
for (const [path, src] of touched) writeFileSync(path, src);
console.log(`✅ ${changed}칸 되박음 · 파일 ${touched.size}개`);

/* 🔴 쓴 것으로 끝내지 않는다 — 새 프로세스로 모듈을 다시 읽어 값이 그대로인지 센다. */
const { execFileSync } = await import("node:child_process");
const probe = `
const { TALK_BOOKS } = await import("./src/content/talk/index.ts");
const { appendixBackgroundsFor } = await import("./src/lib/appendix/wordDictionary.ts");
const code = b => b.theme + "-s" + appendixBackgroundsFor(b.theme).indexOf(b.background) + b.branch;
const flat = l => l.map(p => typeof p === "string" ? p : p.q).join("");
const got = {};
for (const b of TALK_BOOKS) for (const it of b.items) {
  it.say.forEach((l,i) => got[code(b)+"/"+it.n+"/say"+(i+1)] = flat(l));
  got[code(b)+"/"+it.n+"/ask1"] = flat(it.ask[0]); got[code(b)+"/"+it.n+"/ask2"] = flat(it.ask[1]);
  got[code(b)+"/"+it.n+"/learn"] = it.help.learn; got[code(b)+"/"+it.n+"/why"] = it.help.why;
  it.follow.forEach((f,i) => got[code(b)+"/"+it.n+"/chip"+(i+1)] = f.say);
}
process.stdout.write(JSON.stringify(got));`;
const got = JSON.parse(execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8", maxBuffer: 64e6 }));
const bad = intended.filter((x) => got[x.addr] !== x.want);
if (bad.length) {
  console.error(`🔴 되박기 실패 ${bad.length}칸:`);
  for (const x of bad) console.error(`  ${x.addr}\n    바란 것: ${x.want}\n    실제   : ${got[x.addr]}`);
  process.exit(1);
}
console.log(`✅ 모듈 재대조 — ${intended.length}칸 전부 일치`);
