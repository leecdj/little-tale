import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildCommitmentEntities,
  checkCommitments,
  combinePagesForGate,
  isContiguousFullBook,
  clampPagesToRange,
} from "./commitmentRegistry.ts";

const factPack = {
  keyLocations: ["마법의 숲", "호숫가"],
  keyCharacters: [{ name: "토토", role: "friend", trait: "용감함" }],
  conflictSeed: "잃어버린 별",
  mustInclude: ["반짝이는 돌", "빨간 망토"],
};

test("buildCommitmentEntities unions mustInclude + character names + locations", () => {
  const e = buildCommitmentEntities(factPack);
  assert.ok(e.includes("반짝이는 돌"));
  assert.ok(e.includes("토토"));
  assert.ok(e.includes("마법의 숲"));
});

test("buildCommitmentEntities handles undefined factPack", () => {
  assert.deepEqual(buildCommitmentEntities(undefined), []);
});

test("checkCommitments reports an entity missing from all pages", () => {
  const pages = [
    { pageNumber: 1, storyText: "토토는 마법의 숲을 걸었어요." },
    { pageNumber: 2, storyText: "호숫가에서 빨간 망토를 보았지요." },
  ];
  // "반짝이는 돌" appears nowhere → missing
  const r = checkCommitments(pages, factPack);
  assert.ok(r.missingEntities.includes("반짝이는 돌"));
  assert.ok(!r.missingEntities.includes("토토"));
});

test("checkCommitments: conflict resolved when seed appears in the last third", () => {
  const pages = Array.from({ length: 6 }, (_, i) => ({
    pageNumber: i + 1,
    storyText: i >= 4 ? "마침내 잃어버린 별을 되찾았어요." : "평화로운 하루였어요.",
  }));
  const r = checkCommitments(pages, factPack);
  assert.equal(r.conflictResolved, true);
});

test("checkCommitments: conflict NOT resolved when seed never appears late", () => {
  const pages = Array.from({ length: 6 }, (_, i) => ({
    pageNumber: i + 1,
    storyText: i === 0 ? "잃어버린 별 이야기." : "그냥 산책했어요.",
  }));
  const r = checkCommitments(pages, factPack);
  assert.equal(r.conflictResolved, false);
  assert.equal(r.conflictSeed, "잃어버린 별");
});

test("checkCommitments: empty/undefined factPack enforces nothing", () => {
  const pages = [{ pageNumber: 1, storyText: "무엇이든." }];
  const r = checkCommitments(pages, undefined);
  assert.deepEqual(r.missingEntities, []);
  assert.equal(r.conflictResolved, true);
});

// ── 미리보기 async 2+18 split: 합본 20장 게이트 (design-reviewer ② 대응) ──
// commitment의 slice(len*2/3)="마지막 1/3"이 올바르려면 게이트 pages가 pageNumber 1..N 오름차순
// 전체 책이어야 한다. 18장 배치에 priorPages(첫2장)를 합쳐 정확히 20장을 만들고, 그 전제가
// 깨지면(priorPages 유실 등) commitment를 skip(fail-safe)하도록 가드한다.
test("combinePagesForGate merges priorPages + batch into pageNumber-ascending order", () => {
  const batch = [3, 4, 5].map((n) => ({ pageNumber: n, storyText: `본문 ${n}` }));
  const prior = [{ pageNumber: 1, storyText: "앞 1" }, { pageNumber: 2, storyText: "앞 2" }];
  const combined = combinePagesForGate(batch, prior);
  assert.deepEqual(combined.map((p) => p.pageNumber), [1, 2, 3, 4, 5]);
  assert.equal(combined[0].storyText, "앞 1");
  assert.equal(combined[2].storyText, "본문 3");
});

test("combinePagesForGate: batch wins on pageNumber overlap (immutable-safe merge)", () => {
  const batch = [{ pageNumber: 2, storyText: "배치 2" }];
  const prior = [{ pageNumber: 2, storyText: "앞 2" }];
  const combined = combinePagesForGate(batch, prior);
  assert.equal(combined.length, 1);
  assert.equal(combined[0].storyText, "배치 2");
});

test("combinePagesForGate handles missing priorPages (returns batch only)", () => {
  const batch = [{ pageNumber: 3, storyText: "x" }];
  const combined = combinePagesForGate(batch, undefined);
  assert.deepEqual(combined.map((p) => p.pageNumber), [3]);
});

test("isContiguousFullBook true only for exactly 1..N ascending", () => {
  const full20 = Array.from({ length: 20 }, (_, i) => ({ pageNumber: i + 1 }));
  assert.equal(isContiguousFullBook(full20, 20), true);
});

test("isContiguousFullBook false when priorPages lost (only 18 pages → wrong last-third index)", () => {
  const only18 = Array.from({ length: 18 }, (_, i) => ({ pageNumber: i + 3 })); // 3..20
  assert.equal(isContiguousFullBook(only18, 20), false);
});

test("isContiguousFullBook false when a page number is missing/duplicated", () => {
  const gap = Array.from({ length: 20 }, (_, i) => ({ pageNumber: i === 5 ? 99 : i + 1 }));
  assert.equal(isContiguousFullBook(gap, 20), false);
});

test("clampPagesToRange keeps only in-range pages (defense: LLM may return out-of-range)", () => {
  const pages = [1, 2, 3, 4].map((n) => ({ pageNumber: n, storyText: `p${n}` }));
  const clamped = clampPagesToRange(pages, { start: 3, end: 20 });
  assert.deepEqual(clamped.map((p) => p.pageNumber), [3, 4]);
});

test("clampPagesToRange is a no-op without a range (full-book unchanged)", () => {
  const pages = [{ pageNumber: 1, storyText: "x" }, { pageNumber: 2, storyText: "y" }];
  assert.equal(clampPagesToRange(pages, undefined).length, 2);
});
