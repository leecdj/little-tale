import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyQuestionForm, formToBinaryHintType, QUESTION_FORMS } from "./questionForms.ts";

test("사건형 분류", () => assert.equal(classifyQuestionForm("무슨 일이 벌어졌을까?"), "event"));
test("장소형 분류", () => assert.equal(classifyQuestionForm("그곳은 어디였을까?"), "place"));
test("발견형 분류", () => assert.equal(classifyQuestionForm("무엇을 발견했을까?"), "thing"));
test("말형 분류", () => assert.equal(classifyQuestionForm("뭐라고 말했을까?"), "speech"));
test("감각형 분류", () => assert.equal(classifyQuestionForm("어떤 소리가 들렸을까?"), "sense"));
test("선택형(어디로 갈까)은 choice(=direction)", () => {
  assert.equal(classifyQuestionForm("어디로 갈까?"), "choice");
  assert.equal(formToBinaryHintType("choice"), "direction");
});
test("발견형은 binary answer", () => assert.equal(formToBinaryHintType("thing"), "answer"));
test("미매칭은 event 폴백", () => assert.equal(classifyQuestionForm("음..."), "event"));
test("모든 form에 hintTemplate·fallback 존재", () => {
  for (const f of QUESTION_FORMS) {
    assert.ok(f.hintTemplate, f.id);
    assert.ok(f.fallback && Object.keys(f.fallback).length > 0, f.id);
  }
});
