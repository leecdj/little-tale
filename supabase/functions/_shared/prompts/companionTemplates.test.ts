import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeVerbSlot, normalizeNounSlot, renderTier2Turn, renderTier1Turn, fallbackSlotsFor } from "./companionTemplates.ts";
import { goalPairForSeed, challengeSetV2For } from "./companionPalette.ts";

test("normalizeVerbSlot: -자 통과·-기 변환·이모지 제거·불가 null", () => {
  assert.equal(normalizeVerbSlot("나뭇잎 배 띄우자"), "나뭇잎 배 띄우자");
  assert.equal(normalizeVerbSlot("반딧불이 모으기"), "반딧불이 모으자");
  assert.equal(normalizeVerbSlot("✨ 춤추자!"), "춤추자");
  assert.equal(normalizeVerbSlot("손전등"), null); // 명사 단독 차단
});
test("normalizeNounSlot: 한글 종결·길이", () => {
  assert.equal(normalizeNounSlot("커다란 버섯"), "커다란 버섯");
  assert.equal(normalizeNounSlot("mushroom3"), null);
  assert.equal(normalizeNounSlot("아주아주아주아주 길고 긴 버섯 이름"), null);
});
test("renderTier2Turn 탐색: 질문과 카드가 같은 슬롯 — 문법 짝 보장", () => {
  const r = renderTier2Turn("탐색", 2, 0, {
    optionA: { text: "반짝이는 벌레", emoji: "✨" }, optionB: { text: "커다란 버섯", emoji: "🍄" },
  });
  assert.ok(r);
  assert.ok(r!.questionBubble.includes("반짝이는 벌레") && r!.questionBubble.includes("커다란 버섯"));
  assert.ok(/[?？]$/.test(r!.questionBubble));
  assert.equal(r!.choices[0].display, "✨ 반짝이는 벌레 먼저 보자!");
  assert.equal(r!.choices[0].value, "반짝이는 벌레 먼저 보기");
  assert.equal(r!.choices[0].id, "t2.q2.a");
});
test("renderTier2Turn 인사놀이: verb 슬롯", () => {
  const r = renderTier2Turn("인사놀이", 1, 0, {
    optionA: { text: "나뭇잎 배 띄우자", emoji: "🍃" }, optionB: { text: "노래 부르자", emoji: "🎵" },
  });
  assert.equal(r!.choices[1].display, "🎵 노래 부르자!");
  assert.ok(/[?？]$/.test(r!.questionBubble));
});
test("renderTier1Turn 목표선택: 팔레트 저작분 그대로 + 질문에 두 label", () => {
  const pair = goalPairForSeed("adventure", 0);
  const r = renderTier1Turn("목표선택", 0, { pair });
  assert.ok(r.questionBubble.includes(pair[0].label) && r.questionBubble.includes(pair[1].label));
  assert.equal(r.choices[0].display, pair[0].display);
  assert.equal(r.choices[0].id, pair[0].id);
});
test("renderTier1Turn 위기해결: crisisQuestion + solutions", () => {
  const set = challengeSetV2For("adventure", 1, 0);
  const r = renderTier1Turn("위기해결", 0, { set });
  assert.equal(r.questionBubble, set.crisisQuestion);
  assert.equal(r.choices[1].id, set.solutions[1].id);
});
test("fallbackSlotsFor: 항상 유효 슬롯 2개(대본 소품 기반)", () => {
  const s = fallbackSlotsFor("탐색", "adventure", 0, ["나뭇잎", "새"]);
  assert.ok(normalizeNounSlot(s.optionA.text));
  assert.notEqual(s.optionA.text, s.optionB.text);
});
test("normalizeVerbSlot: 자-종결 명사 차단 (Critical fix)", () => {
  assert.equal(normalizeVerbSlot("사자"), null);
  assert.equal(normalizeVerbSlot("피자"), null);
  assert.equal(normalizeVerbSlot("의자"), null);
  assert.equal(normalizeVerbSlot("가자"), null);            // 2자 bare — 길이 가드
  assert.equal(normalizeVerbSlot("신나게 춤추자"), "신나게 춤추자");
  assert.equal(normalizeVerbSlot("사자를 보자"), "사자를 보자"); // 중간 명사는 OK
});
test("fallbackSlotsFor: 음수 시드·불량 props에도 항상 유효", () => {
  const s = fallbackSlotsFor("탐색", "adventure", -1, ["🍄", "x9"]);
  assert.ok(normalizeNounSlot(s.optionA.text));
  assert.ok(normalizeNounSlot(s.optionB.text));
  assert.notEqual(s.optionA.text, s.optionB.text);
});
test("fallbackSlotsFor: prop가 배경과 같아도 중복 슬롯 없음 (floor 보장)", () => {
  const s = fallbackSlotsFor("탐색", "adventure", 0, ["시냇가"]);
  assert.notEqual(s.optionA.text, s.optionB.text);
  assert.ok(renderTier2Turn("탐색", 2, 0, s));
  assert.equal(normalizeVerbSlot("그림자"), null);
});
