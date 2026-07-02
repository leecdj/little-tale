import { test } from "node:test";
import assert from "node:assert/strict";
import { buildQuestionSystemPrompt, type QuestionPromptContext } from "./questions.ts";

const base = (enrichment: boolean): QuestionPromptContext => ({
  character: { name: "별이" } as QuestionPromptContext["character"],
  level: "strong",
  theme: "family",
  currentQuestionNumber: 5,
  totalQuestions: 15,
  currentPhase: "C",
  previousAnswers: [
    { question: "어디로 갈까?", answer: "숲으로 갔어" },
    { question: "무엇을 발견했을까?", answer: "열쇠를 주웠어" },
  ],
  isFirstQuestion: false,
  isLastQuestion: false,
  enrichment,
});

test("enrichment ON: 이번 질문 형식 지정 문구 포함", () => {
  const p = buildQuestionSystemPrompt(base(true));
  assert.match(p, /이번 질문 형식/);
});
test("enrichment ON: 기존 도입어 다양화 규칙 미포함 (form이 흡수)", () => {
  const p = buildQuestionSystemPrompt(base(true));
  assert.doesNotMatch(p, /질문 도입어 다양화 규칙/);
});
test("enrichment OFF: 기존 도입어 다양화 규칙 유지 (byte-동일 방향)", () => {
  const p = buildQuestionSystemPrompt(base(false));
  assert.match(p, /질문 도입어 다양화 규칙/);
  assert.doesNotMatch(p, /이번 질문 형식/);
});
