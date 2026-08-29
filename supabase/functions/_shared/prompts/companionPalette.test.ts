/**
 * companionPalette.test.ts — TDD: RED → GREEN
 * spec: docs/superpowers/specs/2026-07-05-companion-choice-pixar-design.md § ②
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PALETTES,
  GOAL_HINT,
  paletteFor,
  challengeSetForBeat,
  JOKE_HINT,
  PALETTES_V2,
  paletteV2For,
  goalPairForSeed,
  challengeSetV2For,
  optionById,
  goalIndexFromId,
  rotatedPairV2,
} from "./companionPalette.ts";
import type { ChallengeSet } from "./companionPalette.ts";
// 제목 판정 규칙의 단일 원본은 ./titleRules.ts다 (워크북은 아직 이 규칙을 쓰지 않는다) —
// 두 벌이 되면 엑셀이 테스트와 다른 말을 한다.
import { checkTitleSet, checkSummary } from "./titleRules.ts";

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

test("V2: 6테마 구조 계약 — goals/helpers 4개, sets 4의 배수(growth=목표당 2개), solutions 2개", () => {
  for (const [theme, p] of Object.entries(PALETTES_V2)) {
    // growth는 Option B(ADR-0007)로 배경-전용 목표쌍 8개(2/배경) + 위기 16개.
    // [골든템플릿 v2 2026-07-13] adventure도 워크북이 시드별 전용 목표를 쓴다(s2 연·s3 수정방/반짝돌)
    //   → GOAL_PAIR_INDEX로 시드↔목표쌍을 명시. 목표 수 계약을 "4 이상"으로 완화(회전 전제 폐기).
    // family도 시드1이 워크북 전용 목표(별 쿠키)를 써서 goal.4 추가 → GOAL_PAIR_INDEX로 시드↔목표쌍 명시.
    const EXPECT: Record<string, number> = { growth: 8, adventure: 7, family: 8, friendship: 8, nature: 8 };
    assert.equal(p.goals.length, EXPECT[theme] ?? 4, theme);
    assert.equal(p.helpers.length, 4, theme);
    // [골든템플릿 v2] 새 템플릿은 per-(seed,path) 위기(crisisSingle)를 추가하므로 4의 배수 계약 완화 — 최소 4개만 강제.
    assert.ok(p.challengeSets.length >= 4, theme);
    for (const s of p.challengeSets) {
      // [동료 커플링 fix 2026-07-13] 2 = 레거시(공용 카드쌍) · 4 = 동료별 [A.m0, B.m0, A.m1, B.m1].
      assert.ok(s.solutions.length === 2 || s.solutions.length === 4, `${theme} solutions=${s.solutions.length} (2|4)`);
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
  // [동료 커플링 fix 2026-07-13] 세트당 솔루션이 2(레거시) 또는 4(동료별)라 실제 개수를 합산한다.
  const expected = Object.values(PALETTES_V2).reduce(
    (n, p) => n + p.goals.length + p.helpers.length + p.challengeSets.reduce((m, s) => m + s.solutions.length, 0), 0);
  assert.equal(ids.size, expected);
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
  // [골든템플릿 v2] adventure는 GOAL_PAIR_INDEX로 시드별 목표쌍을 명시(회전 아님) — s3 = 수정방·반짝돌.
  const [a, b] = goalPairForSeed("adventure", 3);
  assert.equal(a.id, "adventure.goal.5");
  assert.equal(b.id, "adventure.goal.6");
  // 회전(폴백) 계약은 아직 index가 없는 테마로 검증
  const [m0, m1] = goalPairForSeed("magic", 3);
  assert.equal(m0.id, "magic.goal.3");
  assert.equal(m1.id, "magic.goal.0"); // wrap
  assert.equal(challengeSetV2For("adventure", 1, 1), paletteV2For("adventure").challengeSets[2]);
  assert.equal(optionById("adventure.goal.0")?.label, paletteV2For("adventure").goals[0].label);
  assert.equal(goalIndexFromId("magic.goal.2"), 2);
  assert.equal(goalIndexFromId("nope"), undefined);
});

// ── [완전저작 spec 2026-07-07 §①] 저작 접근자 + 결정론 폴백 ──────────────────

test("qFragOf — 저작 없으면 value에서 결정론 변환", async () => {
  const { qFragOf } = await import("./companionPalette.ts");
  const g = paletteV2For("adventure").goals[0]; // value "반짝이는 보물을 찾으러 가기"
  assert.equal(qFragOf(g), "반짝이는 보물을 찾으러 갈까");
});

test("resultOf — 폴백은 -기→-니까 인과문 (비문 없음)", async () => {
  const { resultOf } = await import("./companionPalette.ts");
  const h = paletteV2For("magic").helpers[0]; // value "날개 달린 꼬마 요정이랑 함께 가기"
  assert.match(resultOf({ value: h.value }), /함께 가니까/);
  assert.doesNotMatch(resultOf({ value: h.value }), /가기 하니까/); // 구 tier-C 비문 재발 방지
});

test("poolFor — 미저작 테마는 GENERIC, 4개, id 스탬프", async () => {
  const { poolFor, qFragOf } = await import("./companionPalette.ts");
  const pool = poolFor("adventure", "play");
  assert.equal(pool.length, 4);
  assert.equal(pool[0].id, "adventure.play.0");
  assert.match(pool[0].qFrag ?? qFragOf(pool[0]), /까$/);
  assert.equal(poolFor("adventure", "farewell").length, 2);
});

test("explorePairFor — 미저작 테마는 배경 로테이션, a≠b", async () => {
  const { explorePairFor } = await import("./companionPalette.ts");
  const p = explorePairFor("adventure", 0);
  assert.notEqual(p.a.noun, p.b.noun);
  assert.equal(p.a.id, "adventure.explore.0.a");
  assert.match(p.a.value, /기$/);
});

test("greetingFor/transitionFor/climaxLineFor/farewellLineFor — 항상 비어있지 않은 문자열", async () => {
  const { greetingFor, transitionFor, climaxLineFor, farewellLineFor } = await import("./companionPalette.ts");
  for (const f of [greetingFor("adventure", 0), transitionFor("adventure", "S3"), climaxLineFor("adventure", 0), farewellLineFor("adventure", 0)]) {
    assert.ok(typeof f === "string" && f.length > 0);
  }
});

test("optionById — 신규 풀 id 조회", async () => {
  const { optionById: byId } = await import("./companionPalette.ts");
  assert.ok(byId("adventure.play.0"));
  assert.ok(byId("adventure.explore.0.a"));
  assert.ok(byId("magic.goal.1"));   // 기존 경로 회귀 무
  assert.ok(byId("magic.cs0.s1"));
  assert.equal(byId("nope.play.9"), undefined);
});

/**
 * 🔴 [Q1 무음] **챗 인사 24개는 전부 같은 접두부로 시작한다.**
 *
 * 이 불변식이 Q1 선굽기의 토대다: 접두부는 두 이름만 필요해 아이가 **테마를 고르기 전에**
 * 구울 수 있고, 뒤따르는 장소 문장은 이름이 없어 전역 씨딩된다. 접두부가 한 개라도
 * 어긋나면 그 테마·시드는 통짜 폴백으로 떨어져 **매 세션 콜드 10~12초 = 무음**으로 돌아간다
 * (2026-08-29 라이브 결함이 정확히 그 상태였다).
 *
 * 실패가 **조용한** 종류라 가드가 필요하다 — 타입도 안 깨지고 렌더도 성공하며,
 * 오직 «첫 소리가 안 난다»로만 드러난다. 저작이 인사를 손볼 때 여기서 걸린다.
 */
