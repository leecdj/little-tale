import { test } from "node:test";
import assert from "node:assert/strict";
import {
  completedSceneIndex,
  currentSceneIndex,
  postAnswerPresentation,
  sceneBgSrc,
  fragmentMessage,
} from "./sceneProgress.ts";

test("completedSceneIndex: 짝수 질문(2턴=장면 완성)만 1~5", () => {
  assert.equal(completedSceneIndex(2), 1);
  assert.equal(completedSceneIndex(4), 2);
  assert.equal(completedSceneIndex(10), 5);
  assert.equal(completedSceneIndex(1), null);
  assert.equal(completedSceneIndex(3), null);
  assert.equal(completedSceneIndex(0), null);
  assert.equal(completedSceneIndex(12), null); // 10문항 밖 방어
});

test("currentSceneIndex: 진행 중 장면 — q1~2=1, q3~4=2, q9~10=5, 범위 밖 방어", () => {
  assert.equal(currentSceneIndex(1), 1);
  assert.equal(currentSceneIndex(2), 1);
  assert.equal(currentSceneIndex(3), 2);
  assert.equal(currentSceneIndex(10), 5);
  assert.equal(currentSceneIndex(0), 1);
  assert.equal(currentSceneIndex(15), 5);
});

test("postAnswerPresentation: 풀스크린은 피날레(q10)만 — 중간 장면 완성·홀수 전부 리액션", () => {
  assert.equal(postAnswerPresentation(10), "interstitial");
  assert.equal(postAnswerPresentation(2), "reaction");
  assert.equal(postAnswerPresentation(4), "reaction");
  assert.equal(postAnswerPresentation(3), "reaction");
});

test("sceneBgSrc: 테마 단위 파일 규약 {theme}.webp", () => {
  assert.equal(sceneBgSrc("adventure"), "/assets/scenes/adventure.webp");
  assert.equal(sceneBgSrc("nature"), "/assets/scenes/nature.webp");
  assert.equal(sceneBgSrc(""), "/assets/scenes/adventure.webp"); // 테마 누락 방어
});

test("fragmentMessage: 한국어 서수", () => {
  assert.equal(fragmentMessage(1), "첫 번째 이야기 조각을 모았어!");
  assert.equal(fragmentMessage(5), "다섯 번째 이야기 조각을 모았어!");
});
