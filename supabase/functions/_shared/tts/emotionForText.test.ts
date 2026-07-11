import { test } from "node:test";
import assert from "node:assert/strict";
import { emotionForText } from "./emotionForText.ts";

test("물음표로 끝나면 toneup — 끝음 상승", () => {
  assert.equal(emotionForText("우리 어디로 먼저 뛰어갈까?"), "toneup");
  assert.equal(emotionForText("나랑 같이 가 줄래? 우리 어떻게 출발할까?"), "toneup");
  assert.equal(emotionForText("정말 갈 수 있을까?”"), "toneup"); // 닫는 따옴표 허용
});

test("슬픔 신호 → sad, 물음표보다 우선 (위로 장면)", () => {
  assert.equal(emotionForText("낑낑… 덤불 쪽에서 작은 울음소리가 들려."), "sad");
  assert.equal(emotionForText("왜 울어? 하고 물으니까, 동생이 훌쩍이며 고개를 들었어!"), "sad");
});

test("속삭임 신호 → whisper", () => {
  assert.equal(emotionForText("살금살금 다가가 보자!"), "whisper");
  assert.equal(emotionForText("쉿, 조용히 들어봐."), "whisper");
});

test("그 외 기본 happy — 문장 중간 물음표는 질문 아님", () => {
  assert.equal(emotionForText("신발 끈을 꽉! 발걸음이 가벼워졌어."), "happy");
  assert.equal(emotionForText("어? 하고 놀랐지만 씩씩하게 걸어갔어요."), "happy");
});
