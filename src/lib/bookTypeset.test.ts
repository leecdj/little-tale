import { test } from "node:test";
import assert from "node:assert/strict";
import { typesetLine, bestBreak, lineWidth, BOOK_COLUMN_CHARS } from "./bookTypeset.ts";

test("단 폭 안에 드는 줄은 건드리지 않는다", () => {
  const line = "아기 별이 작게 말했어요.";
  assert.deepEqual(typesetLine(line), [line]);
  assert.ok(lineWidth(line) < BOOK_COLUMN_CHARS);
});

test("쉼표가 있으면 쉼표에서 접는다 (편집장 판정 2026-09-21)", () => {
  // 편집장이 손으로 고친 그 줄 — 규칙이 같은 답을 내야 한다.
  // 조각의 꼬리 공백은 일부러 남긴다(원문 복원 계약) — 자리만 본다.
  assert.deepEqual(
    typesetLine("모래를 들고 돌아가는 길, 다람쥐 가족이 길을 막았어요!").map((s) => s.trimEnd()),
    ["모래를 들고 돌아가는 길,", "다람쥐 가족이 길을 막았어요!"],
  );
});

test("쉼표가 없으면 절 경계에서 접는다 — 편집장이 손으로 고른 자리와 같다", () => {
  // 「…달려가 / 바람에…」 (편집장 회신 원문). 브라우저는 여기서 안 접는다.
  assert.deepEqual(
    typesetLine("아기 오리가 뒤뚱뒤뚱 달려가 바람에 떨어진 이름표를 콕 물어 왔어요!").map((s) => s.trimEnd()),
    ["아기 오리가 뒤뚱뒤뚱 달려가", "바람에 떨어진 이름표를 콕 물어 왔어요!"],
  );
});

test("꾸밈말과 꾸밈받는 말 사이(관형격 «의»)는 피한다", () => {
  const parts = typesetLine("그리고 조약돌을 나무의 낮은 구멍에 대고 외쳤어요.");
  assert.ok(!parts[0].endsWith("나무의"), `관형어에서 갈렸다: ${parts.join(" / ")}`);
});

