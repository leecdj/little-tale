import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyEnBook } from "./enBookSnapshot.ts";

const KO = ["별이가 왔어요.\n“안녕!”", "{주인공:이는} %PLAY_ACT%.", "끝."];
const EN = ["{주인공} came.\n“Hi!”", "{주인공} %PLAY_ACT%.", "The end."];

test("스냅샷이 현행 한국어와 같으면 alive", () => {
  assert.deepEqual(classifyEnBook({ pages: EN, sourceKo: [...KO] }, KO), { kind: "alive" });
});

test("한국어 한 쪽이 바뀌면 stale — 어느 쪽인지 번호로 말한다 (레드-그린의 레드)", () => {
  const changed = [...KO]; changed[1] = "{주인공:이는} %PLAY_ACT%!";   // 마침표 하나만 달라져도 잡는다
  assert.deepEqual(classifyEnBook({ pages: EN, sourceKo: [...KO] }, changed), { kind: "stale", pages: [2] });
});

test("쪽이 늘거나 줄어도 stale", () => {
  assert.deepEqual(classifyEnBook({ pages: EN, sourceKo: [...KO] }, KO.slice(0, 2)), { kind: "stale", pages: [3] });
});

test("스냅샷이 없는 옛 판(15쪽 영어)은 unsnapshotted — 버리지 않되 경고 대상", () => {
  assert.deepEqual(classifyEnBook({ pages: EN }, KO), { kind: "unsnapshotted" });
});
