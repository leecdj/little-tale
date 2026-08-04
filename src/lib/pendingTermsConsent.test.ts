import { test } from "node:test";
import assert from "node:assert/strict";
import {
  markTermsConsentPending, consumePendingTermsConsent, clearPendingTermsConsent,
  hasPendingTermsConsentMark,
  PENDING_CONSENT_KEY, PENDING_CONSENT_TTL_MS,
} from "./pendingTermsConsent.ts";

/**
 * 소셜 왕복 너머로 동의를 나르는 표식 (ADR-0028).
 *
 * 🔴 여기서 고정하는 것: **1회 소비**와 **만료**. 표식이 남으면 다음 로그인이 동의하지 않은 채로
 * 기록될 수 있고(위조된 동의), 만료를 안 보면 어제 체크한 동의가 오늘 가입에 붙는다.
 * 실패 방향은 항상 false — 그 경우 결제 화면이 다시 묻는다(중복 질문 ≫ 누락).
 */
function memStore(init?: Record<string, string>) {
  const m = new Map<string, string>(Object.entries(init ?? {}));
  return {
    map: m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
  };
}

const T0 = 1_700_000_000_000;

test("표식을 남기고 곧바로 소비하면 true", () => {
  const s = memStore();
  markTermsConsentPending(s, T0);
  assert.equal(s.getItem(PENDING_CONSENT_KEY), String(T0));
  assert.equal(consumePendingTermsConsent(s, T0 + 1000), true);
});

test("🔴 소비는 1회다 — 두 번째는 false (다음 로그인이 무임승차하면 안 된다)", () => {
  const s = memStore();
  markTermsConsentPending(s, T0);
  assert.equal(consumePendingTermsConsent(s, T0 + 1000), true);
  assert.equal(consumePendingTermsConsent(s, T0 + 2000), false);
  assert.equal(s.getItem(PENDING_CONSENT_KEY), null, "소비 후 표식이 남아 있다");
});

test("만료되면 false — 어제 체크한 동의가 오늘 가입에 붙지 않는다", () => {
  const s = memStore();
  markTermsConsentPending(s, T0);
  assert.equal(consumePendingTermsConsent(s, T0 + PENDING_CONSENT_TTL_MS + 1), false);
});

test("경계: TTL 정확히 만큼 지난 것은 아직 유효", () => {
  const s = memStore();
  markTermsConsentPending(s, T0);
  assert.equal(consumePendingTermsConsent(s, T0 + PENDING_CONSENT_TTL_MS), true);
});

test("표식이 만료여도 **소비는 된다** — 남겨 두면 영영 유령 표식이 된다", () => {
  const s = memStore();
  markTermsConsentPending(s, T0);
  consumePendingTermsConsent(s, T0 + PENDING_CONSENT_TTL_MS + 1);
  assert.equal(s.getItem(PENDING_CONSENT_KEY), null);
});

test("없음·손상·시계역행은 전부 false(안전한 실패)", () => {
  assert.equal(consumePendingTermsConsent(memStore(), T0), false, "표식 없음");
  assert.equal(consumePendingTermsConsent(memStore({ [PENDING_CONSENT_KEY]: "abc" }), T0), false, "숫자 아님");
  assert.equal(consumePendingTermsConsent(memStore({ [PENDING_CONSENT_KEY]: "" }), T0), false, "빈 값");
  // 기기 시계가 뒤로 감 — 신뢰할 근거가 없으므로 무효.
  assert.equal(consumePendingTermsConsent(memStore({ [PENDING_CONSENT_KEY]: String(T0) }), T0 - 5000), false);
  assert.equal(consumePendingTermsConsent(undefined, T0), false, "저장소 없음(프라이빗 모드)");
});

test("저장소가 throw해도 로그인을 막지 않는다", () => {
  const boom = {
    getItem: () => { throw new Error("blocked"); },
    setItem: () => { throw new Error("blocked"); },
    removeItem: () => { throw new Error("blocked"); },
  };
  assert.doesNotThrow(() => markTermsConsentPending(boom, T0));
  assert.equal(consumePendingTermsConsent(boom, T0), false);
});

test("clearPendingTermsConsent: 소비하지 않고 버린다 — 실패한 소셜 시도가 고아 표식을 안 남긴다", () => {
  const s = memStore();
  markTermsConsentPending(s, T0);
  clearPendingTermsConsent(s);
  assert.equal(s.getItem(PENDING_CONSENT_KEY), null);
  // 버린 뒤에는 소비할 것이 없다 — 나중에 선 정식 세션이 남의 동의로 기록되지 않는다.
  assert.equal(consumePendingTermsConsent(s, T0 + 1000), false);
});

test("clearPendingTermsConsent: 저장소가 throw해도 흐름을 죽이지 않는다", () => {
  const boom = {
    getItem: () => { throw new Error("blocked"); },
    setItem: () => { throw new Error("blocked"); },
    removeItem: () => { throw new Error("blocked"); },
  };
  assert.doesNotThrow(() => clearPendingTermsConsent(boom));
  assert.doesNotThrow(() => clearPendingTermsConsent(undefined));
});

/**
 * [2026-08-04] 훑어보기는 **소비하지 않는다**. 이 구분이 깨지면 앱 루트의 첫 로드가
 * 표식을 삼켜(그리고 기록은 못 하고) 동의가 유실된다 — 누락은 법적 결함이다.
 */
test("hasPendingTermsConsentMark: 있으면 true, 그리고 지우지 않는다", () => {
  const s = memStore({ [PENDING_CONSENT_KEY]: "1000" });
  assert.equal(hasPendingTermsConsentMark(s), true);
  assert.equal(hasPendingTermsConsentMark(s), true, "훑어보기는 몇 번을 해도 값이 남아야 한다");
  assert.equal(consumePendingTermsConsent(s, 1000), true, "소비는 여전히 가능해야 한다");
  assert.equal(hasPendingTermsConsentMark(s), false, "소비한 뒤에는 없다");
});

test("hasPendingTermsConsentMark: 표식이 없으면 false — 정상 로드가 서버 왕복을 만들지 않는 근거", () => {
  assert.equal(hasPendingTermsConsentMark(memStore({})), false);
  assert.equal(hasPendingTermsConsentMark(undefined), false);
});

test("hasPendingTermsConsentMark: 저장소가 throw해도 false(프라이빗 모드)", () => {
  const boom = { getItem() { throw new Error("blocked"); }, setItem() {}, removeItem() {} };
  assert.equal(hasPendingTermsConsentMark(boom), false);
});
