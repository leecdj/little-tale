import { test } from "node:test";
import assert from "node:assert/strict";
import { ttsCacheKey, normalizeTextForTts, hashTextForCache, hashBubbleWithContext, questionCacheKey } from "./ttsHelpers.ts";

test("ttsCacheKey: 페이지 (교체 이력 없는 페르소나 = 기존 키 유지)", () => {
  assert.equal(ttsCacheKey("s1", 3, "grandma"), "s1/3-grandma.mp3");
});
test("ttsCacheKey: 음성 교체된 페르소나는 버전 세그먼트로 구 캐시 우회", () => {
  assert.equal(ttsCacheKey("s1", 3, "child"), "s1/3-child-v2.mp3");
});
test("ttsCacheKey: 미리보기 샘플", () => {
  assert.equal(ttsCacheKey("s1", "preview", "child"), "s1/preview-child-v2.mp3");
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

test("hashTextForCache: 결정론(같은 입력=같은 해시)", async () => {
  assert.equal(await hashTextForCache("어디로 갈까?"), await hashTextForCache("어디로 갈까?"));
});

test("hashTextForCache: 다른 입력=다른 해시 + 16자 16진(SHA-256 prefix 64-bit)", async () => {
  const a = await hashTextForCache("어디로 갈까?");
  const b = await hashTextForCache("무슨 소리가 들렸어?");
  assert.notEqual(a, b);
  assert.match(a, /^[0-9a-f]{16}$/);
});

test("questionCacheKey: 글로벌 q9/{hash}.mp3 (스토리 무관 — 유저 간 공유, 음성/정책 교체 시 버전 범프)", () => {
  assert.equal(questionCacheKey("deadbeef00000000"), "q9/deadbeef00000000.mp3");
});

test("hashBubbleWithContext: 결정론 + 문맥이 다르면 다른 해시 (smart 렌더링은 문맥 의존)", async () => {
  const a = await hashBubbleWithContext("나랑 갈래?", "안녕!", "출발하자.");
  assert.equal(a, await hashBubbleWithContext("나랑 갈래?", "안녕!", "출발하자."));
  assert.notEqual(a, await hashBubbleWithContext("나랑 갈래?", "다른 앞문장.", "출발하자."));
  assert.notEqual(a, await hashTextForCache("나랑 갈래?")); // 문맥-무 해시(프리셋 경로)와 구분
  assert.match(a, /^[0-9a-f]{16}$/);
});

test("hashBubbleWithContext: 경계 모호성 없음 — 문맥/본문 경계가 밀려도 다른 해시", async () => {
  assert.notEqual(
    await hashBubbleWithContext("나랑", "안녕", ""),
    await hashBubbleWithContext("", "안녕나랑", ""),
  );
});