/**
 * 🔴 [ADR-0048] **챗 인사 24개에는 변수가 하나도 없어야 한다.**
 *
 * 이 불변식이 Q1 낭독의 토대다: 토큰이 0개라야 통짜 한 문장이 **전역 씨딩**되고, 재생이
 * 첫 호출에 히트한다. 변수가 하나라도 들어오면 그 테마·시드는 유저마다 런타임 합성으로
 * 떨어져 **매 세션 콜드 10~12초 = 무음**이 된다(2026-08-29 라이브 결함이 정확히 그 상태였다).
 *
 * ADR-0046은 그 결합을 «접두부 | 장소» 분할로 우회했지만, 화자가 밀리로 고정되며 변수 자체가
 * 사라져 분할이 필요 없어졌다(ADR-0048). 그래서 가드도 «같은 접두부로 시작하는가»에서
 * **«변수가 0개인가»**로 옮긴다 — 후자가 진짜 조건이고 전자는 그 시절의 우회였다.
 *
 * 실패가 **조용한** 종류라 가드가 필요하다 — 타입도 안 깨지고 렌더도 성공하며,
 * 오직 «첫 소리가 안 난다»로만 드러난다. 저작이 인사를 손볼 때 여기서 걸린다.
 */
test("[ADR-0048] 챗 인사 24개에 변수가 0개다 — 전역 씨딩의 토대", async () => {
  const { PALETTES_V2 } = await import("./companionPalette.ts");
  let n = 0;
  for (const [theme, p] of Object.entries(PALETTES_V2)) {
    const arr = (p as { greetingsChat?: string[] }).greetingsChat ?? [];
    assert.equal(arr.length, 4, `${theme} greetingsChat 4개`);
    arr.forEach((g, seed) => {
      n++;
      assert.ok(
        !g.includes("{"),
        `${theme}/s${seed} 인사에 토큰이 있다 → 씨딩 불가 = Q1 무음 복귀\n  «${g}»`,
      );
      // 화자는 밀리 하나다 — 여기가 갈리면 왼쪽 아바타(밀리)와 말이 어긋난다.
      assert.ok(
        g.startsWith("안녕! 나는 밀리야."),
        `${theme}/s${seed} 인사가 밀리 소개로 시작하지 않는다\n  «${g}»`,
      );
    });
  }
  assert.equal(n, 24, "6테마 × 4시드");
});

