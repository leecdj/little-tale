import { test } from "node:test";
import assert from "node:assert/strict";
import { companionFallbackChoices, ROLE_SRC } from "./companionBranchFallback.ts";
import { SCENES_SPROUT } from "../../supabase/functions/_shared/prompts/companionBeats.ts";
// drift 가드: 프론트 폴백의 Tier2 문구 미러가 백엔드 VERB_FALLBACK 원문과 어긋나면 여기서 실패한다.
// (companionTemplates.ts → koreanJosa/companionPalette 체인은 순수 TS — Deno 전용 코드 없음)
import { VERB_FALLBACK } from "../../supabase/functions/_shared/prompts/companionTemplates.ts";

const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"] as const;

// ── 전 role·테마 공통 계약 ────────────────────────────────────────────────────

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

test("테마 무관 — Task 12 설계: Tier1(목표선택 등) 폴백은 범용 안전 카드라 테마별로 값이 동일함", () => {
  for (let q = 1; q <= 10; q++) {
    const base = companionFallbackChoices(q, "adventure");
    for (const theme of THEMES) {
      assert.deepEqual(companionFallbackChoices(q, theme), base, `q${q}: ${theme}가 adventure와 다름`);
    }
  }
});

// ── 역할별 성격 ───────────────────────────────────────────────────────────────

test("q10(작별): '또' 계열 + 포옹/약속 계열 (VERB_FALLBACK 원문 미러)", () => {
  const [a, b] = companionFallbackChoices(10, "adventure");
  const joined = a.value + b.value;
  assert.ok(/또/.test(joined), "'또' 계열 value 없음");
  assert.ok(/안아|약속/.test(joined), "포옹/약속 계열 value 없음");
});

test("q5(위기해결)와 q7(유머위기해결)는 서로 다른 성격 (위로/연대 vs 유머/엽기)", () => {
  const c5 = companionFallbackChoices(5, "adventure");
  const c7 = companionFallbackChoices(7, "adventure");
  assert.notDeepEqual(c5, c7, "위기해결/유머위기해결 폴백이 동일함");
  assert.ok(/장난|메롱|웃/.test(c7[0].value + c7[1].value), "유머위기해결에 유머 코드 없음");
});

// ── Tier2 문구 drift 가드: 백엔드 companionTemplates.ts VERB_FALLBACK 원문과 동기 ──

test("q1(인사놀이)·q6(전진)·q8(절정축하)·q9(여운)·q10(작별): 백엔드 VERB_FALLBACK 원문과 동일(자→기 변환, drift 시 여기서 실패)", () => {
  // display = "이모지 {원문}!", value = 원문의 "-자"→"-기" (companionTemplates.ts renderTier2Turn과 동일 규칙)
  const toValue = (text: string) => text.replace(/자$/, "기");
  const roleByQ: Record<number, string> = { 1: "인사놀이", 6: "전진", 8: "절정축하", 9: "여운", 10: "작별" };
  for (const [q, role] of Object.entries(roleByQ)) {
    const [va, vb] = VERB_FALLBACK[role];
    const [a, b] = companionFallbackChoices(Number(q), "adventure");
    assert.equal(a.value, toValue(va), `q${q}(${role}) optionA — 백엔드 VERB_FALLBACK과 어긋남`);
    assert.equal(b.value, toValue(vb), `q${q}(${role}) optionB — 백엔드 VERB_FALLBACK과 어긋남`);
    assert.ok(a.display.includes(va), `q${q}(${role}) optionA display에 원문 미포함`);
    assert.ok(b.display.includes(vb), `q${q}(${role}) optionB display에 원문 미포함`);
  }
});

// ── ROLE_SRC drift 가드: 백본 단일소스(companionBeats.ts SCENES_SPROUT)와 미러 동기 ─

test("ROLE_SRC 미러 = 백엔드 SCENES_SPROUT roles (drift 시 여기서 실패)", () => {
  assert.deepEqual(
    [...ROLE_SRC],
    SCENES_SPROUT.map((t) => t.role),
    "프론트 ROLE_SRC가 백엔드 SCENES_SPROUT와 어긋남 — companionBranchFallback.ts 미러 갱신 필요",
  );
});

// ── 폴백 안전성 ───────────────────────────────────────────────────────────────

test("알 수 없는 테마 → 안전하게 2개 반환 (Task 12: 테마 무관 범용 폴백)", () => {
  const [a, b] = companionFallbackChoices(3, "no-such-theme");
  assert.ok(a.value.length > 0 && b.value.length > 0);
});

test("q 범위 밖(0, 99) → 안전하게 2개 반환 (인사놀이 폴백)", () => {
  assert.equal(companionFallbackChoices(0, "adventure").length, 2);
  assert.equal(companionFallbackChoices(99, "adventure").length, 2);
});

// ── R5-A: 반짝 앵무새 해소 — q2 폴백에서도 제거 ───────────────────────────────

test("R5-A: q2(탐색) 폴백 카드에 '반짝' 없음", () => {
  const [a, b] = companionFallbackChoices(2, "adventure");
  assert.ok(!/반짝/.test(a.display + a.value + b.display + b.value), "q2 폴백에 반짝 잔존");
});
