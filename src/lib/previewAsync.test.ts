import { test } from "node:test";
import assert from "node:assert/strict";
import {
  foregroundRange,
  backgroundRange,
  isTextLocked,
  toPriorPages,
} from "./previewAsync.ts";

// 미리보기 async 2+18 split: 포그라운드=무료 미리보기 N장, 백그라운드=나머지.
test("foregroundRange = 1..freePreviewPages", () => {
  assert.deepEqual(foregroundRange(2), { start: 1, end: 2 });
});

test("backgroundRange = (freePreviewPages+1)..total", () => {
  assert.deepEqual(backgroundRange(2, 20), { start: 3, end: 20 });
});

test("isTextLocked: pages beyond free preview are locked until paid", () => {
  assert.equal(isTextLocked(2, 2, false), false); // free page, unpaid
  assert.equal(isTextLocked(3, 2, false), true); // beyond free, unpaid → locked
  assert.equal(isTextLocked(3, 2, true), false); // beyond free, PAID → unlocked
  assert.equal(isTextLocked(1, 2, false), false); // cover-ish free page
});

test("toPriorPages maps to {pageNumber, storyText} the edge fn expects", () => {
  const rows = [
    { number: 1, content: "첫 장." },
    { number: 2, content: "둘째 장." },
  ];
  assert.deepEqual(toPriorPages(rows), [
    { pageNumber: 1, storyText: "첫 장." },
    { pageNumber: 2, storyText: "둘째 장." },
  ]);
});
