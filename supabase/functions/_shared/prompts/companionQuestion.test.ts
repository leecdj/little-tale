import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCompanionSystemBase, buildCompanionTurnGuide, isCompanionJackpotTurn, themeAnchor, themeBackgrounds } from "./companionQuestion.ts";

test("system base: 1인칭 강제 + 3인칭 금지 명시", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.match(s, /1인칭/, "1인칭 규칙");
  assert.match(s, /3인칭|주인공은|주인공이 ~했어/, "3인칭 서술 금지 명시");
});

test("system base: 아이를 이름으로 부름 + 갈림길로 고르게", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.match(s, /이름.*불러|호명/, "아이 이름 호명");
  assert.match(s, /갈림길|두 갈래|고른|리드/, "갈림길로 고르게");
});

test("system base: 발견형 질문 금지 + 메타 금지", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.match(s, /무엇이 있을까|무슨 .*일까|발견형/, "발견형 금지 언급");
  assert.match(s, /이제 마지막 질문|메타|시스템 언어/, "메타 금지");
});

test("system base: Sprout=3문장 형식", () => {
  assert.match(buildCompanionSystemBase("sprout"), /3문장/, "Sprout 3문장");
});

test("system base: Strong=3~4문장 형식", () => {
  assert.match(buildCompanionSystemBase("strong"), /3~4문장/, "Strong 형식");
});

test("system base: per-request 이름 없음(캐시 안정) — '별이'·'지은' 하드코딩 금지", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(!s.includes("별이") && !s.includes("지은"), "구체 이름은 user content에");
});

test("turn guide: 이름 주입 + 1인칭 지시", () => {
  const g = buildCompanionTurnGuide({ level: "sprout", phase: "C", index: 0, heroName: "별이", childName: "지은", isFirstQuestion: false, isLastQuestion: false, isJackpot: false });
  assert.match(g, /별이/, "주인공 이름");
  assert.match(g, /지은/, "아이 이름");
});

test("turn guide: Q1(첫인사)는 인사·소개, 옛날이야기 서술 금지", () => {
  const g = buildCompanionTurnGuide({ level: "sprout", phase: "A", index: 0, heroName: "별이", childName: "지은", isFirstQuestion: true, isLastQuestion: false, isJackpot: false });
  assert.match(g, /안녕|인사|소개/, "첫인사");
  assert.match(g, /어느 날|옛날이야기/, "옛날이야기 서술 금지 명시");
});

test("turn guide: 각도(D0=roleReversal) 지침 주입", () => {
  const g = buildCompanionTurnGuide({ level: "sprout", phase: "D", index: 0, heroName: "별이", childName: "지은", isFirstQuestion: false, isLastQuestion: false, isJackpot: false });
  assert.match(g, /역할역전|의지|앞장|무서/, "roleReversal 각도");
});

test("turn guide: 잭팟 턴 = 상상 초대", () => {
  const g = buildCompanionTurnGuide({ level: "sprout", phase: "C", index: 0, heroName: "별이", childName: "지은", isFirstQuestion: false, isLastQuestion: false, isJackpot: true });
  assert.match(g, /상상|마음껏|자유롭게|뭐든/, "상상 초대");
});

test("잭팟 턴: Sprout Q3·Q5·Q8·Q10", () => {
  for (const q of [3, 5, 8, 10]) assert.ok(isCompanionJackpotTurn("sprout", q), `Q${q} 잭팟`);
  for (const q of [1, 2, 4, 6, 7, 9]) assert.ok(!isCompanionJackpotTurn("sprout", q), `Q${q} 비잭팟`);
  for (const q of [1, 3, 5, 8, 10, 15]) assert.ok(!isCompanionJackpotTurn("strong", q), `Strong Q${q} always false`);
});

test("themeAnchor: 6테마 각각 다른 문자열 + 폴백", () => {
  assert.ok(themeAnchor("magic").includes("마법"));
  assert.ok(themeAnchor("friendship").includes("우정") || themeAnchor("friendship").includes("함께"));
  assert.notEqual(themeAnchor("magic"), themeAnchor("adventure"));
  assert.ok(themeAnchor("nature").includes("자연") || themeAnchor("nature").includes("숲"));
  assert.ok(themeAnchor("family").includes("가족"));
  assert.ok(themeAnchor("growth").includes("배움") || themeAnchor("growth").includes("성장"));
  assert.equal(themeAnchor("존재안함"), themeAnchor("adventure")); // 안전 폴백
});

test("system base: 70/30 — 빈 위임 금지 + 구체 갈림길", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(/70|먼저.*행동|리드|갈림길|두 갈래/.test(s), "70/30 지시");
  assert.ok(/빈 위임|뭐 할까.*금지|고르다|고른/.test(s));
});

test("system base: 설렘형 긴장 (공포 0)", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(/조마조마|두근|될까 말까|설렘/.test(s));
  assert.ok(/공포.*0|공포.*금지/.test(s), "공포 0 명시(금지어로 등장)");
});

test("system base: 인과 논리 (비약 금지)", () => {
  assert.ok(/논리|이어지는|비약/.test(buildCompanionSystemBase("sprout")));
});

test("system base 길이 예산 < 1600", () => {
  assert.ok(buildCompanionSystemBase("sprout").length < 1600, buildCompanionSystemBase("sprout").length + "자");
  assert.ok(buildCompanionSystemBase("strong").length < 1600);
});

test("turn guide: 상태·테마 주입 + tail 70/30 재강조", () => {
  const g = buildCompanionTurnGuide({ level: "sprout", phase: "C", index: 0, heroName: "별이", childName: "지은", theme: "magic", stateLine: "[지금까지] 무지개 작전", isFirstQuestion: false, isLastQuestion: false, isJackpot: false });
  assert.ok(g.includes("무지개 작전"), "상태 주입");
  assert.ok(g.includes("마법"), "테마 앵커 주입");
  assert.ok(/두 갈래|갈림길|고르게/.test(g.slice(-120)), "tail(마지막)에 70/30 재강조");
});

test("turn guide 길이 예산 < 700", () => {
  const g = buildCompanionTurnGuide({ level: "sprout", phase: "D", index: 0, heroName: "별이", childName: "지은", theme: "adventure", stateLine: "", isFirstQuestion: false, isLastQuestion: false, isJackpot: false });
  assert.ok(g.length < 700, g.length + "자");
});

test("themeBackgrounds: 6테마 각 6개 + 폴백", () => {
  for (const t of ["adventure", "magic", "family", "friendship", "growth", "nature"]) {
    assert.equal(themeBackgrounds(t).length, 6, `${t} has 6 backgrounds`);
  }
  assert.deepEqual(themeBackgrounds("존재안함"), themeBackgrounds("adventure"), "unknown theme falls back to adventure");
  assert.ok(themeBackgrounds("family").some((b) => b.includes("거실") || b.includes("부엌")), "family includes 거실/부엌");
  assert.notDeepEqual(themeBackgrounds("family"), themeBackgrounds("adventure"), "family !== adventure");
});
