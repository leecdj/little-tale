import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitizeReturnTo, classifyLoginIntent } from "./loginReturnTo.ts";

const CHAT = "/story-studio/new";
const intent = (r: string | null) => classifyLoginIntent(r, CHAT);

test("classifyLoginIntent: 챗 진입 게이트 — 주인공만 만들고 막힌 사람", () => {
  assert.equal(intent(CHAT), "chat");
});

test("classifyLoginIntent: 결제 경로 두 진입점 — 가장 비싼 자리", () => {
  // 결제 시트 안 "로그인 후 결제하기"
  assert.equal(intent("/story-studio/preview"), "pay");
  // 세션 끊김 복귀 (PreviewStory.openPayModal — 책 id가 붙는다)
  assert.equal(intent("/preview/1e2d3c4b-0000-4000-8000-abcdefabcdef"), "pay");
  assert.equal(intent("/preview"), "pay");
});

test("🔴 classifyLoginIntent: /preview 접두사 오탐 방지 — 경계까지 본다", () => {
  // 이런 경로가 생겨도 결제로 오인하면 안 된다("만들던 책이 기다려요"는 거짓이 된다).
  assert.equal(intent("/previewXYZ"), "library");
  assert.equal(intent("/preview-settings"), "library");
});

test("classifyLoginIntent: 그 외·없음은 책 보러 온 사람", () => {
  assert.equal(intent("/my-library"), "library");
  assert.equal(intent("/"), "library");
  assert.equal(intent(null), "library");
  assert.equal(intent(""), "library");
});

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
