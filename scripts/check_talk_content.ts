/**
 * 토론 콘텐츠 게이트 — 스펙 §3.5. `npm run talk-content` · `npm run verify`에 편입.
 * 수치는 편집장 승인 기준형(magic s0A = 목업 v3.3)을 실측해 정한 예산이다
 * (한 줄 ≤ 8어절 · 도움말 행 ≤ 72자 · 칩 ≤ 30자 — 컨트롤러 판정 R2, 2026-10-01).
 * 물리적 자(눈금)는 하네스 넘침 검사다(데스크탑 576 / 폰 371) — 이 수치는 그 결과를 반영한 것.
 */
import { readFileSync, existsSync } from "node:fs";
import { TALK_BOOKS } from "../src/content/talk/index.ts";
import { lineToText } from "../src/lib/talk/fillHero.ts";
import { appendixBackgroundsFor, appendixThemes } from "../src/lib/appendix/wordDictionary.ts";
import type { TalkBook, TalkLine } from "../src/lib/talk/talkTypes.ts";

const HERO = "토리";
const EMOJI = /\p{Extended_Pictographic}/u;
const words = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;
const core = (q: string) => q.replace(/[“”"]/g, "").trim();
/**
 * 어절 양 끝의 문장부호·따옴표를 떼고 정확히 그 낱말인지 본다 — 부분일치는 ‘왜가리’ 같은
 * 오탐을 낸다. 끝만 떼면 여는 따옴표에 붙은 “왜(대사 시작)가 빠져나간다(2026-10-01 재검토) — 양 끝을 뗀다.
 */
const hasExactWord = (t: string, word: string) =>
  t.trim().split(/\s+/).some((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "") === word);

/**
 * 뒤 4장 = 토론 4문항의 **고정 순서**(스펙 §11). 시간 순이고 바뀌지 않는다 —
 * 소원(도입) → 남의 마음(공감) → 내 마음(위기) → 함께(마무리).
 * 리프 수가 이 길이에 비례하므로(4 × 2리프 = 종전 부록 4슬롯) 길이도 함께 잠근다.
 */
const TALK_KIND_ORDER = ["wish", "other", "self", "together"] as const;

export function checkTalkBook(book: TalkBook, prose: string | null): string[] {
  const v: string[] = [];
  const at = (n: number, m: string) => v.push(`${book.theme}/${book.background}/${book.branch} 문항${n}: ${m}`);
  if (book.items.length !== TALK_KIND_ORDER.length) {
    v.push(`${book.theme}/${book.background}/${book.branch}: 문항 수 ${book.items.length} ≠ ${TALK_KIND_ORDER.length}`);
  }
  TALK_KIND_ORDER.forEach((kind, i) => {
    const item = book.items[i];
    if (!item) return;
    if (item.kind !== kind) at(i + 1, `kind는 ${kind}`);
    /* 🔴 `n`은 **자리 번호**다 — 리프 key가 `talk-img-${n}`·`talk-${n}`이라(`talkPages.tsx`)
       저작자가 번호를 잘못 적으면 react-pageflip이 재배치하는 배열 안에서 **key가 중복**된다
       (React가 리프를 잘못 짝지어 그 쪽이 통째로 빈다). 게이트가 숫자 하나로 막는다. */
    if (item.n !== i + 1) at(i + 1, `n은 자리 번호 ${i + 1}(지금 ${item.n}) — 리프 key가 겹친다`);
  });
  /* 쪽은 **단조 증가** — 권마다 쪽 번호는 달라도 되지만 순서(시간)는 고정이다. */
  for (let i = 1; i < book.items.length; i++) {
    const prev = book.items[i - 1]?.scene.page;
    const cur = book.items[i]?.scene.page;
    if (!(prev < cur)) at(i + 1, `쪽 순서 — ${prev} → ${cur}`);
  }
  for (const it of book.items) {
    const childLines: TalkLine[] = [...it.say, ...it.ask];
    for (const ln of childLines) {
      const t = lineToText(ln, HERO);
      if (words(t) > 8) at(it.n, `8어절 초과(${words(t)}): ${t}`);
      if (hasExactWord(t, "왜")) at(it.n, `‘왜’ 금지: ${t}`);
      if (/라고 말하며/.test(t)) at(it.n, `글말 연결어미: ${t}`);
      if (/[«»]/.test(t)) at(it.n, `«» 금지: ${t}`);
      if (EMOJI.test(t)) at(it.n, `이모지: ${t}`);
    }
    if (it.say.length < 1 || it.say.length > 3) at(it.n, `say는 1~3줄(${it.say.length})`);
    if (it.ask.length !== 2) at(it.n, `ask는 2줄(${it.ask.length})`);
    if (it.ask.length > 0 && !/(있어|좋겠어)\?$/.test(lineToText(it.ask[0], HERO))) at(it.n, `ask 첫 줄은 경험 확인 꼴: ${lineToText(it.ask[0], HERO)}`);
    /* 「나도 ~」 다리 문장 — wish를 뺀 **셋 모두**(other·self·together). 아이가 자기 경험을
       꺼내기 전에 밀리가 먼저 자기 얘기를 한다(§11로 대상이 둘에서 셋으로 늘었다). */
    if (it.kind !== "wish" && it.say.length > 0) {
      const last = lineToText(it.say[it.say.length - 1], HERO);
      if (!/^나도 /.test(last)) at(it.n, `마지막 서술 줄은 「나도 ~」 다리: ${last}`);
    }
    for (const [k, t] of Object.entries(it.help)) {
      const trimmed = t.trim();
      if (t.length > 72) at(it.n, `도움말 ${k} 72자 초과(${t.length})`);
      if (/요[.!?]?$/.test(trimmed) && !/주세요[.!?]?$/.test(trimmed)) at(it.n, `도움말 ${k} 요 종결 — 합니다체로(‘~주세요’만 예외): ${t}`);
    }
    if (it.follow.length !== 3) {
      at(it.n, `칩은 3개(${it.follow.length})`);
    } else {
      const whens = it.follow.map((f) => f.when).join("|");
      if (whens !== "바로 대답하면|모른다고 하면|다른 얘기를 하면") at(it.n, `칩 라벨 고정 위반: ${whens}`);
      for (const f of it.follow) if (f.say.length > 30) at(it.n, `칩 30자 초과: ${f.say}`);
      if (!it.follow[2].say.startsWith("그 얘기도 좋아")) at(it.n, `셋째 칩은 「그 얘기도 좋아」로 시작`);
    }
    if (prose !== null) {
      for (const ln of childLines) for (const p of ln) {
        if (typeof p !== "string" && !prose.includes(core(p.q))) at(it.n, `인용문이 산문에 없음: ${p.q}`);
      }
    }
  }
  return v;
}

/** 배경 → 시드 인덱스(팔레트 순서) → 산문 파일 `docs/content/book-prose-candidates/<theme>-s<seed><branch>-10p.json` */
export function proseFor(book: TalkBook): string | null {
  const seed = appendixBackgroundsFor(book.theme).indexOf(book.background);
  if (seed < 0) return null;
  const path = `docs/content/book-prose-candidates/${book.theme}-s${seed}${book.branch}-10p.json`;
  if (!existsSync(path)) return null;
  return (JSON.parse(readFileSync(path, "utf8")).pages as string[]).join("\n");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const violations: string[] = [];
  for (const b of TALK_BOOKS) {
    // 책 한 권이 망가져도(예상 못한 throw) 나머지 47권 검사와 진행판은 계속 돈다 — fail-loud(위반으로 기록), fail-silent 금지(죽지 않음).
    try {
      const prose = proseFor(b);
      if (prose === null) violations.push(`${b.theme}/${b.background}/${b.branch}: 산문 파일 없음(배경 이름 또는 시드 확인)`);
      violations.push(...checkTalkBook(b, prose));
    } catch (e) {
      violations.push(`${b.theme}/${b.background}/${b.branch}: 검사 중 예외 — ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  // 저작 진행판 — 테마별 몇 권이 들어왔나(미착수는 결함이 아니라 «아직»)
  for (const theme of appendixThemes()) {
    const have = TALK_BOOKS.filter((b) => b.theme === theme).length;
    console.log(`${theme.padEnd(10)} ${have}/8`);
  }
  if (violations.length) { console.error(violations.join("\n")); process.exit(1); }
  console.log(`talk-content: ${TALK_BOOKS.length}권 · 위반 0`);
}
