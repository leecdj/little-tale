import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resetPasswordErrorMessage } from "./resetPasswordErrors.ts";

/**
 * 감사 PRD-P0-002 회귀 가드.
 * 이 화면은 결제 고객의 유일한 계정 복구 경로다 — 영문 원문이 다시 새면 문의가 곧바로 발생한다.
 */

test("🔒 실측된 익명 세션 원문이 한국어 만료 안내로 바뀐다", () => {
  const raw = "Updating password of an anonymous user without an email or phone is not allowed";
  const out = resetPasswordErrorMessage(raw);
  assert.match(out, /재설정 링크가 만료됐어요/);
  assert.ok(!/anonymous/i.test(out), "영문 원문이 그대로 새면 안 된다");
});

test("세션 만료·토큰 무효는 전부 재발송 안내로 수렴한다", () => {
  for (const raw of ["Auth session missing!", "Token has expired", "Invalid Refresh Token"]) {
    assert.match(resetPasswordErrorMessage(raw), /재설정 메일을 다시 받아주세요/, raw);
  }
});

test("같은 비밀번호 재사용은 별도 안내", () => {
  assert.match(
    resetPasswordErrorMessage("New password should be different from the old password."),
    /다른 비밀번호로/,
  );
});

test("모르는 원문도 한국어 폴백으로 나간다 (영문 유출 0)", () => {
  const out = resetPasswordErrorMessage("Something completely unexpected happened");
  assert.match(out, /비밀번호를 바꾸지 못했어요/);
  assert.ok(!/unexpected/i.test(out));
});

test("null·빈 문자열도 폴백", () => {
  assert.match(resetPasswordErrorMessage(null), /비밀번호를 바꾸지 못했어요/);
  assert.match(resetPasswordErrorMessage(""), /비밀번호를 바꾸지 못했어요/);
});

test("🔒 ResetPassword가 원문(updErr.message)을 화면에 직접 넣지 않는다", () => {
  const src = readFileSync(new URL("../pages/ResetPassword.tsx", import.meta.url), "utf8");
  assert.ok(
    !/setError\(\s*updErr\.message\s*\)/.test(src),
    "setError(updErr.message) 부활 — 영문 원문이 화면으로 샌다",
  );
  assert.match(src, /resetPasswordErrorMessage\(/, "매핑 함수를 거쳐야 한다");
});

test("🔒 익명 세션을 복구 세션으로 취급하지 않는다", () => {
  const src = readFileSync(new URL("../pages/ResetPassword.tsx", import.meta.url), "utf8");
  assert.match(src, /is_anonymous/, "익명 세션 제외 가드가 사라졌다");
  assert.ok(
    !/if\s*\(\s*event === "PASSWORD_RECOVERY" \|\| session\s*\)/.test(src),
    "종전의 `|| session` 조건 부활 — 익명 인증 앱에서는 전원 통과가 된다",
  );
});