test("저작 테마 — 저작 완전성 루브릭", () => {
  for (const theme of ["magic", "family", "adventure", "friendship", "growth", "nature"]) {
  const p = paletteV2For(theme);
  assert.equal(p.greetings?.length, 4);
  for (const pool of [p.playActions, p.advanceActions, p.celebrateActions, p.restActions]) {
    assert.equal(pool?.length, 4);
    for (const o of pool!) {
      assert.match(o.qFrag!, /까$/);
      assert.ok(o.result!.length > 0 && o.result!.length <= 90, `result 길이: ${o.id}`);
      assert.match(o.display, /^\p{Extended_Pictographic}/u);
      assert.ok([...o.display.replace(/^\S+\s/, "")].length <= 18, `display 길이: ${o.id}`);
      assert.match(o.value, /기$/);
    }
  }
  assert.equal(p.farewellActions?.length, 2);
  // [T6 전수 가드 2026-08-28] Q8 축하 리드도 이름 금지 — 이름이 들면 그 턴이 씨딩 불가가 된다(ADR-0043)
  assert.ok(!(p.frames?.celebrateLead ?? "").includes("{이름"), `[T6] celebrateLead에 아이 이름 토큰(${p.frames?.celebrateLead})`);

  /**
   * 🔴 [T6 확정 2026-08-28 편집장] **아이 이름은 Q1 인사 한 문장에서만 부른다.**
   * 팔레트 전체를 훑어 `greetings`/`greetingsChat`(= "안녕 {이름}! 나는 …") 밖에서
   * `{이름` 토큰이 나오면 실패시킨다. 필드 이름을 나열해 막는 방식은 새 필드가 생기면
   * 뚫리므로, **화이트리스트 두 개만 두고 나머지는 전부 금지**한다.
   * 비용 근거: 이름이 든 턴은 전역 씨딩이 불가라 유저마다 런타임 합성이 붙는다(ADR-0043).
   */
  {
    const allow = new Set([p.greetings, p.greetingsChat].flatMap((v) => (v ?? []) as string[]));
    const walk = (node: unknown, path: string): void => {
      if (typeof node === "string") {
        if (node.includes("{이름") && !allow.has(node)) {
          assert.fail(`[T6] 인사 밖에서 아이 이름 호명: ${path} = ${node}`);
        }
        return;
      }
      if (Array.isArray(node)) return node.forEach((v, i) => walk(v, `${path}[${i}]`));
      if (node && typeof node === "object") {
        return Object.entries(node).forEach(([k, v]) => walk(v, `${path}.${k}`));
      }
    };
    walk(p, theme);
  }
  // [스토리 우선] 에피소드 4편 — 각 필드 저작 완결
  assert.equal(p.episodes?.length, 4);
  for (const ep of p.episodes!) {
    assert.ok(ep.sense.length > 0 && ep.situation.length > 0);
    assert.match(ep.senseQuestion, /\?$/);
    assert.match(ep.goalQuestion, /\?$/);
    // [T6 전수 가드 2026-08-28] 호명은 Q1 인사 한 문장뿐 — 아래 전 테마 가드가 팔레트 전체를 훑는다.
    assert.ok(!ep.goalQuestion.includes("{이름"), `[T6] goalQuestion에 아이 이름 토큰: ${ep.goalQuestion}`);
    for (const a of ep.approaches) { assert.match(a.value, /기$/); assert.ok(a.result.length > 0); }
    for (const arr of [ep.goalResults, ep.glimpses, ep.echoes, ep.farewells]) {
      assert.equal(arr.length, 2);
      for (const t of arr) assert.ok(t.length > 0);
    }
    // [연결어 최우선 — 전 저작 테마 공통 집행] Q6 질문은 과업/목적지 명시(mids 또는 midQuestions),
    // 위기 도입은 원인 포함(분기별 crisisIntros 또는 세트 crisisIntro), 절정은 분기/목표 소유.
    assert.ok(ep.mids || ep.midQuestions, `${theme}: Q6 소유 없음(mids/midQuestions)`);
    if (ep.mids) for (const m of ep.mids) { assert.match(m.question, /\?$/); assert.equal(m.options.length, 2); }
    assert.ok(ep.climaxes || p.climaxByGoal?.length === 4, `${theme}: 절정 소유 없음`);
    for (const bi of [0, 1] as const) for (const which of [0, 1] as const) {
      const covered = ep.crisisIntros?.[bi]?.[which] ?? p.challengeSets[ep.crisisPick[bi][which]]?.crisisIntro;
      assert.ok(covered, `${theme}: 위기 도입(원인) 미저작 — pick ${ep.crisisPick[bi][which]}`);
    }
  }
  for (const g of p.goals) { assert.match(g.qFrag!, /까$/); assert.ok(g.result!.length > 0); }
  for (const h of p.helpers) { assert.match(h.qFrag!, /까$/); assert.ok(h.result!.length > 0); }
  for (const cs of p.challengeSets) {
    assert.ok(cs.crisisIntro!.length > 0);
    assert.match(cs.crisisQuestion, /(지|까)\?$/);
    for (const s of cs.solutions) assert.ok(s.result!.length > 0);
  }
  assert.ok(p.transitions?.S3 && p.transitions?.S4 && p.transitions?.S5);
  assert.equal(p.climaxByGoal?.length, theme === "growth" ? 8 : 4); // growth=8목표(ADR-0007)
  assert.equal(p.farewellByGoal?.length, theme === "growth" ? 8 : 4);
  // 금지어 전수 (시스템 단어·공포·추상어)
  const all = JSON.stringify(p);
  for (const banned of ["선택", "골라", "무서", "안도감"]) assert.ok(!all.includes(banned), `${theme} 금지어 "${banned}"`);
  }
});

