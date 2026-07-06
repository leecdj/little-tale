import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDefaultScenePlan, validateScenePlan, sceneForTurn, causalLineFor, buildPlannerUserPrompt } from "./companionScenePlan.ts";
import { goalPairForSeed } from "./companionPalette.ts";

test("default plan: 5장면·stage는 팔레트 배경·S1 stage=시드 배경·멱등", () => {
  const p1 = buildDefaultScenePlan("adventure", 2);
  const p2 = buildDefaultScenePlan("adventure", 2);
  assert.deepEqual(p1, p2);
  assert.equal(p1.scenes.length, 5);
  assert.equal(p1.scenes[0].stage, "초록 언덕"); // backgrounds[2]
  assert.equal(p1.scenes[0].transitionIn, null);
});
test("default plan: S3·S4에 goal 후보 2개의 goalVariants + callback prop", () => {
  const p = buildDefaultScenePlan("adventure", 0);
  const [a, b] = goalPairForSeed("adventure", 0);
  for (const sid of ["S3", "S4"] as const) {
    const s = p.scenes.find((x) => x.id === sid)!;
    assert.ok(s.goalVariants?.[a.id]?.causalLine);
    assert.ok(s.goalVariants?.[b.id]?.causalLine);
  }
  assert.ok(p.callback.prop.length >= 1);
});
test("validateScenePlan: 유효 plan 통과, stage 발명·장면 수 불량 거부", () => {
  const ok = buildDefaultScenePlan("magic", 1);
  assert.ok(validateScenePlan(ok, "magic", 1));
  const badStage = JSON.parse(JSON.stringify(ok));
  badStage.scenes[1].stage = "우주 정거장";
  assert.equal(validateScenePlan(badStage, "magic", 1), null);
  assert.equal(validateScenePlan({ scenes: [] }, "magic", 1), null);
  assert.equal(validateScenePlan("문자열", "magic", 1), null);
});
test("sceneForTurn·causalLineFor", () => {
  const p = buildDefaultScenePlan("adventure", 0);
  assert.equal(sceneForTurn(p, 5).id, "S3");
  assert.equal(sceneForTurn(p, 99).id, "S1"); // 폴백
  const [a] = goalPairForSeed("adventure", 0);
  assert.ok(causalLineFor(p, "S3", a.id));
  assert.equal(causalLineFor(p, "S1", a.id), null);
});
test("플래너 user 프롬프트에 후보·배경·규칙 포함", () => {
  const up = buildPlannerUserPrompt({ theme: "adventure", seed: 0, heroName: "코코", heroType: "토끼", childName: "지은", startBackground: "숲속 산책길" });
  assert.ok(up.includes("숲속 산책길") && up.includes("보물"));
});
test("validator 강화: causalLine 비문자열 거부·props 발명 필터·callback 발명 폴백", () => {
  const ok = buildDefaultScenePlan("adventure", 0);
  const badCl = JSON.parse(JSON.stringify(ok));
  badCl.scenes[2].goalVariants[Object.keys(badCl.scenes[2].goalVariants)[0]].causalLine = 12345;
  assert.equal(validateScenePlan(badCl, "adventure", 0), null);
  const inv = JSON.parse(JSON.stringify(ok));
  inv.scenes[0].props = ["우주 광선총", "밧줄"];
  inv.callback.prop = "우주 광선총";
  const v = validateScenePlan(inv, "adventure", 0);
  assert.ok(v);
  assert.deepEqual(v!.scenes[0].props, ["밧줄"]);          // 발명 소품 필터
  assert.notEqual(v!.callback.prop, "우주 광선총");         // 발명 콜백 → 기본 폴백
});
test("validator: 입력 불변(no mutation) + NaN 시드 no-throw", () => {
  const ok = buildDefaultScenePlan("magic", 1);
  const raw = JSON.parse(JSON.stringify(ok));
  const snapshot = JSON.parse(JSON.stringify(raw));
  validateScenePlan(raw, "magic", 1);
  assert.deepEqual(raw, snapshot);
  assert.ok(buildDefaultScenePlan("magic", Number.NaN));
  assert.ok(validateScenePlan(ok, "magic", Number.NaN) !== undefined); // no-throw (null 허용)
});
test("플래너 프롬프트에 소품 허용 목록 포함", () => {
  const up = buildPlannerUserPrompt({ theme: "adventure", seed: 0, heroName: "코코", heroType: "토끼", childName: "지은", startBackground: "숲속 산책길" });
  assert.ok(up.includes("밧줄") && up.includes("소품 목록"));
});

test("validator: mood 12자 초과·공백은 스켈레톤 기본값으로 정규화 (프롬프트 주입 캡)", () => {
  const ok = buildDefaultScenePlan("adventure", 0);
  const long = JSON.parse(JSON.stringify(ok));
  long.scenes[0].mood = "아".repeat(200);
  long.scenes[1].mood = "   ";
  const v = validateScenePlan(long, "adventure", 0);
  assert.ok(v);
  assert.equal(v!.scenes[0].mood, "설렘");
  assert.equal(v!.scenes[1].mood, "두근두근");
});
