import { test } from "node:test";
import assert from "node:assert/strict";
import { splitBubbleSentences, splitIntoBalancedPair } from "./bubbleSplit.ts";

test("여러 문장 → 문장별 분할", () => {
  assert.deepEqual(
    splitBubbleSentences("톡톡, 새싹이 고개를 내미는 아침이에요. 토토가 콧노래를 부르며 숲길을 걸어왔지요."),
    ["톡톡, 새싹이 고개를 내미는 아침이에요.", "토토가 콧노래를 부르며 숲길을 걸어왔지요."],
  );
});

test("의문·감탄 혼합 질문 버블 분할 — 마지막이 질문 문장", () => {
  assert.deepEqual(
    splitBubbleSentences("어, 뭐지? 조약돌이네! 우리 어디로 먼저 뛰어갈까?"),
    ["어, 뭐지?", "조약돌이네!", "우리 어디로 먼저 뛰어갈까?"],
  );
});

test("말줄임표 분할 — 낑낑… 은 뒤 문장과 분리", () => {
  assert.deepEqual(
    splitBubbleSentences("낑낑… 덤불 쪽에서 작은 울음소리가 들려."),
    ["낑낑…", "덤불 쪽에서 작은 울음소리가 들려."],
  );
});

test("한 문장은 그대로, 빈 문자열은 빈 배열", () => {
  assert.deepEqual(splitBubbleSentences("살금살금 다가가 보자!"), ["살금살금 다가가 보자!"]);
  assert.deepEqual(splitBubbleSentences("  "), []);
});

test("닫는 따옴표는 앞 문장에 붙음", () => {
  assert.deepEqual(
    splitBubbleSentences("“괜찮니?” 하고 물었어요. 토끼가 고개를 끄덕였어요."),
    ["“괜찮니?” 하고 물었어요.", "토끼가 고개를 끄덕였어요."],
  );
});

test("splitIntoBalancedPair: 1문장은 그대로 통과(분할 없음)", () => {
  assert.deepEqual(splitIntoBalancedPair("살금살금 다가가 보자!"), ["살금살금 다가가 보자!"]);
});

test("splitIntoBalancedPair: 2문장은 그대로 1+1", () => {
  assert.deepEqual(
    splitIntoBalancedPair("어? 네잎클로버가 살짝 보였다 숨었어! 나무 위엔 둥지가 아슬아슬 기울어지고 있어!"),
    ["어? 네잎클로버가 살짝 보였다 숨었어!", "나무 위엔 둥지가 아슬아슬 기울어지고 있어!"],
  );
});

test("splitIntoBalancedPair: 3문장은 2+1로 합침(앞쪽 우선 배분, 사용자 확정 2026-07-13)", () => {
  assert.deepEqual(
    splitIntoBalancedPair("반짝반짝~ 햇살이 물 위에서 숨을 춰! 오늘은 자연을 만나 볼까? 우리 같이 나가보자!"),
    [
      "반짝반짝~ 햇살이 물 위에서 숨을 춰! 오늘은 자연을 만나 볼까?",
      "우리 같이 나가보자!",
    ],
  );
});

test("splitIntoBalancedPair: 4문장은 2+2", () => {
  assert.deepEqual(
    splitIntoBalancedPair("하나야. 둘이야. 셋이야. 넷이야."),
    ["하나야. 둘이야.", "셋이야. 넷이야."],
  );
});

test("splitIntoBalancedPair: 빈 문자열은 빈 배열", () => {
  assert.deepEqual(splitIntoBalancedPair("  "), []);
});
