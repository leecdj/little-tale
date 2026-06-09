import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCommitmentEntities, checkCommitments } from "./commitmentRegistry.ts";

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
