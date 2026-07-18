import { test } from "node:test";
import assert from "node:assert/strict";
import {
  foregroundRange,
  backgroundRange,
  isTextLocked,
  toPriorPages,
  padWithLockedPlaceholders,
  mergePagesByNumber,
  sceneFromBeat,
  authoredPagesInRange,
} from "./previewAsync.ts";

// 미리보기 async 2+18 split: 포그라운드=무료 미리보기 N장, 백그라운드=나머지.
test("foregroundRange = 1..freePreviewPages", () => {
  assert.deepEqual(foregroundRange(2), { start: 1, end: 2 });
});

test("backgroundRange = (freePreviewPages+1)..total", () => {
  assert.deepEqual(backgroundRange(2, 20), { start: 3, end: 20 });
});

test("isTextLocked: pages beyond free preview are locked until paid", () => {
  assert.equal(isTextLocked(2, 2, false), false); // free page, unpaid
  assert.equal(isTextLocked(3, 2, false), true); // beyond free, unpaid → locked
  assert.equal(isTextLocked(3, 2, true), false); // beyond free, PAID → unlocked
  assert.equal(isTextLocked(1, 2, false), false); // cover-ish free page
});

test("toPriorPages maps to {pageNumber, storyText} the edge fn expects", () => {
  const rows = [
    { number: 1, content: "첫 장." },
    { number: 2, content: "둘째 장." },
  ];
  assert.deepEqual(toPriorPages(rows), [
    { pageNumber: 1, storyText: "첫 장." },
    { pageNumber: 2, storyText: "둘째 장." },
  ]);
});

// freeze 방어: 백그라운드 실패로 2장만 있어도 결제 후크(잠금 페이지)가 항상 렌더되도록 total 길이로 패딩.
test("padWithLockedPlaceholders: 빠진 페이지를 빈 잠금행으로 채워 total 길이 배열", () => {
  const partial = [
    { number: 1, content: "첫 장." },
    { number: 2, content: "둘째 장." },
  ];
  const padded = padWithLockedPlaceholders(partial, 20);
  assert.equal(padded.length, 20);
  assert.deepEqual(padded[0], { number: 1, content: "첫 장." }); // 실제 페이지 보존
  assert.deepEqual(padded[2], { number: 3, content: "" }); // 빠진 3장 = 빈 잠금 플레이스홀더
  assert.equal(padded[19].number, 20);
});

test("padWithLockedPlaceholders: 이미 완성된 20장은 그대로(플레이스홀더 0)", () => {
  const full = Array.from({ length: 20 }, (_, i) => ({ number: i + 1, content: `p${i + 1}` }));
  const padded = padWithLockedPlaceholders(full, 20);
  assert.equal(padded.length, 20);
  assert.ok(padded.every((p) => p.content !== "")); // 빈 플레이스홀더 없음
});

test("mergePagesByNumber: 포그라운드+백그라운드를 번호 오름차순 dedup 병합", () => {
  const fg = [{ number: 1, content: "a" }, { number: 2, content: "b" }];
  const bg = [{ number: 3, content: "c" }, { number: 2, content: "b2" }]; // 2 중복
  const merged = mergePagesByNumber(fg, bg);
  assert.deepEqual(merged.map((p) => p.number), [1, 2, 3]); // 오름차순
  assert.equal(merged.find((p) => p.number === 2)?.content, "b2"); // 뒤(bg) 우선
});

test("sceneFromBeat: 괄호 연출지시 제거", () => {
  assert.equal(
    sceneFromBeat("별이가 커다란 풍선을 꺼냈어요! (위기를 넘긴 뒤 \"휴, 다행이야\")"),
    "별이가 커다란 풍선을 꺼냈어요!",
  );
});

test("sceneFromBeat: 메타라벨 제거", () => {
  assert.equal(
    sceneFromBeat("현관문 소리가 났어요. 첫 번째 위기: 누군가 현관문을 열고 들어옴"),
    "현관문 소리가 났어요.",
  );
});

test("sceneFromBeat: 깨끗한 문장은 그대로", () => {
  assert.equal(sceneFromBeat("포근한 거실에 아침 햇살이 내려앉았어요."), "포근한 거실에 아침 햇살이 내려앉았어요.");
});

const rows = (pages: Array<{ page: number; storyText?: string; beat?: string }>) => pages;

test("authoredPagesInRange: 범위 전부 저작 → StoryPageRow[]", () => {
  const o = rows([
    { page: 1, storyText: "첫 장이에요.", beat: "무대 (도입)" },
    { page: 2, storyText: "둘째 장이에요.", beat: "놀이" },
    { page: 3, storyText: "셋째 장이에요.", beat: "발견" },
  ]);
  const got = authoredPagesInRange(o, { start: 1, end: 2 });
  assert.equal(got?.length, 2);
  assert.deepEqual(got?.[0], { number: 1, content: "첫 장이에요.", imagePrompt: "무대", sceneSpec: undefined, imageUrl: undefined, isGeneratingImage: false });
});

test("authoredPagesInRange: 범위 중 하나라도 미저작 → null", () => {
  const o = rows([
    { page: 1, storyText: "첫 장이에요." },
    { page: 2, storyText: "" },       // 빈 문자열 = 미저작
    { page: 3 },                       // storyText 없음
  ]);
  assert.equal(authoredPagesInRange(o, { start: 1, end: 2 }), null);
  assert.equal(authoredPagesInRange(o, { start: 2, end: 3 }), null);
});

test("authoredPagesInRange: sceneSpec 패스스루", () => {
  const outline = Array.from({ length: 3 }, (_, i) => ({
    page: i + 1, beat: `b${i + 1}`, storyText: `t${i + 1}`,
    sceneSpec: { version: 1, cast: [{ ref: "hero", name: "별이", expression: "peaceful" }], action: `a${i + 1}`, crowd: "none", emotion: "peaceful" },
  }));
  const rows = authoredPagesInRange(outline as never, { start: 1, end: 3 })!;
  assert.equal((rows[0] as { sceneSpec?: { action: string } }).sceneSpec?.action, "a1");
});
