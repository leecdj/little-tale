/**
 * internalAccounts.test.ts — 운영자 본인 계정 제외(2026-10-09 편집장)의 자[尺].
 * 퍼널 카운터는 합계만 쌓아 나중에 못 뺀다 — 쌓는 순간의 판정이 틀리면 대시보드가 영영 섞인다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { emailFromAuthHeader, isInternalRequest, isNonProductionOrigin, INTERNAL_EMAILS } from "./internalAccounts.ts";

const b64url = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const jwt = (payload: unknown) => `${b64url({ alg: "HS256" })}.${b64url(payload)}.sig`;
const req = (auth?: string) => new Request("https://x.test/fn", { headers: auth ? { Authorization: auth } : {} });

test("운영자 계정은 편집장이 지정한 셋이다 — 본인 · 폰 카카오 테스트(2026-10-10) · QA", () => {
  assert.deepEqual([...INTERNAL_EMAILS], ["[비공개 메일]", "person6@example.com", "claude-qa-quickpay@littletale.co.kr"]);
});

test("JWT의 email을 읽는다 — 대소문자 무시", () => {
  assert.equal(emailFromAuthHeader(`Bearer ${jwt({ email: "Person6@Example.com" })}`), "person6@example.com");
});

test("운영자 요청만 internal — 다른 사용자·익명·헤더 없음·깨진 토큰은 센다", () => {
  assert.equal(isInternalRequest(req(`Bearer ${jwt({ email: "person6@example.com", sub: "u1" })}`)), true);
  assert.equal(isInternalRequest(req(`Bearer ${jwt({ email: "parent@example.com" })}`)), false);
  assert.equal(isInternalRequest(req(`Bearer ${jwt({ role: "anon" })}`)), false, "익명 세션(email 없음)은 센다");
  assert.equal(isInternalRequest(req()), false);
  assert.equal(isInternalRequest(req("Bearer not-a-jwt")), false);
  assert.equal(isInternalRequest(undefined), false, "req를 안 넘긴 호출부는 종전처럼 센다");
});

const fromOrigin = (origin: string) => new Request("https://x.test/fn", { headers: { Origin: origin } });

test("실서비스가 아닌 주소(로컬·미리보기)에서 온 요청은 세지 않는다 — 2026-10-09 정합 감사", () => {
  assert.equal(isInternalRequest(fromOrigin("http://localhost:8455")), true);
  assert.equal(isInternalRequest(fromOrigin("http://127.0.0.1:5173")), true);
  assert.equal(isInternalRequest(fromOrigin("https://wonder-words-ai-git-feat-x.vercel.app")), true);
  assert.equal(isInternalRequest(fromOrigin("https://littletale.co.kr")), false);
  assert.equal(isInternalRequest(fromOrigin("https://www.littletale.co.kr")), false);
  assert.equal(isInternalRequest(fromOrigin("not a url")), true, "깨진 Origin은 실서비스가 아니다");
});

test("Origin이 없는 요청(서버끼리 — 결제 웹훅)은 센다", () => {
  assert.equal(isNonProductionOrigin(req()), false);
  assert.equal(isNonProductionOrigin(undefined), false);
});
