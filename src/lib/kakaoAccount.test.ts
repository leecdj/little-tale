import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isKakaoLoginEnabled,
  classifyLinkError,
  kakaoLinkMessage,
  shouldResumePayment,
  KAKAO_RESUME_KEY,
} from "./kakaoAccount.ts";

test("flag 기본은 OFF — 콘솔 설정 전에 버튼이 보이면 눌러도 실패한다", () => {
  assert.equal(isKakaoLoginEnabled({}), false);
  assert.equal(isKakaoLoginEnabled({ VITE_KAKAO_LOGIN: "0" }), false);
  assert.equal(isKakaoLoginEnabled({ VITE_KAKAO_LOGIN: "" }), false);
  assert.equal(isKakaoLoginEnabled({ VITE_KAKAO_LOGIN: "1" }), true);
  assert.equal(isKakaoLoginEnabled({ VITE_KAKAO_LOGIN: "true" }), true);
});

// ── 실패 분류: 뭉개면 우리 설정 사고가 사용자 탓처럼 보인다 ──

test("이미 다른 계정에 연결된 카카오 = 사용자가 할 일이 있는 상태", () => {
  assert.equal(classifyLinkError({ message: "Identity is already linked to another user" }), "already_linked_elsewhere");
  assert.equal(classifyLinkError({ message: "User already registered" }), "already_linked_elsewhere");
});

test("manual linking 미설정 = **우리** 설정 문제 (사용자는 아무것도 할 수 없다)", () => {
  assert.equal(classifyLinkError({ message: "Manual linking is disabled" }), "not_configured");
  assert.equal(classifyLinkError({ message: "Provider is not enabled" }), "not_configured");
  // 메시지가 비어도 422면 설정 문제로 본다(Supabase가 사유를 안 주는 경우)
  assert.equal(classifyLinkError({ status: 422 }), "not_configured");
});

test("사용자 취소는 실패가 아니라 선택 — 문구가 달라야 한다", () => {
  assert.equal(classifyLinkError({ message: "access_denied" }), "cancelled");
  assert.equal(classifyLinkError({ message: "User cancelled the request" }), "cancelled");
});

test("모르는 실패는 unknown — 추측해서 엉뚱한 안내를 하지 않는다", () => {
  assert.equal(classifyLinkError({ message: "네트워크 오류" }), "unknown");
  assert.equal(classifyLinkError(null), "unknown");
  assert.equal(classifyLinkError(undefined), "unknown");
});

test("문구는 항상 **다음에 뭘 할지**를 말한다 (막다른 안내 금지)", () => {
  for (const k of ["already_linked_elsewhere", "not_configured", "cancelled", "unknown"] as const) {
    const m = kakaoLinkMessage(k);
    assert.ok(m.length > 0);
    assert.match(m, /이메일|다시 시도/, `다음 행동이 없는 문구: ${m}`);
  }
  // 우리 설정 문제를 사용자 탓으로 말하지 않는다
  assert.match(kakaoLinkMessage("not_configured"), /준비 중/);
});

test("문구에 원문 오류가 새지 않는다 (아이 화면 W2-5 규율)", () => {
  for (const k of ["already_linked_elsewhere", "not_configured", "cancelled", "unknown"] as const) {
    assert.ok(!/[A-Za-z]{6,}/.test(kakaoLinkMessage(k)), `영문 원문이 섞였다: ${kakaoLinkMessage(k)}`);
  }
});

// ── 복귀 표식 ──

test("복귀 표식이 있을 때만 결제 시트를 다시 연다", () => {
  const store = (v: string | null) => ({ getItem: (k: string) => (k === KAKAO_RESUME_KEY ? v : null) });
  assert.equal(shouldResumePayment(store("1")), true);
  assert.equal(shouldResumePayment(store(null)), false);
  assert.equal(shouldResumePayment(store("0")), false);
  assert.equal(shouldResumePayment(undefined), false);
});

test("storage가 던져도 죽지 않는다 (프라이빗 모드)", () => {
  assert.equal(shouldResumePayment({ getItem() { throw new Error("blocked"); } }), false);
});
