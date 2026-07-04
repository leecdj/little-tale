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

// 근본원인(2026-07-04 수용게이트): writer가 "p1-2만 써"를 받으면 20장 아크를 2장에 압축해
// 결말까지 완결(무료 미리보기가 스포일 + 전체 책 중복/모순). 슬라이스는 1:1·비압축·비매듭을 강제해야.
test("partial-range block forbids compressing/resolving the arc (1:1 per-page, no ending)", () => {
  const out = buildPriorPagesBlock({ pageRange: { start: 1, end: 2 } });
  assert.match(out, /압축/);              // 여러 페이지 사건을 한 페이지에 압축 금지
  assert.match(out, /1:1|1대1|한 장|한 컷/); // outline 페이지 1개 = 출력 페이지 1개
  assert.match(out, /매듭|해결|결말/);    // 범위에 결말 없으면 이야기 끝내지 마라
});

// 재검증 2회차(2026-07-04): enrich ON 후 포그라운드=존댓말, 백그라운드=반말로 어미가 갈렸다.
// priorPages(앞부분)의 어미를 감지해 이 범위도 같은 어미로 못박아야 문체 연속성이 지켜진다.
test("background block pins register to the prior pages' register (존댓말 anchor)", () => {
  const out = buildPriorPagesBlock({
    pageRange: { start: 3, end: 20 },
    priorPages: [
      { pageNumber: 1, storyText: "루미가 숲을 걸었어요. 아기별을 보았지요." },
      { pageNumber: 2, storyText: "루미는 조심스럽게 다가갔어요." },
    ],
  });
  assert.match(out, /어미 통일/);                 // distinctive new instruction
  assert.match(out, /앞부분 원고는 \*\*존댓말/);   // detected 존댓말 → pin 존댓말
  assert.match(out, /섞지 마라/);                 // don't mix registers
});
test("background block pins register to 반말 when prior pages are 반말", () => {
  const out = buildPriorPagesBlock({
    pageRange: { start: 3, end: 20 },
    priorPages: [
      { pageNumber: 1, storyText: "루미가 숲을 걸었어. 아기별을 봤지." },
      { pageNumber: 2, storyText: "루미는 조심스럽게 다가갔어." },
    ],
  });
  assert.match(out, /앞부분 원고는 \*\*반말/);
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

// judge 2회차: 본편 p3이 앞부분(발견 장면)을 다시 서술하는 재탕. 회상·재설명 금지 + 다음 순간부터.
test("priorPages block forbids recapping prior scenes (continue from after)", () => {
  const out = buildPriorPagesBlock({
    pageRange: { start: 3, end: 20 },
    priorPages: [{ pageNumber: 1, storyText: "루미가 아기별을 발견했어요." }],
  });
  assert.match(out, /다시 (설명|서술)|회상/); // don't re-narrate prior events
  assert.match(out, /다음부터|이어서/);        // continue from after
});

// N=4 수용게이트(2026-07-04): judge 2/4에서 p3(범위 첫 페이지)이 p2를 재탕.
// 근본: 포그라운드(enriched)가 outline p3 beat 내용까지 이미 흡수했는데 background writer가
// outline p3 beat(=겹침)를 기계적으로 렌더. seam 페이지는 겹치는 beat를 건너뛰고 진전시켜야.
test("seam page (range's first output) is told to advance past overlapping prior content", () => {
  const out = buildPriorPagesBlock({
    pageRange: { start: 3, end: 20 },
    priorPages: [
      { pageNumber: 1, storyText: "루미가 아기별을 발견했어요." },
      { pageNumber: 2, storyText: "루미가 아기별을 품에 안았어요. \"울지 마.\"" },
    ],
  });
  assert.match(out, /첫 페이지\(p3\)/);                 // targets the seam page p3
  assert.match(out, /앞부분 마지막 페이지\(p2\)/);       // names the last prior page (p2)
  assert.match(out, /되풀이|반복/);                      // don't repeat prior action/dialogue
  assert.match(out, /겹치|다음에 (벌어|일어)|새 (행동|장면|이동)/); // advance past the overlap
});

// seam 규칙은 range 있을 때만(priorPages만 있고 range 없으면 첫 페이지 개념이 없음).
test("seam rule is absent when there is no pageRange (priorPages only)", () => {
  const out = buildPriorPagesBlock({
    priorPages: [{ pageNumber: 1, storyText: "첫째 장." }],
  });
  assert.doesNotMatch(out, /첫 페이지\(p/); // no seam-page directive without a range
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
