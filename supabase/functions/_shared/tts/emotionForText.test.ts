import { test } from "node:test";
import assert from "node:assert/strict";
import { emotionForText, synthPlanForBubble, WHISPER_INTENSITY } from "./emotionForText.ts";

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

// ── 합성 정책 v2 (2026-07-16 청음 확정) ──

test("synthPlan: whisper 신호 = 문맥 있어도 preset whisper + 강도 (smart가 속삭임 못 삶음)", () => {
  assert.deepEqual(
    synthPlanForBubble("살금살금 다가가 보자!", "앞 문장이야.", "뒷 문장이야."),
    { mode: "preset", emotion: "whisper", intensity: WHISPER_INTENSITY },
  );
});

test("synthPlan: 문맥 있으면 smart — 앞/뒤 한쪽만 있어도", () => {
  assert.deepEqual(
    synthPlanForBubble("나랑 같이 가 줄래?", "안녕!", "우리 어떻게 출발할까?"),
    { mode: "smart", previousText: "안녕!", nextText: "우리 어떻게 출발할까?" },
  );
  assert.deepEqual(
    synthPlanForBubble("나는 토토야!", undefined, "여긴 숲속이야."),
    { mode: "smart", previousText: undefined, nextText: "여긴 숲속이야." },
  );
});

test("synthPlan: sad도 문맥 있으면 smart (whisper만 예외)", () => {
  assert.equal(synthPlanForBubble("낑낑… 울음소리가 들려.", "앞", "뒤").mode, "smart");
});

test("synthPlan: 문맥 없으면(빈 문자열 포함) 기존 preset 매핑 폴백", () => {
  assert.deepEqual(synthPlanForBubble("나는 토토야!"), { mode: "preset", emotion: "happy" });
  assert.deepEqual(synthPlanForBubble("우리 어디로 갈까?", "", ""), { mode: "preset", emotion: "toneup" });
});
