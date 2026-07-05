import { test } from "node:test";
import assert from "node:assert/strict";
import { companionFallbackChoices, BEAT_SRC } from "./companionBranchFallback.ts";
import { BEATS_SPROUT } from "../../supabase/functions/_shared/prompts/companionBeats.ts";
// sync 가드: 프론트 폴백의 goal/helper 사본이 백엔드 팔레트 원문과 어긋나면 여기서 실패한다.
// (companionPalette.ts → types.ts → constants.ts 체인은 순수 TS — Deno 전용 코드 없음)
import {
  GOAL_HINT,
  HELPER_HINT,
} from "../../supabase/functions/_shared/prompts/companionPalette.ts";

const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"] as const;
const optionsOf = (line: string) => line.split("·").map((s) => s.trim());

// ── goal/helper 비트: 팔레트 원문(verbatim) 보장 — 상태추적(resolveGoalIndex)·D10 보호 ──

test("q3(goal): 모든 테마에서 value 2개가 GOAL_HINT 원문 + 서로 다름", () => {
  for (const theme of THEMES) {
    const opts = optionsOf(GOAL_HINT[theme]);
    const [a, b] = companionFallbackChoices(3, theme);
    assert.ok(opts.includes(a.value), `${theme}: "${a.value}"가 GOAL_HINT 원문이 아님`);
    assert.ok(opts.includes(b.value), `${theme}: "${b.value}"가 GOAL_HINT 원문이 아님`);
    assert.notEqual(a.value, b.value, `${theme}: goal 폴백 value 중복`);
  }
});

test("q4(helper): 모든 테마에서 value 2개가 HELPER_HINT 원문 + 서로 다름", () => {
  for (const theme of THEMES) {
    const opts = optionsOf(HELPER_HINT[theme]);
    const [a, b] = companionFallbackChoices(4, theme);
    assert.ok(opts.includes(a.value), `${theme}: "${a.value}"가 HELPER_HINT 원문이 아님`);
    assert.ok(opts.includes(b.value), `${theme}: "${b.value}"가 HELPER_HINT 원문이 아님`);
    assert.notEqual(a.value, b.value, `${theme}: helper 폴백 value 중복`);
  }
});

// ── 전 비트 공통 계약 ─────────────────────────────────────────────────────────

test("모든 q(1-10)·테마: 정확히 2개, display/value non-empty, value 이모지 없음, 서로 다름", () => {
  for (const theme of THEMES) {
    for (let q = 1; q <= 10; q++) {
      const pair = companionFallbackChoices(q, theme);
      assert.equal(pair.length, 2, `${theme} q${q}: 2개 아님`);
      for (const c of pair) {
        assert.ok(c.display.trim().length > 0, `${theme} q${q}: display 비어 있음`);
        assert.ok(c.value.trim().length > 0, `${theme} q${q}: value 비어 있음`);
        assert.ok(
          !/\p{Extended_Pictographic}/u.test(c.value),
          `${theme} q${q}: value에 이모지 포함 "${c.value}" (book-gen 오염)`,
        );
      }
      assert.notEqual(pair[0].value, pair[1].value, `${theme} q${q}: value 중복`);
    }
  }
});

// ── 비트별 성격 ───────────────────────────────────────────────────────────────

test("q10(close): 또오자/작별 계열 (차트: 또오자/안녕)", () => {
  const [a, b] = companionFallbackChoices(10, "adventure");
  const joined = a.value + b.value;
  assert.ok(/또|다시/.test(joined), "또오자 계열 value 없음");
  assert.ok(/안녕|잘 가|인사/.test(joined), "작별 계열 value 없음");
});

test("q5(위기1)와 q7(위기2)는 서로 다른 성격 (위로/연대 vs 유머/엽기)", () => {
  const c5 = companionFallbackChoices(5, "adventure");
  const c7 = companionFallbackChoices(7, "adventure");
  assert.notDeepEqual(c5, c7, "위기1/위기2 폴백이 동일함");
  assert.ok(/장난|메롱|웃/.test(c7[0].value + c7[1].value), "위기2에 유머 코드 없음");
});

// ── 변주시드: goal/helper 폴백도 시드 로테이션 (4개 사본 = 팔레트 전체) ────────

test("변주시드: q3 폴백 seed=2 → GOAL_HINT[2]·[3] (전 테마)", () => {
  for (const theme of THEMES) {
    const opts = optionsOf(GOAL_HINT[theme]);
    const [a, b] = companionFallbackChoices(3, theme, 2);
    assert.equal(a.value, opts[2], `${theme}: seed=2 첫 후보`);
    assert.equal(b.value, opts[3], `${theme}: seed=2 둘째 후보`);
  }
});

test("변주시드: q4 폴백 seed=3 → HELPER_HINT[3]·[0] (wrap)", () => {
  const opts = optionsOf(HELPER_HINT.adventure);
  const [a, b] = companionFallbackChoices(4, "adventure", 3);
  assert.equal(a.value, opts[3]);
  assert.equal(b.value, opts[0]);
});

test("변주시드: 미전달 → 기존(앞 2개) 하위호환", () => {
  const opts = optionsOf(GOAL_HINT.adventure);
  const [a, b] = companionFallbackChoices(3, "adventure");
  assert.equal(a.value, opts[0]);
  assert.equal(b.value, opts[1]);
});

// ── BEAT_SRC drift 가드: 백본 단일소스(companionBeats.ts)와 미러 동기 ─────────

test("BEAT_SRC 미러 = 백엔드 BEATS_SPROUT srcs (drift 시 여기서 실패)", () => {
  assert.deepEqual(
    [...BEAT_SRC],
    BEATS_SPROUT.map((b) => b.src),
    "프론트 BEAT_SRC가 백엔드 BEATS_SPROUT와 어긋남 — companionBranchFallback.ts 미러 갱신 필요",
  );
});

// ── 폴백 안전성 ───────────────────────────────────────────────────────────────

test("알 수 없는 테마 → adventure 팔레트 폴백", () => {
  const advGoals = optionsOf(GOAL_HINT.adventure);
  const [a] = companionFallbackChoices(3, "no-such-theme");
  assert.ok(advGoals.includes(a.value), "unknown 테마가 adventure로 폴백하지 않음");
});

test("q 범위 밖(0, 99) → 안전하게 2개 반환", () => {
  assert.equal(companionFallbackChoices(0, "adventure").length, 2);
  assert.equal(companionFallbackChoices(99, "adventure").length, 2);
});

// ── R5-A: 반짝 앵무새 해소 — q2 폴백에서도 제거 ───────────────────────────────

test("R5-A: q2 폴백 카드에 '반짝' 없음", () => {
  const [a, b] = companionFallbackChoices(2, "adventure");
  assert.ok(!/반짝/.test(a.display + a.value + b.display + b.value), "q2 폴백에 반짝 잔존");
});
