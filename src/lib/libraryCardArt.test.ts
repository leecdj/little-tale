import { test } from "node:test";
import assert from "node:assert/strict";
import { firstPageImageUrlOf, resolveLibraryCardArt, withSubjectParticle } from "./libraryCardArt.ts";

test("우선순위: 삽화 > 초상 > 글리프 — 이탈 시점을 그대로 따라간다", () => {
  const bible = { visualAnchor: { selectedImageUrl: "https://x/portrait.webp" } };
  assert.deepEqual(
    resolveLibraryCardArt({ firstPageImageUrl: "https://x/p1.webp", storyBible: bible }),
    { kind: "illustration", url: "https://x/p1.webp" },
  );
  assert.deepEqual(
    resolveLibraryCardArt({ storyBible: bible }),
    { kind: "portrait", url: "https://x/portrait.webp" },
  );
  assert.deepEqual(resolveLibraryCardArt({}), { kind: "glyph" });
});

test("firstPageImageUrlOf: 1페이지 우선, 없으면 삽화 있는 첫 장, 손상은 undefined", () => {
  assert.equal(
    firstPageImageUrlOf([
      { pageNumber: 2, imageUrl: "https://x/p2.webp" },
      { pageNumber: 1, imageUrl: "https://x/p1.webp" },
    ]),
    "https://x/p1.webp",
  );
  assert.equal(
    firstPageImageUrlOf([{ pageNumber: 1 }, { pageNumber: 3, imageUrl: "https://x/p3.webp" }]),
    "https://x/p3.webp",
  );
  assert.equal(firstPageImageUrlOf(null), undefined);
  assert.equal(firstPageImageUrlOf([{ pageNumber: 1, imageUrl: "   " }]), undefined);
});

test("빈 문자열·공백 초상은 글리프로 — <img src=\"\"> 깨진 아이콘 방지", () => {
  assert.deepEqual(
    resolveLibraryCardArt({ storyBible: { visualAnchor: { selectedImageUrl: "  " } } }),
    { kind: "glyph" },
  );
});

test("주격 조사 — 받침 유무·비한글·빈 문자열 (검수 지적: locale 로직은 테스트 동반)", () => {
  assert.equal(withSubjectParticle("별"), "별이");
  assert.equal(withSubjectParticle("반디"), "반디가");
  assert.equal(withSubjectParticle("토끼"), "토끼가");
  assert.equal(withSubjectParticle("Sam"), "Sam가");
  assert.equal(withSubjectParticle(""), "가");
});
