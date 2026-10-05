import { test } from "node:test";
import assert from "node:assert/strict";
import { fillHero, lineToText } from "./fillHero.ts";

test("받침에 따라 조사가 갈린다 — 토리/하늘", () => {
  assert.equal(fillHero("{주인공:이가} 웃었어.", "토리"), "토리가 웃었어.");
  assert.equal(fillHero("{주인공:이가} 웃었어.", "하늘"), "하늘이 웃었어.");
  assert.equal(fillHero("{주인공:이는} 별을 {주인공:을를} 봤어.", "토리"), "토리는 별을 토리를 봤어.");
  assert.equal(fillHero("{주인공:이도} 그래.", "하늘"), "하늘이도 그래.");
  assert.equal(fillHero("{주인공} 가슴", "토리"), "토리 가슴");
});
test("이름이 비면 토큰과 조사를 함께 지운다(«가 웃었어» 금지)", () => {
  assert.equal(fillHero("{주인공:이가} 웃었어.", ""), "웃었어.");
});
test("lineToText는 {q}를 “ ”로 감싼다", () => {
  assert.equal(lineToText(["그래서 ", { q: "“내 손, 마법 손!”" }, " 하고 외쳤어."], "토리"), "그래서 “내 손, 마법 손!” 하고 외쳤어.");
});
