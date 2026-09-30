/**
 * livingStage.test.ts — 「살아 있는 무대」 1차(배경 영상)의 계약 가드.
 *
 * 지키는 것 셋:
 *   ① 영상 경로는 «그림과 같은 이름, 확장자만 다르다» — 이게 깨지면 영상이 조용히 안 뜬다
 *   ② 플래그는 **기본 OFF** — 켜는 값만 켠다
 *   ③ 렌더 행동(그림 위에 얹기·playing 전 비표시·감속에서 미생성)은 **행동 테스트**가 본다
 *      → src/components/studio/StageBackdrop.test.tsx
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sceneBgSrcForScene, sceneBgVideoForScene } from "./sceneProgress.ts";

test("영상 경로 = 그림 경로에서 확장자만 .mp4", () => {
  for (const [theme, scene] of [["nature", 1], ["adventure", 1], ["magic", 5]] as const) {
    const still = sceneBgSrcForScene(theme, scene);
    const video = sceneBgVideoForScene(theme, scene);
    assert.equal(video, still.replace(/\.webp$/, ".mp4"),
      `${theme}-${scene}: 그림과 영상 이름이 갈리면 조회가 조용히 실패한다`);
  }
});

test("영상 경로도 씬 번호를 1~5로 클램프한다 (그림과 같은 규칙)", () => {
  assert.equal(sceneBgVideoForScene("nature", 0), "/assets/scenes/nature-1.mp4");
  assert.equal(sceneBgVideoForScene("nature", 9), "/assets/scenes/nature-5.mp4");
  /* 문자열 키(3막 변형)는 그대로 통과 — 그림 쪽과 같은 동작 */
  assert.equal(sceneBgVideoForScene("nature", "3-a1"), "/assets/scenes/nature-3-a1.mp4");
});

test("빈 테마는 adventure 로 — 그림 쪽과 같은 폴백", () => {
  assert.equal(sceneBgVideoForScene("", 2), "/assets/scenes/adventure-2.mp4");
});

test("플래그는 기본 OFF — 켜는 값만 켠다", () => {
  const src = readFileSync(new URL("./livingStageFlag.ts", import.meta.url), "utf8");
  assert.match(src, /VITE_LIVING_STAGE/, "환경변수 이름이 바뀌면 Preview 에서 조용히 안 켜진다");
  assert.match(src, /\["on",\s*"true",\s*"1"\]/,
    "companionFlag 와 같은 어휘여야 한다 — 스위치마다 규칙이 다르면 환경변수에서 사고가 난다");
  assert.ok(!/\?\?\s*"(on|true|1)"/.test(src), "기본값이 ON 이면 안 된다");
});

/* 🔴 여기 있던 «소스 문자열 정규식» 테스트는 지웠다.
   속성이 코드에 «있다»만 봐서 진짜 결함 셋(하드컷 전환·canplay≠playing·감속에서도 재생)을
   전부 통과시켰다(검수 FAIL 2026-09-27). 행동 검사로 옮겼다 →
   src/components/studio/StageBackdrop.test.tsx */
