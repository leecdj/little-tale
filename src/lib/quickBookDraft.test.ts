import { test } from "node:test";
import assert from "node:assert/strict";
import { isQuickParentBook, markQuickParentBook } from "./quickBookDraft.ts";

test("1분 책 표시 — 초안이면 주소 없는 책 화면에서만, DB에 들어가면 그 id의 책만", () => {
  const m = new Map<string, string>();
  const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  assert.equal(isQuickParentBook(s, undefined), false);
  markQuickParentBook(s);
  assert.equal(isQuickParentBook(s, undefined), true);
  assert.equal(isQuickParentBook(s, "book-x"), false);
  s.setItem("dbStoryId", "book-q");
  markQuickParentBook(s, "book-q");
  assert.equal(isQuickParentBook(s, "book-q"), true); // 결제 취소로 /preview/book-q 복귀
  assert.equal(isQuickParentBook(s, undefined), true);
});

test("🔴 같은 탭에서 책장의 다른 책을 열면 그 책은 어른 확인을 건너뛰지 않는다(검수 지적)", () => {
  const m = new Map<string, string>();
  const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  markQuickParentBook(s, "book-q");
  s.setItem("dbStoryId", "book-x"); // 책장에서 연 책이 dbStoryId를 덮었다
  assert.equal(isQuickParentBook(s, "book-x"), false);
  assert.equal(isQuickParentBook(s, undefined), false);
});
