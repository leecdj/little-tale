/**
 * 조력자 이름 충돌 — **그 권에서 조력자가 될 수 있는 이름을 다른 인물에게 쓰지 않는다.**
 *
 * 왜 (2026-09-01 실측 · 검수 지적): `family-s2B`는 조력자 쌍이 [강아지, 할머니]인데
 * 걸림돌도 **옆집 개**다. 한국어는 걸림돌을 「바둑이」로 불러 둘을 갈라 놨다
 * (팔레트 주석: 「조력자 '강아지'와 이름 충돌 피하려 명명」). 그런데 영어가 걸림돌을
 * `the puppy`로 옮겼고, `%HELPER%`도 아이가 강아지를 고르면 `the puppy`가 된다:
 *
 *     The puppy kept staring at the plate.                    ← 옆집 개
 *     {주인공} held the plate tight and stood next to the puppy.  ← 조력자
 *
 * 같은 쪽에서 개 두 마리가 **한 마리로 합쳐진다.** 문법·어휘·토큰 게이트가 전부 통과한다 —
 * 조각 하나만 보면 멀쩡하고, 조력자를 그 쪽으로 골랐을 때만 깨지기 때문이다.
 *
 * 판정은 **그 (테마, 시드)의 실제 조력자 쌍**으로 한다. family s0의 조력자는 엄마·아빠라
 * 「생일 맞은 강아지」가 나와도 충돌이 아니다 — 테마 전체 라벨로 재면 그게 오탐이 된다.
 */
import { readFileSync } from "node:fs";
import { helperPairForSeed } from "../supabase/functions/_shared/prompts/companionPalette.ts";
import { listProseFiles, proseKeyOf, BOOK_PROSE_DIR } from "./bookProseFiles.ts";


/**
 * 사람이 판정한 예외 — **같은 인물이라 충돌이 아닌 자리.**
 *
 * 기계는 「그 이름이 같은 인물을 가리키는가」를 못 가른다. 그래서 지우지 않고 **이유를 적어 둔다.**
 * 목록에 없는 새 자리는 사람이 볼 때까지 막힌다 — 그게 이 게이트의 일이다.
 * 🔴 「오탐이 많다」고 게이트를 끄지 말 것: 진짜 하나(family-s2B의 옆집 개)를 놓친 대가가
 *    영어 독자에게 개 두 마리가 한 마리로 보이는 것이었다.
 */
export const REVIEWED_OK: Record<string, string> = {
  "family-s1A p10 Dad": "별이가 별에 가족 이름을 붙이는 대사 — 조력자로 고른 아빠와 **같은 사람**이다",
  "family-s2B p2 Grandma": "부엌 창의 할머니 = 조력자 할머니와 같은 사람(강아지를 골라도 할머니는 그 집 사람)",
  "growth-s0A p1 the teacher": "별이가 「나는 도서관 선생님이다!」라고 **흉내 내는 대사** — 따옴표가 놀이임을 표시한다",
  "growth-s0B p1 the teacher": "위와 같음",
  "nature-s1A p1 the butterfly": "코끝을 스친 나비 = 뒤에 합류하는 그 호랑나비. 미리 등장시킨 것이라 오히려 좋다",
  "nature-s1B p1 the butterfly": "위와 같음",
  // 한국어 판 — 같은 자리들. 한국어는 「옆집 강아지 바둑이」로 첫 등장에서 한정하고 이후엔 이름만 쓴다.
  "family-s2B p7 강아지": "「옆집 강아지 바둑이」 — 첫 등장에서 한정하고 이후는 이름으로 부른다. 조력자는 그냥 「강아지」라 갈린다(팔레트가 의도한 분리)",
  "family-s2B p2 할머니": "부엌 창의 할머니 = 조력자 할머니와 같은 사람",
  "growth-s0A p1 선생님": "별이가 「나는 도서관 선생님이다!」라고 흉내 내는 대사",
  "growth-s0B p1 선생님": "위와 같음",
};
export const keyOf = (c: { book: string; page: number; helper: string }) => `${c.book} p${c.page} ${c.helper}`;

