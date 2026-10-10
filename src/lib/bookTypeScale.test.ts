import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  BOOK_RATIO,
  LEAF_REF,
  deskProseScale,
  isEnBook,
  phoneProseFontPx,
  tabletProseFontPx,
  PROSE_LINE_GAP_EM,
  PROSE_LINE_HEIGHT,
} from "./bookTypeScale.ts";

/** 리프 폭에서 본문 상자 치수를 뽑는다 — `TextPage`가 마크업으로 하는 것과 같은 계산. */
function boxOf(leaf: number, language?: string) {
  const s = deskProseScale(leaf, language);
  return { w: leaf - s.padLeftPx - s.padRightPx, h: leaf - s.padYPx * 2 - s.footPx, fontPx: s.fontPx };
}

test("기준 리프 576에서 확정 치수가 나온다 (본문 상자 492×512 · 한국어 24px · 영어 22px)", () => {
  const ko = deskProseScale(LEAF_REF);
  assert.equal(ko.fontPx, 24);
  assert.equal(ko.padLeftPx, 52);
  assert.equal(ko.padRightPx, 32);
  assert.equal(ko.padYPx, 16);
  assert.equal(ko.footPx, 32);
  assert.equal(deskProseScale(LEAF_REF, "en").fontPx, 22);

  const box = boxOf(LEAF_REF);
  assert.equal(box.w, 492);
  assert.equal(box.h, 512);
});

/**
 * 🔴 좌우가 같아지면 «너무 왼쪽에 붙어 답답하다»(편집장 2026-09-04)로 되돌아간다.
 *    `TextPage`는 펼침의 오른쪽 종이라 왼쪽이 책등이고, 실물 책은 그쪽을 더 넓게 잡는다.
 */
test("책등(왼쪽) 여백이 바깥보다 넓다 — 대칭으로 되돌리면 잡힌다", () => {
  for (const L of [360, 480, 576]) {
    const s = deskProseScale(L);
    assert.ok(s.padLeftPx > s.padRightPx, `리프 ${L}: 책등 ${s.padLeftPx} ≤ 바깥 ${s.padRightPx}`);
  }
  assert.ok(BOOK_RATIO.padLeft > BOOK_RATIO.padRight);
});

/**
 * 🔴 이 파일이 존재하는 이유 그 자체. 편집장 요구는 「데스크톱에는 글을 보기 위한 스크롤이
 * **절대** 없어야 한다」였고, 그것이 성립하는 조건은 **상자와 글자가 같은 비율로 움직이는
 * 것**이다. 비율이 리프마다 달라지면 어느 창 크기에서는 넘친다(고정 px가 그랬다 —
 * 리프 508에서 2.71%, 440에서 24.2%).
 */
test("비율 불변: 리프가 바뀌어도 «글자 대비 상자» 비율이 같다", () => {
  const leaves = [360, 400, 440, 480, 508, 528, 540, 560, 576];
  for (const lang of [undefined, "en"]) {
    const perLine = leaves.map((L) => {
      const b = boxOf(L, lang);
      // 상자에 들어가는 «줄 수»와 «한 줄 글자 수»가 비율로 고정되는지 — 둘 다 상자/글자다
      return { L, rows: b.h / b.fontPx, cols: b.w / b.fontPx };
    });
    const base = perLine[perLine.length - 1];
    for (const p of perLine) {
      assert.ok(
        Math.abs(p.rows - base.rows) < 0.35,
        `리프 ${p.L}(${lang ?? "ko"}) 줄 수용량 ${p.rows.toFixed(2)} ≠ 기준 ${base.rows.toFixed(2)}`,
      );
      assert.ok(
        Math.abs(p.cols - base.cols) < 0.35,
        `리프 ${p.L}(${lang ?? "ko"}) 한 줄 글자수 ${p.cols.toFixed(2)} ≠ 기준 ${base.cols.toFixed(2)}`,
      );
    }
  }
});

test("영어는 한국어보다 작다 — 영어 줄이 1.7배 길기 때문", () => {
  for (const L of [360, 480, 576]) {
    assert.ok(deskProseScale(L, "en").fontPx < deskProseScale(L).fontPx);
  }
  assert.ok(phoneProseFontPx("en") < phoneProseFontPx());
  assert.equal(phoneProseFontPx(), 19); // 2026-10-11 편집장 «한 사이즈 크게» 17→19
  assert.equal(phoneProseFontPx("en"), 18);
});

