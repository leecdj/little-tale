import test from "node:test";
import assert from "node:assert/strict";
import { clearPerStorySession, PER_STORY_SESSION_KEYS } from "./newStorySession.ts";

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    removeItem(k: string) { map.delete(k); },
  };
}

test("hasPaid를 지운다 — 두 번째 책이 무료로 열리는 P0-5 방지", () => {
  const s = fakeStorage({ hasPaid: "true" });
  clearPerStorySession(s);
  assert.equal(s.map.has("hasPaid"), false);
});

test("previewCoverImageUrl을 지운다 — 다음 책 표지에 이전 책 그림 방지", () => {
  const s = fakeStorage({ previewCoverImageUrl: "https://x/cover.webp" });
  clearPerStorySession(s);
  assert.equal(s.map.has("previewCoverImageUrl"), false);
});

test("이야기 범위 밖의 키는 건드리지 않는다 (익명 세션·동의 이력 보존)", () => {
  const s = fakeStorage({
    hasPaid: "true",
    anon_child_profile_id: "uuid-keep",
    magicmo_saved_stories: "[...]",
    "sb-auth-token": "keep",
  });
  clearPerStorySession(s);
  assert.equal(s.map.has("hasPaid"), false, "hasPaid는 지워져야 한다");
  assert.equal(s.map.get("anon_child_profile_id"), "uuid-keep", "익명 프로필 id는 보존");
  assert.equal(s.map.get("magicmo_saved_stories"), "[...]", "로컬 이야기 목록은 보존");
  assert.equal(s.map.get("sb-auth-token"), "keep", "인증 토큰은 보존");
});

test("storage가 없거나 removeItem이 던져도 throw하지 않는다 (Private Browsing·quota)", () => {
  assert.doesNotThrow(() => clearPerStorySession(undefined));
  assert.doesNotThrow(() => clearPerStorySession(null));
  const throwing = { removeItem() { throw new Error("SecurityError"); } };
  assert.doesNotThrow(() => clearPerStorySession(throwing));
});

test("dbStoryId를 지운다 — 새 이야기가 이전 책 row id를 읽는 창 제거", () => {
  const s = fakeStorage({ dbStoryId: "uuid-of-previous-book" });
  clearPerStorySession(s);
  assert.equal(s.map.has("dbStoryId"), false);
});

test("키 목록 계약 — 추가 시 이 테스트가 함께 갱신되도록 못박는다", () => {
  assert.deepEqual([...PER_STORY_SESSION_KEYS], ["hasPaid", "previewCoverImageUrl", "ttsSessionId", "dbStoryId"]);
});
