import { test } from "node:test";
import assert from "node:assert/strict";
import { computePreviewImageProgress, computeCompletionCard } from "./previewImageProgress.ts";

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
  assert.equal(r.badgeText, "그림 완성 중 · 1/2");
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
  assert.equal(r.badgeText, "그림 완성 중 · 5/20");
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
  assert.equal(r.badgeText, "18/20");
});

test("payment transition: 2 done paid scope immediately 2/20", () => {
  const r = computePreviewImageProgress({
    pages: pagesWithImages(2),
    hasPaidDigital: true,
    freePreviewPages: FREE,
    totalPages: TOTAL,
    imageGenBatchStatus: "running",
  });
  assert.equal(r.badgeText, "그림 완성 중 · 2/20");
});

// ── computeCompletionCard ────────────────────────────────────────────────────

const cardBase = {
  hasPaidDigital: true,
  bookIsEmpty: false,
  imagesDone: 20,
  totalPages: TOTAL,
  batchPaidScope: true,
  batchExhausted: false,
};

test("completion card: 미결제는 언제나 숨김", () => {
  assert.equal(computeCompletionCard({ ...cardBase, hasPaidDigital: false }), null);
});

test("completion card: 결제했지만 빈 책은 숨김 (복구 카드 소관)", () => {
  assert.equal(computeCompletionCard({ ...cardBase, bookIsEmpty: true }), null);
});

test("completion card: 20/20이면 complete", () => {
  assert.deepEqual(computeCompletionCard(cardBase), { kind: "complete" });
});

test("🔴 회귀: 결제 직후 무료 배치의 done 상태를 물려받아도 카드가 뜨지 않는다", () => {
  // 무료 4장 배치가 끝난 직후(paidScope=false, exhausted=true) 결제가 확정된 창.
  // 구 게이트(status !== "running")는 여기서 "다 읽었어요"를 띄웠다.
  assert.equal(
    computeCompletionCard({
      ...cardBase,
      imagesDone: 4,
      batchPaidScope: false,
      batchExhausted: true,
    }),
    null,
  );
});

test("completion card: 유료 배치가 도는 중(미완)이면 숨김", () => {
  assert.equal(computeCompletionCard({ ...cardBase, imagesDone: 7, batchExhausted: false }), null);
});

test("completion card: 유료 배치가 재시도 없이 끝났고 일부만 성공 → partial", () => {
  assert.deepEqual(
    computeCompletionCard({ ...cardBase, imagesDone: 18, batchExhausted: true }),
    { kind: "partial", imagesDone: 18 },
  );
});

test("completion card: 전패(0장)면 partial도 아니다 — 복구 흐름에 맡긴다", () => {
  assert.equal(computeCompletionCard({ ...cardBase, imagesDone: 0, batchExhausted: true }), null);
});
