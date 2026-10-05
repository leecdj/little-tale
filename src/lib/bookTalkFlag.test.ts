import { test } from "node:test";
import assert from "node:assert/strict";
import { parseBookTalkFlag } from "./bookTalkFlag.ts";

test("on/true/1만 켠다 — 나머지(빈 값·off·yes)는 전부 OFF", () => {
  for (const v of ["on", "TRUE", " 1 "]) assert.equal(parseBookTalkFlag(v), true, v);
  for (const v of ["", "off", "yes", undefined]) assert.equal(parseBookTalkFlag(v), false, String(v));
});
