import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeVerbSlot, normalizeNounSlot, renderTier2Turn, renderTier1Turn, fallbackSlotsFor } from "./companionTemplates.ts";
import { goalPairForSeed, challengeSetV2For } from "./companionPalette.ts";

test("normalizeVerbSlot: -자 통과·-기 변환·이모지 제거·불가 null", () => {
  assert.equal(normalizeVerbSlot("나뭇잎 배 띄우자"), "나뭇잎 배 띄우자");
  assert.equal(normalizeVerbSlot("반딧불이 모으기"), "반딧불이 모으자");
  assert.equal(normalizeVerbSlot("✨ 춤추자!"), "춤추자");
  assert.equal(normalizeVerbSlot("손전등"), null); // 명사 단독 차단
});
test("normalizeNounSlot: 한글 종결·길이", () => {
  assert.equal(normalizeNounSlot("커다란 버섯"), "커다란 버섯");
  assert.equal(normalizeNounSlot("mushroom3"), null);
  assert.equal(normalizeNounSlot("아주아주아주아주 길고 긴 버섯 이름"), null);
});
test("renderTier2Turn 탐색: 질문과 카드가 같은 슬롯 — 문법 짝 보장", () => {
  const r = renderTier2Turn("탐색", 2, 0, {
    optionA: { text: "반짝이는 벌레", emoji: "✨" }, optionB: { text: "커다란 버섯", emoji: "🍄" },
  });
  assert.ok(r);
  assert.ok(r!.questionBubble.includes("반짝이는 벌레") && r!.questionBubble.includes("커다란 버섯"));
  assert.ok(/[?？]$/.test(r!.questionBubble));
  assert.equal(r!.choices[0].display, "✨ 반짝이는 벌레 먼저 보자!");
  assert.equal(r!.choices[0].value, "반짝이는 벌레 먼저 보기");
  assert.equal(r!.choices[0].id, "t2.q2.a");
});
test("renderTier2Turn 인사놀이: verb 슬롯", () => {
  const r = renderTier2Turn("인사놀이", 1, 0, {
    optionA: { text: "나뭇잎 배 띄우자", emoji: "🍃" }, optionB: { text: "노래 부르자", emoji: "🎵" },
  });
  assert.equal(r!.choices[1].display, "🎵 노래 부르자!");
  assert.ok(/[?？]$/.test(r!.questionBubble));
});
test("renderTier1Turn 목표선택: 팔레트 저작분 그대로 + 질문에 두 label", () => {
  const pair = goalPairForSeed("adventure", 0);
  const r = renderTier1Turn("목표선택", 0, { pair });
  assert.ok(r.questionBubble.includes(pair[0].label) && r.questionBubble.includes(pair[1].label));
  assert.equal(r.choices[0].display, pair[0].display);
  assert.equal(r.choices[0].id, pair[0].id);
});
test("renderTier1Turn 위기해결: crisisQuestion + solutions", () => {
  const set = challengeSetV2For("adventure", 1, 0);
  const r = renderTier1Turn("위기해결", 0, { set });
  assert.equal(r.questionBubble, set.crisisQuestion);
  assert.equal(r.choices[1].id, set.solutions[1].id);
});
test("fallbackSlotsFor: 항상 유효 슬롯 2개(대본 소품 기반)", () => {
  const s = fallbackSlotsFor("탐색", "adventure", 0, ["나뭇잎", "새"]);
  assert.ok(normalizeNounSlot(s.optionA.text));
  assert.notEqual(s.optionA.text, s.optionB.text);
});
test("normalizeVerbSlot: 자-종결 명사 차단 (Critical fix)", () => {
  assert.equal(normalizeVerbSlot("사자"), null);
  assert.equal(normalizeVerbSlot("피자"), null);
  assert.equal(normalizeVerbSlot("의자"), null);
  assert.equal(normalizeVerbSlot("가자"), null);            // 2자 bare — 길이 가드
  assert.equal(normalizeVerbSlot("신나게 춤추자"), "신나게 춤추자");
  assert.equal(normalizeVerbSlot("사자를 보자"), "사자를 보자"); // 중간 명사는 OK
});
test("fallbackSlotsFor: 음수 시드·불량 props에도 항상 유효", () => {
  const s = fallbackSlotsFor("탐색", "adventure", -1, ["🍄", "x9"]);
  assert.ok(normalizeNounSlot(s.optionA.text));
  assert.ok(normalizeNounSlot(s.optionB.text));
  assert.notEqual(s.optionA.text, s.optionB.text);
});
test("fallbackSlotsFor: prop가 배경과 같아도 중복 슬롯 없음 (floor 보장)", () => {
  const s = fallbackSlotsFor("탐색", "adventure", 0, ["시냇가"]);
  assert.notEqual(s.optionA.text, s.optionB.text);
  assert.ok(renderTier2Turn("탐색", 2, 0, s));
  assert.equal(normalizeVerbSlot("그림자"), null);
});

