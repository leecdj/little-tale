import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPriorPagesBlock } from "./priorPagesBlock.ts";

// 미리보기 async 2+18 split: 18장 배치가 (a) 범위만 생성하고 (b) 첫2장 문체를 이어가게 하는 블록.
test("empty when no priorPages and no pageRange (full-book gen byte-unchanged)", () => {
  assert.equal(buildPriorPagesBlock({}), "");
});

test("pageRange restricts generation to the requested range only", () => {
  const out = buildPriorPagesBlock({ pageRange: { start: 3, end: 20 } });
  assert.match(out, /3.*20/);            // range named (p3~p20)
  assert.match(out, /만 (생성|작성)/);    // only-range instruction
  assert.match(out, /뼈대|문맥|참고/);    // outline은 문맥으로만
});

test("priorPages shown as immutable style anchor for prose continuity", () => {
  const out = buildPriorPagesBlock({
    pageRange: { start: 3, end: 20 },
    priorPages: [
      { pageNumber: 1, storyText: "별이는 창밖을 보았어요." },
      { pageNumber: 2, storyText: "바람이 살랑 불었어요." },
    ],
  });
  assert.match(out, /별이는 창밖을 보았어요/);   // prior page 1 text present
  assert.match(out, /바람이 살랑 불었어요/);      // prior page 2 text present
  assert.match(out, /문체|어미|이어|연속/);       // continuity instruction
});

test("priorPages are ordered by pageNumber even if passed out of order", () => {
  const out = buildPriorPagesBlock({
    priorPages: [
      { pageNumber: 2, storyText: "둘째 장." },
      { pageNumber: 1, storyText: "첫째 장." },
    ],
  });
  assert.ok(out.indexOf("첫째 장") < out.indexOf("둘째 장"), "p1 must appear before p2");
});
