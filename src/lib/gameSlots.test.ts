import { test } from "node:test";
import assert from "node:assert/strict";
import { gameSlotFor, isSlotAllowedAt, GAME_SLOTS } from "./gameSlots.ts";
import { PREVIEW_AFTER_QUESTION } from "./storyConstants.ts";

test("슬롯이 없는 조합은 null — 호출부가 현행 경로를 탄다", () => {
  assert.equal(gameSlotFor("magic", 3, 6), null);
  assert.equal(gameSlotFor("adventure", 3, 6), null, "같은 테마라도 다른 시드면 없다");
});

test("슬롯이 있어도 지정한 질문이 아니면 null", () => {
  assert.ok(gameSlotFor("adventure", 0, 6), "지정 질문에서는 나온다");
  assert.equal(gameSlotFor("adventure", 0, 2), null, "다른 질문에서는 안 나온다");
  assert.equal(gameSlotFor("adventure", 0, 8), null);
});

test("theme·seed가 없으면 null — 복원 경로에서 값이 빌 수 있다", () => {
  assert.equal(gameSlotFor(undefined, 0, 6), null);
  assert.equal(gameSlotFor("adventure", undefined, 6), null);
});

test("Q10은 금지 — 인터스티셜(피날레 풀스크린)과 동시 개방", () => {
  assert.equal(isSlotAllowedAt(10), false);
});

test("Q4는 금지 — 미리보기 티저 경계", () => {
  assert.equal(PREVIEW_AFTER_QUESTION, 4, "전제: 티저는 Q4");
  assert.equal(isSlotAllowedAt(4), false);
});

test("금지는 Q4·Q10 둘뿐 — 위기 비트 Q5·Q7도 허용된다", () => {
  // 초안은 "Q2·Q6·Q8만 유효"라 적었으나 미검증 가정이었다(2026-07-19 정정).
  // 실제 위기 비트는 Q5(obstaclePlay)·Q7(crisisSingle)이고 코드는 이미 허용한다.
  // spec: docs/superpowers/specs/2026-07-19-game-story-mapping.md §1
  for (const q of [2, 5, 6, 7, 8]) assert.equal(isSlotAllowedAt(q), true, `Q${q}`);
});

test("금지 구간에 슬롯을 저작해도 코드가 막는다 — 문서 규칙이 아니라 가드다", () => {
  // 24조합을 사람이 저작할 때 Q4·Q10이 들어가면 조용히 깨진다.
  // 그래서 규칙을 코드로 승격했다.
  const forbidden = { afterQuestion: 10, game: "pop" as const, intro: "", outro: "", reason: "" };
  const slots: Record<string, typeof forbidden> = { "test.0": forbidden };
  // gameSlotFor는 테이블을 직접 받지 않으므로 가드 함수로 검증
  assert.equal(isSlotAllowedAt(slots["test.0"].afterQuestion), false);
});

test("저작된 슬롯은 전부 허용 구간에 있다 — 지금 테이블 자체 검증", () => {
  for (const [key, slot] of Object.entries(GAME_SLOTS)) {
    assert.ok(isSlotAllowedAt(slot.afterQuestion), `${key}가 금지 구간 Q${slot.afterQuestion}에 있다`);
  }
});

test("저작된 슬롯은 진입·복귀 카피가 비어 있지 않다", () => {
  // 카피가 없으면 아이가 왜 게임을 하는지 모르고, 결과가 이야기로 안 이어진다.
  for (const [key, slot] of Object.entries(GAME_SLOTS)) {
    assert.ok(slot.intro.trim().length > 5, `${key} intro 비어 있음`);
    assert.ok(slot.outro.trim().length > 5, `${key} outro 비어 있음`);
    assert.ok(slot.reason.trim().length > 5, `${key} reason 비어 있음 — 검수 불가`);
  }
});

test("키 형식은 theme.seed", () => {
  for (const key of Object.keys(GAME_SLOTS)) {
    assert.match(key, /^[a-z]+\.[0-3]$/, `키 형식 위반: ${key}`);
  }
});

test("게이트는 슬롯 테이블 하나뿐 — 테이블을 비우면 게임이 안 뜬다", () => {
  // flag(VITE_STORY_GAME)를 제거했다(2026-07-19). 중복 게이트였고 검증 조합만 2배로 만들었다.
  // 이제 "게임을 끄는 법"은 테이블을 비우는 것 하나다 — 그게 유일한 진실이어야 한다.
  const keys = Object.keys(GAME_SLOTS);
  assert.ok(keys.length > 0, "지금은 최소 1조합이 있어야 한다");
  // 테이블에 없는 조합은 어떤 질문에서도 null
  for (const q of [2, 6, 8]) {
    assert.equal(gameSlotFor("nature", 3, q), null, `없는 조합인데 Q${q}에서 슬롯이 나왔다`);
  }
});
