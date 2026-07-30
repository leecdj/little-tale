/**
 * companionAnswers.test.ts — 재유도 입력 단일 소스의 정규화 계약.
 * ⚠️ "필터 유무 = 다른 책" 발산 고정 테스트는 paywallText.test.ts(서버 테스트)에 있다 —
 * 이 파일에서 서버 모듈(companionBook)을 import하면 프런트 tsconfig(es2020 lib)로
 * 컴파일돼 replaceAll 등에서 깨진다(import 방향은 서버 테스트 → src만 허용).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { bookAnswers } from "./companionAnswers.ts";

test("bookAnswers: 빈/공백 답 제거, 순서·필드 보존", () => {
  const pending = [
    { question: "q1", answer: "a1", optionId: "adventure.play.0" },
    { question: "q2", answer: "   " },
    { question: "q3", answer: "a3", source: "hint" as const },
    { question: "q4", answer: "" },
  ];
  const out = bookAnswers(pending);
  assert.deepEqual(out.map((a) => a.answer), ["a1", "a3"]);
  assert.equal(out[0].optionId, "adventure.play.0");
  assert.equal(out[1].source, "hint");
});

test("bookAnswers: 원본 배열 불변 + 전부 유효하면 동일 내용", () => {
  const pending = [
    { question: "q1", answer: "a1" },
    { question: "q2", answer: "a2" },
  ];
  const out = bookAnswers(pending);
  assert.deepEqual(out, pending);
  assert.notEqual(out, pending); // 새 배열(호출부가 state를 공유 참조로 오염시키지 않게)
});
