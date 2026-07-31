import { test } from "node:test";
import assert from "node:assert/strict";
import {
  passwordLengthHint, passwordMatchHint, PASSWORD_MIN_LENGTH,
} from "./passwordFeedback.ts";
import { validatePaymentAccountForm } from "./payments.ts";

/**
 * 가입 폼 입력 중 피드백 — 여기서 고정하는 건 문구가 아니라 **언제 침묵하는가**다.
 *
 * 🔴 가장 흔한 실수: 아직 안 친 상태를 오류로 보여주는 것. 폼을 여는 순간 빨간 글씨가 뜨면
 * 사용자는 자기가 뭔가 잘못한 줄 알고 이탈한다. 확인란도 마찬가지 — 비밀번호만 치고 확인란으로
 * 넘어가기 전에 "일치하지 않아요"가 뜨면 방금 친 비밀번호를 지운다.
 */

test("빈 입력은 침묵한다 — 폼을 열자마자 경고가 뜨면 안 된다", () => {
  assert.equal(passwordLengthHint("").tone, "idle");
  assert.equal(passwordLengthHint("").message, "");
  assert.equal(passwordMatchHint("abcdef", "").tone, "idle", "확인란 입력 전에는 침묵해야 한다");
  assert.equal(passwordMatchHint("", "").tone, "idle");
});

test("길이 힌트: 최소 미만은 error, 충족은 ok", () => {
  assert.equal(passwordLengthHint("a".repeat(PASSWORD_MIN_LENGTH - 1)).tone, "error");
  assert.equal(passwordLengthHint("a".repeat(PASSWORD_MIN_LENGTH)).tone, "ok");
  assert.equal(passwordLengthHint("a".repeat(PASSWORD_MIN_LENGTH + 5)).tone, "ok");
});

test("일치 힌트: 확인란을 치기 시작하면 즉시 판정한다", () => {
  assert.equal(passwordMatchHint("abcdef", "a").tone, "error");
  assert.equal(passwordMatchHint("abcdef", "abcdef").tone, "ok");
  assert.equal(passwordMatchHint("abcdef", "abcdeF").tone, "error", "대소문자도 다른 비밀번호다");
});

test("🔴 안내와 실제 규칙이 같다 — 힌트가 ok인데 제출이 막히면 사용자를 속인 것", () => {
  const pw = "a".repeat(PASSWORD_MIN_LENGTH);
  assert.equal(passwordLengthHint(pw).tone, "ok");
  const submit = validatePaymentAccountForm({
    isAnonymous: true, email: "a@b.com", password: pw, passwordConfirm: pw,
    agreedTerms: true, requiresConsent: true,
  });
  assert.equal(submit.ok, true, "힌트는 통과라는데 제출 검증이 막는다 — 최소 길이가 어긋났다");

  // 반대 방향: 힌트가 error면 제출도 막혀야 한다.
  const short = "a".repeat(PASSWORD_MIN_LENGTH - 1);
  assert.equal(passwordLengthHint(short).tone, "error");
  assert.equal(
    validatePaymentAccountForm({
      isAnonymous: true, email: "a@b.com", password: short, passwordConfirm: short,
      agreedTerms: true, requiresConsent: true,
    }).ok,
    false,
  );
});
