import { test } from "node:test";
import assert from "node:assert/strict";

test("authored Q1 — greeting + 낭독형 질문 + play 카드", async () => {
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  const base = { theme: "magic", seed: 0, childName: "민준", heroName: "별이" };
  const t = renderAuthoredTurn({ ...base, q: 1, state: {} });
  assert.match(t.say[0], /^안녕 민준!/);
  assert.match(t.say[0], /별이/);
  assert.ok(t.say.length >= 2, "초대 버블(버블2) 필요");        // [안1] 인사 → 초대
  assert.match(t.say[1], /같이/);
  assert.match(t.questionBubble, /어떻게 출발할까\?$|어떻게 시작할까\?$/); // 짧은 출발 질문(경량)
  assert.equal(t.choices.length, 2);
  assert.match(t.choices[0].id, /^magic\.play\./);
});

test("authored Q2 — 직전 result + 발견 시퀀스(이네/네 조사)", async () => {
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  const base = { theme: "magic", seed: 0, childName: "민준", heroName: "별이" };
  const t = renderAuthoredTurn({ ...base, q: 2, state: { lastOptionId: "magic.play.0", lastChoice: "마법 문을 벌컥 열고 출발하기" } });
  assert.match(t.say[0], /마법 문을 벌컥 여니까/);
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
  assert.match(t.say.join(" "), /별빛/);                   // climaxByGoal[0] — 아이 행동이 목표를 닫는다 (판정#3: 과밀 제거)
});

test("authored Q10 — farewellByGoal + 고정 열린 질문 + 결정론 + 토큰 치환", async () => {
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  const base = { theme: "magic", seed: 0, childName: "민준", heroName: "별이" };
  const input = { ...base, q: 10, state: { goalId: "magic.goal.1", lastOptionId: "magic.rest.0", lastChoice: "별빛 아래 누워 쉬기" } };
  const t1 = renderAuthoredTurn(input), t2 = renderAuthoredTurn(input);
  assert.deepEqual(t1, t2);
  assert.match(t1.say.join(" "), /민준/);
  assert.ok(!JSON.stringify(t1).includes("{이름}") && !JSON.stringify(t1).includes("{주인공}"));
  assert.equal(t1.questionBubble, "벌써 갈 시간이라니, 너무 아쉽다! 헤어지기 전에, 마지막으로 우리 뭘 할까?");
  assert.ok(t1.say.length >= 3, "작별 신호 브릿지 필요");   // [D8] result → 신호 → 되짚기
});

test("authored 미저작 테마(adventure)도 전 턴 렌더 가능(폴백)", async () => {
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  for (let q = 1; q <= 10; q++) {
    const t = renderAuthoredTurn({ theme: "adventure", seed: 2, childName: "지은", heroName: "루비", q, state: { goalId: "adventure.goal.2", lastOptionId: q > 1 ? "adventure.goal.2" : undefined, lastChoice: "무지개 폭포를 찾아가기" } });
    assert.ok(t.questionBubble.length > 0 && t.choices[0].display !== t.choices[1].display, `q${q}`);
  }
});
