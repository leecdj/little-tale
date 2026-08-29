/**
 * pageMap10.test.ts — **두 벌 병존의 가드** (ADR-0047 Phase 2 · 편집장 결정 1-A).
 *
 * 전략상 10장 벌은 상수가 15인 동안 **런타임 소비처가 0**이다. 그래서 이 테스트가 소비처다 —
 * 여기서 안 잡으면 «15장 벌만 고치고 10장 벌을 잊는» 사고가 컷오버 순간까지 조용히 산다.
 *
 * 무엇을 지키나:
 *   ① 접기표 자체의 건전성(길이·단조·중복·범위)
 *   ② 합성(20→15→10)이 손으로 적은 15장 접기와 어긋나지 않는가
 *   ③ **앵커가 역할표와 같은 쪽을 가리키는가** — 이게 어긋나면 연출·곡선·프롬프트가 전부 밀린다
 *   ④ 15장 벌이 그대로 살아 있는가(병존이 깨지면 라이브가 죽는다)
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { PAGE_10_FROM_15, PAGE_10_FROM_20, PAGE_10_ROLES, PAGE_COUNT_10 } from "./pageMap10.ts";
import { PAGE_15_FROM_20, PAGE_15_ROLES, PAGE_COUNT_15 } from "./pageMap15.ts";
import { PAGE_ANCHORS, assignPageRoles, climaxRange } from "./pipeline/storyStructure.ts";
import { STORYBOOK_PAGE_COUNT } from "./storyPageCount.ts";

// ── ① 접기표 건전성 ──────────────────────────────────────────────────────
test("접기표: 길이 10 · 단조증가 · 중복 0 · 옛 15장 범위 안", () => {
  assert.equal(PAGE_COUNT_10, 10);
  assert.equal(PAGE_10_FROM_15.length, PAGE_COUNT_10);
  assert.equal(PAGE_10_ROLES.length, PAGE_COUNT_10, "역할표 길이가 접기표와 다르면 쪽이 밀린다");
  assert.deepEqual([...PAGE_10_FROM_15], [...PAGE_10_FROM_15].sort((a, b) => a - b), "단조증가 아님 — 사건 순서가 뒤집힌다");
  assert.equal(new Set(PAGE_10_FROM_15).size, PAGE_COUNT_10, "같은 옛 쪽을 두 번 쓴다");
  for (const p of PAGE_10_FROM_15) assert.ok(p >= 1 && p <= PAGE_COUNT_15, `옛 쪽 ${p}가 15장 밖`);
});

test("접기표: 흡수된 옛 쪽은 정확히 다섯 — 1 무대 · 6 이동 · 13 회수 · 14 되짚기 · 15 작별", () => {
  const kept = new Set(PAGE_10_FROM_15);
  const absorbed = [...Array(PAGE_COUNT_15)].map((_, i) => i + 1).filter((p) => !kept.has(p));
  assert.deepEqual(absorbed, [1, 6, 13, 14, 15]);
});

// ── ② 합성 정합 (20 → 15 → 10) ───────────────────────────────────────────
test("합성: PAGE_10_FROM_20 == PAGE_15_FROM_20 ∘ PAGE_10_FROM_15", () => {
  assert.deepEqual(
    [...PAGE_10_FROM_20],
    PAGE_10_FROM_15.map((p15) => PAGE_15_FROM_20[p15 - 1]),
    "합성이 어긋나면 팔레트(20장 번호) 비트가 엉뚱한 쪽에 실린다",
  );
  assert.equal(new Set(PAGE_10_FROM_20).size, PAGE_COUNT_10);
});

// ── ③ 앵커 ↔ 역할표 정합 (가장 중요한 가드) ──────────────────────────────
test("앵커: 곤경·위기·절정이 역할표의 그 쪽을 정확히 가리킨다", () => {
  const a = PAGE_ANCHORS[PAGE_COUNT_10];
  assert.ok(a, "10장 앵커가 표에 없다");
  // 새 쪽 → 옛 15장 역할로 되짚어 확인한다(역할 이름이 아니라 «접기의 출처»로 판정).
  const legacyRoleOf = (p10: number) => PAGE_15_ROLES[PAGE_10_FROM_15[p10 - 1] - 1];
  assert.equal(legacyRoleOf(a.inciting), "곤경", `곤경 앵커가 p${a.inciting}인데 그 쪽 출처는 «${legacyRoleOf(a.inciting)}»`);
  assert.equal(legacyRoleOf(a.darkest), "위기");
  assert.equal(legacyRoleOf(a.climax), "절정");
  assert.equal(a.circleBack, null, "회수 쪽은 10장 골격에서 폐지됐다");
  assert.ok(a.inciting < a.darkest && a.darkest < a.climax, "앵커 순서가 뒤집혔다");
  assert.ok(a.climax < PAGE_COUNT_10, "절정이 마지막 쪽이면 마무리가 없다");
});

// 🔴 이 절이 없던 동안 `PAGE_10_ROLES`를 통째로 "XXX1".."XXX10"으로 바꿔도 가드가 전부 통과했다
//    (검수 뮤테이션 실측 2026-08-30). 길이만 세고 **내용을 아무도 안 읽고 있었다** —
//    파일 주석이 내건 «모든 표를 테스트가 소비한다»가 거짓이었던 것이다. 셋으로 막는다.
test("역할표 내용: 계획서 확정 골격의 라벨 그대로 (골든)", () => {
  assert.deepEqual([...PAGE_10_ROLES], [
    "무대+놀이", "발견", "문제", "결심+조력자", "이동+걸림돌",
    "고비", "위기", "해법", "절정", "보상+마무리",
  ], "라벨을 바꾸려면 계획서 확정 골격부터 바꾼다 — 워크북·저작 시트가 쪽마다 이 이름을 보여준다");
});

test("역할표 내용: 앵커 쪽의 라벨이 그 앵커가 맡은 일과 같다", () => {
  const a = PAGE_ANCHORS[PAGE_COUNT_10]!;
  assert.match(PAGE_10_ROLES[a.inciting - 1], /문제/, `곤경 앵커 p${a.inciting}의 라벨이 문제가 아니다`);
  assert.match(PAGE_10_ROLES[a.darkest - 1], /위기/);
  assert.match(PAGE_10_ROLES[a.climax - 1], /절정/);
  assert.match(PAGE_10_ROLES[PAGE_COUNT_10 - 1], /마무리/, "마지막 쪽이 마무리를 안 맡으면 회수 폐지가 성립 안 한다");
});

test("역할표 내용: 병합된 쪽만 «+»를 갖는다 — 흡수 지점이 라벨에 보여야 한다", () => {
  // 옛 15장 중 다섯이 이웃에 흡수됐다: 1→새1 · 6→새5 · 13·14·15→새10.
  // 그 셋만 두 역할을 붙여 적는다(저작자가 «이 쪽에 둘 다 들어간다»를 읽어야 한다).
  const merged = PAGE_10_ROLES.map((r, i) => (r.includes("+") ? i + 1 : 0)).filter(Boolean);
  assert.deepEqual(merged, [1, 4, 5, 10], "병합 표시가 흡수 지점과 어긋난다");
  // p4 «결심+조력자»는 옛 5 한 쪽에서 온 복합 역할이라 흡수가 아니다 — 나머지 셋이 진짜 흡수 지점.
  for (const p of [1, 5, 10]) {
    assert.ok(PAGE_10_ROLES[p - 1].includes("+"), `p${p}는 흡수 지점인데 병합 표시가 없다`);
  }
});

test("앵커: 계획서 확정 골격과 같은 수 (곤경3 · 위기7 · 절정9)", () => {
  assert.deepEqual(PAGE_ANCHORS[10], { inciting: 3, darkest: 7, climax: 9, circleBack: null });
});

test("역할 배정: 10장도 climax 정확히 1개 + 마지막 coda + resolution 0개", () => {
  const roles = assignPageRoles(PAGE_COUNT_10);
  assert.equal(roles.length, PAGE_COUNT_10);
  assert.equal(roles.filter((r) => r === "climax").length, 1);
  assert.equal(roles[PAGE_ANCHORS[10]!.climax - 1], "climax");
  assert.equal(roles[PAGE_ANCHORS[10]!.darkest - 1], "darkest");
  assert.equal(roles[PAGE_ANCHORS[10]!.inciting - 1], "inciting");
  assert.equal(roles[PAGE_COUNT_10 - 1], "coda");
  // 회수 앵커가 없으므로 되울림 전용 역할도 없다 — 마무리는 coda가 통째로 맡는다.
  assert.equal(roles.filter((r) => r === "resolution").length, 0);
});

test("climaxRange: 파생식이 15장 현행값을 그대로 재현하고 10장은 마무리 쪽을 뺀다", () => {
  assert.deepEqual(climaxRange("sprout", 15), [10, 12], "15장 값이 바뀌면 라이브 게이트가 흔들린다");
  assert.deepEqual(climaxRange("strong", 15), [11, 11]);
  assert.deepEqual(climaxRange("sprout", 10), [8, 9]);
  assert.deepEqual(climaxRange("strong", 10), [9, 9]);
  const [, hi] = climaxRange("sprout", 10);
  assert.ok(hi < PAGE_COUNT_10, "마지막 쪽(보상+마무리)이 절정 허용범위에 들어가면 안 된다");
});

// ── ④ 병존 — 15장 벌이 살아 있는가 ───────────────────────────────────────
test("병존: 상수는 아직 15이고 15장 벌이 그대로다 — 10장 벌은 잠들어 있어야 한다", () => {
  assert.equal(STORYBOOK_PAGE_COUNT, PAGE_COUNT_15,
    "상수가 플립됐다 — 48권이 10장이 되기 전에는 누르지 않는다(테마 혼용 배포 불가)");
  assert.equal(PAGE_15_FROM_20.length, PAGE_COUNT_15);
  assert.ok(PAGE_ANCHORS[PAGE_COUNT_15], "15장 앵커가 사라지면 라이브가 죽는다");
  assert.deepEqual(assignPageRoles().length, PAGE_COUNT_15, "기본 인자가 여전히 15장을 낸다");
});