// ── [편집장 판정 #3 2026-07-07] 풀 간 명사 배타성 — 같은 존재가 goal·helper에 동시 존재하면
//    시드 조합에서 "우는 요정 + 꼬마 요정" 같은 세계 충돌이 난다. 저작 완료 테마에만 집행
//    (미저작 테마도 실충돌 있음 — friendship '친구', nature '아기 새' — 해당 테마 저작 라운드에서 해소).
const AUTHORED_THEMES = ["magic", "family", "adventure", "friendship", "growth", "nature"]; // 테마 저작 완료 시 여기 추가

// ── [북 연동 2026-07-08] magic 북 필드(요약·제목·도입·결말) 저작 완전성 + 루브릭 가드 ──

// 북 콘텐츠 저작 완료 테마 — 저작 라운드마다 추가 (미기재 테마는 조립 폴백으로 동작)
const BOOK_AUTHORED_THEMES = ["magic", "adventure", "family", "friendship", "growth", "nature"];

for (const bookTheme of BOOK_AUTHORED_THEMES)
test(`[북 연동] ${bookTheme} 북 필드 저작 완전성 + 루브릭`, () => {
  const p = paletteV2For(bookTheme);
  assert.ok(p.episodes?.length === 4);
  for (const [si, ep] of p.episodes!.entries()) {
    assert.ok(ep.summaries && ep.titles && ep.bookIntro && ep.bookEnding, `${bookTheme} s${si} 북 필드 누락`);
    for (const bi of [0, 1] as const) {
      const summary = ep.summaries![bi];
      const titles = ep.titles![bi];
      // K1: 아이 노출 문장에 대시 금지 / 금지어 0
      for (const s of [summary, ...titles]) {
        assert.ok(!s.includes("—") && !s.includes("–"), `${bookTheme} s${si}/${bi} 대시: ${s}`);
        for (const w of ["선택", "골라", "무서", "안도감"]) assert.ok(!s.includes(w), `${bookTheme} s${si}/${bi} 금지어 ${w}`);
      }
      // [편집장 정정 2026-07-08 2차] 요약 = 직관 우선 — 수식 압축 대신 사건별 문장 분리 (4-5문장+그림책 마무리, 최대 6 세그먼트)
      assert.ok(summary.split(/[.!?…]/).filter((x) => x.trim()).length <= 6, `${bookTheme} s${si}/${bi} 요약 6세그먼트 초과`);
      // [요약 축약 2026-08-05 편집장 지시] 완주 팝업에서 제목 후보 위에 뜨는 본문이라 길면 안 읽힌다.
      //   전수 재저작으로 평균 25% 줄였다(기존 113~176자 → 89~120자). 길이 대역을 걸어 되돌아가는 걸 막는다.
      //   토큰은 2음절 이름으로 환산해 센다 — 실제 이름 길이에 따라 ±2자는 흔들린다.
      const sumLen = summary.replace(/\{[^}]*\}/g, "루비").length;
      assert.ok(sumLen >= 85 && sumLen <= 125, `${bookTheme} s${si}/${bi} 요약 ${sumLen}자 (85~125 벗어남)`);
      assert.ok(/그림책이 됐어\.$/.test(summary), `${bookTheme} s${si}/${bi} 요약 마무리 문형 이탈: "${summary.slice(-20)}"`);
      // 조력자 label 금지 = 선택 종속 노출 방지 — 단 에피소드 소유 인물(family 엄마/아빠/할머니 등
      // situation·goalQuestion·climaxes에 이미 등장)은 이야기의 실체라 허용.
      const epOwn = JSON.stringify([ep.situation, ep.goalQuestion, ep.goalResults, ep.climaxes, ep.echoes]);
      for (const h of p.helpers) {
        if (epOwn.includes(h.label)) continue;
        assert.ok(!summary.includes(h.label), `${bookTheme} s${si}/${bi} 요약에 조력자 "${h.label}"`);
      }
      // [북 세계 규칙] 책 = 주인공 단독 — 북 필드 전체에 아이 이름 토큰·챗 공 돌리기 금지
      for (const s of [summary, ...titles, ep.bookIntro![bi], ep.bookEnding![bi]]) {
        assert.ok(!s.includes("{이름"), `${bookTheme} s${si}/${bi} 북 필드에 아이 이름 토큰: ${s}`);
        assert.ok(!s.includes("네 덕분"), `${bookTheme} s${si}/${bi} 북 필드에 챗 공 돌리기: ${s}`);
      }
      // 제목 규칙은 아래 [제목·요약 게이트]가 titleRules로 전담한다.
      // 여기 있던 "첫 어절 비중복"·"무슬롯 제목 ≥1"은 2026-08-05 편집장 전수 편집으로 폐기됐다
      // (핵심 명사 반복이 작법의 성질 · 제목엔 주인공 토큰이 아예 0건). 근거 = titleRules.ts 머리주석.
      assert.equal(titles.length, 3, `${bookTheme} s${si}/${bi} 제목 ${titles.length}개`);
    }
  }
});

