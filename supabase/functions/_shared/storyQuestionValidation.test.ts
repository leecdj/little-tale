import { test } from "node:test";
import assert from "node:assert/strict";
import { validateGeneratedStoryQuestion, validateCompanionSayV2, parseSlots } from "./storyQuestionValidation.ts";

const base = {
  keywords: [],
  isFirstQuestion: false,
  isLastQuestion: false,
  phase: "C" as const,
  level: "sprout" as const,
  companionNative: true,
  heroName: "별이",
};

test("companion: 3인칭 주어면 실패", () => {
  const r = validateGeneratedStoryQuestion({ ...base, text: "별이는 문을 열었어. 지은아, 나 어떻게 할까?" } as never);
  assert.ok(!r.ok, "3인칭 '별이는' 검출");
});

test("companion: 발견형 질문이면 실패", () => {
  const r = validateGeneratedStoryQuestion({ ...base, text: "나 지금 숲에 있어. 나무 사이에 무엇이 있을까?" } as never);
  assert.ok(!r.ok, "발견형 검출");
});

test("companion: 1인칭+행동질문이면 통과", () => {
  const r = validateGeneratedStoryQuestion({ ...base, text: "지은아, 네 덕분에 문이 열렸어! 나 앞에 어두운 길이 보여. 지은아 나 어떻게 갈까?" } as never);
  assert.ok(r.ok, `통과해야: ${r.reasons.join(",")}`);
});

test("companion: '무슨 색일까?'는 통과(발견형 과잉거부 방지)", () => {
  const r = validateGeneratedStoryQuestion({ ...base, text: "지은아, 네가 문을 열어줬어! 나 앞에 반짝이는 게 보여. 지은아 저건 무슨 색일까?" } as never);
  assert.ok(r.ok, `통과해야: ${r.reasons.join(",")}`);
});

test("companion: '무엇이 있을까?'는 여전히 실패", () => {
  const r = validateGeneratedStoryQuestion({ ...base, text: "나 지금 숲에 있어. 나무 사이에 무엇이 있을까?" } as never);
  assert.ok(!r.ok, "발견형 유지");
});

