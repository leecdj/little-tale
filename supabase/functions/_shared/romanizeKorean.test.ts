import test from "node:test";
import assert from "node:assert/strict";
import { romanizeKorean, nameForBookLanguage } from "./romanizeKorean.ts";

test("로마자: 아이가 짓는 이름들", () => {
  assert.equal(romanizeKorean("별이"), "Byeoli");
  assert.equal(romanizeKorean("민준"), "Minjun");
  assert.equal(romanizeKorean("하늘"), "Haneul");
  assert.equal(romanizeKorean("토리"), "Tori");
  // 음운 변동(자음동화)은 **일부러 안 한다** — 「꽃님」은 소리로는 Kkonnim이지만 표기대로 Kkotnim으로
  // 둔다. 규칙을 늘릴수록 아이가 쓴 글자에서 멀어지고, 부모가 「왜 이렇게 적혔지」를 묻게 된다.
  assert.equal(romanizeKorean("꽃님"), "Kkotnim");
  assert.equal(romanizeKorean("방울"), "Bangul");
});

test("로마자: 한글이 아니면 손대지 않는다", () => {
  assert.equal(romanizeKorean("Luna"), "Luna");
  assert.equal(romanizeKorean("R2"), "R2");
  assert.equal(romanizeKorean(""), "");
});

test("한국어 책은 아이가 쓴 글자 그대로 — 다른 언어에서만 소리를 옮긴다", () => {
  assert.equal(nameForBookLanguage("별이", "ko"), "별이");
  assert.equal(nameForBookLanguage("별이", undefined), "별이");
  assert.equal(nameForBookLanguage("별이", "en"), "Byeoli");
});

/** 🔴 뜻으로 옮기면 아이가 만든 캐릭터가 바뀐다 — 음역이지 번역이 아니다. */
test("뜻 번역이 아니다", () => {
  assert.notEqual(romanizeKorean("별이"), "Star");
});
