/**
 * claimToken.test.ts — 인수 티켓의 보안 계약.
 *
 * 이 토큰이 뚫리면 스토리 UUID를 아는 사람이 남의 진행분을 자기 계정으로 가져간다
 * (그리고 이전은 배타적이라 원 소유자는 **동시에 잃는다** — 익명이면 복구 0).
 * 그래서 위조·변조·만료·키 분리를 전부 잠근다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { issueClaimToken, verifyClaimToken, CLAIM_TOKEN_TTL_SEC } from "./claimToken.ts";

const SECRET = "service-role-key-example";
const NOW = 1_700_000_000;
const PAYLOAD = { storyId: "11111111-1111-4111-8111-111111111111", sourceUserId: "22222222-2222-4222-8222-222222222222" };

test("정상 발급 → 검증 통과, 페이로드 보존", async () => {
  const t = await issueClaimToken(PAYLOAD, SECRET, NOW);
  const v = await verifyClaimToken(t, SECRET, NOW + 10);
  assert.equal(v.ok, true);
  if (v.ok) {
    assert.equal(v.payload.storyId, PAYLOAD.storyId);
    assert.equal(v.payload.sourceUserId, PAYLOAD.sourceUserId);
    assert.equal(v.payload.exp, NOW + CLAIM_TOKEN_TTL_SEC);
  }
});

test("만료된 티켓은 거부한다 — 탈취 창을 시간으로 닫는다", async () => {
  const t = await issueClaimToken(PAYLOAD, SECRET, NOW);
  const v = await verifyClaimToken(t, SECRET, NOW + CLAIM_TOKEN_TTL_SEC + 1);
  assert.deepEqual(v, { ok: false, reason: "expired" });
});

test("경계: 만료 시각 정각은 거부(<=)", async () => {
  const t = await issueClaimToken(PAYLOAD, SECRET, NOW);
  const v = await verifyClaimToken(t, SECRET, NOW + CLAIM_TOKEN_TTL_SEC);
  assert.equal(v.ok, false);
});

test("페이로드를 고치면 서명이 깨진다 — storyId 바꿔치기 차단", async () => {
  const t = await issueClaimToken(PAYLOAD, SECRET, NOW);
  const [ver, body, sig] = t.split(".");
  const decoded = JSON.parse(
    Buffer.from(body.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"),
  );
  decoded.storyId = "33333333-3333-4333-8333-333333333333"; // 남의 책으로 교체 시도
  const forged = Buffer.from(JSON.stringify(decoded), "utf8")
    .toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const v = await verifyClaimToken(`${ver}.${forged}.${sig}`, SECRET, NOW + 10);
  assert.deepEqual(v, { ok: false, reason: "bad_signature" });
});

test("만료만 늘려도 서명이 깨진다", async () => {
  const t = await issueClaimToken(PAYLOAD, SECRET, NOW);
  const [ver, body, sig] = t.split(".");
  const decoded = JSON.parse(
    Buffer.from(body.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"),
  );
  decoded.exp = NOW + 999999;
  const forged = Buffer.from(JSON.stringify(decoded), "utf8")
    .toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const v = await verifyClaimToken(`${ver}.${forged}.${sig}`, SECRET, NOW + 10);
  assert.deepEqual(v, { ok: false, reason: "bad_signature" });
});

test("다른 시크릿으로 만든 티켓은 통하지 않는다", async () => {
  const t = await issueClaimToken(PAYLOAD, "attacker-secret", NOW);
  const v = await verifyClaimToken(t, SECRET, NOW + 10);
  assert.deepEqual(v, { ok: false, reason: "bad_signature" });
});

test("형식이 깨진 입력은 조용히 통과하지 않는다", async () => {
  for (const bad of ["", "abc", "v1.only-two", "v2.a.b", "v1..", "v1.!!!.???"]) {
    const v = await verifyClaimToken(bad, SECRET, NOW);
    assert.equal(v.ok, false, `${JSON.stringify(bad)}가 통과했다`);
  }
});

test("TTL이 짧게 유지된다 — 늘리는 변경은 리뷰에 걸려야 한다", () => {
  assert.ok(CLAIM_TOKEN_TTL_SEC <= 300, "인수 티켓 수명이 5분을 넘는다 — 탈취 창이 넓어진다");
});
