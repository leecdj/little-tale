import { test } from "node:test";
import assert from "node:assert/strict";
import { pickAllowedImageUrl } from "./referenceImageForGemini.ts";

const SB = "https://your-project-ref.supabase.co";

test("[P1-9] 자사 Storage 호스트만 통과한다", () => {
  const ok = `${SB}/storage/v1/object/public/story-images/u/s/page-1-abc.webp`;
  assert.equal(pickAllowedImageUrl(ok, SB), ok);
});

test("[P1-9] 외부 호스트 거부 — SSRF의 본체", () => {
  for (const bad of [
    "https://evil.com/x.png",
    "https://169.254.169.254/latest/meta-data/",   // 클라우드 메타데이터
    "https://127.0.0.1/admin",
    "https://your-project-ref.supabase.co.evil.com/x.png", // 접미사 위장
    "https://evil.com/?u=your-project-ref.supabase.co",    // 쿼리 위장
  ]) {
    assert.equal(pickAllowedImageUrl(bad, SB), null, `통과하면 안 된다: ${bad}`);
  }
});

test("[P1-9] http는 거부 — 자사 Storage는 https다", () => {
  assert.equal(pickAllowedImageUrl(`http://your-project-ref.supabase.co/x.png`, SB), null);
});

test("[P1-9] SUPABASE_URL이 없거나 깨졌으면 fail-closed", () => {
  const anyUrl = `${SB}/x.png`;
  for (const env of [undefined, null, "", "not-a-url"]) {
    assert.equal(pickAllowedImageUrl(anyUrl, env), null, `env=${String(env)}이면 전부 거부해야 한다`);
  }
});

test("[P1-9] 비문자열·깨진 URL은 거부", () => {
  for (const v of [undefined, null, 1, {}, [], "javascript:alert(1)", "not a url", " "]) {
    assert.equal(pickAllowedImageUrl(v, SB), null);
  }
});
