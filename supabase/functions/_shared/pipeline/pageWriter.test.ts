import { test } from "node:test";
import assert from "node:assert/strict";
import { countSentences, validatePages } from "./pageWriter.ts";
import { anchorsFor } from "./storyStructure.ts";

test("countSentences: 종결부호 그룹 카운트", () => {
  assert.equal(countSentences("가요. 와요."), 2);
  assert.equal(countSentences("안녕!!"), 1);
  assert.equal(countSentences("한 문장이에요"), 1); // 종결부호 없어도 비면 1
  assert.equal(countSentences("   "), 0);
});

// 쪽 번호는 **앵커에서** 만든다. 「상승·시련」은 곤경 다음부터 절정 전까지이고,
// 그 구간은 장수마다 다르다(15장 p5-9 · 10장 p4-6).
test("튼튼 빈약: 상승·시련(곤경+1 ~ 절정-1) 2문장 → 감점", () => {
  const A = anchorsFor();
  const r = validatePages([{ pageNumber: A.darkest, storyText: "루비가 걸었어요. 빛이 났어요." }], "strong");
  const p = r.pages[0];
  assert.ok(p.issues.some((i) => i.includes("빈약")), `issues=${p.issues}`);
});

test("절정 절제: 절정 쪽 과길이(7문장)+telling → 감점", () => {
  const long = "별이가 섰어요. 빛이 났어요. 바람이 불었어요. 새가 울었어요. 길이 보였어요. 발을 뗐어요. 희망이 가득했어요.";
  const r = validatePages([{ pageNumber: anchorsFor().climax, storyText: long }], "strong");
  const p = r.pages[0];
  assert.ok(p.issues.some((i) => i.includes("절정")), `issues=${p.issues}`);
  assert.ok(p.qualityScore < 70, `score=${p.qualityScore}`);
});

test("telling 가중: 추상감정 issues 표기", () => {
  const txt = '"가자!" 루비가 외쳤어요. 둘은 손을 잡았어요. 함께 걸었어요. 희망이 가득했어요.';
  const r = validatePages([{ pageNumber: 6, storyText: txt }], "strong");
  assert.ok(r.pages[0].issues.some((i) => i.includes("추상 감정")));
});
