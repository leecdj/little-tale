import test from "node:test";
import assert from "node:assert/strict";
import { proseLines, proseSegments } from "./bookProse.ts";

test("저작된 줄바꿈이 호흡의 단위로 살아난다", () => {
  const page = `드르렁.\n드르렁.\n소리가 점점 커졌어요.`;
  assert.deepEqual(proseLines(page), ["드르렁.", "드르렁.", "소리가 점점 커졌어요."]);
});

test("빈 줄·앞뒤 공백은 버린다 (저작본 들여쓰기가 그대로 새지 않게)", () => {
  assert.deepEqual(proseLines("  첫 줄.  \n\n\n  둘째 줄.\n "), ["첫 줄.", "둘째 줄."]);
});

test("줄바꿈 없는 본문은 1줄 — 옛 책·폴백 경로 회귀 0", () => {
  const legacy = "지호는 숲으로 갔어요. 그리고 다람쥐를 만났지요.";
  assert.deepEqual(proseLines(legacy), [legacy]);
});

test("따옴표 구간만 대사로 잡는다 (지문은 물들지 않는다)", () => {
  const segs = proseSegments(`"어?" 커다란 곰이 자고 있었어요.`);
  assert.deepEqual(segs, [
    { text: `"어?"`, dialogue: true },
    { text: " 커다란 곰이 자고 있었어요.", dialogue: false },
  ]);
});

test("한 줄에 대사가 둘이어도 각각 잡힌다", () => {
  const segs = proseSegments(`"무서워?" 하고 묻자 "조금…" 하고 답했어요.`);
  assert.deepEqual(segs.filter((s) => s.dialogue).map((s) => s.text), [`"무서워?"`, `"조금…"`]);
  assert.equal(segs.map((s) => s.text).join(""), `"무서워?" 하고 묻자 "조금…" 하고 답했어요.`);
});

test("줄 전체가 대사면 한 덩어리로 잡는다 (저작본 대사 줄 26.8%의 기본형)", () => {
  assert.deepEqual(proseSegments(`"보물 나무는 저 언덕 너머야!"`), [
    { text: `"보물 나무는 저 언덕 너머야!"`, dialogue: true },
  ]);
});

test("짝 안 맞는 따옴표는 대사로 보지 않는다 — 색이 줄 끝까지 번지는 사고 방지", () => {
  const segs = proseSegments(`그때 "누군가 불렀어요.`);
  assert.deepEqual(segs, [{ text: `그때 "누군가 불렀어요.`, dialogue: false }]);
});

test("곡선 따옴표도 받는다 (외부·옛 경로 본문 방어)", () => {
  assert.deepEqual(proseSegments(`“정말?” 지호가 물었어요.`)[0], {
    text: `“정말?”`,
    dialogue: true,
  });
});

test("대사가 없는 지문 줄은 세그먼트 1개 — 불필요한 span을 만들지 않는다", () => {
  assert.deepEqual(proseSegments("지호는 가슴이 두근두근했답니다."), [
    { text: "지호는 가슴이 두근두근했답니다.", dialogue: false },
  ]);
});

test("빈 줄이 들어와도 세그먼트가 최소 1개 (렌더러가 빈 배열을 만나지 않는다)", () => {
  assert.equal(proseSegments("").length, 1);
});

test("연속 호출에도 결과가 같다 — 정규식 lastIndex 누수 없음", () => {
  const line = `"정말?" 하고 되물었어요.`;
  assert.deepEqual(proseSegments(line), proseSegments(line));
});
