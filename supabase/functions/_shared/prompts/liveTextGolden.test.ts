/**
 * liveTextGolden.test.ts — 아이가 실제로 읽는 문장의 골든 스냅샷.
 *
 * [안전 2026-08-13 · 편집장 결정 2-A] 4축 금칙을 프롬프트에 넣으면서 "몰입 judge 재채점"을
 * 드롭했다. 드롭의 근거는 **라이브 챗 텍스트가 LLM을 타지 않는다**는 것이므로, 그 근거 자체를
 * 테스트로 고정한다 — 채점보다 강하고(스냅샷이 아니라 동치) 영구적이다.
 *
 * 아래 값은 추정이 아니라 **2026-08-13 프로덕션이 실제로 응답한 문자열**이다:
 *   curl story-questions       (q=3, adventure, seed 1) → sayBubbles / question
 *   curl chat-summary-titles   (같은 답변)              → titleSuggestions
 * 같은 입력으로 로컬 저작 렌더를 돌린 출력과 문자열까지 일치함을 확인한 뒤 골든으로 박았다.
 *
 * 이 테스트가 깨지는 경우는 둘 중 하나다:
 *   ⑴ 저작 팔레트·조립 규칙을 의도적으로 고쳤다 → 골든을 갱신하고 **왜 바꿨는지 여기 적는다**.
 *   ⑵ 프롬프트·플래그를 건드렸는데 라이브 문장이 따라 움직였다 → 그건 사고다. 되돌린다.
 *
 * ⚠️ 이 파일은 "라이브 문장이 안 바뀐다"만 보증한다. **문장이 안전한지**는 별개 축이고
 *    `scripts/scan_safety_axes.ts`(저작 코퍼스 4축 스캔)가 맡는다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderAuthoredTurn } from "./companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "./companionGameState.ts";
import { buildAuthoredBookOutputs } from "./companionBook.ts";

/** 프로덕션 curl에 실었던 것과 동일한 입력. */
const ANSWERS: QaPair[] = [
  { question: "q1", answer: "숲으로 가자" },
  { question: "q2", answer: "파란색이야" },
];

test("골든: 챗 턴(adventure/seed1/q3) = 2026-08-13 프로덕션 응답", () => {
  const state = deriveGameStateV2(ANSWERS, "adventure", 1);
  const turn = renderAuthoredTurn({
    q: 3,
    theme: "adventure",
    seed: 1,
    childName: "지우",
    heroName: "포포",
    state,
  });

  assert.deepEqual(turn.say, [
    "우리가 파란색이야 하니까, 이야기가 한 걸음 나아갔어!",
    "\"우리 집은 무지개 폭포 옆인데 길을 잃었어…\" 토끼가 훌쩍였어.",
  ]);
  // [T6 적용 2026-08-28] 골든 갱신: Q3 호명 제거("지우야," → "우리"). 의도된 변경 — 이름은 Q1만.
  assert.equal(turn.questionBubble, "우리 어떤 모험을 떠날까?");
  assert.deepEqual(
    turn.choices.map((c) => c.id),
    ["adventure.goal.1", "adventure.goal.2"],
  );
});

test("골든: 제목 후보(adventure/seed1) = 2026-08-13 프로덕션 응답 — LLM 0콜", () => {
  const book = buildAuthoredBookOutputs({
    theme: "adventure",
    variationSeed: 1,
    allAnswers: [
      ...ANSWERS,
      { question: "q3", answer: "길 잃은 아기 토끼를 도와주기" },
    ],
    childName: "지우",
    heroName: "포포",
  });

  assert.deepEqual(book.titleSuggestions, [
    "아기 토끼는 집을 찾을 수 있을까?",
    "아기 토끼의 집을 찾아서",
    "나뭇잎 배를 탄 아기 토끼",
  ]);
});

test("골든: 같은 입력은 언제나 같은 문장 — 라이브 경로에 무작위성 0", () => {
  const run = () => {
    const state = deriveGameStateV2(ANSWERS, "nature", 2);
    return JSON.stringify(
      renderAuthoredTurn({ q: 5, theme: "nature", seed: 2, childName: "지우", heroName: "포포", state }),
    );
  };
  assert.equal(run(), run(), "같은 입력에 다른 출력 = 라이브에 LLM/난수가 섞였다는 뜻");
});
