import { test } from "node:test";
import assert from "node:assert/strict";
import { beatFor, BEATS_SPROUT } from "./companionBeats.ts";

// ── beatFor: src 매핑 ─────────────────────────────────────────────────────────

test("beatFor(1).src === 'action' (도입)", () => {
  assert.strictEqual(beatFor(1).src, "action");
});

test("beatFor(3).src === 'goal' (계기)", () => {
  assert.strictEqual(beatFor(3).src, "goal");
});

test("beatFor(4).src === 'helper' (조력자)", () => {
  assert.strictEqual(beatFor(4).src, "helper");
});

test("beatFor(5).src === 'challenge' (위기1)", () => {
  assert.strictEqual(beatFor(5).src, "challenge");
});

test("beatFor(8).src === 'climax' (절정)", () => {
  assert.strictEqual(beatFor(8).src, "climax");
});

test("beatFor(10).src === 'close' (마무리)", () => {
  assert.strictEqual(beatFor(10).src, "close");
});

// ── 범위 밖 폴백 ─────────────────────────────────────────────────────────────

test("beatFor(99) 폴백 = BEATS_SPROUT[0]", () => {
  const result = beatFor(99);
  assert.deepStrictEqual(result, BEATS_SPROUT[0]);
});

test("beatFor(0) 폴백 = BEATS_SPROUT[0]", () => {
  const result = beatFor(0);
  assert.deepStrictEqual(result, BEATS_SPROUT[0]);
});

// ── 스케줄 완결성 ────────────────────────────────────────────────────────────

test("BEATS_SPROUT 항목 수 = 10", () => {
  assert.strictEqual(BEATS_SPROUT.length, 10);
});

test("BEATS_SPROUT q 번호 = 1~10 순서", () => {
  for (let i = 0; i < BEATS_SPROUT.length; i++) {
    assert.strictEqual(BEATS_SPROUT[i].q, i + 1, `q at index ${i}`);
  }
});

test("beatFor(q).q === q for all 1-10", () => {
  for (let q = 1; q <= 10; q++) {
    assert.strictEqual(beatFor(q).q, q, `beatFor(${q}).q`);
  }
});

// ── SCENES_SPROUT 테스트 ────────────────────────────────────────────────────────

import { SCENES_SPROUT, turnFor } from "./companionBeats.ts";

test("SCENES_SPROUT: 10턴, 장면당 2턴, S1-S5", () => {
  assert.equal(SCENES_SPROUT.length, 10);
  const byScene = new Map<string, number>();
  for (const t of SCENES_SPROUT) byScene.set(t.sceneId, (byScene.get(t.sceneId) ?? 0) + 1);
  assert.deepEqual([...byScene.entries()], [["S1",2],["S2",2],["S3",2],["S4",2],["S5",2]]);
});

test("tier 배치: Q3·4·5·7=Tier1, 나머지=Tier2", () => {
  const tier1 = SCENES_SPROUT.filter((t) => t.tier === 1).map((t) => t.q);
  assert.deepEqual(tier1, [3, 4, 5, 7]);
});

test("turnFor: 범위 밖 폴백", () => {
  assert.equal(turnFor(0).q, 1);
  assert.equal(turnFor(11).q, 1);
  assert.equal(turnFor(7).role, "유머위기해결");
});
