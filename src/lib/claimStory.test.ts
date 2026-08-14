/**
 * claimStory.test.ts — 인라인 승계의 **순서 계약**과 배선 가드.
 *
 * 순서가 뒤집히면 기능이 조용히 죽는다: 로그인이 티켓 발급보다 먼저 오면 그 시점에
 * 익명 세션이 사라져 원 소유를 증명할 수 없다(설계가 티켓을 도입한 바로 그 이유).
 * 실행 순서는 소스 위치로 잠근다 — 네트워크를 태우는 유닛테스트는 이 리포에 없다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { isSignedInButUnclaimed } from "./claimOutcome.ts";

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "claimStory.ts"), "utf8");
const page = readFileSync(join(here, "..", "pages", "PreviewStory.tsx"), "utf8");

test("순서: issue → signIn → redeem (뒤집히면 인가 증명이 사라진다)", () => {
  const iIssue = src.indexOf("action: 'issue'");
  const iSignIn = src.indexOf("signInWithEmail(");
  const iRedeem = src.indexOf("action: 'redeem'");
  assert.ok(iIssue > 0 && iSignIn > 0 && iRedeem > 0, "세 단계 앵커를 찾지 못했다");
  assert.ok(iIssue < iSignIn, "티켓 발급이 로그인보다 뒤에 있다 — 그 시점엔 익명 세션이 없다");
  assert.ok(iSignIn < iRedeem, "이전이 로그인보다 앞에 있다 — 타깃 세션이 아직 없다");
});

test("서버가 고른 프로필로 localStorage를 덮는다 (책장 미표시 방지)", () => {
  assert.match(
    src,
    /localStorage\.setItem\(\s*CHILD_PROFILE_KEY\s*,\s*d\.profileId/,
    "서버가 고른 profileId를 적재하지 않는다 — 결제는 되는데 책장에서 안 보인다",
  );
});

test("실패 단계 판정: redeem 실패만 '로그인은 됨' 상태다", () => {
  assert.equal(isSignedInButUnclaimed({ ok: false, stage: "redeem", error: "x" }), true);
  assert.equal(isSignedInButUnclaimed({ ok: false, stage: "issue", error: "x" }), false);
  assert.equal(isSignedInButUnclaimed({ ok: false, stage: "signin", error: "x" }), false);
  assert.equal(isSignedInButUnclaimed({ ok: true, storyId: "s", profileId: "p" }), false);
});

/**
 * 🔴 [③-B 2026-08-14] 여기 있던 **배선 가드 3건을 제거하고 하나로 바꿨다.**
 *
 * 옛 3건은 `PreviewStory`의 인라인 승계 UI를 잠갔다 — 중복 이메일 → 승계 모드 전환 ·
 * 승계 후 어른 확인 유지 · 승계 후 약관 재조회. 그 UI가 사라졌다.
 *
 * **왜 사라졌나**: 승계는 "익명 사용자가 만들던 책을 계정에 붙이는" 장치였는데,
 * 익명 가입이 API 422로 막히고 `signInAnonymously` 호출부가 0건이라 붙일 대상이 없다
 * (근거 = `payStepGate.ts` 헤더의 실측). 결제 시트에 오는 사람은 이미 로그인 상태다.
 *
 * ⚠️ **`claimStory.ts` 라이브러리와 그 순서 계약은 그대로 유지한다** — 위 3개 테스트가
 *    계속 지킨다. 지운 것은 "결제 시트에서 그 라이브러리를 부르는 배선"뿐이다.
 *    다른 진입점이 생기면 라이브러리는 그대로 쓸 수 있다.
 *
 * 🚫 배선을 되살리려면 **익명 로그인을 다시 켜는 결정이 선행**이다(ADR-0024가 금지한 방향).
 */
test("🚫 [③-B] 결제 시트에 인라인 승계 배선이 없다 (익명 폐기로 제거)", () => {
  for (const anchor of ["setClaimMode(", "handleClaimSubmit", "isEmailAlreadyRegistered"]) {
    assert.ok(
      !page.includes(anchor),
      `PreviewStory에 ${anchor} 가 되살아났다 — 인라인 승계는 익명 사용자 전용 장치다. ` +
      "되살리려면 익명 로그인 재도입 결정이 선행이다(ADR-0024 §2).",
    );
  }
});