test("companion: heroName에 정규식 메타문자 있어도 throw 안 함", () => {
  const r = validateGeneratedStoryQuestion({ keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C", level: "sprout", companionNative: true, heroName: "루비(별)", text: "지은아, 네 덕분에 문이 열렸어! 나 앞이 보여. 지은아 나 어떻게 갈까?" } as never);
  assert.ok(r.ok, `throw 없이 통과: ${r.reasons?.join(",")}`);
});

test("companion: 70/30 긴 대사(5문장) 열린질문 통과", () => {
  const t = "지은아, 나 빛을 따라왔더니 연못이 나왔어! 나 보트 타고 건너보고 싶어. 근데 물이 깊어서 조마조마해. 그래도 네가 있으니 괜찮아. 지은아, 우리 어떻게 건너볼까?";
  const r = validateGeneratedStoryQuestion({ text: t, keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C", companionNative: true, heroName: "별이" });
  assert.ok(r.ok, r.reasons.join());
});
test("companion: 3인칭 부분일치 오탐 없음('특별이' 통과)", () => {
  const t = "지은아, 특별이 반짝이는 문이 나왔어! 나 두근거려. 지은아, 왼쪽 갈까 오른쪽 갈까?";
  const r = validateGeneratedStoryQuestion({ text: t, keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C", companionNative: true, heroName: "별이" });
  assert.ok(r.ok, "heroName 부분일치 오탐: " + r.reasons.join());
});
test("companion: 3인칭 부분일치 오탐 — '특별이가'(hero 별이)는 통과", () => {
  const r = validateGeneratedStoryQuestion({ text: "지은아, 나 성으로 갔어! 특별이가 옆에 있어. 지은아, 왼쪽 갈까 오른쪽 갈까?", keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C", companionNative: true, heroName: "별이" });
  assert.ok(r.ok, "특별이(별이 부분일치)를 3인칭으로 오탐하면 안 됨: " + r.reasons.join());
});
test("companion: 진짜 3인칭('별이가 갔어')는 여전히 실패", () => {
  const r = validateGeneratedStoryQuestion({ text: "별이가 문으로 갔어. 지은아 뭐 할까?", keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C", companionNative: true, heroName: "별이" });
  assert.ok(!r.ok);
});

test("companion say: 열린질문 통과, '선택지 나열' 실패", () => {
  const ok = validateGeneratedStoryQuestion({ text: "지은아, 네가 문을 열어줘서 방이 환해졌어! 나 저 반짝이는 상자에 다가가고 싶어. 지은아, 우리 저 상자를 어떻게 열어볼까?", keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C", companionNative: true, heroName: "루비" });
  assert.ok(ok.ok, ok.reasons.join());
  const menu = validateGeneratedStoryQuestion({ text: "지은아, 왼쪽으로 갈까 아니면 오른쪽으로 갈까?", keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C", companionNative: true, heroName: "루비" });
  assert.ok(!menu.ok, "A할까 B할까 메뉴는 실패해야");
});

test("companion: 이진메뉴 변형('노래를 부를까 아니면 춤을 출까?') 실패", () => {
  const r = validateGeneratedStoryQuestion({ text: "지은아, 우리 드디어 무대에 왔어! 지은아, 노래를 부를까 아니면 춤을 출까?", keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C", companionNative: true, heroName: "루비" });
  assert.ok(!r.ok, "노래/춤 이진메뉴는 실패해야");
});

test("companion: 단일 열린 '어떻게 건너볼까?' 과잉거부 없음", () => {
  const r = validateGeneratedStoryQuestion({ text: "지은아, 앞에 강이 나왔어! 나 건너가고 싶어. 지은아, 어떻게 건너볼까?", keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C", companionNative: true, heroName: "루비" });
  assert.ok(r.ok, "단일 열린질문 과잉거부: " + r.reasons.join());
});

// ── V2: validateCompanionSayV2 + parseSlots ────────────────────────────────────

test("sayV2: 물음표 금지·1-2개·R1 stem", () => {
  assert.equal(validateCompanionSayV2(["우리가 자장가를 부르니까 곰이 쿨쿨 잠들었어!"], "코코", { lastAnswer: "자장가를 불러서 곰을 재우기" }).valid, true);
  // 알려진 한계(V1 동일): lastAnswer의 2자+ stem을 하나도 에코하지 않으면 정상 문장도 거부 → retry 유도
  assert.equal(validateCompanionSayV2(["곰이 잠들었어!"], "코코", { lastAnswer: "자장가를 불러서 곰을 재우기" }).valid, false);
  assert.equal(validateCompanionSayV2(["뭐가 있을까?"], "코코", {}).valid, false);          // 물음표
  assert.equal(validateCompanionSayV2([], "코코", {}).valid, false);                        // 빈 배열
  assert.equal(validateCompanionSayV2(["a","b","c"], "코코", {}).valid, false);             // 3개
  assert.equal(validateCompanionSayV2(["코코는 웃었어!"], "코코", {}).valid, false);        // 3인칭
  assert.equal(validateCompanionSayV2(["신나는 아침이야!"], "코코", { lastAnswer: "자장가 부르기" }).valid, false); // stem 미반영
});
test("parseSlots: verb 정규화·불량 null", () => {
  const ok = parseSlots({ optionA: { text: "노래 부르기", emoji: "🎵" }, optionB: { text: "춤추자", emoji: "💃" } }, "verb");
  assert.equal(ok?.optionA.text, "노래 부르자");
  assert.equal(parseSlots({ optionA: { text: "손전등", emoji: "🔦" }, optionB: { text: "춤추자", emoji: "" } }, "verb"), null);
  assert.equal(parseSlots(null, "noun"), null);
});

test("sayV2: 비배열·null 원소 입력도 throw 없이 invalid (이중 방어)", () => {
  // deno-lint-ignore no-explicit-any
  assert.equal(validateCompanionSayV2("hello" as any, "코코", {}).valid, false);
  // deno-lint-ignore no-explicit-any
  assert.equal(validateCompanionSayV2([null] as any, "코코", {}).valid, false);
});
