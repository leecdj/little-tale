/**
 * planMoment — 「몇 번째 조각인가」와 「이게 마지막인가」가 다른 값이어야 한다.
 *
 * 🔴 이 파일이 있는 이유: 같은 결함을 **두 번** 놓쳤다(검수 FAIL 2026-09-30 ×2).
 *    매 질문 모드에서 조각 번호가 Q9·Q10 둘 다 5라서, 「책 탄생」이 조각 번호에 걸려 있으면
 *    Q9 에서 터진다. 첫 수정은 «다른 변수»를 고쳐서 증상이 그대로 남았다.
 *    페이지 컴포넌트 안에 두면 타입체크도 기존 테스트도 멀쩡해 보인다 — 그래서 순수 함수로 뺀다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { planMoment } from "./sceneProgress.ts";

test("🔴 매 질문 모드 — Q9 는 조각 번호가 5여도 «마지막»이 아니다", () => {
  const q9 = planMoment(9, true);
  const q10 = planMoment(10, true);
  assert.equal(q9?.sceneIndex, 5, "색·화려함은 5번째 조각을 따른다");
  assert.equal(q10?.sceneIndex, 5);
  assert.equal(q9?.finale, false, "Q9 에서 책 탄생이 터지면 한 턴 일찍 끝난다");
  assert.equal(q10?.finale, true, "진짜 마지막은 Q10 하나뿐이다");
});

test("매 질문 모드 — 열 질문 전부 조각이 나고, 칸은 질문 순서 그대로", () => {
  for (let q = 1; q <= 10; q++) {
    const p = planMoment(q, true);
    assert.ok(p, `Q${q} 에 조각이 안 난다`);
    assert.equal(p.slotIndex, q - 1, `Q${q} 의 칸이 어긋난다`);
  }
  assert.equal(planMoment(0, true), null);
  assert.equal(planMoment(11, true), null);
});

test("매 질문 모드 — «마지막»은 정확히 한 번뿐", () => {
  const finales = Array.from({ length: 10 }, (_, i) => planMoment(i + 1, true))
    .filter((p) => p?.finale).length;
  assert.equal(finales, 1, "두 번이면 책 탄생이 두 번 뜬다");
});

test("옛 경로(짝수 질문만) — 지금 동작 그대로", () => {
  assert.equal(planMoment(1, false), null, "홀수 질문엔 조각이 안 난다");
  assert.equal(planMoment(3, false), null);
  assert.deepEqual(planMoment(2, false), { sceneIndex: 1, slotIndex: null, finale: false });
  assert.deepEqual(planMoment(10, false), { sceneIndex: 5, slotIndex: null, finale: true });
  /* slotIndex 가 null 이어야 옛 보석 트래커 자리를 그대로 쓴다 */
  for (const q of [2, 4, 6, 8, 10]) assert.equal(planMoment(q, false)?.slotIndex, null);
});
