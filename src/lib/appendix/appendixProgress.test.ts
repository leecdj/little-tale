import { test } from "node:test";
import assert from "node:assert/strict";
import { initialSupport, nextSupport, visibleChoices, shouldNudgeAnswer } from "./appendixProgress.ts";
import { buildListenQuestions } from "./appendixQuestions.ts";
import { selectAppendixWords } from "./selectAppendixWords.ts";

const QS = () => buildListenQuestions(selectAppendixWords({ theme: "nature", background: "시냇가", branch: 0 })!);
const Q = () => QS()[0];

test("지원은 0에서 시작해 1→2→3으로 오르고 3에서 멈춘다", () => {
  assert.equal(initialSupport(), 0);
  assert.equal(nextSupport(0), 1);
  assert.equal(nextSupport(1), 2);
  assert.equal(nextSupport(2), 3);
  assert.equal(nextSupport(3), 3);
});

test("2단계에서 보기가 3 → 2로 준다 (스펙 §3.4)", () => {
  const q = Q();
  assert.equal(visibleChoices(q, 0).length, 3);
  assert.equal(visibleChoices(q, 1).length, 3);
  assert.equal(visibleChoices(q, 2).length, 2);
  assert.equal(visibleChoices(q, 3).length, 2);
});

test("보기가 줄어도 정답은 절대 사라지지 않는다 — 이게 깨지면 아이가 영영 못 맞힌다", () => {
  // 첫 문항만이 아니라 **전 문항 × 전 단계**로 잠근다. 정답 위치가 문항마다 다르므로
  // 한 문항만 보면 위치 의존 버그를 놓친다.
  for (const q of QS()) {
    for (const s of [0, 1, 2, 3] as const) {
      assert.ok(
        visibleChoices(q, s).some((c) => c.id === q.answer.id),
        `${q.answer.id} 지원 ${s}에서 정답 소실`,
      );
    }
  }
});

test("3단계에서 정답 카드가 흔들린다 — 사실상 반드시 성공(S5)", () => {
  assert.equal(shouldNudgeAnswer(0), false);
  assert.equal(shouldNudgeAnswer(2), false);
  assert.equal(shouldNudgeAnswer(3), true);
});

test("결정론: 같은 지원 단계면 보기 순서까지 같다", () => {
  const q = Q();
  assert.deepEqual(visibleChoices(q, 2), visibleChoices(q, 2));
});

test("남는 오답은 정답 옆 자리 하나 — 순서가 뒤집히지 않는다", () => {
  for (const q of QS()) {
    const two = visibleChoices(q, 2).map((c) => c.id);
    const three = q.choices.map((c) => c.id);
    assert.deepEqual(two, three.filter((id) => two.includes(id)), `${q.answer.id} 순서 뒤집힘`);
  }
});
