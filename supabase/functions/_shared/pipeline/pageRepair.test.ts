import { test } from "node:test";
import assert from "node:assert/strict";
import { selectRepairTargets, buildRepairInstructions, mergeByScore } from "./pageRepair.ts";

test("selectRepairTargets unions failing-score pages with extra flagged page numbers", () => {
  const report = {
    pages: [
      { pageNumber: 1, storyText: "a", qualityScore: 90, issues: [] },
      { pageNumber: 2, storyText: "b", qualityScore: 40, issues: ["Quote 없음"] },
      { pageNumber: 3, storyText: "c", qualityScore: 80, issues: [] },
    ],
  };
  const targets = selectRepairTargets(report, 60, [3], ["register: page 3 반말"]);
  assert.deepEqual(targets.map((t) => t.pageNumber).sort(), [2, 3]);
  const p3 = targets.find((t) => t.pageNumber === 3)!;
  assert.ok(p3.issues.some((i) => i.includes("register")));
});

test("selectRepairTargets returns [] when nothing fails or is flagged", () => {
  const report = { pages: [{ pageNumber: 1, storyText: "a", qualityScore: 90, issues: [] }] };
  assert.deepEqual(selectRepairTargets(report, 60, [], []), []);
});

test("buildRepairInstructions lists each page with its issues", () => {
  const text = buildRepairInstructions([
    { pageNumber: 2, storyText: "원본2", issues: ["Quote 없음", "시각 묘사만"] },
  ]);
  assert.ok(text.includes("2"));
  assert.ok(text.includes("Quote 없음"));
  assert.ok(text.includes("원본2"));
});

test("mergeByScore replaces only when the rewrite scores higher", () => {
  const originals = [
    { pageNumber: 2, storyText: "원본2", score: 40 },
    { pageNumber: 3, storyText: "원본3", score: 55 },
  ];
  const repaired = [
    { pageNumber: 2, storyText: "수정2", score: 80 }, // improved → replace
    { pageNumber: 3, storyText: "수정3", score: 50 }, // worse → keep original
  ];
  const { pages, replaced } = mergeByScore(originals, repaired);
  assert.deepEqual(replaced, [2]);
  assert.equal(pages.find((p) => p.pageNumber === 2)!.storyText, "수정2");
  assert.equal(pages.find((p) => p.pageNumber === 3)!.storyText, "원본3");
});

test("mergeByScore keeps original when a repaired page is missing", () => {
  const originals = [{ pageNumber: 2, storyText: "원본2", score: 40 }];
  const { pages, replaced } = mergeByScore(originals, []);
  assert.deepEqual(replaced, []);
  assert.equal(pages[0].storyText, "원본2");
});
