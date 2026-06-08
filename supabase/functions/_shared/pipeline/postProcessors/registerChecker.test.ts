import { test } from "node:test";
import assert from "node:assert/strict";
import { detectRegister, findRegisterDeviations } from "./registerChecker.ts";

test("detectRegister classifies 존댓말 endings", () => {
  assert.equal(detectRegister("포포는 빛을 보았어요. 정말 예뻤지요."), "haeyo");
});
test("detectRegister classifies 반말 endings", () => {
  assert.equal(detectRegister("포포는 빛을 보았어. 정말 예뻤지."), "banmal");
});
test("detectRegister returns null when no clear ending", () => {
  assert.equal(detectRegister("반짝반짝 빛."), null);
});

test("findRegisterDeviations flags the minority-register pages", () => {
  const pages = [
    { pageNumber: 1, storyText: "포포는 걸었어요." },
    { pageNumber: 2, storyText: "포포는 웃었어요." },
    { pageNumber: 3, storyText: "포포는 달렸어." }, // 반말 deviation
  ];
  const dev = findRegisterDeviations(pages);
  assert.deepEqual(dev.map((d) => d.pageNumber), [3]);
  assert.equal(dev[0].dominant, "haeyo");
});

test("findRegisterDeviations returns [] when all pages agree", () => {
  const pages = [
    { pageNumber: 1, storyText: "포포는 걸었어요." },
    { pageNumber: 2, storyText: "포포는 웃었어요." },
  ];
  assert.deepEqual(findRegisterDeviations(pages), []);
});
