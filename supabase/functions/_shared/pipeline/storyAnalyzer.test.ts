import { test } from "node:test";
import assert from "node:assert/strict";
import { buildAnalysisUserMessage } from "./storyAnalyzer.ts";

test("analysis 입력: 질문의 아이이름 호칭 strip(유령 인물 방지)", () => {
  const msg = buildAnalysisUserMessage(
    [{ question: "별이야, 어디로 갈까?", answer: "숲으로 갔어" }], "별이",
  );
  assert.ok(!msg.includes("별이"), "질문의 아이이름 제거");
  assert.match(msg, /숲으로 갔어/, "내용 보존");
  assert.match(msg, /어디로 갈까/, "질문 내용 보존");
});

test("analysis 입력: 자유입력 답변의 아이이름도 strip", () => {
  const msg = buildAnalysisUserMessage(
    [{ question: "무엇을 했을까?", answer: "별이가 문을 열었어" }], "별이",
  );
  assert.ok(!msg.includes("별이"), "답변의 아이이름도 제거");
});

test("analysis 입력: childName 없으면 현행 동일(byte)", () => {
  const msg = buildAnalysisUserMessage([{ question: "q", answer: "a" }], undefined);
  assert.match(msg, /Q1: q\nA1: a/, "현행 포맷 보존");
});
