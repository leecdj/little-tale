import { test } from "node:test";
import assert from "node:assert/strict";
import { bgKeyFor, goalBranch, GOAL_PAIR, SEEDS_WITH_GOAL_BG, stageSceneKey } from "./backgroundSlots.ts";
import { sceneKeyForActSeed, currentSceneIndex } from "./sceneProgress.ts";
// SC4 드리프트 가드용 — 백엔드 목표쌍의 진실. (companionBranchFallback.test.ts와 동일한 크로스-바운더리 import 선례)
import { goalPairForSeed } from "../../supabase/functions/_shared/prompts/companionPalette.ts";

type Answer = { question: string; answer: string; source?: "hint"; optionId?: string };

/** Q3(목표 비트)에서 optionId를 고른 answers 배열 — Q1·Q2·Q3(goal) */
const withGoal = (optionId: string): Answer[] => [
  { question: "Q1", answer: "a1" },
  { question: "Q2", answer: "a2" },
  { question: "어떤 목표로 할까?", answer: "골랐어", source: "hint", optionId },
];

test("act1(도입)은 목표-중립 — Q1~3은 base 씬(family-3) 재사용, 옛 시간대 변형(3-a1) 아님", () => {
  // family.1 base = sceneIndexForSeed(family,1)=3 → "3" (family-3.webp). D2: 도입은 목표와 무관.
  assert.equal(bgKeyFor("family", 1, [], 1), "3");
  assert.equal(bgKeyFor("family", 1, [], 2), "3");
  assert.equal(bgKeyFor("family", 1, withGoal("family.goal.4"), 3), "3", "Q3(목표 고르는 중)도 도입=base");
});

test("act2 — 아이가 Q3에 고른 목표가 배경으로: 쿠키=g0, 호랑이=g1 (SC1)", () => {
  assert.equal(bgKeyFor("family", 1, withGoal("family.goal.4"), 4), "s1-g0-a2"); // 별 쿠키
  assert.equal(bgKeyFor("family", 1, withGoal("family.goal.4"), 7), "s1-g0-a2"); // act2 끝(Q7)까지
  assert.equal(bgKeyFor("family", 1, withGoal("family.goal.2"), 5), "s1-g1-a2"); // 호랑이 인형
});

test("act3(절정)도 그 목표의 절정 장면 — Q8~10 (SC1)", () => {
  assert.equal(bgKeyFor("family", 1, withGoal("family.goal.4"), 8), "s1-g0-a3");
  assert.equal(bgKeyFor("family", 1, withGoal("family.goal.2"), 10), "s1-g1-a3");
});

test("SC3 폴백 — 목표 판정 불가는 base로, 절대 안 깨진다", () => {
  // ① 리줌으로 optionId 소실(레거시 역파생)
  assert.equal(bgKeyFor("family", 1, [{ question: "q", answer: "별 쿠키를 굽기" }], 4), "3");
  // ② 목표 자리에 목표쌍이 아닌 optionId(자유입력/다른 비트)
  assert.equal(bgKeyFor("family", 1, [{ question: "q", answer: "a", optionId: "family.helper.0" }], 5), "3");
  // ③ Q3 전(빈 answers)에 어쩌다 act2 질문
  assert.equal(bgKeyFor("family", 1, [], 6), "3");
  // ④ 쌍에 없는 목표(family.1 쌍은 [4,2]) — goal.0은 이 시드 쌍 아님
  assert.equal(bgKeyFor("family", 1, withGoal("family.goal.0"), 8), "3");
});

test("옵트인 안 한 시드는 null — 기존 sceneKeyForActSeed 경로 그대로(R5 하위호환)", () => {
  // 6테마 전량 옵트인 완료(2026-07-21) — 이제 영구 미대상은 미지 테마뿐. 옵트인 게이트 동작 자체는 유지 검증.
  assert.equal(bgKeyFor("unknown", 1, [], 4), null);
  assert.equal(bgKeyFor("", 0, [], 4), null);
  assert.equal(bgKeyFor("unknown", 2, withGoal("adventure.goal.2"), 8), null, "미지 테마는 목표 있어도 null");
});

test("goalBranch: 목표 optionId ↔ 목표쌍 대조 → 0|1|null", () => {
  assert.equal(goalBranch("family", 1, withGoal("family.goal.4")), 0);
  assert.equal(goalBranch("family", 1, withGoal("family.goal.2")), 1);
  assert.equal(goalBranch("family", 1, withGoal("family.goal.0")), null, "쌍에 없는 목표");
  assert.equal(goalBranch("family", 1, []), null, "미선택");
  assert.equal(goalBranch("unknown", 0, withGoal("adventure.goal.0")), null, "미매핑 테마(GOAL_PAIR 없음)");
  // adventure s0·s1은 goal.1(아기 토끼)을 공유(체호프 연쇄) — 시드에 따라 분기 인덱스가 다르다.
  assert.equal(goalBranch("adventure", 0, withGoal("adventure.goal.1")), 1, "s0에선 토끼=g1");
  assert.equal(goalBranch("adventure", 1, withGoal("adventure.goal.1")), 0, "s1에선 토끼=g0");
  assert.equal(goalBranch("growth", 3, withGoal("growth.goal.7")), 1, "언덕 끝까지=g1");
});

