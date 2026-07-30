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

// ── [S13] block 있는 AI 메시지는 질문이 아니다 (불변식 통일 — 리뷰 실증 회귀) ──

test("초상 리빌 메시지(block=portrait-reveal)가 질문과 답 사이에 껴도 진짜 질문이 유지된다", () => {
  const pairs = buildStoryQuestionPairsForApi(
    [
      { text: "숲에서 누구를 만났을까?", isAI: true },
      { text: "🐰 토끼", isAI: false },
      { text: "짜잔! 내 모습이 완성됐어. 어때, 마음에 들어?", isAI: true, block: "portrait-reveal" },
      { text: "다음엔 어디로 갈까?", isAI: true },
      { text: "🌟 반짝이는 동굴로", isAI: false },
    ],
    null,
  );
  assert.deepEqual(pairs, [
    { question: "숲에서 누구를 만났을까?", answer: "🐰 토끼" },
    { question: "다음엔 어디로 갈까?", answer: "🌟 반짝이는 동굴로" },
  ]);
});

test("리빌 메시지가 마지막(질문 직후·답 이전)이어도 pendingQ를 덮지 않는다", () => {
  const pairs = buildStoryQuestionPairsForApi(
    [
      { text: "다음엔 어디로 갈까?", isAI: true },
      { text: "짜잔! 내 모습이 완성됐어.", isAI: true, block: "portrait-reveal" },
      { text: "🌟 반짝이는 동굴로", isAI: false },
    ],
    null,
  );
  assert.deepEqual(pairs, [{ question: "다음엔 어디로 갈까?", answer: "🌟 반짝이는 동굴로" }]);
});

test("retry-notice도 같은 불변식 — 질문으로 오인되지 않는다 (구 필터는 preview-offer만 배제)", () => {
  const pairs = buildStoryQuestionPairsForApi(
    [
      { text: "다음엔 어디로 갈까?", isAI: true },
      { text: "잠깐 연결이 끊겼어. 한 번 더 보내줘!", isAI: true, block: "retry-notice" },
      { text: "🌟 반짝이는 동굴로", isAI: false },
    ],
    null,
  );
  assert.deepEqual(pairs, [{ question: "다음엔 어디로 갈까?", answer: "🌟 반짝이는 동굴로" }]);
});
