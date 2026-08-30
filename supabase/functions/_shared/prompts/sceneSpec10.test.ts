/**
 * sceneSpec10.test.ts — **10장 장면표의 가드** (ADR-0047 Phase 2 슬라이스 3c).
 *
 * 접기로 만들면 **조력자·조연이 마지막 쪽에서 증발한다**: `PAGE_10_FROM_15`가 옛 13(회수)·
 * 14(되짚기)를 버리는데 조력자의 마지막 등장이 옛 14, 조연의 마지막 등장이 옛 13이다.
 * 5막 소멸(슬라이스 2)·빛 곡선 절단(3b)과 같은 기전이 **네 번째**로 나온 자리 —
 * 병합된 마지막 쪽은 접기가 항상 틀린다. 그 재발을 여기서 막는다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { SCENE_TABLES, ANGLE_BY_ROLE, SUBJECT_BY_ROLE } from "./companionSceneSpec.ts";
import { PAGE_ANCHORS, arcRoleOfPage } from "../pipeline/storyStructure.ts";
import { PAGE_COUNT_10, PAGE_10_ROLES } from "../pageMap10.ts";

const T10 = SCENE_TABLES[PAGE_COUNT_10];
const A10 = PAGE_ANCHORS[PAGE_COUNT_10]!;
const LAST = PAGE_COUNT_10;

// ── 이 슬라이스가 존재하는 이유 ──────────────────────────────────────────
test("마지막 쪽에 조력자와 조연이 **둘 다** 남아 있다 — 접기가 증발시키던 자리", () => {
  assert.ok(T10.helperPages.has(LAST), `p${LAST}(${PAGE_10_ROLES[LAST - 1]})에 조력자가 없다 — 마지막 그림이 혼자가 된다`);
  assert.ok(T10.helpeePages.includes(LAST), `p${LAST}에 조연이 없다`);
  assert.ok(T10.helperExpression[LAST]?.length > 10, `p${LAST} 조력자 표정이 비었다`);
  assert.ok(T10.helperAction[LAST]?.length > 10, `p${LAST} 조력자 동작이 비었다`);
  assert.ok(T10.helpeeExpression[LAST]?.length > 10, `p${LAST} 조연 표정이 비었다`);
  assert.ok(T10.helpeeAction[LAST]?.length > 10, `p${LAST} 조연 동작이 비었다`);
});

test("조력자 등장이 «결심 쪽부터 끝까지» 끊기지 않는다", () => {
  // 15장 계약: 조력자는 결심(합류)부터 마지막까지 함께 간다. 중간에 구멍이 나면 사라졌다 나타난다.
  const joinPage = PAGE_10_ROLES.findIndex((r) => r.includes("결심")) + 1;
  assert.ok(joinPage > 0, "결심 쪽을 역할표에서 못 찾았다");
  for (let p = joinPage; p <= LAST; p++) {
    assert.ok(T10.helperPages.has(p), `p${p}에서 조력자가 빠졌다 — 합류(p${joinPage}) 뒤로는 끊기면 안 된다`);
  }
  assert.ok(!T10.helperPages.has(joinPage - 1), `p${joinPage - 1}에 조력자가 미리 나온다(합류 전)`);
});

test("표현·동작 표가 등장 쪽을 빠짐없이 덮는다", () => {
  for (const p of T10.helperPages) {
    assert.ok(T10.helperExpression[p], `조력자 p${p} 표정 없음 — «cheerful» 기본값으로 조용히 떨어진다`);
    assert.ok(T10.helperAction[p], `조력자 p${p} 동작 없음 — 위치·방향 지시가 빠진다`);
  }
  for (const p of T10.helpeePages) {
    assert.ok(T10.helpeeExpression[p], `조연 p${p} 표정 없음`);
    // 위기 쪽만 예외 — 거기선 위치·동작 대신 **주체 잠금**(SUBJECT_BY_ROLE.darkest)이 실린다.
    // 15장도 같은 구조다(옛 p9에 helpeeAction 없음) — 실수가 아니라 설계다.
    if (p !== A10.darkest) assert.ok(T10.helpeeAction[p], `조연 p${p} 동작 없음`);
  }
  assert.equal(T10.helpeeAction[A10.darkest], undefined, "위기 쪽엔 동작 대신 주체 잠금이 와야 한다");
});

// ── 앵커 파생 두 표 (각도 · 주체 잠금) ──────────────────────────────────
// 🔴 이 절이 없던 동안 두 표를 옛 쪽-키(`{4,9,11}`·`{9}`)로 **통째로 되돌려도 전 스위트가
//    초록이었다**(검수 뮤테이션 실측 2026-08-30). 상수가 아직 15라 겉보기 값이 같았기 때문이다.
//    이 파일이 «import 0» 계약을 깬 **유일한 근거**가 이 두 표의 파생인데, 그걸 아무도 안 지키고
//    있었다 — 이 슬라이스가 막으려는 «조용한 소멸»과 정확히 같은 모양이다.
test("파생: 10장에서 각도가 앵커 쪽에 정확히 실린다", () => {
  const angleAt10 = Object.fromEntries(
    [...Array(PAGE_COUNT_10)].map((_, i) => i + 1)
      .map((p) => [p, arcRoleOfPage(p, PAGE_COUNT_10)])
      .filter(([, r]) => r)
      .map(([p, r]) => [p, ANGLE_BY_ROLE[r as keyof typeof ANGLE_BY_ROLE]]),
  );
  assert.deepEqual(angleAt10, { [A10.inciting]: "high", [A10.darkest]: "low", [A10.climax]: "low" });
  // 15장에서도 같은 값이 같은 역할에 온다 — 파생이니 두 장수가 자동으로 맞아야 한다.
  const A15 = PAGE_ANCHORS[15]!;
  assert.equal(ANGLE_BY_ROLE[arcRoleOfPage(A15.inciting, 15)!], "high");
  assert.equal(ANGLE_BY_ROLE[arcRoleOfPage(A15.darkest, 15)!], "low");
});

test("파생: 주체 잠금이 10장 위기 쪽 하나에만 걸린다", () => {
  const locked = [...Array(PAGE_COUNT_10)].map((_, i) => i + 1)
    .filter((p) => { const r = arcRoleOfPage(p, PAGE_COUNT_10); return r && SUBJECT_BY_ROLE[r]; });
  assert.deepEqual(locked, [A10.darkest], `주체 잠금이 p${locked.join(",")} — 위기 쪽(p${A10.darkest}) 하나여야 한다`);
  assert.equal(SUBJECT_BY_ROLE.darkest, "helpee");
  assert.equal(SUBJECT_BY_ROLE.inciting, undefined, "곤경 쪽은 주인공이 주체다");
  assert.equal(SUBJECT_BY_ROLE.climax, undefined, "절정 쪽은 주인공이 주체다");
});

// ── 카메라 ──────────────────────────────────────────────────────────────
test("카메라: 열 쪽이 다 있고 같은 샷이 이웃하지 않는다", () => {
  const shots = [...Array(PAGE_COUNT_10)].map((_, i) => T10.shotByPage[i + 1]);
  shots.forEach((v, i) => assert.ok(v, `p${i + 1} 샷이 비었다`));
  for (let i = 1; i < shots.length; i++) {
    assert.notEqual(shots[i], shots[i - 1], `p${i}·p${i + 1}이 같은 샷 — 두 쪽이 한 장처럼 읽힌다`);
  }
  assert.equal(shots[0], "establishing", "첫 쪽은 세상을 먼저 보여준다");
  assert.equal(shots[LAST - 1], "establishing", "마지막 쪽은 장소를 넓게 되돌아본다");
});

test("카메라: 앵커 쪽이 그 쪽의 거리를 받는다", () => {
  assert.equal(T10.shotByPage[A10.inciting], "close", "문제 쪽은 표정이 사건이다");
  assert.equal(T10.shotByPage[A10.darkest], "close", "위기 쪽은 표정이 사건이다");
  assert.equal(T10.shotByPage[A10.climax], "full", "절정 쪽은 해내는 전신이다");
});

// ── 군중 ────────────────────────────────────────────────────────────────
test("군중: 저작된 쪽이 10장 범위 안이고, 축하가 접힌 쪽에 기본 군중이 온다", () => {
  assert.equal(T10.crowdByPage[LAST], "distant-few", "축하가 접힌 마지막 쪽에 군중이 없다");
  for (const [theme, bySeed] of Object.entries(T10.crowdPages)) {
    for (const [seed, byPage] of Object.entries(bySeed)) {
      for (const page of Object.keys(byPage).map(Number)) {
        assert.ok(page >= 1 && page <= PAGE_COUNT_10, `${theme} s${seed}의 군중 쪽 p${page}가 10장 밖 — 조용히 무시된다`);
      }
    }
  }
});

// ── 무음 금지 · 병존 ────────────────────────────────────────────────────
test("무음 금지: 등록 안 된 장수는 조용히 15장으로 떨어지지 않는다", () => {
  assert.equal(SCENE_TABLES[12], undefined);
  assert.equal(SCENE_TABLES[20], undefined);
});

// 컷오버 걸쇠(상수가 아직 15인가)는 **`pageMap10.test.ts` 한 곳**이 진다 — 여기서 또 재면
// 컷오버가 7개 파일을 붉히고, 그 무더기를 치우는 동안 진짜 결함이 섞여 들어간다.
test("병존: 15장 벌이 그대로다 (걸쇠는 pageMap10.test.ts)", () => {
  const T15 = SCENE_TABLES[15];
  assert.equal(T15.helperPages.size, 9);
  assert.equal(T15.helpeePages.length, 10);
  assert.equal(Object.keys(T15.shotByPage).length, 15);
  assert.ok(T15.helperPages.has(14), "15장 조력자의 마지막 등장(p14)이 사라졌다");
});
