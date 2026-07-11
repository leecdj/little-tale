import { test } from "node:test";
import assert from "node:assert/strict";
import { validatePaymentAccountForm, requestPayment } from "./payments.ts";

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

test("로그인 유저: 이메일만 유효하면 통과(비번/약관 무관)", () => {
  const r = validatePaymentAccountForm({
    isAnonymous: false,
    email: "user@example.com",
    password: "",
    passwordConfirm: "",
    agreedTerms: false,
  });
  assert.deepEqual(r, { ok: true });
});

test("requestPayment: mock 단계에선 성공 반환", async () => {
  const r = await requestPayment({ storyId: "abc", amount: 9900, orderName: "테스트 동화" });
  assert.equal(r.ok, true);
});
