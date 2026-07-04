import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCompanionSystemBase, buildCompanionTurnGuide, companionQuestionShape, themeAnchor, themeBackgrounds } from "./companionQuestion.ts";

// ── system base ──────────────────────────────────────────────────────────────

test("system base: 1인칭 강제 + 3인칭 금지 명시", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.match(s, /1인칭/, "1인칭 규칙");
  assert.match(s, /3인칭|주인공은|주인공이 ~했어/, "3인칭 서술 금지 명시");
});

test("system base: 아이를 이름으로 부름", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.match(s, /이름.*불러|호명|아이 이름/, "아이 이름 호명");
});

test("system base: 발견형 질문 금지 + 메타 금지", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.match(s, /무엇이 있을까|무슨 .*일까|발견형/, "발견형 금지 언급");
  assert.match(s, /마지막 질문|메타|시스템 언어/, "메타 금지");
});

test("system base: Sprout=2-3문장 형식", () => {
  assert.match(buildCompanionSystemBase("sprout"), /2-3문장/, "Sprout 2-3문장");
});

test("system base: Strong=3-4문장 형식", () => {
  assert.match(buildCompanionSystemBase("strong"), /3-4문장/, "Strong 형식");
});

test("system base: per-request 이름 없음(캐시 안정) — '별이'·'지은' 하드코딩 금지", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(!s.includes("별이") && !s.includes("지은"), "구체 이름은 user content에");
});

test("system base: JSON 계약(say/hints/hintType) 지시 + 선택지 나열 금지 + 빈 위임 금지", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(/say|hints|hintType|JSON/.test(s), "출력 계약");
  assert.ok(/선택지 나열 절대 금지|A할까.*금지|버튼|힌트/.test(s), "선택지 나열 금지");
  assert.ok(/빈 위임 금지/.test(s), "빈 위임 금지 명시");
  assert.ok(/consequence|직전.*결과|결과/.test(s), "consequence 계약");
});

test("system base: 설렘형 긴장 (공포 0)", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(/조마조마|두근|될까 말까|설렘/.test(s));
  assert.ok(/공포.*0|공포.*위협|공포·실패/.test(s), "공포 0 명시");
});

test("system base: 인과 논리 (consequence/비약)", () => {
  assert.ok(/consequence|결과|비약/.test(buildCompanionSystemBase("sprout")));
});

// ── turn guide ───────────────────────────────────────────────────────────────

test("turn guide: 이름 주입", () => {
  const g = buildCompanionTurnGuide({ level: "sprout", index: 2, questionNumber: 2, heroName: "별이", childName: "지은", theme: "adventure", dream: "하늘 날기", isFirstQuestion: false, isLastQuestion: false });
  assert.match(g, /별이/, "주인공 이름");
  assert.match(g, /지은/, "아이 이름");
});

test("turn guide: Q1(첫인사)는 인사·소개, 옛날이야기 서술 금지", () => {
  const g = buildCompanionTurnGuide({ level: "sprout", index: 0, questionNumber: 1, heroName: "별이", childName: "지은", theme: "adventure", dream: "", isFirstQuestion: true, isLastQuestion: false });
  assert.match(g, /안녕|인사|소개/, "첫인사");
  assert.match(g, /어느 날|옛날이야기/, "옛날이야기 서술 금지 명시");
});

test("turn guide: dream 구동 + 배경 팔레트 주입 + angle 없음", () => {
  const g = buildCompanionTurnGuide({ level: "sprout", index: 2, questionNumber: 2, heroName: "루비", childName: "지은", theme: "family", dream: "친구를 많이 만들기", isFirstQuestion: false, isLastQuestion: false });
  assert.ok(g.includes("친구를 많이 만들기"), "dream 주입");
  assert.ok(g.includes("거실") || g.includes("부엌") || g.includes("다락방"), "family 배경 팔레트");
  assert.ok(!/역할역전|공모|예측깨기|리추얼|roleReversal|conspiracy|predictionBreak|ritual/.test(g), "angle 없음");
});

