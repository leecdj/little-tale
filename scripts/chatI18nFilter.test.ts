import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyEntry } from "./chatI18nFilter.ts";

/**
 * 생성기가 «어떤 줄을 굽고 어떤 줄을 버리는가»의 회귀 가드.
 * 이 판정이 조용히 틀리면 옛 영어가 새 한국어 문장에 재부착된다 —
 * 키가 사라지는 것(시끄럽다)보다 나쁜 **«확신에 찬 오역»**이다.
 */
const LIVE = new Map([["adventure.play.0.display", "🥾 신발 끈 꽉 묶고 출발!"]]);

test("정상 — 원문이 그대로면 굽는다", () => {
  const v = classifyEntry("adventure.play.0.display",
    { ko: "🥾 신발 끈 꽉 묶고 출발!", en: "Tie my shoelaces tight and go!" }, "en", LIVE);
  assert.deepEqual(v, { kind: "alive", text: "Tie my shoelaces tight and go!" });
});

test("원문 불일치 — 버린다 (한국어를 고치면 그 번역은 «다시 옮길 것»이 된다)", () => {
  const v = classifyEntry("adventure.play.0.display",
    { ko: "옛날 원문", en: "Stale translation" }, "en", LIVE);
  assert.equal(v.kind, "stale");
  if (v.kind === "stale") { assert.equal(v.was, "옛날 원문"); assert.equal(v.now, "🥾 신발 끈 꽉 묶고 출발!"); }
});

test("팔레트에 없는 키 — orphan (저작이 죽어 있다)", () => {
  const v = classifyEntry("adventure.ghost.key", { ko: "x", en: "Orphan" }, "en", LIVE);
  assert.equal(v.kind, "orphan");
});

test("번역이 비어 있으면 empty — 한국어로 폴백(정상, 절반만 옮긴 상태를 허용한다)", () => {
  for (const raw of [{ ko: "🥾 신발 끈 꽉 묶고 출발!", en: "" }, { ko: "🥾 신발 끈 꽉 묶고 출발!" }, {}]) {
    assert.equal(classifyEntry("adventure.play.0.display", raw, "en", LIVE).kind, "empty");
  }
});

test("구형 저작(문자열)은 대조 없이 굽는다 — 막을 근거가 없다", () => {
  const v = classifyEntry("adventure.play.0.display", "Legacy string form", "en", LIVE);
  assert.deepEqual(v, { kind: "alive", text: "Legacy string form" });
});

test("ko를 안 적었으면 대조하지 않는다 (새 저작은 항상 적는다)", () => {
  const v = classifyEntry("adventure.play.0.display", { en: "No snapshot" }, "en", LIVE);
  assert.deepEqual(v, { kind: "alive", text: "No snapshot" });
});
