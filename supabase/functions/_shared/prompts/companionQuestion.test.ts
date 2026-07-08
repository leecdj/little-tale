import { test } from "node:test";
import assert from "node:assert/strict";
import { themeAnchor, renderCompanionRecent } from "./companionQuestion.ts";

// ── renderCompanionRecent (Phase 1a: 상태-기억상실 방지) ──────────────────────
test("renderCompanionRecent: 캐릭터 자기 직전 say(question)까지 포함 — 아이 답만이 아님", () => {
  const prev = [
    { question: "안녕! 나는 루비야! 뭐 하고 놀까?", answer: "나무 사이로 가보자" },
    { question: "드디어 인형을 구출했어! 어떻게 축하할까?", answer: "다 같이 춤추자" },
  ];
  const out = renderCompanionRecent(prev, "sprout");
  assert.match(out, /나:/); // 캐릭터 자기 say 렌더
  assert.match(out, /구출했어/); // 직전 say 내용 포함(되감김 방지 근거)
  assert.match(out, /다 같이 춤추자/); // 아이 선택도 포함
  assert.match(out, /이미 이룬 건 다시 하지 마/); // 재추적 금지 지시
});
test("renderCompanionRecent: 빈 입력 안전 + say 40자 클립", () => {
  assert.equal(renderCompanionRecent([], "sprout"), "");
  const longSay = "가".repeat(80);
  const out = renderCompanionRecent([{ question: longSay, answer: "응" }], "sprout");
  assert.ok(out.includes("…")); // 40자 초과 클립
});

// ── themeAnchor (보존) ────────────────────────────────────────────────────────

test("themeAnchor: 6테마 각각 다른 문자열 + 폴백", () => {
  assert.ok(themeAnchor("magic").includes("마법"));
  assert.ok(themeAnchor("friendship").includes("우정") || themeAnchor("friendship").includes("함께"));
  assert.notEqual(themeAnchor("magic"), themeAnchor("adventure"));
  assert.ok(themeAnchor("nature").includes("자연") || themeAnchor("nature").includes("숲"));
  assert.ok(themeAnchor("family").includes("가족"));
  assert.ok(themeAnchor("growth").includes("배움") || themeAnchor("growth").includes("성장"));
  assert.equal(themeAnchor("존재안함"), themeAnchor("adventure")); // 안전 폴백
});
