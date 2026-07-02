import { test } from "node:test";
import assert from "node:assert/strict";
import { getSummaryToolDefinition, buildSummarySystemPrompt } from "./summary.ts";

test("tool schema OFF: v2 필드 없음 (byte-동일 방향)", () => {
  const off = JSON.stringify(getSummaryToolDefinition("ko"));
  assert.ok(!off.includes("storySpine"), "storySpine 없어야");
  assert.ok(!off.includes("pageRole"), "pageRole 없어야");
  // 인자 생략 == v2:false 동일
  assert.equal(off, JSON.stringify(getSummaryToolDefinition("ko", false)));
});
test("tool schema ON: v2 필드 주입", () => {
  const on = JSON.stringify(getSummaryToolDefinition("ko", true));
  for (const f of ["storySpine", "childElements", "protagonistPersonality", "pageRole", "causalLink", "thematicElement", "foreshadowing"]) {
    assert.ok(on.includes(f), `${f} 있어야`);
  }
  // 기존 필드도 여전히 존재
  assert.ok(on.includes("mustInclude") && on.includes("outline20"));
});

const ctx = (v2: boolean) => ({
  character: { name: "별이" } as never,
  level: "sprout" as const,
  theme: "family" as const,
  language: "ko" as const,
  allAnswers: [{ question: "q", answer: "a" }],
  storyGenV2: v2,
});
test("프롬프트 OFF: v2 슬롯 지시 없음 / ON: 있음", () => {
  assert.doesNotMatch(buildSummarySystemPrompt(ctx(false)), /STORY_GEN_V2 — 아이입력/);
  assert.match(buildSummarySystemPrompt(ctx(true)), /storySpine|아이입력=뼈대/);
});
