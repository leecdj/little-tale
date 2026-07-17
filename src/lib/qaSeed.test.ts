import test from "node:test";
import assert from "node:assert/strict";
import { seedFromSearch } from "./qaSeed.ts";

test("seedFromSearch: ?seed=0..3 → 시드 고정", () => {
  assert.equal(seedFromSearch("?seed=0"), 0);
  assert.equal(seedFromSearch("?seed=3"), 3);
  assert.equal(seedFromSearch("?foo=1&seed=2"), 2);
  assert.equal(seedFromSearch("?seed= 1 "), 1);
});

test("seedFromSearch: 미지정·범위밖·비정수 → null(랜덤 유지)", () => {
  assert.equal(seedFromSearch(""), null);
  assert.equal(seedFromSearch("?seed="), null);
  assert.equal(seedFromSearch("?seed=4"), null);
  assert.equal(seedFromSearch("?seed=-1"), null);
  assert.equal(seedFromSearch("?seed=1.5"), null);
  assert.equal(seedFromSearch("?seed=abc"), null);
});
