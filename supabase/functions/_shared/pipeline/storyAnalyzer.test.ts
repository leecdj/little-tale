import { test } from "node:test";
import assert from "node:assert/strict";
import { buildAnalysisUserMessage, resolveMustInclude } from "./storyAnalyzer.ts";

test("analysis 입력: 질문의 아이이름 호칭 strip(유령 인물 방지)", () => {
  const msg = buildAnalysisUserMessage(
    [{ question: "별이야, 어디로 갈까?", answer: "숲으로 갔어" }], "별이",
  );
  assert.ok(!msg.includes("별이"), "질문의 아이이름 제거");
  assert.match(msg, /숲으로 갔어/, "내용 보존");
  assert.match(msg, /어디로 갈까/, "질문 내용 보존");
});

test("analysis 입력: 자유입력 답변의 아이이름도 strip", () => {
  const msg = buildAnalysisUserMessage(
    [{ question: "무엇을 했을까?", answer: "별이가 문을 열었어" }], "별이",
  );
  assert.ok(!msg.includes("별이"), "답변의 아이이름도 제거");
});

test("analysis 입력: childName 없으면 현행 동일(byte)", () => {
  const msg = buildAnalysisUserMessage([{ question: "q", answer: "a" }], undefined);
  assert.match(msg, /Q1: q\nA1: a/, "현행 포맷 보존");
});

// ── resolveMustInclude: D10 계약 ─────────────────────────────────────────────

test("resolveMustInclude — override 있으면 override 반환 (LLM 추출 무시)", () => {
  const llm = ["A", "B", "C", "D", "E"];
  const override = ["배경숲", "보물", "강아지", "별빛", "지도"];
  const result = resolveMustInclude(llm, override);
  assert.deepStrictEqual(result, override, "override가 그대로 반환되어야 함");
});

test("resolveMustInclude — override 없으면(undefined) LLM 추출 byte-동일", () => {
  const llm = ["파란 꽃", "나비 친구", "무지개", "가족", "별빛"];
  const result = resolveMustInclude(llm, undefined);
  assert.deepStrictEqual(result, llm, "LLM 추출 그대로 반환");
});

test("resolveMustInclude — override 빈 배열이면 LLM 추출 반환 (비어있지 않아야 주입)", () => {
  const llm = ["파란 꽃", "나비", "무지개", "가족", "별"];
  const result = resolveMustInclude(llm, []);
  assert.deepStrictEqual(result, llm, "빈 override → LLM 추출 반환");
});

test("resolveMustInclude — override 6개 이상이면 5개로 truncate (5-item 계약)", () => {
  const llm = ["A", "B", "C", "D", "E"];
  const override = ["배경", "보물", "강아지", "별빛", "지도", "여섯번째"];
  const result = resolveMustInclude(llm, override);
  assert.strictEqual(result.length, 5, "5개로 truncate");
  assert.deepStrictEqual(result, override.slice(0, 5), "앞 5개만 유지");
});

test("resolveMustInclude — override 3개만 있어도 3개 반환 (패딩 X)", () => {
  const llm = ["A", "B", "C", "D", "E"];
  const override = ["배경", "보물", "강아지"];
  const result = resolveMustInclude(llm, override);
  assert.deepStrictEqual(result, ["배경", "보물", "강아지"], "override 그대로 반환(패딩 없음)");
});

test("resolveMustInclude — LLM 빈 배열 + override 없음: 빈 배열 반환 (byte-동일)", () => {
  const result = resolveMustInclude([], undefined);
  assert.deepStrictEqual(result, [], "빈 배열 통과");
});
