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
