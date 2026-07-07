import { test } from "node:test";
import assert from "node:assert/strict";
import {
  computeLastFreeFlipIndex,
  computeTotalFlipPages,
  flipIndexToStoryPage,
  storyPageToFlipIndex,
} from "./previewFlipIndex.ts";

test("desktop: flip index maps image+text pairs", () => {
  const total = computeTotalFlipPages(20, false);
  assert.equal(total, 42);
  assert.equal(flipIndexToStoryPage(1, total, false), 1);
  assert.equal(flipIndexToStoryPage(2, total, false), 1);
  assert.equal(flipIndexToStoryPage(3, total, false), 2);
  assert.equal(storyPageToFlipIndex(2, false), 3);
});

test("mobile spread: one flip per story page", () => {
  const total = computeTotalFlipPages(20, true);
  assert.equal(total, 22);
  assert.equal(flipIndexToStoryPage(1, total, true), 1);
  assert.equal(flipIndexToStoryPage(2, total, true), 2);
  assert.equal(storyPageToFlipIndex(3, true), 3);
  assert.equal(computeLastFreeFlipIndex(2, true), 2);
  assert.equal(computeLastFreeFlipIndex(2, false), 4);
});
