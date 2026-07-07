import { test } from "node:test";
import assert from "node:assert/strict";
import { computePreviewImageProgress } from "./previewImageProgress.ts";

const TOTAL = 20;
const FREE = 2;

function pagesWithImages(done: number, total = TOTAL) {
  return Array.from({ length: total }, (_, i) => ({
    number: i + 1,
    imageUrl: i < done ? `https://cdn.example/p${i + 1}.png` : undefined,
    imagePrompt: "scene",
  }));
}

test("free: imagesDone counts only 1..freePreviewPages", () => {
  const pages = pagesWithImages(5);
  const r = computePreviewImageProgress({
    pages,
    hasPaidDigital: false,
    freePreviewPages: FREE,
    totalPages: TOTAL,
  });
  assert.equal(r.imagesDone, 2);
  assert.equal(r.barPct, 10);
  assert.equal(r.badgeDenom, FREE);
});

test("free: 1/2 active with running batch", () => {
  const pages = [
    { number: 1, imageUrl: "https://a/1.png", imagePrompt: "s" },
    { number: 2, imagePrompt: "s", isGeneratingImage: true },
    ...pagesWithImages(0).slice(2),
  ];
  const r = computePreviewImageProgress({
    pages,
    hasPaidDigital: false,
    freePreviewPages: FREE,
    totalPages: TOTAL,
    imageGenBatchStatus: "running",
  });
  assert.equal(r.imagesDone, 1);
  assert.equal(r.barPct, 5);
  assert.equal(r.isActive, true);
  assert.equal(r.badgeText, "🎨 그림 완성 중 · 1/2");
});

test("free: 2/2 complete shows unlock CTA button not badge", () => {
  const r = computePreviewImageProgress({
    pages: pagesWithImages(2),
    hasPaidDigital: false,
    freePreviewPages: FREE,
    totalPages: TOTAL,
    imageGenBatchStatus: "done",
  });
  assert.equal(r.isActive, false);
  assert.equal(r.showBadge, false);
  assert.equal(r.badgeText, null);
  assert.equal(r.showUnlockCta, true);
});

test("paid: 5/20 bar and badge", () => {
  const r = computePreviewImageProgress({
    pages: pagesWithImages(5),
    hasPaidDigital: true,
    freePreviewPages: FREE,
    totalPages: TOTAL,
    imageGenBatchStatus: "running",
  });
  assert.equal(r.imagesDone, 5);
  assert.equal(r.barPct, 25);
  assert.equal(r.lockZonePct, 0);
  assert.equal(r.badgeText, "🎨 그림 완성 중 · 5/20");
});

test("paid: 20/20 hides badge", () => {
  const r = computePreviewImageProgress({
    pages: pagesWithImages(20),
    hasPaidDigital: true,
    freePreviewPages: FREE,
    totalPages: TOTAL,
    imageGenBatchStatus: "done",
  });
  assert.equal(r.barPct, 100);
  assert.equal(r.showBadge, false);
  assert.equal(r.badgeText, null);
});

test("paid: partial failure shows quiet count", () => {
  const r = computePreviewImageProgress({
    pages: pagesWithImages(18),
    hasPaidDigital: true,
    freePreviewPages: FREE,
    totalPages: TOTAL,
    imageGenBatchStatus: "done",
  });
  assert.equal(r.isActive, false);
  assert.equal(r.badgeText, "🎨 18/20");
});

test("payment transition: 2 done paid scope immediately 2/20", () => {
  const r = computePreviewImageProgress({
    pages: pagesWithImages(2),
    hasPaidDigital: true,
    freePreviewPages: FREE,
    totalPages: TOTAL,
    imageGenBatchStatus: "running",
  });
  assert.equal(r.badgeText, "🎨 그림 완성 중 · 2/20");
});