// ── [제목·요약 게이트 · 2026-08-05 편집장 전수 편집 반영] ──────────────────
//  규칙 본체와 폐기 이력은 ./titleRules.ts가 원본이다(소비부 = 이 파일 + companionBook(.Run).test).
//  여기서는 팔레트 전수에 그 규칙을 먹이고, 세트 밖 규칙(144개 완전중복)만 따로 본다.
//  "세 후보가 서로 다른 순간을 가리키는가"·"결과형이 테마당 1개인가"는 코드가 못 잰다 —
//  대리지표를 지어내지 않고 사람 검수로 남긴다.

test("[제목·요약] 팔레트 전수 — titleRules 계약", () => {
  for (const theme of BOOK_AUTHORED_THEMES) {
    for (const [si, ep] of paletteV2For(theme).episodes!.entries()) {
      for (const bi of [0, 1] as const) {
        const tag = `${theme} s${si}/${bi}`;
        const tErrs = checkTitleSet(ep.titles![bi]);
        assert.equal(tErrs.length, 0, `${tag} 제목 — ${tErrs.join(" · ")}`);
        const sErrs = checkSummary(ep.summaries![bi]);
        assert.equal(sErrs.length, 0, `${tag} 요약 — ${sErrs.join(" · ")}`);
      }
    }
  }
});

