import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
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
  sceneIndexForSeed,
  actForQuestion,
  sceneKeyForActSeed,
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

test("sceneIndexForSeed: 6테마 전량 시드→매칭 씬(육안 감사 + 결손 저작), 미지 테마는 null(순환 폴백)", () => {
  // 감사 결과 룩업 — seed 0·1·2·3 순서
  assert.equal(sceneIndexForSeed("magic", 0), 5);
  assert.equal(sceneIndexForSeed("magic", 1), 3);
  assert.equal(sceneIndexForSeed("magic", 2), 2);
  assert.equal(sceneIndexForSeed("magic", 3), 4);
  assert.equal(sceneIndexForSeed("family", 0), 2);
  assert.equal(sceneIndexForSeed("family", 1), 3);
  assert.equal(sceneIndexForSeed("family", 2), 4);
  assert.equal(sceneIndexForSeed("family", 3), 5);
  assert.equal(sceneIndexForSeed("friendship", 0), 1);
  assert.equal(sceneIndexForSeed("friendship", 3), 4);
  assert.equal(sceneIndexForSeed("nature", 0), 1);
  assert.equal(sceneIndexForSeed("nature", 3), 4);
  // 결손 저작분(2026-07-21) — adventure 초록언덕=씬6, growth 전 시드=씬6~9 (bg_base_scenes.mjs 콘티)
  assert.equal(sceneIndexForSeed("adventure", 0), 1); // 산책길
  assert.equal(sceneIndexForSeed("adventure", 1), 5); // 시냇가
  assert.equal(sceneIndexForSeed("adventure", 2), 6); // 초록 언덕 (신규)
  assert.equal(sceneIndexForSeed("adventure", 3), 3); // 깜깜 동굴
  assert.equal(sceneIndexForSeed("growth", 0), 6); // 도서관
  assert.equal(sceneIndexForSeed("growth", 1), 7); // 작은 무대
  assert.equal(sceneIndexForSeed("growth", 2), 8); // 미술 교실
  assert.equal(sceneIndexForSeed("growth", 3), 9); // 자전거 동산
});

test("sceneIndexForSeed: 미지·빈 테마는 null(순환 폴백)", () => {
  assert.equal(sceneIndexForSeed("unknown", 0), null);
  assert.equal(sceneIndexForSeed("", 0), null);
});

test("SEED_SCENE_MAP 씬 6+는 시드 경로(문자열 키)로만 나온다 — 숫자 클램프(1~5)와 충돌하지 않음", () => {
  // 씬 6+ 파일은 질문-순환(currentSceneIndex ≤5, 숫자 → 클램프) 밖. 시드 경로는 문자열 키라 클램프를 우회한다.
  assert.equal(sceneKeyForActSeed("growth", 3, 1), "9"); // 문자열 "9" — sceneBgSrcForScene에 그대로
  assert.equal(sceneBgSrcForScene("growth", "9"), "/assets/scenes/growth-9.webp"); // 문자열 = 무클램프
  assert.equal(sceneBgSrcForScene("growth", 9), "/assets/scenes/growth-5.webp"); // 숫자 = 클램프(기존 동작 보존)
});

test("SEED_SCENE_MAP이 가리키는 씬 에셋은 전부 실존한다(모바일+wide) — 매핑·배포 드리프트 가드", () => {
  // 음성 대조 실패 모드: 매핑만 넣고 webp 배포를 빼먹으면 배경이 테마 1장 폴백으로 조용히 퇴행한다.
  for (const theme of ["adventure", "magic", "family", "friendship", "nature", "growth"]) {
    for (const seed of [0, 1, 2, 3]) {
      const n = sceneIndexForSeed(theme, seed);
      assert.notEqual(n, null, `${theme}.${seed} 미매핑`);
      for (const f of [`public/assets/scenes/${theme}-${n}.webp`, `public/assets/scenes/${theme}-${n}-wide.webp`]) {
        assert.ok(existsSync(f), `${f} 없음 — 매핑은 있는데 에셋 미배포`);
      }
    }
  }
});

