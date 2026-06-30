import { test } from "node:test";
import assert from "node:assert/strict";
import { ttsCacheKey, normalizeTextForTts } from "./ttsHelpers.ts";

test("ttsCacheKey: 페이지", () => {
  assert.equal(ttsCacheKey("s1", 3, "grandma"), "s1/3-grandma.mp3");
});
test("ttsCacheKey: 미리보기 샘플", () => {
  assert.equal(ttsCacheKey("s1", "preview", "child"), "s1/preview-child.mp3");
});
test("normalizeTextForTts: 마크다운/잉여공백 제거, 본문·부호 보존", () => {
  assert.equal(normalizeTextForTts("  루비는 **반짝** 걸었어요.  "), "루비는 반짝 걸었어요.");
  assert.equal(normalizeTextForTts("딩동·라라라,  노래"), "딩동·라라라, 노래");
});
test("normalizeTextForTts: 부호 앞 공백 제거", () => {
  assert.equal(normalizeTextForTts("정말 ?"), "정말?");
});
test("normalizeTextForTts: 빈 입력 안전", () => {
  assert.equal(normalizeTextForTts(""), "");
  assert.equal(normalizeTextForTts("   "), "");
});
