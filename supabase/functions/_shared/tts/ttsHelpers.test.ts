import { test } from "node:test";
import assert from "node:assert/strict";
import { ttsCacheKey, normalizeTextForTts, hashTextForCache, questionCacheKey } from "./ttsHelpers.ts";

test("ttsCacheKey: 페이지", () => {
  assert.equal(ttsCacheKey("s1", 3, "grandma"), "s1/3-grandma.mp3");
});
test("ttsCacheKey: 미리보기 샘플", () => {
  assert.equal(ttsCacheKey("s1", "preview", "child"), "s1/preview-child.mp3");
});
test("normalizeTextForTts: 마크다운/잉여공백 제거, 본문·부호 보존", () => {
  assert.equal(normalizeTextForTts("  루비는 **반짝** 걸었어요.  "), "루비는 반짝 걸었어요.");
  // 물결표 제거 — Typecast 500 유발 (2026-07-11 실측: "괜찮니~?" 거부, 제거 시 성공)
  assert.equal(normalizeTextForTts("괜찮니~? 하고 물었어!"), "괜찮니? 하고 물었어!");
  assert.equal(normalizeTextForTts("안녕～!"), "안녕!");
  assert.equal(normalizeTextForTts("딩동·라라라,  노래"), "딩동·라라라, 노래");
});
test("normalizeTextForTts: 부호 앞 공백 제거", () => {
  assert.equal(normalizeTextForTts("정말 ?"), "정말?");
});
test("normalizeTextForTts: 빈 입력 안전", () => {
  assert.equal(normalizeTextForTts(""), "");
  assert.equal(normalizeTextForTts("   "), "");
});

test("hashTextForCache: 결정론(같은 입력=같은 해시)", () => {
  assert.equal(hashTextForCache("어디로 갈까?"), hashTextForCache("어디로 갈까?"));
});

test("hashTextForCache: 다른 입력=다른 해시 + 8자 16진", () => {
  const a = hashTextForCache("어디로 갈까?");
  const b = hashTextForCache("무슨 소리가 들렸어?");
  assert.notEqual(a, b);
  assert.match(a, /^[0-9a-f]{8}$/);
});

test("questionCacheKey: 글로벌 q5/{hash}.mp3 (스토리 무관 — 유저 간 공유, 음성 교체 시 버전 범프)", () => {
  assert.equal(questionCacheKey("deadbeef"), "q5/deadbeef.mp3");
});
