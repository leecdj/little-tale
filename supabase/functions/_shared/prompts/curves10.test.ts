/**
 * curves10.test.ts — **두 벌 병존의 가드**, 곡선 편 (ADR-0047 Phase 2 슬라이스 2).
 *
 * 10장 곡선은 상수가 15인 동안 런타임에서 안 읽힌다 — 그래서 이 테스트가 소비처다.
 * 슬라이스 1(`pageMap10.test.ts`)에서 «길이만 세고 내용을 안 읽어» 뮤테이션이 통과했던 사고를
 * 되풀이하지 않도록, 여기서는 **각 표의 내용을 앵커 계약으로** 건다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { CURVES_BY_COUNT } from "./companionBook.ts";
import { getPageDistribution } from "../pipeline/outlineComposer.ts";
import { PAGE_ANCHORS } from "../pipeline/storyStructure.ts";
import { PAGE_COUNT_10, PAGE_10_ROLES } from "../pageMap10.ts";
import { STORYBOOK_PAGE_COUNT } from "../storyPageCount.ts";

const C10 = CURVES_BY_COUNT[PAGE_COUNT_10];
const A10 = PAGE_ANCHORS[PAGE_COUNT_10]!;
/** 앵커·역할은 1-based 쪽 번호, 배열은 0-based. 이 변환을 한 곳에서만 한다. */
const at = <T>(arr: T[], page: number): T => arr[page - 1];

test("곡선 세 벌이 다 있고 길이가 장수와 같다", () => {
  assert.ok(C10, "10장 곡선이 선택기에 없다");
  assert.equal(C10.tension.length, PAGE_COUNT_10);
  assert.equal(C10.emotions.length, PAGE_COUNT_10);
  assert.equal(C10.heroFace.length, PAGE_COUNT_10);
});

// ── 긴장 곡선 계약 (15장 주석이 못 박은 것을 쪽 번호만 옮겨 지킨다) ──────────
test("긴장: 절정이 단독 최고점", () => {
  const t = C10.tension;
  assert.equal(Math.max(...t), at(t, A10.climax), `최고점이 절정(p${A10.climax})이 아니다`);
  assert.equal(t.filter((v) => v === at(t, A10.climax)).length, 1, "최고점이 둘 이상 — 절정이 분열한다");
});

test("긴장: 해법 < 절정 · 위기 > 고비 · 마지막 쪽이 가장 낮은 축", () => {
  const t = C10.tension;
  assert.ok(at(t, A10.climax - 1) < at(t, A10.climax), "해법이 절정보다 먼저 터진다");
  assert.ok(at(t, A10.darkest) > at(t, A10.darkest - 1), "위기가 직전 고비보다 낮다");
  assert.ok(at(t, PAGE_COUNT_10) < at(t, A10.darkest), "마지막 쪽이 위기보다 높으면 책이 안 앉는다");
});

// ── 감정 곡선 계약 ──────────────────────────────────────────────────────
test("감정: 문제·위기는 부정/놀람, 걸림돌 쪽은 부정 감정 금지", () => {
  const e = C10.emotions;
  assert.equal(at(e, A10.inciting), "worried", "문제 쪽이 걱정이 아니다");
  assert.equal(at(e, A10.darkest), "surprised", "위기 도입은 놀람 계열이다");
  // p5 «이동+걸림돌» = 까르르 웃어넘기는 쪽 (15장 p7 계약을 그대로 옮긴 것)
  const obstaclePage = PAGE_10_ROLES.findIndex((r) => r.includes("걸림돌")) + 1;
  assert.ok(obstaclePage > 0, "걸림돌 쪽을 역할표에서 못 찾았다");
  assert.ok(!["worried", "scared", "sad"].includes(at(e, obstaclePage)),
    `p${obstaclePage} 걸림돌은 웃어넘기는 쪽인데 «${at(e, obstaclePage)}»`);
});

test("감정: 절정만 triumphant — 해법에서 미리 터지지 않는다", () => {
  const e = C10.emotions;
  assert.equal(at(e, A10.climax), "triumphant");
  // 15장 테스트(companionBook.test.ts)는 착지 쪽을 «relieved» 정확값까지 못 박는다.
  // 여기서 «triumphant가 아니다»로만 두면 10장 벌이 더 느슨해진다 — 두 벌은 같은 엄격도여야 한다.
  assert.equal(at(e, A10.climax - 1), "relieved", "해법은 «휴, 다행이야»의 쪽이다");
});