test("family 전 시드(0~3) 목표별 키 — 배포된 자산 파일명과 매칭", () => {
  assert.equal(bgKeyFor("family", 0, withGoal("family.goal.0"), 4), "s0-g0-a2"); // 깜짝 파티
  assert.equal(bgKeyFor("family", 0, withGoal("family.goal.1"), 8), "s0-g1-a3"); // 곰인형
  assert.equal(bgKeyFor("family", 2, withGoal("family.goal.5"), 5), "s2-g0-a2"); // 무당벌레
  assert.equal(bgKeyFor("family", 2, withGoal("family.goal.3"), 10), "s2-g1-a3"); // 간식 배달
  assert.equal(bgKeyFor("family", 3, withGoal("family.goal.6"), 4), "s3-g0-a2"); // 별님 소원
  assert.equal(bgKeyFor("family", 3, withGoal("family.goal.7"), 8), "s3-g1-a3"); // 별 조각 비밀
});

test("시드 정규화 — 범위 밖 seed도 ((s%4)+4)%4로 매핑(sceneIndexForSeed·GOAL_PAIR_INDEX와 대칭)", () => {
  // variationSeed는 현재 항상 0-3이지만, bgKeyFor가 다른 호출부에서 비정규 seed로 재사용돼도
  // 조용히 "옵트인 안 함"으로 새지 않도록 방어. 5→1(=family.1), 키도 정규화된 s1.
  assert.equal(goalBranch("family", 5, withGoal("family.goal.4")), 0, "seed 5→1");
  assert.equal(bgKeyFor("family", 5, withGoal("family.goal.4"), 4), "s1-g0-a2", "seed 5→1, 키도 s1");
  assert.equal(bgKeyFor("family", -3, withGoal("family.goal.2"), 8), "s1-g1-a3", "seed -3→1");
});

test("SC4 드리프트 가드 — 프런트 GOAL_PAIR가 백엔드 goalPairForSeed와 0 드리프트", () => {
  const keys = Object.keys(GOAL_PAIR);
  assert.ok(keys.length > 0, "최소 1시드는 매핑돼 있어야 한다");
  for (const [key, pair] of Object.entries(GOAL_PAIR)) {
    const [theme, seedStr] = key.split(".");
    const seed = Number(seedStr);
    const [bA, bB] = goalPairForSeed(theme, seed);
    assert.equal(pair[0], bA.id, `${key} g0가 백엔드와 불일치 (백엔드=${bA.id})`);
    assert.equal(pair[1], bB.id, `${key} g1이 백엔드와 불일치 (백엔드=${bB.id})`);
  }
});

test("일관성 가드 — SEEDS_WITH_GOAL_BG의 모든 시드는 GOAL_PAIR에 정의돼 있다", () => {
  for (const key of SEEDS_WITH_GOAL_BG) {
    assert.ok(GOAL_PAIR[key], `${key}가 SEEDS_WITH_GOAL_BG엔 있는데 GOAL_PAIR엔 없다 — branch 판정 불가`);
  }
});

test("키 형식 = theme.seed (0~3)", () => {
  for (const key of Object.keys(GOAL_PAIR)) {
    assert.match(key, /^[a-z]+\.[0-3]$/, `키 형식 위반: ${key}`);
  }
  for (const key of SEEDS_WITH_GOAL_BG) {
    assert.match(key, /^[a-z]+\.[0-3]$/, `키 형식 위반: ${key}`);
  }
});

// ── [2026-08-01] stageSceneKey — 채팅 무대와 피날레가 **같은 배경**을 읽는다 ──────────
// 결함이었던 것: 피날레가 sceneIndex(=5)를 배경 키로도 써서, 목표 선택으로 갈린 무대에서
// 이야기를 끝내고 테마 기본 씬5로 튕겼다. 두 화면이 이 함수 하나를 읽으면 못 어긋난다.

test("stageSceneKey: 옵트인 시드 + 목표 확정 → 목표 반영 키(bgKeyFor와 동일)", () => {
  const theme = "family";
  const q = 8; // act 3
  for (const seed of [0, 1, 2, 3]) {
    const cases: Answer[][] = [[], withGoal(`${theme}.goal.0`), withGoal(`${theme}.goal.1`)];
    for (const answers of cases) {
      assert.equal(
        stageSceneKey({ theme, seed, answers, question: q }),
        bgKeyFor(theme, seed, answers, q) ?? sceneKeyForActSeed(theme, seed, q) ?? currentSceneIndex(q),
        `${theme}/seed${seed} 폴백 순서가 어긋났다`,
      );
    }
  }
});

test("stageSceneKey: 미매핑 테마는 질문 순환으로 폴백(R5 하위호환)", () => {
  // adventure/growth는 목표배경 미옵트인 → bgKeyFor null. 결과가 항상 정의돼야 한다.
  for (const q of [1, 3, 5, 7, 10]) {
    const key = stageSceneKey({ theme: "adventure", seed: 0, answers: [], question: q });
    assert.ok(key !== null && key !== undefined, `q${q}에서 배경 키가 비었다 — 배경이 통째로 사라진다`);
  }
});

test("🔴 stageSceneKey: 같은 입력이면 항상 같은 키 — 무대와 피날레가 갈리지 않는다", () => {
  const input = { theme: "family", seed: 1, answers: withGoal("family.goal.1"), question: 10 };
  assert.equal(stageSceneKey(input), stageSceneKey(input));
  // 테마 빈 문자열 방어 — 호출부가 `storyTheme || "adventure"`를 넘기지만 계약을 함수도 지킨다
  assert.equal(
    stageSceneKey({ ...input, theme: "" }),
    stageSceneKey({ ...input, theme: "adventure" }),
  );
});
