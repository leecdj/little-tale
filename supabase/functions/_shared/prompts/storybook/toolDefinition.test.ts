import { test } from "node:test";
import assert from "node:assert/strict";
import { getStorybookToolDefinition } from "./toolDefinition.ts";
import { STORYBOOK_PAGE_COUNT } from "../../storyPageCount.ts";

// 미리보기 async 2+18 split: tool schema의 minItems/maxItems가 pageRange 크기를 따라야
// LLM이 범위 밖(이미 출고된 첫2장) 페이지를 억지로 채우지 않는다(첫2장 불변).
const pagesSchema = (t: ReturnType<typeof getStorybookToolDefinition>) =>
  (t.function.parameters.properties as { pages: { minItems: number; maxItems: number } }).pages;

test("full book (no range): pages minItems/maxItems = 현행 장수 (storyPageCount 단일 소스)", () => {
  const p = pagesSchema(getStorybookToolDefinition("ko"));
  assert.equal(p.minItems, STORYBOOK_PAGE_COUNT);
  assert.equal(p.maxItems, STORYBOOK_PAGE_COUNT);
});

test("range [3, 마지막]: pages minItems/maxItems = 그 범위 크기", () => {
  const end = STORYBOOK_PAGE_COUNT;
  const p = pagesSchema(getStorybookToolDefinition("ko", { start: 3, end }));
  assert.equal(p.minItems, end - 2);
  assert.equal(p.maxItems, end - 2);
});

test("range [1,2]: pages minItems/maxItems = 2 (foreground preview)", () => {
  const p = pagesSchema(getStorybookToolDefinition("ko", { start: 1, end: 2 }));
  assert.equal(p.minItems, 2);
  assert.equal(p.maxItems, 2);
});
