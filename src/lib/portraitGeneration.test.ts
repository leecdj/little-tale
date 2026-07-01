import { test } from "node:test";
import assert from "node:assert/strict";
import { pickRandomStyleIdx } from "./portraitStyle.ts";

test("pickRandomStyleIdx: 경계 0/최대", () => {
  assert.equal(pickRandomStyleIdx(0), 0);
  assert.equal(pickRandomStyleIdx(0.999), 2); // MAX_STYLES=3 → idx 0..2
});

test("pickRandomStyleIdx: 중간값", () => {
  assert.equal(pickRandomStyleIdx(0.5), 1);
});

test("pickRandomStyleIdx: 범위 밖 rand 클램프", () => {
  assert.equal(pickRandomStyleIdx(1.5), 2);
  assert.equal(pickRandomStyleIdx(-1), 0);
});
