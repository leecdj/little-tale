/**
 * companionPalette.test.ts — TDD: RED → GREEN
 * spec: docs/superpowers/specs/2026-07-05-companion-choice-pixar-design.md § ②
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PALETTES,
  GOAL_HINT,
  HELPER_HINT,
  paletteFor,
  challengeSetForBeat,
  JOKE_HINT,
  PALETTES_V2,
  paletteV2For,
  goalPairForSeed,
  challengeSetV2For,
  optionById,
  goalIndexFromId,
} from "./companionPalette.ts";
import type { ChallengeSet } from "./companionPalette.ts";

// ── coreStems replica (beatEnricher.ts そのまま copy) ──────────────────────
function coreStems(phrase: string): string[] {
  return String(phrase ?? "")
    .split(/\s+/)
    .map((t) => t.replace(/(이야|야|를|을|과|와|가|이|은|는|에게|에|도|해줘|줘)+$/u, ""))
    .filter((t) => t.length >= 2);
}

// ── 6테마 presence (mystery 없음) ──────────────────────────────────────────

const EXPECTED_THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"] as const;

test("PALETTES에 6테마 모두 존재 (mystery 없음)", () => {
  for (const theme of EXPECTED_THEMES) {
    assert.ok(theme in PALETTES, `theme '${theme}' 없음`);
  }
  assert.ok(!("mystery" in PALETTES), "'mystery' 가 PALETTES에 있어서는 안 됨");
});

test("GOAL_HINT에 6테마 모두 존재", () => {
  for (const theme of EXPECTED_THEMES) {
    assert.ok(theme in GOAL_HINT, `GOAL_HINT['${theme}'] 없음`);
    assert.ok(GOAL_HINT[theme].length > 0, `GOAL_HINT['${theme}'] 비어있음`);
  }
});

test("HELPER_HINT에 6테마 모두 존재", () => {
  for (const theme of EXPECTED_THEMES) {
    assert.ok(theme in HELPER_HINT, `HELPER_HINT['${theme}'] 없음`);
    assert.ok(HELPER_HINT[theme].length > 0, `HELPER_HINT['${theme}'] 비어있음`);
  }
});

// ── 각 테마 challengeSets 정확히 4개 · crisis/solution/item 비어있지 않음 ──

test("각 테마 challengeSets 정확히 4개", () => {
  for (const theme of EXPECTED_THEMES) {
    const sets = PALETTES[theme].challengeSets;
    assert.strictEqual(sets.length, 4, `${theme} challengeSets 수 = ${sets.length} (예상: 4)`);
  }
});

test("각 challengeSet crisis/solution/item 비어있지 않음", () => {
  for (const theme of EXPECTED_THEMES) {
    PALETTES[theme].challengeSets.forEach((set: ChallengeSet, i: number) => {
      assert.ok(set.crisis.length > 0,   `${theme}[${i}].crisis 비어있음`);
      assert.ok(set.solution.length > 0, `${theme}[${i}].solution 비어있음`);
      assert.ok(set.item.length > 0,     `${theme}[${i}].item 비어있음`);
    });
  }
});

// ── paletteFor 폴백 ────────────────────────────────────────────────────────

test("paletteFor('nope') === PALETTES.adventure", () => {
  assert.strictEqual(paletteFor("nope"), PALETTES.adventure);
});

test("paletteFor('adventure') === PALETTES.adventure", () => {
  assert.strictEqual(paletteFor("adventure"), PALETTES.adventure);
});

test("paletteFor('magic') === PALETTES.magic", () => {
  assert.strictEqual(paletteFor("magic"), PALETTES.magic);
});

// ── challengeSetForBeat 결정론 ─────────────────────────────────────────────

test("challengeSetForBeat('adventure',0,0) !== challengeSetForBeat('adventure',0,1)", () => {
  const c0 = challengeSetForBeat("adventure", 0, 0);
  const c1 = challengeSetForBeat("adventure", 0, 1);
  // 위기1=sets[0%4]=sets[0], 위기2=sets[(0+1)%4]=sets[1] → 달라야 함
  assert.notDeepStrictEqual(c0, c1);
});

test("challengeSetForBeat goalIndex % 4 매핑 — which=0 는 sets[g%4]", () => {
  for (const theme of EXPECTED_THEMES) {
    const sets = PALETTES[theme].challengeSets;
    for (let g = 0; g < 4; g++) {
      const result = challengeSetForBeat(theme, g, 0);
      assert.deepStrictEqual(result, sets[g % 4], `${theme} g=${g} which=0`);
    }
  }
});

test("challengeSetForBeat goalIndex % 4 매핑 — which=1 는 sets[(g+1)%4]", () => {
  for (const theme of EXPECTED_THEMES) {
    const sets = PALETTES[theme].challengeSets;
    for (let g = 0; g < 4; g++) {
      const result = challengeSetForBeat(theme, g, 1);
      assert.deepStrictEqual(result, sets[(g + 1) % 4], `${theme} g=${g} which=1`);
    }
  }
});

test("challengeSetForBeat 알 수 없는 테마 = adventure 폴백", () => {
  const result = challengeSetForBeat("nope", 0, 0);
  assert.deepStrictEqual(result, PALETTES.adventure.challengeSets[0]);
});

// ── coreStems ≥2자 stem 보장 — backgrounds + challengeSet.items ────────────

function assertStem(label: string, phrase: string): void {
  const stems = coreStems(phrase);
  assert.ok(
    stems.length >= 1,
    `[stem 실패] ${label}: "${phrase}" → stems 없음 (coreStems 2자+ 토큰 0개)`,
  );
}

test("모든 background에서 coreStems ≥1 토큰 (≥2자)", () => {
  for (const theme of EXPECTED_THEMES) {
    PALETTES[theme].backgrounds.forEach((bg: string, i: number) => {
      assertStem(`${theme}.backgrounds[${i}]`, bg);
    });
  }
});

test("모든 challengeSet.item에서 coreStems ≥1 토큰 (≥2자)", () => {
  for (const theme of EXPECTED_THEMES) {
    PALETTES[theme].challengeSets.forEach((set: ChallengeSet, i: number) => {
      assertStem(`${theme}.challengeSets[${i}].item`, set.item);
    });
  }
});

test("GOAL_HINT 각 테마 coreStems ≥1 토큰", () => {
  for (const theme of EXPECTED_THEMES) {
    // GOAL_HINT 는 "A · B · C · D" 형식 — 각 항목마다 확인
    const parts = GOAL_HINT[theme].split("·").map((s) => s.trim());
    for (const part of parts) {
      if (part.length === 0) continue;
      assertStem(`GOAL_HINT.${theme}(${part})`, part);
    }
  }
});

test("HELPER_HINT 각 테마 coreStems ≥1 토큰", () => {
  for (const theme of EXPECTED_THEMES) {
    const parts = HELPER_HINT[theme].split("·").map((s) => s.trim());
    for (const part of parts) {
      if (part.length === 0) continue;
      assertStem(`HELPER_HINT.${theme}(${part})`, part);
    }
  }
});

// ── JOKE_HINT (R5-J1): 존재성 — 6테마 모두 4개 옵션 non-empty ─────────────────
test("JOKE_HINT: 6테마 모두 존재 + 옵션 4개 non-empty", () => {
  const themes = ["adventure", "magic", "family", "friendship", "growth", "nature"] as const;
  for (const t of themes) {
    const opts = JOKE_HINT[t].split("·").map((s) => s.trim());
    assert.strictEqual(opts.length, 4, `${t}: 옵션 4개여야 함`);
    for (const o of opts) assert.ok(o.length > 0, `${t}: 빈 옵션`);
  }
});

// ── [장면 대본 재설계] 팔레트 v2 — 타입·접근자 계약 ─────────────────────────

test("V2: 6테마 구조 계약 — goals/helpers 4개, sets 4개, solutions 2개", () => {
  for (const [theme, p] of Object.entries(PALETTES_V2)) {
    assert.equal(p.goals.length, 4, theme);
    assert.equal(p.helpers.length, 4, theme);
    assert.equal(p.challengeSets.length, 4, theme);
    for (const s of p.challengeSets) {
      assert.equal(s.solutions.length, 2);
      assert.ok(/[?？]$/.test(s.crisisQuestion.trim()), `${theme} crisisQuestion 물음표`);
    }
  }
});
test("V2: id 유일성 + 규칙", () => {
  const ids = new Set<string>();
  for (const [theme, p] of Object.entries(PALETTES_V2)) {
    p.goals.forEach((g, i) => { assert.equal(g.id, `${theme}.goal.${i}`); ids.add(g.id); });
    p.helpers.forEach((h, i) => { assert.equal(h.id, `${theme}.helper.${i}`); ids.add(h.id); });
    p.challengeSets.forEach((s, i) => s.solutions.forEach((sol, j) => { assert.equal(sol.id, `${theme}.cs${i}.s${j}`); ids.add(sol.id); }));
  }
  assert.equal(ids.size, 6 * (4 + 4 + 8));
});
test("V2: 루브릭 불변식 — value는 '기' 종결 행동구·display 이모지 1+·label/item ≥2자 stem", () => {
  const stems = (s: string) => s.split(/\s+/).map((t) => t.replace(/(이야|야|를|을|과|와|가|이|은|는|에게|에|도|해줘|줘)+$/u, "")).filter((t) => t.length >= 2);
  for (const p of Object.values(PALETTES_V2)) {
    for (const o of [...p.goals, ...p.helpers]) {
      assert.ok(stems(o.label).length >= 1, o.id);
      assert.ok(/\p{Extended_Pictographic}/u.test(o.display), o.id);
    }
    for (const s of p.challengeSets) for (const sol of s.solutions) {
      assert.ok(/기$/.test(sol.value), `${sol.id} value 행동구(기 종결)`);
      assert.ok(stems(sol.item).length >= 1, `${sol.id} item stem`);
    }
  }
});
test("V2 접근자: 시드 로테이션·위기 페어링·id 조회", () => {
  const [a, b] = goalPairForSeed("adventure", 3);
  assert.equal(a.id, "adventure.goal.3");
  assert.equal(b.id, "adventure.goal.0"); // wrap
  assert.equal(challengeSetV2For("adventure", 1, 1), paletteV2For("adventure").challengeSets[2]);
  assert.equal(optionById("adventure.goal.0")?.label, paletteV2For("adventure").goals[0].label);
  assert.equal(goalIndexFromId("magic.goal.2"), 2);
  assert.equal(goalIndexFromId("nope"), undefined);
});