test("[제목 K7] 144개 중 글자까지 같은 제목 0", () => {
  const seen = new Map<string, string>();
  for (const theme of BOOK_AUTHORED_THEMES) {
    for (const [si, ep] of paletteV2For(theme).episodes!.entries()) {
      for (const bi of [0, 1] as const) {
        for (const t of ep.titles![bi]) {
          const where = `${theme} s${si}/${bi}`;
          const prev = seen.get(t);
          assert.equal(prev, undefined, `K7 완전중복 "${t}" — ${prev} ↔ ${where}`);
          seen.set(t, where);
        }
      }
    }
  }
  assert.equal(seen.size, 144, `제목 총량 ${seen.size} (144 아님)`);
});

test("[K2] Q10 작별 — farewellQuestion에 '시간' 재언급 금지 (farewellSignal이 전담)", () => {
  for (const theme of ["adventure", "magic", "family", "friendship", "growth", "nature"]) {
    const f = paletteV2For(theme).frames?.farewellQuestion;
    if (f) assert.ok(!f.includes("시간"), `${theme} farewellQuestion에 시간 중복: ${f}`);
  }
});

test("이모지 호환성 denylist — 유니코드14 손 이모지(🫳·🫲) 금지 (전수검사 2026-07-08 승격; 🫧는 대안 부재로 의도적 허용)", () => {
  const all = JSON.stringify(PALETTES_V2);
  for (const banned of ["🫳", "🫲"]) assert.ok(!all.includes(banned), `denylist 이모지 ${banned} 재유입`);
});

test("풀 간 명사 배타성 — goal·helper 핵심 명사 비중복 (저작 테마)", () => {
  const stem = (t: string) => t.replace(/(이랑|랑|을|를|와|과|에서|의)$/u, "");
  // 수식어는 엔티티가 아님 — "아기 별"과 "아기 용"은 서로 다른 존재 (머리 명사만 비교)
  const MODIFIERS = new Set(["아기", "꼬마", "커다란", "작은", "반짝", "귀여운", "다정한", "씩씩한"]);
  for (const theme of AUTHORED_THEMES) {
    const p = paletteV2For(theme);
    const nouns = (opts: Array<{ label: string }>) =>
      new Set(opts.flatMap((o) => o.label.split(/\s+/).map(stem).filter((t) => t.length >= 2 && !MODIFIERS.has(t))));
    const g = nouns(p.goals);
    const collisions = [...nouns(p.helpers)].filter((x) => g.has(x));
    assert.deepEqual(collisions, [], `${theme}: goal↔helper 명사 충돌 ${collisions}`);
  }
});

