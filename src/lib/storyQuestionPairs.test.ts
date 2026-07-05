import { test } from "node:test";
import assert from "node:assert/strict";
import { buildStoryQuestionPairsForApi } from "./storyQuestionPairs.ts";

test("기본: AI 질문 → 사용자 답 순서로 페어링", () => {
  const pairs = buildStoryQuestionPairsForApi(
    [
      { text: "Q1?", isAI: true },
      { text: "답1", isAI: false },
      { text: "Q2?", isAI: true },
      { text: "답2", isAI: false },
    ],
    null,
  );
  assert.deepEqual(pairs, [
    { question: "Q1?", answer: "답1" },
    { question: "Q2?", answer: "답2" },
  ]);
});

test("R6: 사용자 메시지에 apiText 있으면 answer는 apiText (버블 표시는 display여도 API엔 value)", () => {
  const pairs = buildStoryQuestionPairsForApi(
    [
      { text: "어떻게 곰을 지나갈까?", isAI: true },
      { text: "🔦 손전등 켜기!", apiText: "손전등 불빛으로 놀래키기", isAI: false },
    ],
    null,
  );
  assert.equal(pairs[0].answer, "손전등 불빛으로 놀래키기");
});

test("apiText 없는 옛 메시지는 text 폴백 (저장본 하위호환)", () => {
  const pairs = buildStoryQuestionPairsForApi(
    [{ text: "Q?", isAI: true }, { text: "그냥 답", isAI: false }],
    null,
  );
  assert.equal(pairs[0].answer, "그냥 답");
});

test("preview-offer 카드는 질문으로 치지 않음 (정렬 보존 — D6)", () => {
  const pairs = buildStoryQuestionPairsForApi(
    [
      { text: "Q1?", isAI: true },
      { text: "답1", isAI: false },
      { text: "미리 볼까?", isAI: true, block: "preview-offer" },
      { text: "Q2?", isAI: true },
      { text: "답2", isAI: false },
    ],
    null,
  );
  assert.deepEqual(pairs.map((p) => p.question), ["Q1?", "Q2?"]);
});

test("pending answer: 아직 state에 없는 마지막 답을 페어에 추가", () => {
  const pairs = buildStoryQuestionPairsForApi(
    [
      { text: "Q1?", isAI: true },
      { text: "답1", isAI: false },
      { text: "Q2?", isAI: true },
    ],
    "방금 보낸 답",
  );
  assert.equal(pairs.length, 2);
  assert.deepEqual(pairs[1], { question: "Q2?", answer: "방금 보낸 답" });
});

test("연속 AI 메시지: 마지막 질문이 페어의 question이 됨", () => {
  const pairs = buildStoryQuestionPairsForApi(
    [
      { text: "Q1a?", isAI: true },
      { text: "Q1b?", isAI: true },
      { text: "답1", isAI: false },
    ],
    null,
  );
  assert.deepEqual(pairs, [{ question: "Q1b?", answer: "답1" }]);
});
