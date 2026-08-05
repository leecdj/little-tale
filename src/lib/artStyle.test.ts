/**
 * artStyle.test.ts — 화풍 축 판정 잠금.
 *
 * 이 축의 실패 모드는 "표가 안 뜨는 것"이 아니라 **"얇은 표본으로 화풍을 갈아엎는 것"**이다.
 * 3갈래로 쪼개면 각 갈래가 금세 한 자릿수가 되고, 그때 보이는 순위는 거의 전부 우연이다.
 * 그래서 **기본값이 "아직 못 읽는다"** 인지를 여기서 잠근다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ART_STYLE_MIN_BOOKS_PER_ARM, ART_STYLE_MIN_PAID_TOTAL,
  artStyleCoverage, artStyleLabel, artStyleReadiness, type ArtStyleSample,
} from "./artStyle.ts";

const arm = (style_index: number | null, books: number, paid: number): ArtStyleSample =>
  ({ style_index, books, paid });

/** 세 갈래 모두 넉넉하고 결제도 충분한 "판정 가능" 기준선. */
const healthy: ArtStyleSample[] = [
  arm(0, 200, 12), arm(1, 200, 10), arm(2, 200, 11),
];

// ── 라벨 ─────────────────────────────────────────────────────────────────────

test("슬롯 0~2는 사람 말로 나온다", () => {
  assert.equal(artStyleLabel(0), "3D CGI");
  assert.equal(artStyleLabel(1), "2D 애니");
  assert.equal(artStyleLabel(2), "크레용");
});

test("미기록은 null·undefined 둘 다 '미기록'", () => {
  assert.equal(artStyleLabel(null), "미기록");
  assert.equal(artStyleLabel(undefined), "미기록");
});

test("슬롯이 늘어도 표가 조용히 비지 않는다 — 숫자로 보여준다", () => {
  assert.equal(artStyleLabel(7), "슬롯 7");
});

// ── 판정 가능 여부 ───────────────────────────────────────────────────────────

test("세 갈래가 두껍고 결제도 충분하면 판정 가능", () => {
  assert.equal(artStyleReadiness(healthy), "readable");
});

test("데이터가 없으면 '판정 불가'가 기본값 — 빈 표를 근거로 쓰지 않는다", () => {
  assert.equal(artStyleReadiness([]), "too_few_books");
});

test("한 갈래라도 얇으면 전체가 판정 불가", () => {
  const rows = [arm(0, 200, 12), arm(1, ART_STYLE_MIN_BOOKS_PER_ARM - 1, 3), arm(2, 200, 11)];
  assert.equal(artStyleReadiness(rows), "too_few_books");
});

test("권수가 충분해도 결제가 얇으면 판정 불가 — 분자가 우연히 뒤집힌다", () => {
  const rows = [arm(0, 500, 4), arm(1, 500, 3), arm(2, 500, 2)];
  assert.equal(artStyleReadiness(rows), "too_few_paid");
});

test("결제 하한은 경계에서 통과한다", () => {
  const each = ART_STYLE_MIN_PAID_TOTAL / 3;
  assert.equal(artStyleReadiness([arm(0, 500, each), arm(1, 500, each), arm(2, 500, each)]), "readable");
});

test("미기록 줄은 갈래로 세지 않는다 — 무작위 배정이었는지 알 수 없다", () => {
  // 미기록이 아무리 두꺼워도 그것만으로는 판정 대상이 없다.
  assert.equal(artStyleReadiness([arm(null, 9999, 500)]), "too_few_books");
  // 미기록의 결제도 결제 하한에 보태지 않는다.
  const rows = [arm(0, 500, 4), arm(1, 500, 3), arm(2, 500, 2), arm(null, 500, 100)];
  assert.equal(artStyleReadiness(rows), "too_few_paid");
});

// ── 커버리지 ─────────────────────────────────────────────────────────────────

test("전부 기록됐으면 100%", () => {
  assert.equal(artStyleCoverage(healthy), 100);
});

test("미기록이 섞이면 그만큼 내려간다", () => {
  assert.equal(artStyleCoverage([arm(0, 30, 1), arm(null, 70, 2)]), 30);
});

test("책이 없으면 '알 수 없음' — 0%라고 말하지 않는다", () => {
  assert.equal(artStyleCoverage([]), null);
});
