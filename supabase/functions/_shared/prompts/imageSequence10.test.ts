/**
 * imageSequence10.test.ts — **10장 시퀀스 연출표의 가드** (ADR-0047 Phase 2 슬라이스 3b).
 *
 * 빛 곡선(기본 + 테마 예외 3)과 무대 배치는 **접기로 못 만든다**: `PAGE_10_FROM_15`로 접으면
 * 옛 13(sunset)·14(dusk)·15(evening)이 전부 빠져 **하루가 «late afternoon»에서 끝난다**.
 * 5막 분포에서 Act 5가 사라지던 것과 같은 기전이다. 그래서 직접 저작했고, 여기서 지킬 것은
 * «저녁에 도달하는가 · 앵커 쪽에 맞는 빛이 오는가 · 병합 쪽이 두 배치를 담는가»다.
 *
 * 상수가 15인 동안 10장 벌은 런타임에서 안 읽힌다 — 이 테스트가 소비처다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { LIGHT_TABLES, STAGING_TABLES } from "./image.ts";
import { PAGE_ANCHORS } from "../pipeline/storyStructure.ts";
import { PAGE_COUNT_10, PAGE_10_ROLES } from "../pageMap10.ts";

const L10 = LIGHT_TABLES[PAGE_COUNT_10];
const S10 = STAGING_TABLES[PAGE_COUNT_10];
const A10 = PAGE_ANCHORS[PAGE_COUNT_10]!;
const seq = (t: Partial<Record<number, string>>) =>
  [...Array(PAGE_COUNT_10)].map((_, i) => t[i + 1] ?? "");

test("빛·무대 표가 열 칸을 빠짐없이 채운다", () => {
  for (const [name, arr] of [["light", seq(L10.base)], ["staging", seq(S10)]] as const) {
    assert.equal(arr.length, PAGE_COUNT_10);
    arr.forEach((v, i) => assert.ok(v.trim().length > 20, `${name} p${i + 1}이 비었다`));
  }
  for (const [key, curve] of Object.entries(L10.curves)) {
    assert.equal(curve.length, PAGE_COUNT_10, `테마 곡선 ${key} 길이가 ${curve.length}`);
    curve.forEach((v, i) => assert.ok(v.trim().length > 20, `${key} p${i + 1}이 비었다`));
  }
});

// ── 이 슬라이스가 존재하는 이유 ──────────────────────────────────────────
/**
 * 시각 낱말의 순서. 곡선 판정의 **자[尺]** 다.
 * ⚠️ 처음엔 «마지막 쪽에 evening|night가 들어 있나»로 봤는데, 그건 프록시였다 —
 *    「early evening」으로 끝내도 통과했다(뮤테이션 실측 2026-08-30). 낱말 존재가 아니라
 *    **순위**로 본다: 곡선은 뒤로만 흐르고, 마지막 쪽이 그 곡선의 가장 늦은 시각이어야 한다.
 */
const TIME_ORDER = [
  "early morning", "mid morning", "late morning", "midday",
  "early afternoon", "afternoon", "mid afternoon", "late afternoon",
  "early sunset", "sunset", "dusk", "early evening", "evening", "night", "deep night",
] as const;
/** 가장 긴(=가장 구체적인) 낱말로 판정한다 — "late afternoon"이 "afternoon"에 먹히지 않게. */
const timeRank = (line: string): number => {
  const hit = TIME_ORDER.filter((w) => line.startsWith(w)).sort((a, b) => b.length - a.length)[0];
  return hit ? TIME_ORDER.indexOf(hit) : -1;
};
/** 곡선 하나가 지켜야 할 것: 읽히고 · 뒤로만 흐르고 · 마지막이 제일 늦다. */
function assertCurveFlows(label: string, lines: readonly string[]) {
  const ranks = lines.map(timeRank);
  ranks.forEach((r, i) => assert.ok(r >= 0, `${label} p${i + 1}: 시각 낱말을 못 읽었다 — "${lines[i].slice(0, 40)}"`));
  for (let i = 1; i < ranks.length; i++) {
    assert.ok(ranks[i] >= ranks[i - 1], `${label}: p${i + 1}의 빛이 p${i}보다 이르다`);
  }
  assert.equal(ranks[ranks.length - 1], Math.max(...ranks),
    `${label}: 마지막 쪽이 곡선의 가장 늦은 시각이 아니다 — 하루가 안 닫힌다(접기가 끊던 자리)`);
  assert.ok(ranks[ranks.length - 1] > ranks[0], `${label}: 처음과 끝의 시각이 같다 — 시간이 안 흐른다`);
}

test("모든 빛 곡선이 뒤로만 흐르고 제 끝에 도달한다 (기본 + 테마 예외 3)", () => {
  assertCurveFlows("기본", seq(L10.base));
  for (const [key, curve] of Object.entries(L10.curves)) assertCurveFlows(key, curve);
});

test("앵커 정렬: 절정 쪽 빛이 위기 쪽보다 늦고, 마무리가 가장 늦다", () => {
  const l = seq(L10.base);
  assert.match(l[A10.darkest - 1], /late afternoon/, "위기 쪽에 낮은 황금빛이 아니다");
  assert.match(l[A10.climax - 1], /sunset/, "절정 쪽이 가장 극적인 빛이 아니다");
});

// ── 무대 배치 ──────────────────────────────────────────────────────────
test("무대: 앵커 쪽 배치가 그 쪽의 일과 맞다", () => {
  assert.match(S10[A10.inciting]!, /trouble takes the middle/, "곤경 쪽 배치가 아니다");
  assert.match(S10[A10.darkest]!, /NEAREST the camera and largest/, "위기 쪽 배치가 아니다");
  assert.match(S10[A10.climax]!, /largest action of the whole book/, "절정 쪽 배치가 아니다");
});

test("무대: 병합된 세 쪽이 두 배치를 한 화면에 담는다", () => {
  // 흡수 지점 = p1(무대+놀이) · p5(이동+걸림돌) · p10(보상+마무리). p4는 복합 역할 한 쪽이라 제외.
  assert.match(S10[1]!, /place in the NEAR foreground[\s\S]*mid-motion in play/, "p1이 장소와 놀이를 함께 안 담는다");
  assert.match(S10[5]!, /DEPTH along the path[\s\S]*obstacle ACROSS/, "p5가 이동과 걸림돌을 함께 안 담는다");
  assert.match(S10[PAGE_COUNT_10]!, /won or recovered[\s\S]*opens out wide/, "p10이 보상과 마무리를 함께 안 담는다");
  assert.equal(PAGE_10_ROLES[PAGE_COUNT_10 - 1], "보상+마무리");
});

// ── 무음 금지 · 병존 ────────────────────────────────────────────────────
test("무음 금지: 등록 안 된 장수는 조용히 15장으로 떨어지지 않는다", () => {
  assert.equal(LIGHT_TABLES[12], undefined);
  assert.equal(STAGING_TABLES[12], undefined);
});

// 컷오버 걸쇠(상수가 아직 15인가)는 **`pageMap10.test.ts` 한 곳**이 진다 — 여기서 또 재면
// 컷오버가 7개 파일을 붉히고, 그 무더기를 치우는 동안 진짜 결함이 섞여 들어간다.
test("병존: 15장 벌이 그대로다 (걸쇠는 pageMap10.test.ts)", () => {
  assert.equal(Object.keys(LIGHT_TABLES[15].base).length, 15);
  assert.equal(Object.keys(STAGING_TABLES[15]).length, 15);
});
