import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSceneExamplesBlock } from "./sceneExamplesBlock.ts";

test("v2: 장면 견본 렌더 (요약❌/장면✅ + 플롯베끼기 금지)", () => {
  const out = buildSceneExamplesBlock({ v2: true });
  assert.match(out, /요약.*장면|장면 쓰기/);
  assert.match(out, /깨달았어요/);      // telling 반례 인용
  assert.match(out, /플롯.*베끼/);       // 플롯 복제 금지
});
test("OFF: 빈 문자열 (byte-동일)", () => {
  assert.equal(buildSceneExamplesBlock({}), "");
  assert.equal(buildSceneExamplesBlock({ v2: false }), "");
});
