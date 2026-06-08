import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitizeHints, stripCharacterName } from "./hintSanitizer.ts";

test("stripCharacterName removes the name with a Korean subject particle", () => {
  assert.equal(stripCharacterName("별이가 다리를 건너", "별이"), "다리를 건너");
});
test("stripCharacterName removes a bare name occurrence", () => {
  assert.equal(stripCharacterName("루비 옆으로 가봐", "루비"), "옆으로 가봐");
});
test("stripCharacterName returns input unchanged when name is absent", () => {
  assert.equal(stripCharacterName("숲으로 가볼래", "별이"), "숲으로 가볼래");
});
test("stripCharacterName returns input unchanged when name is empty/undefined", () => {
  assert.equal(stripCharacterName("숲으로 가볼래", ""), "숲으로 가볼래");
  assert.equal(stripCharacterName("숲으로 가볼래", undefined), "숲으로 가볼래");
});

test("sanitizeHints strips name from each hint", () => {
  assert.deepEqual(
    sanitizeHints(["별이가 다리를 건너", "별이 옆으로"], "별이"),
    ["다리를 건너", "옆으로"],
  );
});
test("sanitizeHints replaces an identical second hint with a non-empty distinct fallback", () => {
  const out = sanitizeHints(["별이가 가봐", "별이 가봐"], "별이");
  assert.equal(out.length, 2);
  assert.notEqual(out[0], out[1]);
  assert.ok(out[1].length > 0);
});
test("sanitizeHints never returns an empty string", () => {
  const out = sanitizeHints(["별이", "별이"], "별이");
  assert.ok(out.every((h) => h.trim().length > 0));
});
