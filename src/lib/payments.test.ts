import { test } from "node:test";
import assert from "node:assert/strict";
import {
  validatePaymentAccountForm,
  validateTermsConsent,
  requestPayment,
  isWidgetClientKey,
  openTossPaymentWindow,
  paymentErrorMessage,
  PAYMENT_UI_VARIANT_KEY,
} from "./payments.ts";
import { readFileSync } from "fs";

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

/* ── 결제위젯 연동 키 판정 (2026-08-13 토스 가맹 심사) ────────────────────────────
   토스 공식 FAQ: "결제위젯 연동 시에는 결제위젯 연동 키를, 결제창 및 브랜드페이 API 개별
   연동 시에는 API 개별 연동 키를 사용해야 합니다." 두 키는 호환되지 않아 **연동 방식을
   키가 정한다**. 이 판정이 틀리면 결제창이 아예 안 뜨거나(위젯 키로 결제창) 위젯 렌더가
   런타임에 죽는다(결제창 키로 위젯) — 둘 다 카드사 심사 반려 사유다. */

test("isWidgetClientKey: 위젯 키(_gck_)만 위젯으로 판정한다", () => {
  assert.equal(isWidgetClientKey("test_gck_docs_Ovk5rk1EwkEbP0W43n07xlzm"), true);
  assert.equal(isWidgetClientKey("live_gck_abcdef1234567890"), true);
});

test("isWidgetClientKey: API 개별 연동 키(_ck_)는 위젯이 아니다 — 결제창 롤백 경로", () => {
  // 프로덕션에 실제로 박혀 있던 키 형태(2026-08-13 라이브 번들 실측)
  assert.equal(isWidgetClientKey("test_ck_PBal2vxj81JxAnQZ5P5e35RQgOAN"), false);
  assert.equal(isWidgetClientKey("live_ck_abcdef1234567890"), false);
});

test("isWidgetClientKey: 키 없음/빈 값은 위젯이 아니다 — mock 경로가 살아 있어야 한다", () => {
  assert.equal(isWidgetClientKey(undefined), false);
  assert.equal(isWidgetClientKey(null), false);
  assert.equal(isWidgetClientKey(""), false);
});

test("openTossPaymentWindow: 위젯 키가 아니면 SDK를 부르지 않고 실패로 끝난다", async () => {
  // node --test 환경엔 import.meta.env가 없어 tossClientKey()가 undefined다.
  // 즉 이 호출은 키 판정에서 멈춰야 하고, 브라우저 전용 SDK를 로드하려다 터지면 안 된다.
  const r = await openTossPaymentWindow({
    amount: 9900,
    orderId: "order-1",
    orderName: "테스트 동화",
  });
  assert.equal(r.ok, false);
  // 🔴 redirected가 서면 호출측이 "결제창이 떴다"로 읽고 조용히 끝난다 — 키가 없는데
  //    창이 떴다고 보고하면 결제 못 한 채 아무 일도 안 일어난 화면이 된다.
  assert.notEqual(r.redirected, true);
});

test("paymentErrorMessage: 사용자 취소는 오류가 아니라 취소 문구", () => {
  assert.match(paymentErrorMessage({ code: "USER_CANCEL" }), /취소/);
  assert.match(paymentErrorMessage({ code: "PAY_PROCESS_CANCELED" }), /취소/);
});

/**
 * 결제 UI(variantKey) 계약 — **이 값이 어느 상점(MID)으로 결제가 접수될지를 정한다.**
 *
 * 사고(2026-10-05): variantKey를 안 넘겨 «기본 결제 UI»를 썼는데, 이 계정은 MID가 둘이고
 * 기본 UI가 **계약 미완료 상점**(vwondeq6v7)에 묶여 있었다. 라이브 전환 뒤 모든 결제가
 * ABORTED / NOT_AVAILABLE_PAYMENT_BY_MERCHANT로 중지됐다.
 *
 * 모양이 중첩 객체(`{variantKey:{paymentMethod}}`)인 것이 핵심이다 — 평평한 문자열로
 * 넘기면 SDK가 조용히 무시하고 기본 UI로 떨어져 **같은 사고가 그대로 재발한다.**
 * 타입이 1차 방어이고, 이 테스트가 «넘기는 것 자체»를 잠근다.
 */
test("결제 UI 이름이 비어 있지 않다 — 비면 기본 UI(미계약 MID)로 떨어진다", () => {
  assert.equal(typeof PAYMENT_UI_VARIANT_KEY, "string");
  assert.ok(PAYMENT_UI_VARIANT_KEY.trim().length > 0, "variantKey가 비었다");
});

test("renderPaymentWindow에 variantKey를 중첩 객체로 넘긴다", () => {
  const src = readFileSync(new URL("./payments.ts", import.meta.url), "utf8");
  const code = src
    .split("\n")
    .filter((l) => {
      const t = l.trim();
      return t && !t.startsWith("//") && !t.startsWith("*") && !t.startsWith("/*");
    })
    .join("\n");

  const at = code.indexOf("renderPaymentWindow(");
  assert.ok(at > 0, "renderPaymentWindow 호출을 못 찾았다 — 이름이 바뀌었으면 이 테스트도 고친다");
  const win = code.slice(at, at + 220);

  assert.ok(
    !/renderPaymentWindow\(\s*\)/.test(win),
    "renderPaymentWindow를 인자 없이 부른다 — 기본 UI(미계약 MID)로 떨어져 결제가 전부 중지된다",
  );
  assert.ok(
    /variantKey\s*:\s*\{[^}]*paymentMethod\s*:/.test(win),
    "variantKey가 중첩 객체 모양이 아니다 — 평평한 문자열은 SDK가 조용히 무시한다",
  );
  assert.ok(
    win.includes("PAYMENT_UI_VARIANT_KEY"),
    "상수를 쓰지 않고 문자열을 직접 박았다 — 콘솔 설정과의 결합이 grep으로 안 보이게 된다",
  );
});