test("turn guide: dream 없으면 '즐거운 모험' 폴백", () => {
  const g = buildCompanionTurnGuide({ level: "sprout", index: 1, questionNumber: 2, heroName: "루비", childName: "지은", theme: "adventure", dream: "", isFirstQuestion: false, isLastQuestion: false });
  assert.ok(g.includes("즐거운 모험"), "dream 폴백");
});

test("turn guide: adventure 배경 팔레트 주입", () => {
  const g = buildCompanionTurnGuide({ level: "sprout", index: 1, questionNumber: 2, heroName: "루비", childName: "지은", theme: "adventure", dream: "보물 찾기", isFirstQuestion: false, isLastQuestion: false });
  assert.ok(g.includes("오솔길") || g.includes("시냇가") || g.includes("등대") || g.includes("동굴") || g.includes("나무다리") || g.includes("모래해변"), "adventure 배경");
  assert.ok(g.includes("순간이동 금지"), "순간이동 금지");
});

test("turn guide: isLastQuestion 마지막 처리", () => {
  const g = buildCompanionTurnGuide({ level: "sprout", index: 9, questionNumber: 10, heroName: "루비", childName: "지은", theme: "family", dream: "", isFirstQuestion: false, isLastQuestion: true });
  assert.ok(/마지막|닫아|따뜻/.test(g), "마지막 처리");
});

test("length budget: base<1900, open turn<850, dilemma turn<900", () => {
  const base = buildCompanionSystemBase("sprout");
  assert.ok(base.length < 1900, `base ${base.length}자`);
  const openTurn = buildCompanionTurnGuide({ level: "sprout", index: 1, questionNumber: 2, heroName: "루비", childName: "지은", theme: "adventure", dream: "", isFirstQuestion: false, isLastQuestion: false });
  assert.ok(openTurn.length < 850, `open turn ${openTurn.length}자`);
  const dilemmaTurn = buildCompanionTurnGuide({ level: "sprout", index: 2, questionNumber: 3, heroName: "루비", childName: "지은", theme: "adventure", dream: "", isFirstQuestion: false, isLastQuestion: false });
  assert.ok(dilemmaTurn.length < 900, `dilemma turn ${dilemmaTurn.length}자`);
});

// ── honor-override, anti-repetition, last-turn close ─────────────────────────

test("system base: honor-override — 아이 거절 즉시 반영 규칙 포함", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(/싫어|거절|방향.*바꾸|밀어붙이지/.test(s), "honor-override 언어 포함");
});

test("system base: anti-repetition — 새 장면 전진 + 반복 금지 포함", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(/새 장면|전진|같은.*질문.*금지|반복/.test(s), "anti-repetition 언어 포함");
});

test("turn guide: isLastQuestion — 마무리·따뜻·닫 포함", () => {
  const g = buildCompanionTurnGuide({ level: "sprout", index: 9, questionNumber: 10, heroName: "루비", childName: "지은", theme: "family", dream: "", isFirstQuestion: false, isLastQuestion: true });
  assert.ok(/마무리|따뜻|닫/.test(g), "last-turn close 언어 포함");
});

// ── themeAnchor ──────────────────────────────────────────────────────────────

test("themeAnchor: 6테마 각각 다른 문자열 + 폴백", () => {
  assert.ok(themeAnchor("magic").includes("마법"));
  assert.ok(themeAnchor("friendship").includes("우정") || themeAnchor("friendship").includes("함께"));
  assert.notEqual(themeAnchor("magic"), themeAnchor("adventure"));
  assert.ok(themeAnchor("nature").includes("자연") || themeAnchor("nature").includes("숲"));
  assert.ok(themeAnchor("family").includes("가족"));
  assert.ok(themeAnchor("growth").includes("배움") || themeAnchor("growth").includes("성장"));
  assert.equal(themeAnchor("존재안함"), themeAnchor("adventure")); // 안전 폴백
});

// ── themeBackgrounds ─────────────────────────────────────────────────────────

