import { TAB_PAID_KEY } from "./tabPaid.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { clearPerStorySession, PER_STORY_SESSION_KEYS } from "./newStorySession.ts";

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem(k: string) { return map.get(k) ?? null; },
    removeItem(k: string) { map.delete(k); },
  };
}

test("hasPaid를 지운다 — 두 번째 책이 무료로 열리는 P0-5 방지", () => {
  const s = fakeStorage({ hasPaid: "true" });
  clearPerStorySession(s);
  assert.equal(s.map.has(TAB_PAID_KEY), false);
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
  assert.equal(s.map.has(TAB_PAID_KEY), false, "결제 플래그는 지워져야 한다");
  assert.equal(s.map.get("anon_child_profile_id"), "uuid-keep", "익명 프로필 id는 보존");
  assert.equal(s.map.get("magicmo_saved_stories"), "[...]", "로컬 이야기 목록은 보존");
  assert.equal(s.map.get("sb-auth-token"), "keep", "인증 토큰은 보존");
});

test("storage가 없거나 removeItem이 던져도 throw하지 않는다 (Private Browsing·quota)", () => {
  assert.doesNotThrow(() => clearPerStorySession(undefined));
  assert.doesNotThrow(() => clearPerStorySession(null));
  const throwing = {
    getItem(): string | null { throw new Error("SecurityError"); },
    removeItem() { throw new Error("SecurityError"); },
  };
  assert.doesNotThrow(() => clearPerStorySession(throwing));
  assert.equal(
    clearPerStorySession(throwing).abandonedPreview,
    false,
    "읽기가 던지면 '모른다'로 접는다 — 계측 실패가 이야기 시작을 막지 않는다",
  );
});

test("dbStoryId를 지운다 — 새 이야기가 이전 책 row id를 읽는 창 제거", () => {
  const s = fakeStorage({ dbStoryId: "uuid-of-previous-book" });
  clearPerStorySession(s);
  assert.equal(s.map.has("dbStoryId"), false);
});

test("키 목록 계약 — 추가 시 이 테스트가 함께 갱신되도록 못박는다", () => {
  assert.deepEqual(
    [...PER_STORY_SESSION_KEYS],
    // ttsSessionId는 2026-08-29에 빠졌다 — 근거는 newStorySession.ts의 그 자리 주석.
    // quick_book_draft_v1은 2026-10-09(ADR-0067)에 들어왔다 — A의 초안 책이 다음 이야기로 새지 않게.
    ["quick_book_draft_v1",
    "quick_parent_book_v1", TAB_PAID_KEY, "previewCoverImageUrl", "dbStoryId", "previewReached"],
  );
});

// ── abandonedPreview — 페이월 위치 결정(2026-08-13)의 직접 계기판 ──────────────

test("미리보기까지 갔고 결제 안 했으면 abandonedPreview", () => {
  const s = fakeStorage({ previewReached: "1" });
  assert.equal(clearPerStorySession(s).abandonedPreview, true);
});

test("결제했으면 abandonedPreview가 아니다 — 재구매를 이탈로 세지 않는다", () => {
  const s = fakeStorage({ previewReached: "1", hasPaid: "true" });
  assert.equal(
    clearPerStorySession(s).abandonedPreview,
    false,
    "결제자의 두 번째 책은 이탈이 아니라 재구매다. 섞으면 지표가 죽는다",
  );
});

test("미리보기에 못 갔으면 abandonedPreview가 아니다 — 챗 중도 이탈은 다른 축", () => {
  const s = fakeStorage({ dbStoryId: "uuid" });
  assert.equal(clearPerStorySession(s).abandonedPreview, false);
});

test("판정은 지우기보다 **먼저** 일어난다 — 이 함수가 두 키를 다 지우기 때문", () => {
  const s = fakeStorage({ previewReached: "1", hasPaid: "true" });
  const r = clearPerStorySession(s);
  // 지운 뒤에 읽었다면 hasPaid가 없어 `!== "true"`가 참이 되어 true로 잘못 잡힌다.
  assert.equal(r.abandonedPreview, false, "지우고 읽으면 결제자가 전부 이탈로 뒤집힌다");
  assert.equal(s.map.has("previewReached"), false, "판정 후에는 반드시 지워진다");
  assert.equal(s.map.has(TAB_PAID_KEY), false);
});

test("previewReached를 지운다 — 안 지우면 다음 책이 시작하자마자 이탈로 오인된다", () => {
  const s = fakeStorage({ previewReached: "1" });
  clearPerStorySession(s);
  assert.equal(s.map.has("previewReached"), false);
  assert.equal(
    clearPerStorySession(s).abandonedPreview,
    false,
    "연속 호출에서 두 번째는 false여야 한다(마커가 남아 있으면 매번 발화한다)",
  );
});
