import { test } from "node:test";
import assert from "node:assert/strict";
import { countSentences, validatePages } from "./pageWriter.ts";

test("countSentences: 종결부호 그룹 카운트", () => {
  assert.equal(countSentences("가요. 와요."), 2);
  assert.equal(countSentences("안녕!!"), 1);
  assert.equal(countSentences("한 문장이에요"), 1); // 종결부호 없어도 비면 1
  assert.equal(countSentences("   "), 0);
});

test("튼튼 빈약: 상승·시련(p5-14) 2문장 → 감점", () => {
  const r = validatePages([{ pageNumber: 9, storyText: "루비가 걸었어요. 빛이 났어요." }], "strong");
  const p = r.pages[0];
  assert.ok(p.issues.some((i) => i.includes("빈약")), `issues=${p.issues}`);
});

test("절정 절제: p16 과길이(7문장)+telling → 감점", () => {
  const long = "별이가 섰어요. 빛이 났어요. 바람이 불었어요. 새가 울었어요. 길이 보였어요. 발을 뗐어요. 희망이 가득했어요.";
  const r = validatePages([{ pageNumber: 16, storyText: long }], "strong");
  const p = r.pages[0];
  assert.ok(p.issues.some((i) => i.includes("절정")), `issues=${p.issues}`);
  assert.ok(p.qualityScore < 70, `score=${p.qualityScore}`);
});

test("telling 가중: 추상감정 issues 표기", () => {
  const txt = '"가자!" 루비가 외쳤어요. 둘은 손을 잡았어요. 함께 걸었어요. 희망이 가득했어요.';
  const r = validatePages([{ pageNumber: 6, storyText: txt }], "strong");
  assert.ok(r.pages[0].issues.some((i) => i.includes("추상 감정")));
});
