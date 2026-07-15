import { test } from "node:test";
import assert from "node:assert/strict";
import {
  completedSceneIndex,
  currentSceneIndex,
  postAnswerPresentation,
  sceneBgSrc,
  sceneBgSrcForScene,
  sceneBgSrcForSceneWide,
  nextSceneBgSrc,
  pickBackdropSrc,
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

test("sceneBgSrcForScene: 씬별 파일 규약 {theme}-{sceneIndex}.webp + 범위 클램프", () => {
  assert.equal(sceneBgSrcForScene("adventure", 1), "/assets/scenes/adventure-1.webp");
  assert.equal(sceneBgSrcForScene("nature", 5), "/assets/scenes/nature-5.webp");
  assert.equal(sceneBgSrcForScene("", 3), "/assets/scenes/adventure-3.webp"); // 테마 누락 방어
  assert.equal(sceneBgSrcForScene("magic", 0), "/assets/scenes/magic-1.webp"); // 하한 클램프
  assert.equal(sceneBgSrcForScene("magic", 9), "/assets/scenes/magic-5.webp"); // 상한 클램프
});

test("sceneBgSrcForSceneWide: 데스크탑 가로 변형 {theme}-{n}-wide.webp + 범위 클램프", () => {
  assert.equal(sceneBgSrcForSceneWide("adventure", 1), "/assets/scenes/adventure-1-wide.webp");
  assert.equal(sceneBgSrcForSceneWide("nature", 5), "/assets/scenes/nature-5-wide.webp");
  assert.equal(sceneBgSrcForSceneWide("", 3), "/assets/scenes/adventure-3-wide.webp"); // 테마 누락 방어
  assert.equal(sceneBgSrcForSceneWide("magic", 0), "/assets/scenes/magic-1-wide.webp"); // 하한 클램프
  assert.equal(sceneBgSrcForSceneWide("magic", 9), "/assets/scenes/magic-5-wide.webp"); // 상한 클램프
});

test("nextSceneBgSrc: 다음 씬 프리로드 경로 — 마지막 씬(5)이면 null", () => {
  assert.equal(nextSceneBgSrc("adventure", 1), "/assets/scenes/adventure-2.webp");
  assert.equal(nextSceneBgSrc("nature", 4), "/assets/scenes/nature-5.webp");
  assert.equal(nextSceneBgSrc("nature", 5), null);
});

test("pickBackdropSrc: 씬-우선 — 씬 파일이 실패 아니면 바로 씬 (초기 테마-플래시 제거, 에셋 배포 완료 전제)", () => {
  // 씬 파일 정상 → 초기부터 바로 씬 (옛 테마 1장을 거치지 않음 = flash 없음)
  assert.equal(pickBackdropSrc("/assets/scenes/nature-1.webp", "/assets/scenes/nature.webp", false, false), "/assets/scenes/nature-1.webp");
  // 씬 파일 로드 실패 → 테마 1장으로 폴백
  assert.equal(pickBackdropSrc("/assets/scenes/nature-2.webp", "/assets/scenes/nature.webp", true, false), "/assets/scenes/nature.webp");
  // 씬·테마 둘 다 실패 → null (루트 그라데이션)
  assert.equal(pickBackdropSrc("/assets/scenes/nature-1.webp", "/assets/scenes/nature.webp", true, true), null);
});

test("fragmentMessage: 한국어 서수", () => {
  assert.equal(fragmentMessage(1), "첫 번째 이야기 조각을 모았어!");
  assert.equal(fragmentMessage(5), "다섯 번째 이야기 조각을 모았어!");
});
