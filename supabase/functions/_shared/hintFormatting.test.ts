import { test } from "node:test";
import assert from "node:assert/strict";
import { clipHint, visibleLen, MAX_HINT_LEN } from "./hintFormatting.ts";

test("visibleLen ignores spaces", () => {
  assert.equal(visibleLen("작은 요정이 춤췄어"), 8);
  assert.equal(visibleLen("새들의 노래야"), 6);
});

test("clipHint: 한도 이하면 그대로", () => {
  assert.equal(clipHint("새들의 노래야", true), "새들의 노래야");
  assert.equal(clipHint("작은 고양이야", true), "작은 고양이야");
});

test("clipHint: 공백 포함 10자지만 가시 8자 → 통째 보존(어미 안 잘림) — 기존 버그", () => {
  // 기존: slice(0,9) → "작은 요정이 춤췄" (깨짐). 수정: 가시 8 ≤ 9 → 그대로.
  assert.equal(clipHint("작은 요정이 춤췄어", true), "작은 요정이 춤췄어");
  assert.equal(clipHint("새로운 친구를 만나고 싶어", false), "새로운 친구를 만나고 싶어"); // 가시 11 ≤ 13(튼튼)
});

test("clipHint: 진짜 초과 시 어절 경계로만 자른다(단어 중간 절단 금지)", () => {
  // 가시 13 > 9(새싹): 어절 누적 "반짝이는 보물이"(7) +"가득"→9 OK +"들어있었어"→14 초과 → 멈춤
  const r = clipHint("반짝이는 보물이 가득 들어있었어", true);
  assert.equal(r, "반짝이는 보물이 가득");
  // 잘린 결과가 원문의 어절 경계와 일치(중간 글자 안 남김)
  assert.ok(!r.endsWith("들어있"));
  assert.ok(visibleLen(r) <= MAX_HINT_LEN.sprout);
});

test("clipHint: 첫 어절조차 한도 초과면 통째 반환(깨짐 방지 우선)", () => {
  // 단일 긴 단어(공백 없음) 가시 11 > 9 → 어절 1개라 통째(깨진 글자 방지)
  assert.equal(clipHint("반짝반짝빛나는보물이야", true), "반짝반짝빛나는보물이야");
});

test("clipHint: 앞뒤 공백 trim", () => {
  assert.equal(clipHint("  새들의 노래야  ", true), "새들의 노래야");
});

test("clipHint: capOverride로 상한 완화(완결 문장 보존)", () => {
  // 가시 11 > 9(새싹 기본)이지만 cap 22면 통째 보존
  assert.equal(clipHint("반짝이는 열쇠를 발견했어", true, 22), "반짝이는 열쇠를 발견했어");
  assert.equal(clipHint("작은 여우가 폭 안겼어", true, 22), "작은 여우가 폭 안겼어");
});
test("clipHint: capOverride 없으면 기존 동작(9/13, 하위호환)", () => {
  assert.equal(clipHint("반짝이는 열쇠를 발견했어", true), "반짝이는 열쇠를"); // 어절경계 컷
});
