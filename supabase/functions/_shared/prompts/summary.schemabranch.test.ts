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
  assert.match(buildSummarySystemPrompt(ctx(true)), /storySpine|아이입력/);
});

test("v2 프롬프트: 구체 발명 지시 (씨앗(재료)·구체사건·복선·능동·필러금지)", () => {
  const p = buildSummarySystemPrompt(ctx(true));
  assert.match(p, /씨앗\(재료\)/);        // v2-고유 (base의 conflictSeed 씨앗과 구분)
  assert.match(p, /구체적 사건/);
  assert.match(p, /복선|열쇠/);
  assert.match(p, /능동/);
  assert.match(p, /generic|접착제/);
  assert.match(p, /테마별 드라마 엔진/);
});

test("v2 스키마: conflict/goal 설명이 '구체·능동' 요구", () => {
  const on = JSON.stringify(getSummaryToolDefinition("ko", true));
  assert.match(on, /구체적 사건/);
  assert.match(on, /능동/);
});

test("OFF byte-동일 유지 (v2-고유 문구가 OFF에 안 샘)", () => {
  assert.equal(
    JSON.stringify(getSummaryToolDefinition("ko")),
    JSON.stringify(getSummaryToolDefinition("ko", false)),
  );
  assert.doesNotMatch(buildSummarySystemPrompt(ctx(false)), /씨앗\(재료\)|테마별 드라마 엔진/);
});

// ── S6 레이어1: required 승격 (v2 전용) ──
// deno-lint-ignore-file no-explicit-any
test("v2 스키마: storySpine을 factPack.required로 승격 (모델이 spine 통째 생략 못 하게)", () => {
  const on = getSummaryToolDefinition("ko", true) as any;
  const req = on.function.parameters.properties.factPack.required as string[];
  assert.ok(req.includes("storySpine"), "storySpine이 factPack.required에 있어야");
});
test("v2 스키마: foreshadowing 하위필드 required (반쪽 {hint:'',payoffPage:0} 방지)", () => {
  const on = getSummaryToolDefinition("ko", true) as any;
  const fs = on.function.parameters.properties.outline20.items.properties.foreshadowing;
  assert.deepEqual(fs.required, ["hint", "payoffPage"]);
});
test("v2 스키마: causalLink를 outline item required로 (페이지 인과 강제)", () => {
  const on = getSummaryToolDefinition("ko", true) as any;
  const req = on.function.parameters.properties.outline20.items.required as string[];
  assert.ok(req.includes("causalLink"), "causalLink가 outline item required에");
});
test("OFF: storySpine/causalLink가 required에 안 샘 (byte-동일)", () => {
  const off = getSummaryToolDefinition("ko", false) as any;
  assert.ok(!(off.function.parameters.properties.factPack.required as string[]).includes("storySpine"));
  assert.ok(!(off.function.parameters.properties.outline20.items.required as string[]).includes("causalLink"));
});
