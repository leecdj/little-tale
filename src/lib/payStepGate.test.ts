/**
 * payStepGate.test.ts — "모르는 사람에게 결제 시트를 열지 않는다" 불변식.
 *
 * 이 판정이 뚫리면 로그인하지 않은 사람이 결제까지 간다 =
 * 이메일 없는 유료 계정(복구 수단 0, ADR-0024 §2 금지, one-way).
 * 배선까지 함께 잠근다 — 순수 함수만 맞고 호출부가 옛 삼항식이면 아무 소용이 없다.
 *
 * 🔴 [③-B 2026-08-14] `account` 갈래가 제거되면서 이 파일의 계약도 3갈래로 줄었다.
 *    익명 가입이 API 422로 막혀 있고 `signInAnonymously` 호출부가 0건이라
 *    `is_anonymous` 세션이 생길 경로가 구조적으로 없다 — 근거는 payStepGate.ts 헤더.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { resolvePayGate, type PayGateDecision } from "./payStepGate.ts";
import { sanitizeReturnTo } from "./loginReturnTo.ts";

const previewSrc = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "..", "pages", "PreviewStory.tsx"),
  "utf8",
);

test("세션 해석 중이면 열지 않는다 — 다른 값과 무관하게", () => {
  // loading 동안 user는 null이라 isLoggedIn이 false로 계산된다. 그 false를 믿으면 안 된다.
  for (const isLoggedIn of [true, false]) {
    assert.equal(resolvePayGate({ authLoading: true, isLoggedIn }), "wait");
  }
});

test("🔴 [③-A] 무세션은 checkout으로 새지 않는다 — 로그인으로 보낸다", () => {
  // 옛 판정 `isAnonymous ? "account" : "checkout"`의 fail-open 구멍.
  // user=null → isAnonymous=false(useAuth.ts:30) → checkout 통과였다.
  assert.equal(resolvePayGate({ authLoading: false, isLoggedIn: false }), "login");
});

test("정식 로그인은 결제 단계부터", () => {
  assert.equal(resolvePayGate({ authLoading: false, isLoggedIn: true }), "checkout");
});

test("🔴 세션 상태 전수 — 어떤 조합도 정확히 한 결정, checkout은 정식 로그인만", () => {
  const seen = new Set<PayGateDecision>();
  for (const authLoading of [true, false]) {
    for (const isLoggedIn of [true, false]) {
      const d = resolvePayGate({ authLoading, isLoggedIn });
      seen.add(d);
      if (d === "checkout") {
        assert.ok(
          !authLoading && isLoggedIn,
          `checkout이 정식 로그인 아닌 상태에서 나왔다: loading=${authLoading} in=${isLoggedIn}`,
        );
      }
    }
  }
  assert.deepEqual([...seen].sort(), ["checkout", "login", "wait"]);
});

test("🚫 [③-B] account 갈래가 되살아나지 않는다 — 익명 로그인 재도입 없이는 도달 불가", () => {
  // 되살리려면 익명 로그인을 다시 켜는 결정이 선행이고 그건 ADR-0024가 금지한 방향이다.
  // 타입에서 사라졌으므로 문자열이 다시 나타나는 것만 잠근다(타입은 typecheck가 잡는다).
  const gateSrc = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), "payStepGate.ts"),
    "utf8",
  ).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.doesNotMatch(
    gateSrc,
    /return\s*"account"/,
    'resolvePayGate가 "account"를 다시 반환한다 — 익명 로그인을 켜는 결정이 선행돼야 한다(ADR-0024)',
  );
});

test("배선: PreviewStory가 useAuth의 loading·isLoggedIn을 실제로 구독한다", () => {
  // ⚠️ 신호가 **있는지**만 잠근다 — 순서·개수를 고정하면 다른 필드(user 등)를 하나 더
  //    구독하는 정상 변경이 이 가드를 깨뜨린다. 막으려는 건 신호 누락이지 구조분해 모양이 아니다.
  assert.match(
    previewSrc,
    /const\s*\{[^}]*\}\s*=\s*useAuth\(\)/,
    "PreviewStory가 useAuth를 구독하지 않는다",
  );
  const destructure = previewSrc.match(/const\s*\{([^}]*)\}\s*=\s*useAuth\(\)/)?.[1] ?? "";
  for (const signal of ["isLoggedIn", "loading"]) {
    assert.ok(
      destructure.includes(signal),
      `PreviewStory가 ${signal}을 받지 않는다 — 무세션 구멍이 다시 열린다`,
    );
  }
  assert.ok(
    previewSrc.includes("resolvePayGate({ authLoading, isLoggedIn })"),
    "openPayModal이 두 신호를 전부 넘기지 않는다 — 인자가 빠지면 판정이 조용히 옛 동작으로 돌아간다",
  );
});

test("배선: login 결정이 실제로 로그인으로 보내진다 — 판정만 있고 처리가 없으면 무의미", () => {
  assert.match(
    previewSrc,
    /gate === "login"[\s\S]{0,240}?navigate\(`\/login\?returnTo=/,
    "gate==='login'에서 /login으로 보내는 코드가 없다",
  );
  // 복귀 경로가 오픈 리다이렉트 검증을 통과해야 로그인 후 원래 책으로 돌아온다.
  assert.equal(sanitizeReturnTo("/preview/abc-123"), "/preview/abc-123");
  assert.equal(sanitizeReturnTo("/my-library"), "/my-library");
});

test("배선: 옛 삼항식이 남아 있지 않다", () => {
  assert.doesNotMatch(
    previewSrc,
    /setPayStep\(\s*isAnonymous\s*\?/,
    "setPayStep(isAnonymous ? …)가 남아 있다 — 이게 P0-5의 원본 결함이다",
  );
});
