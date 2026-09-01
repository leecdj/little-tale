/**
 * 번역 일관성 — **같은 한국어 줄은 같은 영어 줄이어야 한다.**
 *
 * 왜 (2026-09-01 실측): 모험 8권의 10쪽이 전부 한국어 「우리가 찾았다!」인데
 * 영어는 `“We found it!”` 4권 · `“We got it!”` 4권으로 **무작위로 갈려 있었다.**
 * 어느 쪽도 틀린 영어가 아니라서 문법·어휘·토큰·줄수 게이트가 전부 통과했다.
 * 편집장이 한 권을 보고 지적해서 드러났다 — 한 권만 봐서는 «갈렸다»는 게 안 보인다.
 *
 * 이 게이트는 «옳은 번역»을 판정하지 않는다. **한 원문에 두 답이 있는 자리**만 찾는다.
 * 그건 사람이 고를 것이지 우연히 정해질 것이 아니다.
 *
 * 예외: 토큰이 든 줄은 권마다 다른 카드가 꽂혀 문맥이 갈릴 수 있어 대상에서 뺀다.
 */
import { readFileSync } from "node:fs";
import { listProseFiles, proseKeyOf, BOOK_PROSE_DIR, BOOK_PAGE_COUNT } from "./bookProseFiles.ts";

/**
 * 검사 대상 = **지금 저작 중인 장수**다. 컷오버 전에는 라이브(15쪽)와 신판(10쪽)이 나란히 있는데,
 * 옛 판 24권의 갈린 자리 14곳은 편집장이 **안 고치기로 결정**했다(2026-09-01 — 컷오버 때 지워질 책).
 * 그래서 옛 판을 재면 이 게이트는 영원히 빨간불이고, 빨간불인 게이트는 아무도 안 본다.
 * 컷오버로 `STORYBOOK_PAGE_COUNT`가 10이 되면 이 상수와 같아져 분기 자체가 사라진다.
 */
const AUTHORING_PAGE_COUNT = 10;


/**
 * 이름을 가진 인물이 번역에서 **역할로 눌려 사라지지 않는가.**
 *
 * 🔴 실측(원어민 판정 2026-09-01): 한국어는 조력자 「강아지」와 옆집 개 「바둑이」를 이름으로 갈라 놨는데
 * 영어가 둘 다 `the puppy`로 옮겨 **한 마리가 됐다.** 내가 낸 첫 처방(`the dog next door`)은 충돌은
 * 풀었지만 **이름을 지웠다** — 7쪽부터 바둑이라는 인물이 그냥 없어진다. 이름은 이름으로 옮긴다.
 * 「댕댕이」(생일 맞은 반려견)도 같은 상태였다.
 *
 * 코퍼스의 이름은 지금 둘뿐이라 목록으로 둔다. 규칙으로 추리면(호격 「~아/야」) 「자전거야」·「단풍잎아」
 * 같은 의인화 호칭까지 걸려 오탐이 된다 — 목록이 정직하다. 새 이름이 생기면 여기 추가한다.
 */
export const NAME_MAP: Record<string, string> = {
  "바둑": "Badugi",     // 옆집 개 — 조력자 「강아지」와 이름으로 갈린다
  "댕댕": "Dangdang",   // 생일 맞은 반려견
};

export function findLostNames(
  books: Array<{ key: string; ko: string[]; en: string[] }>,
): Array<{ book: string; ko: string; en: string }> {
  const out: Array<{ book: string; ko: string; en: string }> = [];
  for (const b of books) {
    const kt = b.ko.join("\n"), et = b.en.join("\n");
    for (const [ko, en] of Object.entries(NAME_MAP)) {
      if (kt.includes(ko) && !et.includes(en)) out.push({ book: b.key, ko, en });
    }
  }
  return out;
}

export type Divergence = { ko: string; variants: Array<{ en: string; books: string[] }> };

