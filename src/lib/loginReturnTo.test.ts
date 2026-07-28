import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitizeReturnTo } from "./loginReturnTo.ts";

test("내부 절대경로는 통과", () => {
  assert.equal(sanitizeReturnTo("/story-studio/preview"), "/story-studio/preview");
  assert.equal(sanitizeReturnTo("/my-library"), "/my-library");
  assert.equal(sanitizeReturnTo(" /story-studio/preview "), "/story-studio/preview");
});

test("빈값·null·undefined는 기각", () => {
  assert.equal(sanitizeReturnTo(null), null);
  assert.equal(sanitizeReturnTo(undefined), null);
  assert.equal(sanitizeReturnTo(""), null);
  assert.equal(sanitizeReturnTo("   "), null);
});

test("외부 URL·프로토콜 상대·백슬래시는 기각 (오픈 리다이렉트 차단)", () => {
  assert.equal(sanitizeReturnTo("https://evil.com"), null);
  assert.equal(sanitizeReturnTo("http://evil.com/x"), null);
  assert.equal(sanitizeReturnTo("//evil.com"), null);
  assert.equal(sanitizeReturnTo("/\\evil.com"), null);
  assert.equal(sanitizeReturnTo("javascript:alert(1)"), null);
  assert.equal(sanitizeReturnTo("story-studio"), null);
});

test("제어문자(탭·개행) 포함은 기각 — 브라우저 정규화로 //가 재구성되는 우회 차단", () => {
  assert.equal(sanitizeReturnTo("/\t/evil.com"), null);
  assert.equal(sanitizeReturnTo("/\n/evil.com"), null);
  assert.equal(sanitizeReturnTo("/a\rb"), null);
});
