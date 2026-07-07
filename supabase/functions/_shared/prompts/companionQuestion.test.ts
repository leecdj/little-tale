import { test } from "node:test";
import assert from "node:assert/strict";
import { themeAnchor, renderCompanionRecent, buildCompanionSystemBaseV2, buildCompanionTurnGuideV2 } from "./companionQuestion.ts";
import { deriveGameStateV2 } from "./companionGameState.ts";
import { buildDefaultScenePlan } from "./companionScenePlan.ts";

// ── renderCompanionRecent (Phase 1a: 상태-기억상실 방지) ──────────────────────
test("renderCompanionRecent: 캐릭터 자기 직전 say(question)까지 포함 — 아이 답만이 아님", () => {
  const prev = [
    { question: "안녕! 나는 루비야! 뭐 하고 놀까?", answer: "나무 사이로 가보자" },
    { question: "드디어 인형을 구출했어! 어떻게 축하할까?", answer: "다 같이 춤추자" },
  ];
  const out = renderCompanionRecent(prev, "sprout");
  assert.match(out, /나:/); // 캐릭터 자기 say 렌더
  assert.match(out, /구출했어/); // 직전 say 내용 포함(되감김 방지 근거)
  assert.match(out, /다 같이 춤추자/); // 아이 선택도 포함
  assert.match(out, /이미 이룬 건 다시 하지 마/); // 재추적 금지 지시
});
test("renderCompanionRecent: 빈 입력 안전 + say 40자 클립", () => {
  assert.equal(renderCompanionRecent([], "sprout"), "");
  const longSay = "가".repeat(80);
  const out = renderCompanionRecent([{ question: longSay, answer: "응" }], "sprout");
  assert.ok(out.includes("…")); // 40자 초과 클립
});

// ── themeAnchor (보존) ────────────────────────────────────────────────────────

test("themeAnchor: 6테마 각각 다른 문자열 + 폴백", () => {
  assert.ok(themeAnchor("magic").includes("마법"));
  assert.ok(themeAnchor("friendship").includes("우정") || themeAnchor("friendship").includes("함께"));
  assert.notEqual(themeAnchor("magic"), themeAnchor("adventure"));
  assert.ok(themeAnchor("nature").includes("자연") || themeAnchor("nature").includes("숲"));
  assert.ok(themeAnchor("family").includes("가족"));
  assert.ok(themeAnchor("growth").includes("배움") || themeAnchor("growth").includes("성장"));
  assert.equal(themeAnchor("존재안함"), themeAnchor("adventure")); // 안전 폴백
});

// ── V2 — say+slots 계약 + 장면 스크립트 ─────────────────────────────────────────

test("V2 static base: 캐싱 프리픽스 하한(한글 1자≈1토큰 근사, 1600자 플로어) + 계약 키워드", () => {
  const base = buildCompanionSystemBaseV2();
  assert.ok(base.length >= 1600, `${base.length}자 — D5 캐싱 하한 미달 위험`);
  for (const kw of ["say", "slots", "물음표", "1인칭", "JSON"]) assert.ok(base.includes(kw), kw);
});
test("V2 turn guide: 장면 컨텍스트 주입 + 비트 강제 셋업 부재", () => {
  const plan = buildDefaultScenePlan("adventure", 0);
  const state = deriveGameStateV2([], "adventure", 0);
  const g1 = buildCompanionTurnGuideV2({ questionNumber: 1, heroName: "코코", childName: "지은", theme: "adventure", plan, state, variationSeed: 0 });
  assert.ok(g1.includes(plan.scenes[0].stage));
  assert.ok(!g1.includes("웃긴 생각")); // 구 강제 셋업 지시 제거 확인
});
test("V2 turn guide Q5(Tier1 위기): 위기·causalLine·슬롯 지시 없음", () => {
  const plan = buildDefaultScenePlan("adventure", 0);
  const answers = [
    { question: "q1", answer: "a1" }, { question: "q2", answer: "a2" },
    { question: "q3", answer: "보물 찾기", optionId: "adventure.goal.0" },
    { question: "q4", answer: "강아지랑 함께 가기", optionId: "adventure.helper.0" },
  ];
  const state = deriveGameStateV2(answers, "adventure", 0);
  const g5 = buildCompanionTurnGuideV2({ questionNumber: 5, heroName: "코코", childName: "지은", theme: "adventure", plan, state, variationSeed: 0 });
  assert.ok(g5.includes("진흙")); // goal.0 → cs0 위기
  assert.ok(g5.includes("slots를 출력하지 마")); // Tier1은 슬롯 없음
});
