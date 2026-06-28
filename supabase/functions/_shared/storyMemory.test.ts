import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDeterministicStoryMemory, renderStoryMemoryForPrompt } from "./storyMemory.ts";

test("build: 기본 필드 + 의미필드 빈배열", () => {
  const m = buildDeterministicStoryMemory({
    protagonistName: "깡총이",
    protagonistType: "토끼",
    theme: "adventure",
    level: "sprout",
    phase: "B",
    questionNumber: 3,
    previousQuestions: [],
  });
  assert.equal(m.protagonistName, "깡총이");
  assert.equal(m.phase, "B");
  assert.equal(m.questionNumber, 3);
  assert.deepEqual(m.usedOpeners, []);
  assert.deepEqual(m.locations, []);
  assert.deepEqual(m.openCommitments, []);
});

test("build: previousQuestions에서 도입어 적분(중복 제거)", () => {
  const m = buildDeterministicStoryMemory({
    protagonistName: "깡총이",
    protagonistType: "토끼",
    theme: "adventure",
    level: "sprout",
    phase: "C",
    questionNumber: 5,
    previousQuestions: ["어떤 친구를 만났어?", "어디로 갔어?", "어떤 기분이었어?"],
  });
  // "어떤" 2회지만 도입어 종류는 중복 제거 → ["어떤", "어디"]
  assert.ok(m.usedOpeners.includes("어떤"));
  assert.ok(m.usedOpeners.includes("어디"));
  assert.equal(new Set(m.usedOpeners).size, m.usedOpeners.length); // 중복 없음
});

test("build: coveredIntents 호출자 입력 + 중복 제거", () => {
  const m = buildDeterministicStoryMemory({
    protagonistName: "별이",
    protagonistType: "아이",
    theme: "magic",
    level: "strong",
    phase: "D",
    questionNumber: 8,
    previousQuestions: [],
    coveredIntents: ["WORLD", "ACTION", "WORLD"],
  });
  assert.deepEqual(m.coveredIntents, ["WORLD", "ACTION"]);
});

test("render: 기억판 헤더 + 도입어/의도 표시", () => {
  const m = buildDeterministicStoryMemory({
    protagonistName: "깡총이",
    protagonistType: "토끼",
    theme: "adventure",
    level: "sprout",
    phase: "C",
    questionNumber: 5,
    previousQuestions: ["어디로 갔어?"],
    coveredIntents: ["WORLD"],
  });
  const out = renderStoryMemoryForPrompt(m);
  assert.match(out, /이야기 기억판/);
  assert.match(out, /깡총이/);
  assert.match(out, /이미 쓴 도입어/);
  assert.match(out, /어디/);
  assert.match(out, /이미 다룬 의도/);
});

test("render: 빈 기억판도 헤더만 안전 출력", () => {
  const m = buildDeterministicStoryMemory({
    protagonistName: "별이",
    protagonistType: "아이",
    theme: "friendship",
    level: "strong",
    phase: "A",
    questionNumber: 1,
    previousQuestions: [],
  });
  const out = renderStoryMemoryForPrompt(m);
  assert.match(out, /별이/);
  assert.doesNotMatch(out, /도입어/); // 빈 건 줄 안 나옴
});
