import { test } from "node:test";
import assert from "node:assert/strict";
import { getStorybookToolDefinition } from "./toolDefinition.ts";

// 미리보기 async 2+18 split: tool schema의 minItems/maxItems가 pageRange 크기를 따라야
// LLM이 범위 밖(이미 출고된 첫2장) 페이지를 억지로 채우지 않는다(첫2장 불변).
const pagesSchema = (t: ReturnType<typeof getStorybookToolDefinition>) =>
  (t.function.parameters.properties as { pages: { minItems: number; maxItems: number } }).pages;

test("full book (no range): pages minItems/maxItems = 15 (storyPageCount 단일 소스)", () => {
  const p = pagesSchema(getStorybookToolDefinition("ko"));
  assert.equal(p.minItems, 15);
  assert.equal(p.maxItems, 15);
});

test("range [3,15]: pages minItems/maxItems = 13", () => {
  const p = pagesSchema(getStorybookToolDefinition("ko", { start: 3, end: 15 }));
  assert.equal(p.minItems, 13);
  assert.equal(p.maxItems, 13);
});

test("range [1,2]: pages minItems/maxItems = 2 (foreground preview)", () => {
  const p = pagesSchema(getStorybookToolDefinition("ko", { start: 1, end: 2 }));
  assert.equal(p.minItems, 2);
  assert.equal(p.maxItems, 2);
});