/**
 * 🔴 **태블릿이 폰보다 커야 한다.** 종전 펼침 판형에서 아이패드 본문이 16.04px로
 *    폰(17px)보다 **작았다** — 큰 기기가 더 작게 보이던 그 역전이 판형을 바꾼 이유의 절반이다.
 *    태블릿 값을 폰과 같게 되돌리면(=폰 값 재사용) 종이의 절반이 비고, 여기서 잡힌다.
 */
test("태블릿 세로 본문이 폰보다 크다 — 큰 기기가 더 작게 보이면 안 된다", () => {
  assert.ok(tabletProseFontPx() > phoneProseFontPx(), "한국어");
  assert.ok(tabletProseFontPx("en") > phoneProseFontPx("en"), "영어");
  assert.equal(tabletProseFontPx(), 20);
  assert.equal(tabletProseFontPx("en"), 19);
  // 영어가 1px 작은 규칙은 폰과 같다 — 한쪽만 바뀌면 두 판형의 규칙이 갈린다
  assert.equal(tabletProseFontPx() - tabletProseFontPx("en"), phoneProseFontPx() - phoneProseFontPx("en"));
});

test("leafPx가 없으면 기준값(576)으로 떨어진다 — 조용히 0px이 되지 않는다", () => {
  for (const bad of [undefined, 0, -10, Number.NaN]) {
    const s = deskProseScale(bad as number | undefined);
    assert.equal(s.fontPx, 24, `leafPx=${String(bad)}`);
    assert.ok(s.footPx > 0 && s.padLeftPx > 0 && s.padRightPx > 0);
  }
});

test("쪽번호 글자는 9px 아래로 내려가지 않는다 (아주 작은 리프에서도)", () => {
  assert.ok(deskProseScale(200).footFontPx >= 9);
  assert.ok(deskProseScale(120).footFontPx >= 9);
});

test("isEnBook은 프로젝트 규약(language === 'en')만 참으로 본다", () => {
  assert.equal(isEnBook("en"), true);
  assert.equal(isEnBook("ko"), false);
  assert.equal(isEnBook(undefined), false);
  assert.equal(isEnBook("EN"), false, "대문자는 서버가 안 보낸다 — 조용히 넓히지 않는다");
});

/**
 * 비율의 분자는 문서·주석·아티팩트에 «리프 576일 때 몇 px»로 적혀 있다.
 * 숫자를 한쪽만 고치면 그 표가 거짓이 되므로 여기서 잠근다.
 */
test("비율 분자가 문서에 적힌 px와 일치한다", () => {
  assert.equal(BOOK_RATIO.fontKo * LEAF_REF, 24);
  assert.equal(BOOK_RATIO.fontEn * LEAF_REF, 22);
  assert.equal(BOOK_RATIO.padLeft * LEAF_REF, 52);
  assert.equal(BOOK_RATIO.padRight * LEAF_REF, 32);
  assert.equal(BOOK_RATIO.padY * LEAF_REF, 16);
  assert.equal(BOOK_RATIO.foot * LEAF_REF, 32);
  assert.equal(PROSE_LINE_HEIGHT, 1.55);
  assert.equal(PROSE_LINE_GAP_EM, 0.28);
});

/**
 * 🔴 계약 게이트: 이 보장은 「아이 이름 12자」를 최악 입력으로 잡고 잰 것이다.
 * `NAME_MAX`를 올리면 더 긴 이름이 들어와 표가 무효가 된다 — 그때 다시 재라고 붉힌다.
 */
test("최악 입력 전제(NAME_MAX=12)가 그대로다", async () => {
  const src = await readFile(new URL("../components/BookCreationCard.tsx", import.meta.url), "utf8");
  assert.match(
    src,
    /const NAME_MAX = 12/,
    "이름 상한이 바뀌었다 — bookTypeScale.ts의 넘침 0% 실측을 다시 재야 한다",
  );
});

/** 조판을 리프에 묶어 두는 배선이 살아 있는지 — prop이 사라지면 보장도 사라진다. */
test("TextPage가 leafPx를 받아 비율 조판을 쓴다", async () => {
  const src = await readFile(new URL("../components/book/BookPages.tsx", import.meta.url), "utf8");
  assert.match(src, /deskProseScale\(/, "TextPage가 비율 조판을 안 쓰면 창을 줄일 때 넘친다");
  assert.match(src, /leafPx/, "리프 크기를 못 받으면 비율이 기준값에 고정된다");
});
