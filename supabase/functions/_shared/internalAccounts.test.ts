/**
 * internalAccounts.test.ts — 운영자 본인 계정 제외(2026-10-09 편집장)의 자[尺].
 * 퍼널 카운터는 합계만 쌓아 나중에 못 뺀다 — 쌓는 순간의 판정이 틀리면 대시보드가 영영 섞인다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { emailFromAuthHeader, isInternalRequest, INTERNAL_EMAILS } from "./internalAccounts.ts";

const b64url = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const jwt = (payload: unknown) => `${b64url({ alg: "HS256" })}.${b64url(payload)}.sig`;
const req = (auth?: string) => new Request("https://x.test/fn", { headers: auth ? { Authorization: auth } : {} });

test("운영자 계정은 [비공개 메일] 하나다(편집장 지정)", () => {
  assert.deepEqual([...INTERNAL_EMAILS], ["[비공개 메일]"]);
});

test("JWT의 email을 읽는다 — 대소문자 무시", () => {
  assert.equal(emailFromAuthHeader(`Bearer ${jwt({ email: "[비공개 메일]" })}`), "[비공개 메일]");
});

test("운영자 요청만 internal — 다른 사용자·익명·헤더 없음·깨진 토큰은 센다", () => {
  assert.equal(isInternalRequest(req(`Bearer ${jwt({ email: "[비공개 메일]", sub: "u1" })}`)), true);
  assert.equal(isInternalRequest(req(`Bearer ${jwt({ email: "parent@example.com" })}`)), false);
  assert.equal(isInternalRequest(req(`Bearer ${jwt({ role: "anon" })}`)), false, "익명 세션(email 없음)은 센다");
  assert.equal(isInternalRequest(req()), false);
  assert.equal(isInternalRequest(req("Bearer not-a-jwt")), false);
  assert.equal(isInternalRequest(undefined), false, "req를 안 넘긴 호출부는 종전처럼 센다");
});
