/**
 * payStepGate.test.ts — "세션을 모르는 동안 결제 시트를 열지 않는다" 불변식.
 *
 * 이 판정이 뚫리면 익명 사용자가 계정 생성 단계를 건너뛰고 결제한다 =
 * 이메일 없는 유료 계정(복구 수단 0, ADR-0024 금지, one-way).
 * 배선까지 함께 잠근다 — 순수 함수만 맞고 호출부가 옛 삼항식이면 아무 소용이 없다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { resolvePayGate } from "./payStepGate.ts";

test("세션 해석 중이면 열지 않는다 — isAnonymous 값과 무관하게", () => {
  // loading 동안 user는 null이라 isAnonymous가 false로 계산된다. 그 false를 믿으면 안 된다.
  assert.equal(resolvePayGate({ authLoading: true, isAnonymous: false }), "wait");
  assert.equal(resolvePayGate({ authLoading: true, isAnonymous: true }), "wait");
});

test("세션이 확정되면 익명은 계정 단계, 로그인은 결제 단계", () => {
  assert.equal(resolvePayGate({ authLoading: false, isAnonymous: true }), "account");
  assert.equal(resolvePayGate({ authLoading: false, isAnonymous: false }), "checkout");
});

test("배선: PreviewStory가 useAuth의 loading을 실제로 구독한다", () => {
  const src = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), "..", "pages", "PreviewStory.tsx"),
    "utf8",
  );
  assert.match(
    src,
    /useAuth\(\)[\s\S]{0,80}?loading|loading[^\n]*=[^\n]*useAuth\(\)|\{\s*isAnonymous\s*,\s*loading/,
    "PreviewStory가 useAuth의 loading을 받지 않는다 — 세션 해석 전 창이 다시 열린다",
  );
  assert.ok(
    src.includes("resolvePayGate"),
    "openPayModal이 resolvePayGate를 쓰지 않는다 — 옛 삼항식이 남아 있으면 가드가 무의미하다",
  );
});

test("배선: 옛 삼항식이 남아 있지 않다", () => {
  const src = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), "..", "pages", "PreviewStory.tsx"),
    "utf8",
  );
  assert.doesNotMatch(
    src,
    /setPayStep\(\s*isAnonymous\s*\?/,
    "setPayStep(isAnonymous ? …)가 남아 있다 — 이게 P0-5의 원본 결함이다",
  );
});