// ── 표정 지시 계약 ──────────────────────────────────────────────────────
test("표정: 빈 칸 없고, 병합된 세 쪽은 두 얼굴을 한 문장에 담는다", () => {
  for (const [i, f] of C10.heroFace.entries()) {
    assert.ok(f.trim().length > 20, `p${i + 1} 표정 지시가 비었거나 너무 짧다`);
  }
  // 병합 쪽(무대+놀이 · 이동+걸림돌 · 보상+마무리)은 두 상태의 전이가 문장에 보여야 한다.
  //
  // ⚠️ **이 검사는 프록시다**(계약 아님 — CLAUDE.md 분류). 전이 «낱말»이 있는지만 보고
  //    두 상태가 실제로 이어졌는지는 못 본다: `"...body still"`처럼 낱말만 끼워도 통과한다
  //    (검수 뮤테이션 실측 2026-08-30). Goodhart 위험이 있으므로 **이것으로 품질을 주장하지 않는다** —
  //    병합 쪽 문장의 실제 품질은 사람 검수(편집장) 몫이고, 여기서는 «반쪽만 적힌 명백한 누락»만 막는다.
  for (const page of PAGE_10_ROLES.map((r, i) => (r.includes("+") ? i + 1 : 0)).filter(Boolean)) {
    if (page === 4) continue; // p4 «결심+조력자»는 흡수가 아니라 복합 역할 한 쪽이다
    assert.match(at(C10.heroFace, page), /\b(then|but|and now|already|still)\b/,
      `p${page}는 두 쪽이 접힌 자리인데 표정이 한 상태만 적혀 있다`);
  }
});

test("표정: 사람 전용 부위를 쓰지 않는다 (주인공은 동물일 수 있다)", () => {
  for (const [i, f] of C10.heroFace.entries()) {
    assert.doesNotMatch(f, /\b(finger|fist|hand|palm)s?\b/i, `p${i + 1}에 사람 전용 부위`);
  }
});

// ── 5막 분포 ────────────────────────────────────────────────────────────
test("5막: 10장 분포가 모든 막을 덮고 마지막 쪽이 마무리(F)다", () => {
  const d = getPageDistribution("strong", PAGE_COUNT_10);
  assert.deepEqual(Object.values(d).flat().sort((a, b) => a - b),
    [...Array(PAGE_COUNT_10)].map((_, i) => i + 1), "빠지거나 겹치는 쪽이 있다");
  assert.deepEqual(d.F, [PAGE_COUNT_10],
    "마지막 쪽이 F가 아니면 Act 5가 사라진다 — 기계적 접기가 D로 태깅하던 자리다");
  assert.deepEqual(d.D, [A10.climax], "D막은 절정 쪽 하나다");
  const ACT: Record<string, number> = { A: 1, B: 2, C: 3, D: 4, E: 5, F: 5 };
  const acts = new Set(Object.entries(d).flatMap(([k, v]) => v.map(() => ACT[k])));
  assert.deepEqual([...acts].sort(), [1, 2, 3, 4, 5], "5막 중 빠진 막이 있다");
});

// ── 병존 ────────────────────────────────────────────────────────────────
test("병존: 상수는 아직 15이고 15장 곡선이 그대로다", () => {
  assert.equal(STORYBOOK_PAGE_COUNT, 15, "상수가 플립됐다 — 48권이 10장이 되기 전에는 누르지 않는다");
  const c15 = CURVES_BY_COUNT[15];
  assert.deepEqual(c15.tension, [2, 2, 3, 5, 5, 4, 3, 5, 8, 6, 10, 5, 4, 3, 2], "15장 긴장 곡선이 바뀌었다");
  assert.equal(c15.emotions.length, 15);
  assert.equal(c15.heroFace.length, 15);
  assert.deepEqual(getPageDistribution("strong", 15).F, [15], "15장 분포가 바뀌었다");
});

test("무음 금지: 등록 안 된 장수는 조용히 15장으로 떨어지지 않는다", () => {
  // Phase 1이 봉인한 패턴을 Phase 2가 새로 심지 않는지 지킨다.
  assert.throws(() => getPageDistribution("strong", 12), /FOLD_FROM_20/);
  assert.throws(() => getPageDistribution("strong", 20), /FOLD_FROM_20/);
  for (const c of [10, 15]) assert.doesNotThrow(() => getPageDistribution("strong", c));
});