/**
 * 그 (테마, 시드)의 조력자 이름을 **그 언어로** 집는다.
 *
 * 🔴 조력자 항목은 `label`에 산다 — `bookFrag`가 아니다(`companionPaletteI18n.ts`의 BookI18n 주석:
 * 「label = 조력자가 %HELPER% 자리에 꽂힌다」). 처음에 `bookFrag`를 읽었더니 언제나 undefined라
 * **한국어 라벨로 폴백해 영어 산문에서 「강아지」를 찾고 있었다** — 매치될 리가 없어 en이 늘 0이었다.
 * 검수가 증명했다: 고치기 전 파일을 넣어 보니 올바른 조회는 8건, 이 배선은 0건.
 *
 * 🔴 이 함수가 **따로 있는 이유**가 그것이다. 처음엔 이 조회가 `import.meta.main` 안에 있었고
 * 테스트는 같은 식을 **테스트 파일에 베껴 써서** 쟀다 — 그래서 진짜 줄을 `bookFrag`로 되돌려도
 * 테스트 10개가 그대로 초록이었다(검수 재현). 테스트가 지나가는 층과 결함이 사는 층이 달랐다.
 * 실행 경로와 테스트 경로가 **같은 함수**를 지나가게 두는 것이 유일한 방어다.
 */
export function resolveHelpersFor(
  theme: string, seed: number, i18n: Record<string, { label?: string }> | null,
): string[] {
  return helperPairForSeed(theme, seed).map((h: { id: string; label: string }) => i18n?.[h.id]?.label ?? h.label);
}

export type Collision = { book: string; page: number; helper: string; line: string };

/** 라벨에서 관사·수식어를 떼고 «부르는 낱말»만 남긴다 — the puppy → puppy. */
export const coreOf = (label: string) => label.replace(/^(the|a|an|their)\s+/i, "").trim();

export function findCollisions(
  books: Array<{ key: string; pages: string[]; helpers: string[] }>,
): Collision[] {
  const out: Collision[] = [];
  for (const b of books) {
    // 조력자 토큰이 없는 권은 그 이름이 꽂힐 일이 없다.
    if (!b.pages.some((p) => /%HELPER/.test(p))) continue;
    for (const h of b.helpers) {
      const core = coreOf(h);
      if (core.length < 3) continue;
      /* 🔴 `\b`는 **한글에 절대 안 걸린다** — `\w`가 `[A-Za-z0-9_]`라 한글 양옆엔 경계가 없다.
         그래서 한국어 패스가 통째로 «빈 0»이었다(영어의 bookFrag 오조회와 같은 클래스, 원인만 다르다).
         한국어는 조사가 붙어 늘어나므로(강아지**가**·강아지**와**) 부분 일치가 오히려 맞다.
         영어는 부분 일치면 doghouse가 dog로 잡히니 경계를 지킨다. */
      const esc = core.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const rx = /^[\x00-\x7F]+$/.test(core) ? new RegExp(`\\b${esc}\\b`, "i") : new RegExp(esc);
      b.pages.forEach((p, i) => {
        for (const l of p.split("\n")) {
          // 토큰이 있는 줄은 그 이름이 «조력자로서» 들어가는 자리다 — 충돌이 아니다.
          if (/%HELPER/.test(l)) continue;
          if (rx.test(l)) out.push({ book: b.key, page: i + 1, helper: h, line: l.trim() });
        }
      });
    }
  }
  return out;
}

if (import.meta.main) {
  const lang = process.argv[2] ?? "en";
  const dir = lang === "ko" ? BOOK_PROSE_DIR : `${BOOK_PROSE_DIR}/${lang}`;
  const AUTHORING_PAGE_COUNT = 10;
  const i18n = lang === "ko" ? null
    : JSON.parse(readFileSync(`docs/content/palette-i18n/${lang}.json`, "utf8")) as Record<string, { label?: string }>;
  const books = listProseFiles(dir, AUTHORING_PAGE_COUNT).map((f) => {
    const key = proseKeyOf(f, AUTHORING_PAGE_COUNT);
    const [theme, sk] = key.split("-");
    const seed = Number(sk[1]);
    const helpers = resolveHelpersFor(theme, seed, i18n);
    return { key, pages: (JSON.parse(readFileSync(`${dir}/${f}`, "utf8")) as { pages: string[] }).pages, helpers };
  });
  const all = findCollisions(books);
  const bad = all.filter((c) => !(keyOf(c) in REVIEWED_OK));
  const okd = all.length - bad.length;
  for (const c of bad) console.log(`  🔴 ${c.book} p${c.page} [조력자 «${c.helper}»]  ${c.line.slice(0, 76)}`);
  console.log(`${lang} ${books.length}권 — 조력자 이름이 선 자리 ${all.length}(사람이 판정해 둔 것 ${okd}) · 새 자리 ${bad.length}`);
  if (bad.length) {
    console.log("그 권의 조력자가 될 수 있는 이름이다 — 다른 인물이면 다르게 불러라(the dog next door 처럼).");
    console.log("같은 인물이라 괜찮다면 check_helper_collision.ts의 REVIEWED_OK에 **이유와 함께** 등재할 것.");
    process.exit(1);
  }
}
