import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyOpener, deriveUsedOpeners, buildOpenerExclusion } from "./openerVariety.ts";

test("classifyOpener classifies 어떤", () => {
  assert.equal(classifyOpener("어떤 동물을 만났을까?"), "어떤");
});
test("classifyOpener classifies 어디", () => {
  assert.equal(classifyOpener("어디로 가볼까?"), "어디");
});
test("classifyOpener returns null for an unrecognized opener", () => {
  assert.equal(classifyOpener("별이는 길을 걸었어."), null);
});

test("deriveUsedOpeners collects distinct opener types from prior questions", () => {
  assert.deepEqual(
    deriveUsedOpeners(["어떤 동물을 만났을까?", "어떤 소리가 들렸을까?", "어디로 가볼까?"]),
    ["어떤", "어디"],
  );
});

test("buildOpenerExclusion bans an opener used 2+ times", () => {
  const text = buildOpenerExclusion(["어떤 동물을?", "어떤 소리가?", "어디로?"]);
  assert.ok(text.includes("어떤"));
});
test("buildOpenerExclusion returns empty string when nothing repeats", () => {
  assert.equal(buildOpenerExclusion(["어떤 동물을?", "어디로?"]), "");
});
