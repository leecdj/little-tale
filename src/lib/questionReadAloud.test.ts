import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultReadAloud } from "./questionReadAloud.ts";

test("Sprout 기본 ON / Strong 기본 OFF", () => {
  assert.equal(defaultReadAloud("sprout"), true);
  assert.equal(defaultReadAloud("strong"), false);
});
