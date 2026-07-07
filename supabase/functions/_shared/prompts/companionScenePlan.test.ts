import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDefaultScenePlan } from "./companionScenePlan.ts";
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
