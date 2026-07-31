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

// ── vanity 서브도메인 전환: 두 호스트 허용 (2026-07-31) ────────────────────────
// 🔴 프런트가 만드는 Storage URL 호스트(VITE_SUPABASE_URL 기준)와 Edge에 주입되는
// SUPABASE_URL이 전환 기간에 서로 다르다. 어긋나면 참조 초상이 전부 거부되고
// **캐릭터 일관성이 조용히 죽는다**(절대룰 #8) — 이미지는 계속 나오므로 에러도 안 난다.
const ALT = "https://littletale.supabase.co";

test("전환 기간: 옛 호스트와 새 호스트를 **둘 다** 통과시킨다", () => {
  assert.equal(pickAllowedImageUrl(`${SB}/x.png`, SB, ALT), `${SB}/x.png`);
  assert.equal(pickAllowedImageUrl(`${ALT}/x.png`, SB, ALT), `${ALT}/x.png`);
  // 방향이 바뀌어도(주입값이 새 호스트인 경우) 같아야 한다
  assert.equal(pickAllowedImageUrl(`${SB}/x.png`, ALT, SB), `${SB}/x.png`);
});

test("alt를 줘도 제3의 호스트는 여전히 거부 — SSRF 방어가 느슨해지지 않는다", () => {
  for (const bad of [
    "https://evil.com/x.png",
    "https://littletale.supabase.co.evil.com/x.png", // 접미사 위장
    "https://evil.com/?u=littletale.supabase.co",     // 쿼리 위장
    `http://littletale.supabase.co/x.png`,            // http 다운그레이드
  ]) {
    assert.equal(pickAllowedImageUrl(bad, SB, ALT), null, bad);
  }
});

test("alt 미설정이면 종전과 동일 — 허용 호스트 1개", () => {
  assert.equal(pickAllowedImageUrl(`${SB}/x.png`, SB), `${SB}/x.png`);
  assert.equal(pickAllowedImageUrl(`${ALT}/x.png`, SB), null);
  assert.equal(pickAllowedImageUrl(`${ALT}/x.png`, SB, undefined), null);
});

test("🔒 둘 다 파싱 불가면 fail-closed", () => {
  assert.equal(pickAllowedImageUrl(`${SB}/x.png`, "", ""), null);
  assert.equal(pickAllowedImageUrl(`${SB}/x.png`, undefined, "not-a-url"), null);
});
