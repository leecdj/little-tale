import test from "node:test";
import assert from "node:assert/strict";
import { pickDraftPortrait, type DraftPortrait } from "./draftPortrait.ts";

/**
 * [ADR-0053 §2.2] 초안 초상의 **판정**만 잠근다 — IndexedDB I/O는 얇게 두고 여기서 안 본다.
 *
 * 판정이 하는 일은 하나다: 읽어 온 레코드를 **이 이야기에** 써도 되는가.
 * 틀리면 다른 이야기의 주인공이 이 책에 붙는다(H15).
 */

const rec: DraftPortrait = {
  localStoryId: "story_1",
  dataUrl: "data:image/webp;base64,AA",
  characterUuid: "u1",
  styleIdx: 0,
  savedAt: 1,
};

test("같은 이야기면 그대로 돌려준다", () => {
  assert.deepEqual(pickDraftPortrait(rec, "story_1"), rec);
});

test("🔴 다른 이야기의 초상은 붙이지 않는다 (H15)", () => {
  // 초안 슬롯은 하나뿐이라, 이야기를 버리고 새로 시작하면 옛 초상이 남아 있다.
  // 대조가 없으면 **새 이야기에 옛 주인공이 뜬다.**
  assert.equal(pickDraftPortrait(rec, "story_2"), null);
});

test("레코드가 없으면 null", () => {
  assert.equal(pickDraftPortrait(null, "story_1"), null);
  assert.equal(pickDraftPortrait(undefined, "story_1"), null);
});

test("🔴 dataURL이 아니면 버린다", () => {
  // https URL이 들어와 있다면 그건 이미 업로드된 것이고 초안이 아니다 —
  // 초안 경로로 다시 태우면 플러시가 그 URL을 다시 업로드하려 든다.
  assert.equal(pickDraftPortrait({ ...rec, dataUrl: "https://x/y.webp" }, "story_1"), null);
  assert.equal(pickDraftPortrait({ ...rec, dataUrl: "" }, "story_1"), null);
  assert.equal(
    pickDraftPortrait({ ...rec, dataUrl: 42 as unknown as string }, "story_1"),
    null,
  );
});

test("🔴 빈 이야기 id로는 아무것도 꺼내지 못한다", () => {
  // `currentStoryIdRef.current ?? ""` 로 저장/조회가 불릴 수 있다. 빈 문자열끼리 우연히
  // 일치해 **아무 초안이나 붙는 것**을 막는다.
  assert.equal(pickDraftPortrait({ ...rec, localStoryId: "" }, ""), null);
});