// ── [완전저작 spec 2026-07-07 §③] renderAuthoredTurn — 결정론 턴 렌더러 ──────

test("authored Q1 — greeting + 낭독형 질문 + play 카드", async () => {
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  const base = { theme: "magic", seed: 0, childName: "민준", heroName: "별이" };
  const t = renderAuthoredTurn({ ...base, q: 1, state: {} });
  assert.match(t.say[0], /^안녕 민준!/);
  assert.match(t.say[0], /별이/);
  assert.match(t.questionBubble, /^민준아! 우리 여기서 신나게 놀자! .+까, .+까\?$/);
  assert.equal(t.choices.length, 2);
  assert.match(t.choices[0].id, /^magic\.play\./);
});

test("authored Q2 — 직전 result + 발견 시퀀스(이네/네 조사)", async () => {
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  const base = { theme: "magic", seed: 0, childName: "민준", heroName: "별이" };
  const t = renderAuthoredTurn({ ...base, q: 2, state: { lastOptionId: "magic.play.0", lastChoice: "마법 지팡이를 붕붕 흔들기" } });
  assert.match(t.say[0], /지팡이를 붕붕 흔드니까/);
  assert.match(t.questionBubble, /^어, 뭐지\? .+네! .+도 있어! 우리 어디로 먼저 뛰어갈까\?$/);
  assert.match(t.choices[0].id, /^magic\.explore\./);
});

test("authored Q5 — 위기: result + transition + crisisIntro + 비명 질문", async () => {
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  const base = { theme: "magic", seed: 0, childName: "민준", heroName: "별이" };
  const t = renderAuthoredTurn({ ...base, q: 5, state: { goalId: "magic.goal.0", lastOptionId: "magic.helper.0", lastChoice: "날개 달린 꼬마 요정이랑 함께 가기" } });
  assert.ok(t.say.length >= 2);
  assert.match(t.say.join(" "), /치익|깜깜/);
  assert.equal(t.questionBubble, "앗! 깜깜한데 어떻게 지팡이를 다시 켜지?");
  assert.match(t.choices[0].id, /^magic\.cs0\./);
});

test("authored 레거시(optionId 없음) — 비문 없는 -니까 변환", async () => {
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  const base = { theme: "magic", seed: 0, childName: "민준", heroName: "별이" };
  const t = renderAuthoredTurn({ ...base, q: 6, state: { lastChoice: "날개 달린 꼬마 요정이랑 함께 가기" } });
  assert.match(t.say[0], /함께 가니까/);
  assert.doesNotMatch(t.say[0], /가기 하니까/);
});

test("authored Q8 — 감정 선언 + climaxByGoal 콜백", async () => {
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  const base = { theme: "magic", seed: 0, childName: "민준", heroName: "별이" };
  const t = renderAuthoredTurn({ ...base, q: 8, state: { goalId: "magic.goal.0", lastOptionId: "magic.cs1.s0", lastChoice: "커다란 비눗방울을 타고 둥둥 건너가기" } });
  assert.match(t.questionBubble, /^우리가 해냈어! 민준 너 덕분이야!/);
  assert.match(t.say.join(" "), /지팡이/);
});

test("authored Q10 — farewellByGoal + 고정 열린 질문 + 결정론 + 토큰 치환", async () => {
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  const base = { theme: "magic", seed: 0, childName: "민준", heroName: "별이" };
  const input = { ...base, q: 10, state: { goalId: "magic.goal.1", lastOptionId: "magic.rest.0", lastChoice: "별빛 아래 누워 쉬기" } };
  const t1 = renderAuthoredTurn(input), t2 = renderAuthoredTurn(input);
  assert.deepEqual(t1, t2);
  assert.match(t1.say.join(" "), /민준/);
  assert.ok(!JSON.stringify(t1).includes("{이름}") && !JSON.stringify(t1).includes("{주인공}"));
  assert.equal(t1.questionBubble, "벌써 갈 시간이야? 너무 아쉽다! 헤어지기 전에 우리 뭘 할까?");
});

test("authored 미저작 테마(adventure)도 전 턴 렌더 가능(폴백)", async () => {
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  for (let q = 1; q <= 10; q++) {
    const t = renderAuthoredTurn({ theme: "adventure", seed: 2, childName: "지은", heroName: "루비", q, state: { goalId: "adventure.goal.2", lastOptionId: q > 1 ? "adventure.goal.2" : undefined, lastChoice: "무지개 폭포를 찾아가기" } });
    assert.ok(t.questionBubble.length > 0 && t.choices[0].display !== t.choices[1].display, `q${q}`);
  }
});
