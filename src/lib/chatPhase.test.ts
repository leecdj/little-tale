import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  CHAT_PHASE_COUNT,
  getChatPhase,
  getChatPhaseStarIndex,
} from "./chatPhase.ts";

describe("getChatPhase — sprout (10)", () => {
  const level = "sprout" as const;
  const total = 10;

  test("phase boundaries match edge cumulative split", () => {
    assert.equal(getChatPhase(1, total, level), "A");
    assert.equal(getChatPhase(2, total, level), "B");
    assert.equal(getChatPhase(3, total, level), "C");
    assert.equal(getChatPhase(4, total, level), "C");
    assert.equal(getChatPhase(5, total, level), "D");
    assert.equal(getChatPhase(7, total, level), "D");
    assert.equal(getChatPhase(8, total, level), "E");
    assert.equal(getChatPhase(9, total, level), "E");
    assert.equal(getChatPhase(10, total, level), "F");
  });
});

describe("getChatPhase — strong (15)", () => {
  const level = "strong" as const;
  const total = 15;

  test("phase boundaries match edge cumulative split", () => {
    assert.equal(getChatPhase(1, total, level), "A");
    assert.equal(getChatPhase(2, total, level), "A");
    assert.equal(getChatPhase(3, total, level), "B");
    assert.equal(getChatPhase(5, total, level), "C");
    assert.equal(getChatPhase(8, total, level), "D");
    assert.equal(getChatPhase(11, total, level), "E");
    assert.equal(getChatPhase(14, total, level), "F");
    assert.equal(getChatPhase(15, total, level), "F");
  });
});

describe("getChatPhaseStarIndex", () => {
  test("returns 1..6 for ProgressStars", () => {
    assert.equal(getChatPhaseStarIndex(1, 10, "sprout"), 1);
    assert.equal(getChatPhaseStarIndex(10, 10, "sprout"), 6);
    assert.equal(getChatPhaseStarIndex(15, 15, "strong"), 6);
    assert.equal(CHAT_PHASE_COUNT, 6);
  });
});