// [선택 반영 2026-07-13] 책 슬롯에 들어가는 카드는 bookFrag(존댓말 행동절)를 반드시 가진다.
//   없으면 챗 result가 폴백으로 들어가 "어? 그런데 어디서 소리가 들려" 같은 챗 훅이 책에 샌다(파일럿 실측).
test("v2 시드 — 책 슬롯 카드(출발·접근·걸림돌·전진·축하)는 bookFrag 저작 필수", () => {
  for (const theme of Object.keys(PALETTES_V2)) {
    const p = PALETTES_V2[theme as keyof typeof PALETTES_V2] as any;
    for (const seed of [0, 1, 2, 3]) {
      const ep = p.episodes?.[seed];
      if (!ep?.obstaclePlay) continue;          // v2 시드만 대상
      const slotted = [
        ...rotatedPairV2(p.playActions, seed),
        ...(ep.approaches ?? []),
        ...ep.obstaclePlay.options,
        ...(ep.mids ?? []).flatMap((m: any) => m.options),
        ...rotatedPairV2(p.celebrateActions, seed),
      ];
      for (const o of slotted) {
        // 파일럿(adventure s0)부터 적용 — 나머지 테마는 슬롯 저작 라운드에서 채운다.
        if (theme !== "adventure" || seed !== 0) continue;
        assert.ok(typeof o.bookFrag === "string" && o.bookFrag.length >= 4, `${o.id} bookFrag 누락`);
        assert.ok(/(요|죠|답니다)[.!?"']*$/.test(o.bookFrag), `${o.id} bookFrag 존댓말 아님: ${o.bookFrag}`);
      }
    }
  }
});

// [토큰 누수 가드 2026-07-18] 아이 화면에 "{주인공:이를}" 같은 미치환 토큰이 그대로 노출된 사고에서 승격.
//   근본: 팔레트가 subNameTokens 미지원 토큰을 쓰면 조용히 원문이 출력된다(에러 없음 = 발견 지연).
//   growth 4시드 summaries 8건이 {주인공:이를}(미지원) 사용 → 완주 요약 팝업에 토큰 노출.
test("아이 노출 필드에 미치환 토큰 0 — subNameTokens 미지원 토큰 사용 금지", async () => {
  const { subNameTokens } = await import("./companionTemplates.ts");
  const { episodeFor, paletteV2For } = await import("./companionPalette.ts");
  const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"];
  const leaks: string[] = [];
  for (const theme of THEMES) {
    const p = paletteV2For(theme) as unknown as Record<string, unknown>;
    // 팔레트 최상위 + 에피소드 전 필드를 통째로 직렬화해 치환 후 남은 중괄호 토큰을 찾는다.
    const blobs: Array<[string, string]> = [[`${theme}.palette`, JSON.stringify(p)]];
    for (const sd of [0, 1, 2, 3]) {
      const ep = episodeFor(theme, sd);
      if (ep) blobs.push([`${theme}.ep${sd}`, JSON.stringify(ep)]);
    }
    for (const [where, blob] of blobs) {
      const left = subNameTokens(blob, "민준", "별이").match(/\{[^}]{1,20}\}/g);
      if (left) leaks.push(`${where}: ${[...new Set(left)].join(", ")}`);
    }
  }
  assert.deepEqual(leaks, [], `미치환 토큰 노출:\n${leaks.join("\n")}`);
});

// ── 맨 토큰 뒤 조사 금지 (2026-08-04 편집장 지적) ──
// `{이름}`/`{주인공}`은 이름을 **그대로** 꽂는다. 뒤에 조사를 손으로 붙이면 받침 규칙이 죽는다:
//   "{이름}도" → 주은도(✗ 주은이도) · parentTalk의 "{이름}이도" → 하나이도(✗ 하나도)
// 조사가 필요하면 반드시 조사쌍 토큰(`{이름:이도}` 등)을 써서 josa()가 결정하게 한다.
test("맨 이름 토큰 뒤에 조사를 손으로 붙이지 않는다 — 받침 규칙이 죽는다", () => {
  const BARE_JOSA = /\{(?:이름|주인공)\}(?:이|가|은|는|을|를|도|와|과|랑|아|야)/;
  const bad: string[] = [];
  const walk = (node: unknown, path: string) => {
    if (typeof node === "string") {
      if (BARE_JOSA.test(node)) bad.push(`${path}: ${node.slice(0, 60)}`);
      return;
    }
    if (Array.isArray(node)) return node.forEach((v, i) => walk(v, `${path}[${i}]`));
    if (node && typeof node === "object") {
      for (const [k, v] of Object.entries(node)) walk(v, `${path}.${k}`);
    }
  };
  walk(PALETTES_V2, "PALETTES_V2");
  walk(PALETTES, "PALETTES");
  assert.deepEqual(bad, [], `맨 토큰+조사:\n${bad.join("\n")}`);
});

test("책 조립의 우리→주인공 치환도 조사쌍을 쓴다 — 무받침 이름에서 깨지지 않는다", async () => {
  const { subNameTokens } = await import("./companionTemplates.ts");
  // bookSafe/bookVoiceResult가 "우리도"를 바꾼 결과가 그대로 책에 들어간다.
  for (const heroName of ["반짝", "루나"]) {
    const rendered = subNameTokens("{주인공:이도} 폴짝 뛰었어요.", "민준", heroName);
    assert.ok(!rendered.includes("{"), `미치환: ${rendered}`);
    assert.equal(rendered, heroName === "반짝" ? "반짝이도 폴짝 뛰었어요." : "루나도 폴짝 뛰었어요.");
  }
});
