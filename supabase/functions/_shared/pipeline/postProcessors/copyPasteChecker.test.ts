import { test } from "node:test";
import assert from "node:assert/strict";
import { findCopyPastePages } from "./copyPasteChecker.ts";

test("flags a page that contains a long verbatim child answer", () => {
  const pages = [{ pageNumber: 5, storyText: "별이는 다리를 건너서 큰 성으로 갔어요." }];
  const answers = ["다리를 건너서 큰 성으로"];
  const flagged = findCopyPastePages(pages, answers, 8);
  assert.deepEqual(flagged.map((f) => f.pageNumber), [5]);
});

test("does not flag when only short fragments overlap", () => {
  const pages = [{ pageNumber: 1, storyText: "별이는 환하게 웃었어요." }];
  const answers = ["웃었어"];
  assert.deepEqual(findCopyPastePages(pages, answers, 8), []);
});

test("ignores empty answers", () => {
  const pages = [{ pageNumber: 1, storyText: "별이는 걸었어요." }];
  assert.deepEqual(findCopyPastePages(pages, ["", "  "], 8), []);
});
