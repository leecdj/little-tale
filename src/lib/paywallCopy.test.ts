import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FALLBACK_AUTHOR_NAME,
  paywallAuthorLabel,
  coverByline,
  paywallParentFrame,
  lockedPageNumbers,
} from "./paywallCopy.ts";

test("paywallAuthorLabel: 실명은 '{이름} 작가님'", () => {
  assert.equal(paywallAuthorLabel("하늘"), "하늘 작가님");
  assert.equal(paywallAuthorLabel("  하늘  "), "하늘 작가님");
});

test("paywallAuthorLabel: 미입력·폴백은 '우리 작가님' ('어린 작가 작가님' 방지)", () => {
  assert.equal(paywallAuthorLabel(undefined), "우리 작가님");
  assert.equal(paywallAuthorLabel(""), "우리 작가님");
  assert.equal(paywallAuthorLabel("   "), "우리 작가님");
  assert.equal(paywallAuthorLabel(FALLBACK_AUTHOR_NAME), "우리 작가님");
});

test("paywallParentFrame: 실명/폴백", () => {
  assert.equal(paywallParentFrame("하늘"), "하늘의 첫 책");
  assert.equal(paywallParentFrame(undefined), "우리 아이의 첫 책");
  assert.equal(paywallParentFrame(FALLBACK_AUTHOR_NAME), "우리 아이의 첫 책");
});

test("lockedPageNumbers: 무료 2/전체 20 → 3..20 (18장)", () => {
  const pages = lockedPageNumbers(2, 20);
  assert.equal(pages.length, 18);
  assert.equal(pages[0], 3);
  assert.equal(pages[pages.length - 1], 20);
});

test("lockedPageNumbers: 경계값은 빈 배열", () => {
  assert.deepEqual(lockedPageNumbers(20, 20), []);
  assert.deepEqual(lockedPageNumbers(25, 20), []);
  assert.deepEqual(lockedPageNumbers(Number.NaN, 20), []);
});

test("lockedPageNumbers: 무료 0장이면 1..total", () => {
  const pages = lockedPageNumbers(0, 3);
  assert.deepEqual(pages, [1, 2, 3]);
});

test("coverByline: 폴백은 '어린 작가' ('어린 작가 작가' 방지), 이름 있으면 '{이름} 작가'", () => {
  assert.equal(coverByline(undefined), "어린 작가");
  assert.equal(coverByline("  "), "어린 작가");
  assert.equal(coverByline("어린 작가"), "어린 작가");
  assert.equal(coverByline("초코"), "초코 작가");
});
