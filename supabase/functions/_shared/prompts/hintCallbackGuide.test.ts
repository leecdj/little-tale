import { test } from "node:test";
import assert from "node:assert/strict";
import { buildHintCallbackGuide } from "./questions.ts";

test("buildHintCallbackGuide: 콜백 지침 + '관련 있을 때만' 포함", () => {
  const g = buildHintCallbackGuide();
  assert.match(g, /콜백/);
  assert.match(g, /관련 있을 때만/);
  assert.match(g, /새 방향/); // 중복 아닌 forward 명시
});
