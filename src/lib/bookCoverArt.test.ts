import { test } from "node:test";
import assert from "node:assert/strict";
import { bookCoverSrc } from "./bookCoverArt.ts";

test("bookCoverSrc: 0(빈 표지)=null · 1~4=경로 · 클램프 · 방어", () => {
  assert.equal(bookCoverSrc(0), null); // 빈 첫 페이지 — 그림 없음
  assert.equal(bookCoverSrc(1), "/assets/covers/book-cover-1.webp");
  assert.equal(bookCoverSrc(4), "/assets/covers/book-cover-4.webp");
  assert.equal(bookCoverSrc(5), "/assets/covers/book-cover-4.webp"); // 5→4 클램프(대화 구간 최대 4, 5는 Q10 피날레)
  assert.equal(bookCoverSrc(9), "/assets/covers/book-cover-4.webp"); // 상한 방어
  assert.equal(bookCoverSrc(-2), null); // 하한 방어
  assert.equal(bookCoverSrc(2.7), "/assets/covers/book-cover-2.webp"); // trunc
});
