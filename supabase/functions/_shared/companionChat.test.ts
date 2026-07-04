import { test } from "node:test";
import assert from "node:assert/strict";
import { stripCompanionAddress } from "./companionChat.ts";

test("strip: 아이 실명 + 조사 제거 (호격 '야')", () => {
  const out = stripCompanionAddress("별이야, 손전등을 켜줘!", "별이");
  assert.ok(!out.includes("별이"), "이름 제거");
  assert.match(out, /손전등을 켜줘/, "나머지 문장 보존");
});
test("strip: 주격 '별이가' → 이름 제거(유령 인물 방지)", () => {
  const out = stripCompanionAddress("별이가 문을 열었어", "별이");
  assert.ok(!out.includes("별이"), "주격도 제거");
});
test("strip: 2인칭 '네가' 중립화", () => {
  const out = stripCompanionAddress("네가 앞장서줘", "별이");
  assert.ok(!/네가|너의|널\b/.test(out), "2인칭 제거");
});
test("strip: 단어 내부 이름은 미제거 (꿈꾸는 별이야 → 야 버그 방지)", () => {
  const out = stripCompanionAddress("꿈꾸는 별이야기", "별이");
  assert.match(out, /꿈꾸는 별이야기/, "단어 내부 미제거");
});
test("strip: childName 없으면 원문 그대로", () => {
  assert.equal(stripCompanionAddress("안녕", undefined), "안녕");
  assert.equal(stripCompanionAddress("안녕", ""), "안녕");
});
