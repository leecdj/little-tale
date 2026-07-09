import { test } from "node:test";
import assert from "node:assert/strict";
import { withCacheBust } from "./cacheBust.ts";

test("쿼리 없는 URL엔 ?v= 를 붙인다", () => {
  assert.equal(
    withCacheBust("https://x.supabase.co/story-images/u/s/preview-cover.webp", 123),
    "https://x.supabase.co/story-images/u/s/preview-cover.webp?v=123",
  );
});

test("이미 쿼리가 있으면 &v= 로 이어붙인다", () => {
  assert.equal(withCacheBust("https://x/a.webp?foo=1", 456), "https://x/a.webp?foo=1&v=456");
});

test("같은(재사용) 경로도 업로드 버전이 다르면 URL이 달라진다 — stale 캐시 서빙 방지", () => {
  const reusedPath = "https://x/u/reused-story-id/preview-cover.webp";
  assert.notEqual(withCacheBust(reusedPath, 1000), withCacheBust(reusedPath, 2000));
});

test("빈 문자열/비문자열은 그대로 통과(폴백 dataURL 경로 안전)", () => {
  assert.equal(withCacheBust(""), "");
  assert.equal(withCacheBust(undefined as unknown as string), undefined as unknown as string);
});
