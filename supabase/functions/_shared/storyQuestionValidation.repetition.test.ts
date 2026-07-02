import { test } from "node:test";
import assert from "node:assert/strict";
import { detectFrameRepetition } from "./storyQuestionValidation.ts";

// 실측(A 후)에서 나온 반복 케이스를 검출하는지 확인

test("tail3 반복: '어디서 나고 있었을까' 연속 → 검출", () => {
  const prev = ["토토가 들판을 걷고 있었어. 이 소리는 어디서 나고 있었을까?"];
  const cand = "토토가 토끼를 만났어. 그 소리는 어디서 나고 있었을까?";
  assert.equal(detectFrameRepetition(cand, prev).repeats, true);
});

test("tail2 반복: '일이 벌어졌을까' (어떤/무슨만 다름) → 검출", () => {
  const prev = ["숲에서 소리가 났어. 그 다음에 어떤 일이 벌어졌을까?"];
  const cand = "나뭇가지가 길을 막았어. 나뭇가지 아래에서 무슨 일이 벌어졌을까?";
  assert.equal(detectFrameRepetition(cand, prev).repeats, true);
});

test("'만약 ~라면' 연달아 → 검출", () => {
  const prev = ["문이 잠겼어. 만약 별이가 힌트를 따라간다면, 어떤 일이 벌어질까?"];
  const cand = "나침반이 흔들렸어. 만약 별이가 길을 찾는다면, 어떻게 하면 좋을까?";
  assert.equal(detectFrameRepetition(cand, prev).repeats, true);
});

test("다양한 질문 → 반복 아님", () => {
  const prev = [
    "토끼를 만났어. 그 소리는 어디서 나고 있었을까?",
    "돌을 주웠어. 그 안에 무슨 비밀이 숨어 있을까?",
  ];
  const cand = "깊은 숲으로 갔어. 커다란 나무 아래에서 누구를 만났을까?";
  assert.equal(detectFrameRepetition(cand, prev).repeats, false);
});

test("윈도우 밖(오래된) 질문과의 일치는 무시", () => {
  const prev = [
    "옛날 질문. 그 소리는 어디서 나고 있었을까?", // 5개 전
    "q. 무엇을 발견했을까?",
    "q. 어디로 갈까?",
    "q. 누구를 만났을까?",
    "q. 어떻게 했을까?",
  ];
  const cand = "지금. 그 소리는 어디서 나고 있었을까?"; // 오래된 것과만 겹침
  assert.equal(detectFrameRepetition(cand, prev, 4).repeats, false);
});

test("초성만 다른 짧은 generic 끝맺음('수 있을까')은 tail2로 과검출 안 함", () => {
  const prev = ["a. 무엇을 발견할 수 있을까?"];
  const cand = "b. 어디로 갈 수 있을까?"; // tail2 '갈 수 있을까' vs '발견할 수 있을까' — tail2 다름, tail3도 다름
  assert.equal(detectFrameRepetition(cand, prev).repeats, false);
});

test("빈/첫 질문 안전", () => {
  assert.equal(detectFrameRepetition("어디로 갈까?", []).repeats, false);
  assert.equal(detectFrameRepetition("", ["뭐 했을까?"]).repeats, false);
});
