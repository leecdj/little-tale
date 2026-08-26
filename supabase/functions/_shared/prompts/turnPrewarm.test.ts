import { test } from "node:test";
import assert from "node:assert/strict";
import { isNameDependentTurn, nextTurnPrewarmCandidates } from "./turnPrewarm.ts";
import { renderAuthoredTurn } from "./companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "./companionGameState.ts";

// ── 가짜 의존으로 규칙 자체를 잠근다 ────────────────────────────────────────
const fake = (withName: boolean) => ({
  deriveState: (answers: readonly unknown[]) => answers.length,
  render: ({ state, childName }: { state: number; childName: string }) => ({
    say: [withName ? `안녕 ${childName}!` : "안녕!"],
    questionBubble: `질문 ${state}`,
  }),
});

test("이름 종속 판정: 다른 두 이름으로 렌더해 결과가 다르면 종속", () => {
  assert.equal(isNameDependentTurn(fake(true), 0), true);
  assert.equal(isNameDependentTurn(fake(false), 0), false);
});

test("이름 무관이면 후보를 안 낸다 — 씨딩 캐시가 이미 덮는다", () => {
  const out = nextTurnPrewarmCandidates(fake(false), {
    childName: "지우", heroName: "별이", nextAnswerSets: [[1], [1, 2]],
  });
  assert.deepEqual(out, [], "미리 구우면 합성비만 쓰고 얻는 게 없다");
});

test("같은 버블 묶음은 하나로 합친다 — 선택지가 달라도 결과가 같으면 한 번만 굽는다", () => {
  const deps = {
    deriveState: () => 0, // 어느 선택지든 같은 상태
    render: ({ childName }: { state: number; childName: string }) => ({
      say: [`안녕 ${childName}!`], questionBubble: "무엇을 할까?",
    }),
  };
  const out = nextTurnPrewarmCandidates(deps, {
    childName: "지우", heroName: "별이", nextAnswerSets: [[1], [2], [3]],
  });
  assert.equal(out.length, 1);
  assert.deepEqual(out[0], ["안녕 지우!", "무엇을 할까?"]);
});

// ── 실제 팔레트로 «세션당 5콜» 설계를 잠근다 ────────────────────────────────
/**
 * 2026-08-27 전수 실측: 이름 종속 문항은 Q1·Q3·Q8뿐이고 직전 턴 시점 후보는 1·2·2다.
 * 이 테스트가 깨지면 저작이 이름 쓰임을 바꿨다는 뜻이고, 선굽기 예산도 함께 바뀐다.
 */
function candidatesAfter(q: number, theme = "adventure", seed = 0): string[][] {
  // q번 턴까지 «첫 선택지»만 골라 온 경로
  let answers: QaPair[] = [];
  let turn = renderAuthoredTurn({ q: 1, theme, seed, childName: "지우", heroName: "별이", state: deriveGameStateV2([], theme, seed) });
  for (let i = 1; i < q; i++) {
    answers = [...answers, { question: turn.questionBubble, answer: turn.choices[0].value, optionId: turn.choices[0].id }];
    turn = renderAuthoredTurn({ q: i + 1, theme, seed, childName: "지우", heroName: "별이", state: deriveGameStateV2(answers, theme, seed) });
  }
  const deps = {
    deriveState: (a: readonly unknown[]) => deriveGameStateV2(a as QaPair[], theme, seed),
    render: ({ state, childName, heroName }: { state: ReturnType<typeof deriveGameStateV2>; childName: string; heroName: string }) =>
      renderAuthoredTurn({ q: q + 1, theme, seed, childName, heroName, state }),
  };
  return nextTurnPrewarmCandidates(deps, {
    childName: "지우", heroName: "별이",
    nextAnswerSets: turn.choices.map((c) => [...answers, { question: turn.questionBubble, answer: c.value, optionId: c.id }]),
  });
}

test("[실측 잠금] Q2 뒤에는 후보 2개 — 다음이 Q3(이름 종속)이다", () => {
  assert.equal(candidatesAfter(2).length, 2);
});

test("[실측 잠금] Q7 뒤에는 후보 2개 — 다음이 Q8(이름 종속)이다", () => {
  assert.equal(candidatesAfter(7).length, 2);
});

test("[실측 잠금] 이름 무관 구간에서는 후보 0개 — 세션당 5콜을 지키는 근거", () => {
  for (const q of [1, 3, 4, 5, 6]) {
    assert.equal(candidatesAfter(q).length, 0, `Q${q + 1}은 이름 무관이라 씨딩이 덮는다`);
  }
});

test("후보 버블은 실제 아이 이름으로 렌더된다 — 프로브 이름이 새면 캐시가 어긋난다", () => {
  const out = candidatesAfter(2);
  assert.ok(out.every((b) => !b.join("").includes("체가") && !b.join("").includes("첵강")),
    "판정용 더미 이름이 결과에 남으면 안 된다");
  assert.ok(out.some((b) => b.join("").includes("지우")), "이름 종속 턴이니 실제 이름이 들어야 한다");
});
