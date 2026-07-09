import { test } from "node:test";
import assert from "node:assert/strict";
import { simulateFriendshipBook, findHelperPages } from "./poc_side_char_consistency.ts";

test("friendship 책 시뮬레이션 → helper 라벨·등장 페이지 추출", () => {
  const { book, helperLabel } = simulateFriendshipBook(0);
  assert.ok(helperLabel && helperLabel.length > 0, "helperLabel 비어있으면 안 됨");
  assert.ok(Array.isArray(book.outline20) && book.outline20.length === 20);

  const pages = findHelperPages(book.outline20, helperLabel);
  assert.ok(pages.length >= 3, `helper 등장 페이지 3장 이상 기대, 실제 ${pages.length}`);
  for (const p of pages) {
    assert.ok(p.beat.includes(helperLabel), `p${p.page} beat에 helper 라벨 포함해야`);
    assert.ok(p.page >= 1 && p.page <= 20);
  }
});