export function findDivergences(books: Array<{ key: string; ko: string[]; en: string[] }>): Divergence[] {
  /** 한국어 줄 → (영어 줄 → 그 줄을 쓰는 권) */
  const map = new Map<string, Map<string, string[]>>();
  for (const b of books) {
    for (let p = 0; p < Math.min(b.ko.length, b.en.length); p++) {
      const kl = b.ko[p].split("\n");
      const el = b.en[p].split("\n");
      if (kl.length !== el.length) continue;          // 줄 수가 다르면 짝을 못 맞춘다(다른 게이트 몫)
      for (let i = 0; i < kl.length; i++) {
        const k = kl[i].trim(), e = el[i].trim();
        /* `{주인공}`은 어느 권에서나 같은 이름으로 찍히는 **상수**다 — 처음에 이걸 변주 토큰과 같이
           제외했더니 검사 가능한 2,705줄 중 911줄(34%)이 빠졌고 그 안에 진짜 발산이 숨어 있었다
           (검수 지적: 「주먹을 꼭 쥐었어요」가 `made a fist` / `squeezed a fist tight` 두 벌).
           짧은 줄(의성어)은 우연히 같아도 뜻이 다르다. */
        if (!k || !e || k.length < 8) continue;
        /* 🔴 변주 토큰(`%HELPER%`·`%PLAY_ACT%`)이 든 줄도 **뼈대는 재야 한다.** 카드는 권마다 달라도
           그 둘레의 말은 같은 원문이면 같아야 한다. 처음엔 토큰 줄을 통째로 뺐는데,
           그 안에서 「그때 %HELPER_가% 다가왔어요」가 `Just then, %HELPER% came over.`와
           `Then %HELPER% came over.` 두 벌로 갈려 있었다(편집장 검수 2026-09-01, 약 40자리).
           그래서 토큰을 자리표시자로 바꾼 **뼈대**로 짝을 맞춘다 — 카드 내용은 안 보고 둘레만 본다. */
        const skel = (t: string) => t.replace(/%[A-Z_0-9]+%/g, "◇");
        const kk = skel(k), ee = skel(e);
        if (!map.has(kk)) map.set(kk, new Map());
        const m = map.get(kk)!;
        m.set(ee, [...(m.get(ee) ?? []), `${b.key}p${p + 1}`]);
      }
    }
  }
  const out: Divergence[] = [];
  for (const [ko, m] of map) {
    if (m.size < 2) continue;
    out.push({ ko, variants: [...m].map(([en, books]) => ({ en, books })).sort((a, b) => b.books.length - a.books.length) });
  }
  return out.sort((a, b) => b.variants.length - a.variants.length);
}

if (import.meta.main) {
  const EN_DIR = `${BOOK_PROSE_DIR}/en`;
  const books: Array<{ key: string; ko: string[]; en: string[] }> = [];
  for (const f of listProseFiles(EN_DIR, AUTHORING_PAGE_COUNT)) {
    const key = proseKeyOf(f, AUTHORING_PAGE_COUNT);
    const en = JSON.parse(readFileSync(`${EN_DIR}/${f}`, "utf8")) as { pages: string[] };
    const ko = JSON.parse(readFileSync(`${BOOK_PROSE_DIR}/${f}`, "utf8")) as { pages: string[] };
    books.push({ key, ko: ko.pages, en: en.pages });
  }
  const lost = findLostNames(books);
  for (const l of lost) console.log(`  🔴 ${l.book} — 한국어가 「${l.ko}」로 부르는 인물이 영어에 「${l.en}」로 안 나온다`);
  const bad = findDivergences(books);
  for (const d of bad) {
    console.log(`  🔴 한 「${d.ko}」`);
    for (const v of d.variants) console.log(`      영 「${v.en}」  ← ${v.books.join(" · ")}`);
  }
  console.log(`영어 ${books.length}권(${AUTHORING_PAGE_COUNT}쪽${AUTHORING_PAGE_COUNT === BOOK_PAGE_COUNT ? "" : " — 저작 중"}) — 한 원문에 두 답이 있는 자리 ${bad.length}`);
  if (lost.length) console.log("이름은 이름으로 옮긴다 — 역할로 누르면 그 인물이 사라진다(check_en_consistency.ts의 NAME_MAP).");
  if (bad.length || lost.length) {
    console.log("같은 한국어 줄은 같은 영어 줄이어야 한다 — 어느 쪽이 옳은지는 사람이 고른다.");
    process.exit(1);
  }
}
