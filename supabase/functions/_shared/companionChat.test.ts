import { test } from "node:test";
import assert from "node:assert/strict";
import { stripCompanionAddress, getAngleForTurn, phaseLocalIndex, buildCompanionGuide, buildCompanionHintGuide } from "./companionChat.ts";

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

test("companion guide: 아이 이름을 호칭에 넣음 + in-world 지시", () => {
  const g = buildCompanionGuide({ level: "sprout", phase: "D", index: 0, childName: "별이", isLastQuestion: false });
  assert.match(g, /별이/, "아이 이름 호칭");
  assert.match(g, /역할|의지|앞장|도와|무서/, "② 역할역전 지침(D0)");
  assert.match(g, /관찰자|취조|다음에 뭐/, "취조 금지 명시");
});

test("companion guide: ④ 예측깨기는 선택 존중 + 결과만 트위스트 명시", () => {
  const g = buildCompanionGuide({ level: "sprout", phase: "D", index: 2, childName: "별이", isLastQuestion: false });
  assert.match(g, /선택.*존중|고른.*반영/, "선택 존중");
  assert.match(g, /결과|예상 밖|유쾌/, "결과 트위스트");
  assert.match(g, /선택 자체를 뒤집지|의미없네.*금지/, "선택 뒤집기 금지 명시");
});

test("companion guide: 쉼표 턴(각도 없음)도 루비 화자 + ① 유지", () => {
  const g = buildCompanionGuide({ level: "sprout", phase: "C", index: 0, childName: "별이", isLastQuestion: false });
  assert.match(g, /별이/, "이름 유지");
  assert.match(g, /물성|감각|되돌/, "① 즉각반영 상시 지침");
});

test("companion guide: 마지막 질문이면 마무리 지시", () => {
  const g = buildCompanionGuide({ level: "sprout", phase: "F", index: 0, childName: "별이", isLastQuestion: true });
  assert.match(g, /마지막|마무리/, "마지막 마무리 지시");
});

test("companion hint: ③공모 턴은 속삭임 선택지 톤", () => {
  const g = buildCompanionHintGuide("sprout", "C", 1); // C1=conspiracy
  assert.match(g, /속삭|비밀|작전/, "공모 톤");
  assert.match(g, /정답 아니|예시|발산|서로 다른/, "발산 예시 계승");
});

test("companion hint: ⑤리추얼 턴은 외칠 선택지 톤", () => {
  const g = buildCompanionHintGuide("sprout", "B", 0); // B0=ritual
  assert.match(g, /외치|주문/, "리추얼 톤");
  assert.match(g, /정답 아니|예시|발산|서로 다른/, "발산 예시 계승");
});

test("companion hint: 각도 없는 쉼표 턴도 발산 예시 룰 포함", () => {
  const g = buildCompanionHintGuide("sprout", "C", 0); // C0=빈 배열(쉼표)
  assert.match(g, /정답 아니|예시|발산|서로 다른/, "발산 예시 기본 포함");
  // 쉼표 턴에는 각도별 tone 지시 없음(속삭임·외치기 지시 — "주문"은 타입정합 예시로 본문에 포함됨).
  assert.ok(!/속삭임 비밀 작전|외칠 말 선택지/.test(g), "쉼표 턴에는 각도 tone 지시 없음");
});

test("companion hint: 화자 명확(아이가 주인공에게) + 타입정합 명시", () => {
  const g = buildCompanionHintGuide("sprout", "C", 0);
  assert.match(g, /주인공에게|아이가.*해주는|~해봐/, "화자=아이→주인공");
  assert.match(g, /질문.*형식|타입.*맞|같은 종류/, "hint 타입=question 타입");
});

test("companion hint: 구어체 강제 + 과거형/결과 금지 명시", () => {
  const g = buildCompanionHintGuide("sprout", "C", 0);
  assert.ok(/아동 구어체|평서문.*금지/.test(g), "구어체");
  assert.ok(/과거형|결과|되었어|스포/.test(g), "반스포일러(과거형/결과 금지)");
});
