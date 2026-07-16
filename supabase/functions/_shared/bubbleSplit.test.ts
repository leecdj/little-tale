import { test } from "node:test";
import assert from "node:assert/strict";
import { splitBubbleSentences } from "./bubbleSplit.ts";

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





