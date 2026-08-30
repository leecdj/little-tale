import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkConflictConcreteness,
  checkForeshadowPayoff,
  checkEndingMoralizing,
  checkDarkestBeat,
  validateOutline,
} from "./outlineValidators.ts";
import { anchorsFor } from "../storyStructure.ts";
import { STORYBOOK_PAGE_COUNT } from "../../storyPageCount.ts";

// 🔴 픽스처의 쪽 번호는 **그 장수의 앵커**에서 만든다. 15를 박아 두면 컷오버 때 이 파일이
//    붉어지는데 원인은 검증기가 아니라 픽스처다 — 그 오독이 진짜 결함을 덮는다(ADR-0047).
const A = anchorsFor();
const LAST = STORYBOOK_PAGE_COUNT;

// ── conflict concreteness (gate) ──
test("checkConflictConcreteness flags an abstract short conflict", () => {
  const iss = checkConflictConcreteness("용기 부족");
  assert.equal(iss?.severity, "gate");
  assert.equal(iss?.check, "conflictAbstract");
});
test("checkConflictConcreteness flags a bare abstraction token", () => {
  assert.equal(checkConflictConcreteness("거리감")?.check, "conflictAbstract");
});
test("checkConflictConcreteness flags a missing conflict", () => {
  assert.equal(checkConflictConcreteness("")?.check, "conflictMissing");
  assert.equal(checkConflictConcreteness(undefined)?.check, "conflictMissing");
});
test("checkConflictConcreteness flags a LONG abstract conflict (no length bypass)", () => {
  // reviewer [심각]#2: 25자+ 추상 갈등이 통과하던 버그
  assert.equal(
    checkConflictConcreteness("주인공이 자신감 부족으로 도전을 포기했다 결국 친구도 떠났다")?.check,
    "conflictAbstract",
  );
});
test("checkConflictConcreteness passes a concrete event conflict", () => {
  assert.equal(
    checkConflictConcreteness("별이가 노래하는 포도에 빠져 저녁 약속에 늦어 엄마가 걱정하고 서로 서먹해졌다"),
    null,
  );
});

// ── foreshadow plant ∧ payoff (gate) ──
test("checkForeshadowPayoff passes when a plant pays off near the climax", () => {
  const outline = [
    { page: 1, foreshadowing: { hint: "엄마가 흥얼거리는 노래", payoffPage: LAST } },
    { page: 2 },
  ];
  assert.equal(checkForeshadowPayoff(outline), null);
});
test("checkForeshadowPayoff flags when no page plants any foreshadow", () => {
  const outline = [{ page: 1 }, { page: 2, foreshadowing: { hint: "", payoffPage: 0 } }];
  const iss = checkForeshadowPayoff(outline);
  assert.equal(iss?.severity, "gate");
  assert.equal(iss?.check, "foreshadowMissing");
});
test("checkForeshadowPayoff flags a plant that pays off too early (not near climax)", () => {
  const outline = [{ page: 1, foreshadowing: { hint: "무언가", payoffPage: 3 } }];
  assert.equal(checkForeshadowPayoff(outline)?.check, "foreshadowPayoffPlacement");
});

// ── ending moralizing / telling (gate) ──
test("checkEndingMoralizing flags a telling coda", () => {
  const outline = [{ page: 20, beat: "그렇게 별이는 가족이라는 단어가 얼마나 큰지를 알게 되었답니다" }];
  const iss = checkEndingMoralizing(outline);
  assert.equal(iss?.severity, "gate");
  assert.equal(iss?.check, "endingMoralizing");
});
test("checkEndingMoralizing passes a scene coda", () => {
  const outline = [{ page: 20, beat: "창가에 놓인 마법의 꽃이 은은히 빛나고, 노래가 집 안에 번진다" }];
  assert.equal(checkEndingMoralizing(outline), null);
});

// ── darkest beat (log only — gameable, per panel) ──
test("checkDarkestBeat flags celebration on the darkest page but as log severity", () => {
  const outline = [{ page: A.darkest, beat: "노래에 맞춰 가족이 신나게 춤을 춰요" }];
  const iss = checkDarkestBeat(outline);
  assert.equal(iss?.check, "darkestBeatPositive");
  assert.equal(iss?.severity, "log");
});
test("checkDarkestBeat passes a genuinely dark beat", () => {
  const outline = [{ page: A.darkest, beat: "조용한 집, 식어 버린 저녁, 엄마의 걱정 어린 얼굴" }];
  assert.equal(checkDarkestBeat(outline), null);
});

// ── aggregator ──
test("validateOutline returns gate issues for a broken auto-outline", () => {
  const factPack = { storySpine: { conflict: "용기 부족" } };
  const outline = [
    { page: 12, beat: "가족이 춤을 춰요" },
    { page: 20, beat: "가족의 소중함을 깨달았어요" },
  ];
  const issues = validateOutline(outline, factPack);
  const gates = issues.filter((i) => i.severity === "gate").map((i) => i.check);
  assert.ok(gates.includes("conflictAbstract"));
  assert.ok(gates.includes("foreshadowMissing"));
  assert.ok(gates.includes("endingMoralizing"));
});
test("validateOutline returns no gate issues for a coherent outline", () => {
  const factPack = {
    storySpine: { conflict: "별이가 노래하는 포도에 빠져 저녁 약속에 늦어 엄마가 걱정하고 서먹해졌다" },
  };
  const outline = [
    { page: 1, foreshadowing: { hint: "엄마가 흥얼거리는 노래", payoffPage: LAST }, beat: "아침 부엌" },
    { page: A.darkest, beat: "조용한 집, 식어 버린 저녁, 엄마의 걱정 어린 얼굴" },
    { page: LAST, beat: "창가에 놓인 마법의 꽃이 은은히 빛나고, 노래가 집 안에 번진다" },
  ];
  assert.equal(validateOutline(outline, factPack).filter((i) => i.severity === "gate").length, 0);
});