test("sceneIndexForSeed: 시드 정규화 — 범위 밖도 ((s%4)+4)%4로 4개 안에 매핑", () => {
  assert.equal(sceneIndexForSeed("family", 4), sceneIndexForSeed("family", 0)); // 4→0
  assert.equal(sceneIndexForSeed("family", 7), sceneIndexForSeed("family", 3)); // 7→3
  assert.equal(sceneIndexForSeed("family", -1), sceneIndexForSeed("family", 3)); // -1→3
});

test("actForQuestion: 3막 전환점 Q1/Q4/Q8 — Q1~3=1, Q4~7=2, Q8~10=3", () => {
  assert.equal(actForQuestion(1), 1);
  assert.equal(actForQuestion(3), 1);
  assert.equal(actForQuestion(4), 2);
  assert.equal(actForQuestion(7), 2);
  assert.equal(actForQuestion(8), 3);
  assert.equal(actForQuestion(10), 3);
});

test("sceneKeyForActSeed: 시간대 변형 폐기(SCENES_WITH_ACTS 비움) — 이제 항상 base 씬", () => {
  // family-3 시간대 변형(3-a1/a3)은 "선택 반영 배경"이 축을 목표로 바꾸며 폐기 —
  // family.1은 backgroundSlots.ts의 goal 배경(StoryStudio에서 bgKeyFor가 선점)이 담당한다.
  // sceneKeyForActSeed는 이제 seed-매칭 base 씬만 반환(비옵트인 시드의 폴백 경로).
  for (const q of [1, 3, 4, 7, 8, 10]) {
    assert.equal(sceneKeyForActSeed("family", 1, q), "3", `family seed1 Q${q}`);
  }
});

test("sceneKeyForActSeed: 미저작(=전체) 씬은 base 그대로(무변경) — Stage 0 정적 유지", () => {
  // family seed0 = 씬2(거실) → 항상 base "2"
  assert.equal(sceneKeyForActSeed("family", 0, 1), "2");
  assert.equal(sceneKeyForActSeed("family", 0, 8), "2");
  // magic seed0 = 씬5 → 항상 "5"
  assert.equal(sceneKeyForActSeed("magic", 0, 1), "5");
  assert.equal(sceneKeyForActSeed("magic", 0, 8), "5");
});

test("sceneKeyForActSeed: 미매핑(미지) 테마는 null(호출부가 currentSceneIndex 폴백), 결손 저작된 테마는 base 키", () => {
  assert.equal(sceneKeyForActSeed("adventure", 0, 1), "1"); // 결손 보강 후 매핑됨
  assert.equal(sceneKeyForActSeed("growth", 0, 8), "6"); // 도서관 — 전 막 base 고정
  assert.equal(sceneKeyForActSeed("unknown", 0, 1), null);
  assert.equal(sceneKeyForActSeed("", 0, 1), null);
});

test("sceneKeyForActSeed: 시드 정규화 반영 — family seed5(→1) = base 3", () => {
  assert.equal(sceneKeyForActSeed("family", 5, 1), "3");
});

test("sceneBgSrcForScene: 문자열 키(goal 배경 등)는 클램프 없이 그대로, 숫자는 기존대로 클램프", () => {
  // 실사용 문자열 키 = backgroundSlots.ts의 goal 배경 키(s{seed}-g{branch}-a{act}).
  assert.equal(sceneBgSrcForScene("family", "s1-g0-a2"), "/assets/scenes/family-s1-g0-a2.webp");
  assert.equal(sceneBgSrcForScene("family", "s1-g1-a3"), "/assets/scenes/family-s1-g1-a3.webp");
  assert.equal(sceneBgSrcForScene("family", 3), "/assets/scenes/family-3.webp"); // 숫자 호환
  assert.equal(sceneBgSrcForScene("magic", 9), "/assets/scenes/magic-5.webp"); // 숫자 클램프 유지
});

test("sceneBgSrcForSceneWide: 문자열 키(goal 배경) 데스크탑 -wide", () => {
  assert.equal(sceneBgSrcForSceneWide("family", "s1-g0-a2"), "/assets/scenes/family-s1-g0-a2-wide.webp");
  assert.equal(sceneBgSrcForSceneWide("family", 3), "/assets/scenes/family-3-wide.webp"); // 숫자 호환
});
