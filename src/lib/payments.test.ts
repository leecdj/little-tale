import { test } from "node:test";
import assert from "node:assert/strict";
import { validatePaymentAccountForm, validateTermsConsent, requestPayment } from "./payments.ts";

const base = {
  isAnonymous: true,
  email: "kid@example.com",
  password: "secret6",
  passwordConfirm: "secret6",
  agreedTerms: true,
};

test("익명: 유효한 이메일+비번+약관 = 통과", () => {
  assert.deepEqual(validatePaymentAccountForm(base), { ok: true });
});

test("익명: 잘못된 이메일 = 실패", () => {
  const r = validatePaymentAccountForm({ ...base, email: "not-an-email" });
  assert.equal(r.ok, false);
  assert.match(r.error!, /이메일/);
});

test("익명: 6자 미만 비번 = 실패", () => {
  const r = validatePaymentAccountForm({ ...base, password: "123", passwordConfirm: "123" });
  assert.equal(r.ok, false);
  assert.match(r.error!, /6자/);
});

test("익명: 비번 불일치 = 실패", () => {
  const r = validatePaymentAccountForm({ ...base, passwordConfirm: "other6" });
  assert.equal(r.ok, false);
  assert.match(r.error!, /일치/);
});

test("익명: 약관 미동의 = 실패", () => {
  const r = validatePaymentAccountForm({ ...base, agreedTerms: false });
  assert.equal(r.ok, false);
  assert.match(r.error!, /약관/);
});

test("로그인 유저: 비번은 검증하지 않지만 약관 미동의는 실패", () => {
  // 회귀 방지 — 과거엔 isAnonymous=false가 약관 검사보다 먼저 조기 반환해
  // **로그인 유저가 동의 없이 결제**할 수 있었다(설계 §1-5 결함 3).
  const r = validatePaymentAccountForm({
    isAnonymous: false,
    email: "user@example.com",
    password: "",
    passwordConfirm: "",
    agreedTerms: false,
  });
  assert.equal(r.ok, false);
  assert.match(r.error!, /약관/);
});

test("로그인 유저: 약관 동의하면 비번 없이도 통과", () => {
  const r = validatePaymentAccountForm({
    isAnonymous: false,
    email: "user@example.com",
    password: "",
    passwordConfirm: "",
    agreedTerms: true,
  });
  assert.deepEqual(r, { ok: true });
});

test("이미 동의한 유저(requiresConsent=false): 재동의 없이 통과", () => {
  // 전환율 보호 — 이미 현재 버전에 동의한 유저에게 재동의를 강요하지 않는다.
  const r = validatePaymentAccountForm({
    isAnonymous: false,
    email: "user@example.com",
    password: "",
    passwordConfirm: "",
    agreedTerms: false,
    requiresConsent: false,
  });
  assert.deepEqual(r, { ok: true });
});

test("약관 검증은 이메일 형식보다 뒤 — 이메일 오류가 먼저 보고된다", () => {
  const r = validatePaymentAccountForm({ ...base, email: "bad", agreedTerms: false });
  assert.equal(r.ok, false);
  assert.match(r.error!, /이메일/);
});

test("validateTermsConsent: 동의 필요 + 미동의 = 실패", () => {
  const r = validateTermsConsent({ agreedTerms: false, requiresConsent: true });
  assert.equal(r.ok, false);
  assert.match(r.error!, /약관/);
});

test("validateTermsConsent: 동의 필요 + 동의 = 통과", () => {
  assert.deepEqual(validateTermsConsent({ agreedTerms: true, requiresConsent: true }), { ok: true });
});

test("validateTermsConsent: 동의 불필요면 체크 여부와 무관하게 통과", () => {
  assert.deepEqual(validateTermsConsent({ agreedTerms: false, requiresConsent: false }), { ok: true });
});

test("requestPayment: mock 단계에선 성공 반환", async () => {
  const r = await requestPayment({ storyId: "abc", amount: 9900, orderName: "테스트 동화" });
  assert.equal(r.ok, true);
});
