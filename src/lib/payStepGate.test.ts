/**
 * payStepGate.test.ts — "모르는 사람에게 결제 시트를 열지 않는다" 불변식.
 *
 * 이 판정이 뚫리면 계정 생성 단계를 건너뛴 결제가 생긴다 =
 * 이메일 없는 유료 계정(복구 수단 0, ADR-0024 §2 금지, one-way).
 * 배선까지 함께 잠근다 — 순수 함수만 맞고 호출부가 옛 삼항식이면 아무 소용이 없다.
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
  // loading 동안 user는 null이라 isAnonymous·isLoggedIn 둘 다 false로 계산된다. 믿으면 안 된다.
  for (const isAnonymous of [true, false]) {
    for (const isLoggedIn of [true, false]) {
      assert.equal(resolvePayGate({ authLoading: true, isAnonymous, isLoggedIn }), "wait");
    }
  }
});

test("🔴 [③-A] 무세션은 checkout으로 새지 않는다 — 로그인으로 보낸다", () => {
  // 옛 판정 `isAnonymous ? "account" : "checkout"`의 fail-open 구멍.
  // user=null → isAnonymous=false(useAuth.ts:30) → checkout 통과였다.
  assert.equal(
    resolvePayGate({ authLoading: false, isAnonymous: false, isLoggedIn: false }),
    "login",
  );
});

test("레거시 익명은 계정 단계 — login보다 먼저 판정한다(승계 경로 보존)", () => {
  // 익명은 isLoggedIn이 false다(useAuth.ts:31). 순서를 뒤집으면 익명 사용자가 로그인 화면으로
  // 밀려 claim-story 승계를 잃는다 — 만들던 책이 계정에 안 붙는다.
  assert.equal(
    resolvePayGate({ authLoading: false, isAnonymous: true, isLoggedIn: false }),
    "account",
  );
});

test("정식 로그인은 결제 단계부터", () => {
  assert.equal(
    resolvePayGate({ authLoading: false, isAnonymous: false, isLoggedIn: true }),
    "checkout",
  );
});

test("🔴 [분할] 세션 상태 전수 — 어떤 조합도 정확히 한 결정, checkout은 정식 로그인만", () => {
  const seen = new Set<PayGateDecision>();
  for (const authLoading of [true, false]) {
    for (const isAnonymous of [true, false]) {
      for (const isLoggedIn of [true, false]) {
        const d = resolvePayGate({ authLoading, isAnonymous, isLoggedIn });
        seen.add(d);
        if (d === "checkout") {
          assert.ok(
            !authLoading && !isAnonymous && isLoggedIn,
            `checkout이 정식 로그인 아닌 상태에서 나왔다: loading=${authLoading} anon=${isAnonymous} in=${isLoggedIn}`,
          );
        }
      }
    }
  }
  assert.deepEqual([...seen].sort(), ["account", "checkout", "login", "wait"]);
});

test("배선: PreviewStory가 useAuth의 loading·isLoggedIn을 실제로 구독한다", () => {
  // ⚠️ 세 신호가 **있는지**만 잠근다 — 순서·개수를 고정하면 다른 필드(user 등)를 하나 더
  //    구독하는 정상 변경이 이 가드를 깨뜨린다. 막으려는 건 신호 누락이지 구조분해 모양이 아니다.
  assert.match(
    previewSrc,
    /const\s*\{[^}]*\buser\b[^}]*\}\s*=\s*useAuth\(\)|const\s*\{[^}]*\}\s*=\s*useAuth\(\)/,
    "PreviewStory가 useAuth를 구독하지 않는다",
  );
  const destructure = previewSrc.match(/const\s*\{([^}]*)\}\s*=\s*useAuth\(\)/)?.[1] ?? "";
  for (const signal of ["isAnonymous", "isLoggedIn", "loading"]) {
    assert.ok(
      destructure.includes(signal),
      `PreviewStory가 ${signal}을 받지 않는다 — 무세션 구멍이 다시 열린다`,
    );
  }
  assert.ok(
    previewSrc.includes("resolvePayGate({ authLoading, isAnonymous, isLoggedIn })"),
    "openPayModal이 세 신호를 전부 넘기지 않는다 — 인자가 빠지면 판정이 조용히 옛 동작으로 돌아간다",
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
