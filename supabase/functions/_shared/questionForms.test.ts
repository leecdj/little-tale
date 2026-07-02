import { test } from "node:test";
import assert from "node:assert/strict";
import {
  classifyQuestionForm,
  formToBinaryHintType,
  QUESTION_FORMS,
  pickNextQuestionForm,
  formFallback,
  formHintTemplate,
  formLabel,
} from "./questionForms.ts";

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

test("pickNextQuestionForm: 직전 2턴 형식은 회피", () => {
  const f = pickNextQuestionForm("C", "strong", ["thing", "event"]);
  assert.ok(!["thing", "event"].includes(f), f);
});
test("pickNextQuestionForm: phase A/B는 감각·장소·인물·사물 계열", () => {
  const f = pickNextQuestionForm("A", "sprout", []);
  assert.ok(["sense", "place", "person", "thing"].includes(f), f);
});
test("pickNextQuestionForm: sprout엔 strong전용(reason/imagine) 안 나옴", () => {
  for (const ph of ["A", "B", "C", "D", "E", "F"]) {
    for (let i = 0; i < 5; i++) {
      const f = pickNextQuestionForm(ph, "sprout", []);
      assert.ok(!["reason", "imagine"].includes(f), `${ph}:${f}`);
    }
  }
});
test("formFallback: 레벨별 2개, strong 전용은 strong 폴백", () => {
  const [a, b] = formFallback("thing", "sprout");
  assert.ok(a && b);
  const [c, d] = formFallback("imagine", "strong");
  assert.ok(c && d);
});
test("formHintTemplate / formLabel 반환", () => {
  assert.ok(formHintTemplate("event").length > 0);
  assert.equal(formLabel("choice"), "선택·갈림");
});
