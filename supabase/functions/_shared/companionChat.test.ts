import { test } from "node:test";
import assert from "node:assert/strict";
import { stripCompanionAddress, getAngleForTurn, phaseLocalIndex } from "./companionChat.ts";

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
  assert.ok(!/네가|너의|널/.test(out), "2인칭 제거");
});
test("strip: 단어 내부 이름은 미제거 (꿈꾸는 별이야 → 야 버그 방지)", () => {
  const out = stripCompanionAddress("꿈꾸는 별이야기", "별이");
  assert.match(out, /꿈꾸는 별이야기/, "단어 내부 미제거");
});
test("strip: childName 없으면 원문 그대로", () => {
  assert.equal(stripCompanionAddress("안녕", undefined), "안녕");
  assert.equal(stripCompanionAddress("안녕", ""), "안녕");
});

test("phaseLocalIndex: Sprout Q5 = D의 0번째", () => {
  const r = phaseLocalIndex("sprout", 5); // A1 B1 C2 → D는 5~7
  assert.equal(r.phase, "D");
  assert.equal(r.index, 0);
});
test("phaseLocalIndex: Sprout Q7 = D의 2번째", () => {
  assert.deepEqual(phaseLocalIndex("sprout", 7), { phase: "D", index: 2 });
});
test("phaseLocalIndex: Strong Q8 = D의 0번째", () => {
  // Strong A2 B2 C3 = 7 → D는 8~10
  assert.deepEqual(phaseLocalIndex("strong", 8), { phase: "D", index: 0 });
});
test("각도 스케줄 Sprout: D 아크 ② → ⑤ → ④", () => {
  assert.deepEqual(getAngleForTurn("sprout", "D", 0), ["roleReversal"]);
  assert.deepEqual(getAngleForTurn("sprout", "D", 1), ["ritual"]);
  assert.deepEqual(getAngleForTurn("sprout", "D", 2), ["predictionBreak"]);
});
test("각도 스케줄 Sprout: C 0=쉼표, 1=공모", () => {
  assert.deepEqual(getAngleForTurn("sprout", "C", 0), []);
  assert.deepEqual(getAngleForTurn("sprout", "C", 1), ["conspiracy"]);
});
test("각도 cap Sprout: ④예측깨기 정확히 1회(정점만)", () => {
  const all: Angle[] = [];
  for (let q = 1; q <= 10; q++) { const { phase, index } = phaseLocalIndex("sprout", q); all.push(...getAngleForTurn("sprout", phase, index)); }
  assert.equal(all.filter((a) => a === "predictionBreak").length, 1, "Sprout ④ cap=1");
  assert.equal(all.filter((a) => a === "ritual").length, 2, "Sprout ⑤ cap=2(후렴)");
});
test("각도 cap Strong: ④예측깨기 3~4회, ⑤리추얼 1회", () => {
  const all: Angle[] = [];
  for (let q = 1; q <= 15; q++) { const { phase, index } = phaseLocalIndex("strong", q); all.push(...getAngleForTurn("strong", phase, index)); }
  const four = all.filter((a) => a === "predictionBreak").length;
  assert.ok(four >= 3 && four <= 4, `Strong ④ cap 3~4, got ${four}`);
  assert.equal(all.filter((a) => a === "ritual").length, 1, "Strong ⑤ cap=1");
});

type Angle = "immediate" | "roleReversal" | "conspiracy" | "predictionBreak" | "ritual";
