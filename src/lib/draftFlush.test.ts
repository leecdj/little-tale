import test from "node:test";
import assert from "node:assert/strict";
import { flushDraft, type FlushIO } from "./draftFlush.ts";

/**
 * [ADR-0053 §2.3] 플러시의 **순서와 실패 지점** 계약.
 *
 * 이 브랜치에서 가장 비싼 실패는 «결제했는데 빈 책»이다. 그것을 막는 것이 두 가지인데
 * 둘 다 이 파일이 진다:
 *   ① 앞 단계가 실패하면 뒤를 부르지 않는다(부분 성공 상태를 최소화)
 *   ② **초안 삭제와 결제 시트 개방을 이 함수가 하지 않는다** — 그래야 "실패하면 초안이
 *      남는다"(S7)가 구현 세부가 아니라 **구조**로 참이 된다.
 */

const okIO = (): FlushIO => ({
  ensureProfile: async () => "p1",
  uploadPortrait: async () => "https://x/p.webp",
  createRow: async () => "row1",
  saveProgress: async () => true,
});

test("전부 성공하면 row id와 초상 URL을 돌려준다", async () => {
  assert.deepEqual(await flushDraft(okIO()), {
    ok: true,
    dbStoryId: "row1",
    portraitUrl: "https://x/p.webp",
  });
});

test("🔴 순서가 계약이다 — 프로필이 없으면 뒤를 하나도 부르지 않는다", async () => {
  const called: string[] = [];
  const r = await flushDraft({
    ensureProfile: async () => { called.push("profile"); return null; },
    uploadPortrait: async () => { called.push("upload"); return "u"; },
    createRow: async () => { called.push("row"); return "r"; },
    saveProgress: async () => { called.push("save"); return true; },
  });
  assert.deepEqual(r, { ok: false, stage: "profile" });
  assert.deepEqual(called, ["profile"]);
});

test("🔴 초상 업로드가 실패하면 row를 만들지 않는다 — 그림 없는 책 row가 남지 않게", async () => {
  const called: string[] = [];
  const r = await flushDraft({
    ...okIO(),
    uploadPortrait: async () => { called.push("upload"); return null; },
    createRow: async () => { called.push("row"); return "r"; },
    saveProgress: async () => { called.push("save"); return true; },
  });
  assert.deepEqual(r, { ok: false, stage: "upload" });
  assert.deepEqual(called, ["upload"]);
});

test("🔴 row 생성이 실패하면 저장을 부르지 않는다", async () => {
  const called: string[] = [];
  const r = await flushDraft({
    ...okIO(),
    createRow: async () => { called.push("row"); return null; },
    saveProgress: async () => { called.push("save"); return true; },
  });
  assert.deepEqual(r, { ok: false, stage: "row" });
  assert.deepEqual(called, ["row"]);
});

test("🔴 [H17] row는 만들었는데 저장이 실패하면 그 id를 돌려준다 — 재시도가 row를 늘리지 않게", async () => {
  // `createInProgressStory`는 2026-08-02에 재사용을 **의도적으로 폐기**했다
  // (`storyPersistence.ts:58-81`) — 부를 때마다 새 row가 생긴다. 그래서 실패 결과가 id를
  // 들고 나가지 않으면 재시도마다 반쪽 row가 쌓이고, `MyLibrary`가 그것들을 진행중 카드로 그린다.
  const r = await flushDraft({ ...okIO(), saveProgress: async () => false });
  assert.deepEqual(r, { ok: false, stage: "save", dbStoryId: "row1" });
});

test("🔴 초안 삭제·결제 시트 개방을 이 함수가 하지 않는다 (S7의 구조적 보장)", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync("src/lib/draftFlush.ts", "utf8");
  assert.doesNotMatch(src, /clearDraftPortrait|setCheckoutOpen|Checkout/);
});

test("단계 함수가 던져도 그 단계의 실패로 접는다 — 플러시가 예외로 화면을 죽이지 않는다", async () => {
  const r = await flushDraft({
    ...okIO(),
    uploadPortrait: async () => { throw new Error("network"); },
  });
  assert.deepEqual(r, { ok: false, stage: "upload" });
});

test("🔴 던진 뒤에도 뒤 단계를 부르지 않는다", async () => {
  const called: string[] = [];
  await flushDraft({
    ...okIO(),
    createRow: async () => { called.push("row"); throw new Error("boom"); },
    saveProgress: async () => { called.push("save"); return true; },
  });
  assert.deepEqual(called, ["row"]);
});
