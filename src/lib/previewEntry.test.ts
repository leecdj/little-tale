import test from "node:test";
import assert from "node:assert/strict";
import { FROM_LIBRARY, cameFromLibrary } from "./previewEntry.ts";

test("cameFromLibrary: 책장이 넘긴 state만 true", () => {
  assert.equal(cameFromLibrary(FROM_LIBRARY), true);
  assert.equal(cameFromLibrary({ from: "library" }), true);
});

test("cameFromLibrary: 모르는 진입은 false — 결제 복귀에서 책장 버튼이 사라지면 안 된다", () => {
  assert.equal(cameFromLibrary(null), false); // 결제 성공 복귀(state 없음)
  assert.equal(cameFromLibrary(undefined), false); // 주소 직접 입력
  assert.equal(cameFromLibrary({}), false);
  assert.equal(cameFromLibrary({ from: "payment" }), false);
  assert.equal(cameFromLibrary("library"), false); // 문자열로 새면 계약 위반 → false
  assert.equal(cameFromLibrary(0), false);
});
