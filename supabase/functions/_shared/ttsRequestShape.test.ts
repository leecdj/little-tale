import { test } from "node:test";
import assert from "node:assert/strict";
import { missingFieldForKind } from "./ttsRequestShape.ts";

/**
 * 이 판정이 zod 스키마 **밖**에 있는 이유는 `ttsRequestShape.ts` 헤더에 있다 —
 * 그 파일(validateRequestBody.ts) 안에 두면 typecheck·node·vitest 어느 그물에도 안 걸린다.
 */
test("turn은 bubbles를, 나머지는 text를 요구한다", () => {
  assert.equal(missingFieldForKind("turn", { bubbles: ["안녕"] }), null);
  assert.equal(missingFieldForKind("turn", {}), "bubbles");
  assert.equal(missingFieldForKind("turn", { bubbles: [] }), "bubbles", "빈 배열은 없는 것과 같다");
  assert.equal(missingFieldForKind("turn", { text: "안녕" }), "bubbles", "turn엔 text가 대체재가 아니다");

  assert.equal(missingFieldForKind("question", { text: "안녕" }), null);
  assert.equal(missingFieldForKind("question", {}), "text");
  assert.equal(missingFieldForKind("page", { text: "본문" }), null);
  assert.equal(missingFieldForKind("page", {}), "text");
  assert.equal(missingFieldForKind("page", { bubbles: ["안녕"] }), "text", "page엔 bubbles가 대체재가 아니다");
});

test("빈 문자열은 «없음»으로 본다 — zod의 min(1)과 어긋나면 안 된다", () => {
  assert.equal(missingFieldForKind("page", { text: "" }), "text");
});