test("themeBackgrounds: 6테마 각 6개 + 폴백", () => {
  for (const t of ["adventure", "magic", "family", "friendship", "growth", "nature"]) {
    assert.equal(themeBackgrounds(t).length, 6, `${t} has 6 backgrounds`);
  }
  assert.deepEqual(themeBackgrounds("존재안함"), themeBackgrounds("adventure"), "unknown theme falls back to adventure");
  assert.ok(themeBackgrounds("family").some((b) => b.includes("거실") || b.includes("부엌")), "family includes 거실/부엌");
  assert.notDeepEqual(themeBackgrounds("family"), themeBackgrounds("adventure"), "family !== adventure");
});

// ── S2: companionQuestionShape — 결정론 스케줄 ────────────────────────────────

test("S2: companionQuestionShape — Sprout Q3,Q6,Q8 = dilemma", () => {
  assert.equal(companionQuestionShape("sprout", 3), "dilemma", "Q3 = dilemma");
  assert.equal(companionQuestionShape("sprout", 6), "dilemma", "Q6 = dilemma");
  assert.equal(companionQuestionShape("sprout", 8), "dilemma", "Q8 = dilemma");
});

test("S2: companionQuestionShape — Sprout 나머지 = open (Q1,Q2,Q4,Q5,Q7,Q9,Q10)", () => {
  for (const q of [1, 2, 4, 5, 7, 9, 10]) {
    assert.equal(companionQuestionShape("sprout", q), "open", `Q${q} = open`);
  }
});

test("S2: companionQuestionShape — Sprout dilemma 정확히 3개 (1-10 범위)", () => {
  const dilemmas = Array.from({ length: 10 }, (_, i) => i + 1)
    .filter((q) => companionQuestionShape("sprout", q) === "dilemma");
  assert.equal(dilemmas.length, 3, `dilemma turns = ${dilemmas.join(",")}`);
});

test("S2: companionQuestionShape — Strong은 모두 open", () => {
  for (const q of [1, 3, 6, 8, 15]) {
    assert.equal(companionQuestionShape("strong", q), "open", `Strong Q${q} = open`);
  }
});

test("S2: companionQuestionShape — Q1(첫인사)·Q10(마무리) 절대 dilemma 아님", () => {
  assert.equal(companionQuestionShape("sprout", 1), "open", "Q1 = open (첫인사)");
  assert.equal(companionQuestionShape("sprout", 10), "open", "Q10 = open (마무리)");
});

// ── S2: turn guide dilemma 주입 ───────────────────────────────────────────────

test("S2: turn guide — dilemma 턴(Q3)에 갈림길·딜레마·둘 다 궁금 지시 포함", () => {
  const g = buildCompanionTurnGuide({ level: "sprout", index: 2, questionNumber: 3, heroName: "루비", childName: "지은", theme: "adventure", dream: "보물 찾기", isFirstQuestion: false, isLastQuestion: false });
  assert.ok(/갈림길|딜레마|둘 다 궁금/.test(g), `dilemma 지시 포함: "${g.slice(0, 200)}..."`);
});

test("S2: turn guide — open 턴(Q2)에 dilemma 지시 없음", () => {
  const g = buildCompanionTurnGuide({ level: "sprout", index: 1, questionNumber: 2, heroName: "루비", childName: "지은", theme: "adventure", dream: "보물 찾기", isFirstQuestion: false, isLastQuestion: false });
  assert.ok(!/갈림길|딜레마|둘 다 궁금/.test(g), "open 턴에 dilemma 지시 없음");
});

test("S2: turn guide — dilemma 턴에도 메뉴 낭독 금지 언급 포함", () => {
  const g = buildCompanionTurnGuide({ level: "sprout", index: 2, questionNumber: 6, heroName: "루비", childName: "지은", theme: "magic", dream: "마법사 되기", isFirstQuestion: false, isLastQuestion: false });
  assert.ok(/메뉴 낭독|사회자 톤/.test(g), "dilemma 턴에서도 메뉴 낭독 금지 명시");
});

test("S2: turn guide — Strong은 dilemma 지시 없음", () => {
  const g = buildCompanionTurnGuide({ level: "strong", index: 2, questionNumber: 3, heroName: "루비", childName: "지은", theme: "adventure", dream: "보물 찾기", isFirstQuestion: false, isLastQuestion: false });
  assert.ok(!/갈림길|딜레마|둘 다 궁금/.test(g), "Strong Q3에 dilemma 지시 없음");
});
