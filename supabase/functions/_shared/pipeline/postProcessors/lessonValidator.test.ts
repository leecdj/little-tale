import { test } from "node:test";
import assert from "node:assert/strict";
import { checkAbstractEmotion } from "./lessonValidator.ts";

test("검출: 감정명사+정도강조 (실측 필러)", () => {
  for (const s of ["희망이 가득했어요", "기쁨이 넘쳤어요", "긴장감이 감돌았어요",
                   "희망으로 가득 찼어요", "설렘이 가득했어요", "평온함이 가득했어요",
                   "두려움이 사라지고 즐거움이 넘쳤어요"]) {
    assert.ok(checkAbstractEmotion(s).detected.length > 0, `못 잡음: ${s}`);
  }
});

test("검출: 직접 감정 종결", () => {
  for (const s of ["루비는 행복했어요", "마루는 슬펐어요", "감동했어요"]) {
    assert.ok(checkAbstractEmotion(s).detected.length > 0, `못 잡음: ${s}`);
  }
});

test("검출: 실측 누락분 (환희/마음+감정 telling)", () => {
  for (const s of ["마음은 환희로 가득했답니다", "마음이 따뜻했어요", "마음이 뭉클했어요"]) {
    assert.ok(checkAbstractEmotion(s).detected.length > 0, `못 잡음: ${s}`);
  }
});

test("비검출: 행동/감각 묘사(show)", () => {
  for (const s of ["발끝이 한 발 앞으로 나아갔어요", "두 볼이 발그레 물들었어요",
                   "조약돌이 노래를 불렀어요", "손바닥이 따뜻했어요",
                   // 어근 단독 오탐 가드 (reviewer 경고)
                   "슬프게 울었어요", "슬프지 않았어요", "행복하게 뛰어놀았어요"]) {
    assert.equal(checkAbstractEmotion(s).hasAbstractEmotion, false, `오검출: ${s}`);
  }
});

test("dedup + 인터페이스", () => {
  const r = checkAbstractEmotion("희망이 가득했어요. 또 희망이 가득했어요.");
  assert.ok(r.detected.length >= 1);
  assert.equal(typeof r.suggestion, "string");
  assert.equal(typeof r.hasAbstractEmotion, "boolean");
});