test("닫는 따옴표만 다음 줄로 내려보내지 않는다 (실측 사고)", () => {
  const parts = typesetLine('루미는 "야호~!" 하고 사방이 울리도록 크게 외쳤어요.');
  for (const p of parts) assert.ok(!/^[”"'’.,!?…]/.test(p), `부호 고아: ${parts.join(" / ")}`);
});

test("조각이 아직 넘치면 또 접는다 — 영어 두 문장 줄", () => {
  const long = "Rumi continued the conversation, taking turns saying a word with a friend. The stuck story began to flow smoothly again.";
  const parts = typesetLine(long);
  assert.ok(parts.length >= 3, `${parts.length}조각`);
  for (const p of parts) assert.ok(lineWidth(p) <= BOOK_COLUMN_CHARS, `아직 넘침: ${p}`);
});

test("접을 자리가 없으면 원문을 그대로 돌려준다 — 조판이 글자를 지우지 않는다", () => {
  const unbreakable = "가".repeat(40);
  assert.deepEqual(typesetLine(unbreakable), [unbreakable]);
  assert.equal(bestBreak(unbreakable), null);
});

test("조판은 글자를 하나도 바꾸지 않는다 — **공백까지 포함해** 원문이 그대로 복원된다", () => {
  // 🔴 종전 이 테스트는 `.replace(/\s/g,"")`로 공백을 지우고 비교해서, 접는 자리의 공백이
  //    사라지는 결함을 **스스로 가렸다**(독립 검수 적발: 화면엔 줄바꿈으로 보여도
  //    textContent에서 「달려가바람에」로 붙었다). 이제 공백째로 비교한다.
  const lines = [
    "하지만 별은 차갑기만 하고, 꼬르륵 소리만 났어요.",
    "루미는 종이 조각을 코앞까지 당겨 자세히 들여다보았어요.",
    "아기 오리가 뒤뚱뒤뚱 달려가 바람에 떨어진 이름표를 콕 물어 왔어요!",
    "모래를 들고 돌아가는 길, 다람쥐 가족이 길을 막았어요!",
    '“큰 물소리에 놀라 도망쳤어. 그러다 집을 잃어버렸어.”',
    "Rumi continued the conversation, taking turns saying a word with a friend. The stuck story began to flow smoothly again.",
  ];
  for (const l of lines) assert.equal(typesetLine(l).join(""), l, l);
});

test("편집장이 손으로 고른 카드 문구를 규칙이 그대로 재현한다 (수동 개행 불필요)", () => {
  // 이 셋은 편집장 회신에서 「두 줄로」 지목된 카드다. 저작본에 \n을 박지 않고도 같은 자리가 나와야
  // 한다 — 박으면 «저작된 호흡»으로 오해돼 줄 사이 여백(0.28em)이 붙는다(독립 검수 적발).
  const expected: Array<[string, string[]]> = [
    ["친구 손을 꼭 잡아 끌어올리고, 강아지도 힘을 보탰어요!", ["친구 손을 꼭 잡아 끌어올리고,", "강아지도 힘을 보탰어요!"]],
    ["참새가 풀숲에서 산딸기를 찾아 친구 앞에 톡 놓아 주었어요!", ["참새가 풀숲에서 산딸기를 찾아", "친구 앞에 톡 놓아 주었어요!"]],
    ["아기 오리가 뒤뚱뒤뚱 달려가 바람에 떨어진 이름표를 콕 물어 왔어요!", ["아기 오리가 뒤뚱뒤뚱 달려가", "바람에 떨어진 이름표를 콕 물어 왔어요!"]],
  ];
  for (const [line, parts] of expected) {
    assert.deepEqual(typesetLine(line).map((s) => s.trimEnd()), parts, line);
  }
});

test("«V-아/어 + 보조용언»은 가르지 않는다 — 「찾아 / 주었어요」 방지", () => {
  const parts = typesetLine("부엉이가 구름 사이로 날아올라 햇살 길을 찾아 주었어요.");
  assert.ok(!parts[0].trimEnd().endsWith("찾아"), parts.join(" / "));
  const serial = typesetLine("루미는 낙엽을 쓱쓱 쓸어 모아 커다란 낙엽 산을 쌓았어요.");
  assert.ok(!serial[0].trimEnd().endsWith("쓸어"), serial.join(" / "));
});

/**
 * [편집판 회신 2026-09-21] 편집장이 고른 자리는 규칙을 이긴다(`bookTypesetOverrides.ts`).
 * 아이 이름이 달라져도 같은 줄로 찾혀야 한다 — 키가 이름을 `*`로 덮기 때문.
 */
test("편집장이 고른 자리가 규칙을 이긴다", () => {
  assert.deepEqual(
    typesetLine("루미는 주머니 속 사탕을 아기 별에게 하나씩 먹였어요.").map((s) => s.trimEnd()),
    ["루미는 주머니 속 사탕을", "아기 별에게 하나씩 먹였어요."],
  );
});

test("이름이 길어져도 그 자리를 찾는다 — 키가 이름을 덮는다", () => {
  assert.deepEqual(
    typesetLine("서아린이는 주머니 속 사탕을 아기 별에게 하나씩 먹였어요.").map((s) => s.trimEnd()),
    ["서아린이는 주머니 속 사탕을", "아기 별에게 하나씩 먹였어요."],
  );
});

test("예외도 글자를 바꾸지 않는다 — 공백까지 원문 복원", () => {
  const line = "루미는 하나, 둘, 셋 구호를 외치며 신나게 놀았어요.";
  assert.equal(typesetLine(line).join(""), line);
});

test("예외 조각이 좁은 화면에서 넘치면 규칙이 그 안에서 한 번 더 접는다", () => {
  const line = "루미는 셋, 둘, 하나 하이파이브를 짝 마주치며 신나게 놀았어요.";
  const wide = typesetLine(line).map((s) => s.trimEnd());
  assert.deepEqual(wide, ["루미는 셋, 둘, 하나", "하이파이브를 짝 마주치며 신나게 놀았어요."]);
  const narrow = typesetLine(line, 18);
  assert.ok(narrow.length > wide.length, `좁은 폰에서 더 접혀야 한다: ${narrow.join(" / ")}`);
  assert.equal(narrow.join(""), line);
});
