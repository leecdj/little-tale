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

test("배선: 중복 이메일이 /login으로 내보내지 않고 승계 모드로 간다", () => {
  assert.ok(
    page.includes("isEmailAlreadyRegistered"),
    "중복 판정이 코드 기반이 아니다 — 영문 문구가 바뀌면 익명 상태로 결제가 진행된다",
  );
  assert.ok(page.includes("setClaimMode(true)"), "중복 감지 시 인라인 승계로 전환하지 않는다");
  assert.doesNotMatch(
    page,
    /이미 가입된 이메일이에요\. 로그인 후 결제해주세요/,
    "구 문구가 남아 있다 — 그 경로가 P0-1의 막다른 길이었다",
  );
});

test("배선: 승계 후 어른 확인을 건너뛰지 않는다", () => {
  // 2필드(이메일+비번)만 친 경로라 4필드가 겸하던 어른 확인이 없다 → checkout의
  // ParentalGate를 반드시 타야 한다. 여기서 setAdultVerified(true)를 하면 그게 뚫린다.
  const h = page.slice(page.indexOf("const handleClaimSubmit"), page.indexOf("const handlePayment"));
  assert.ok(h.length > 0, "handleClaimSubmit을 찾지 못했다");
  assert.doesNotMatch(h, /setAdultVerified\(\s*true\s*\)/, "승계 경로가 어른 확인을 면제한다");
});

test("배선: 승계 후 약관 동의를 재조회한다 (원 동의 시각 보존)", () => {
  const h = page.slice(page.indexOf("const handleClaimSubmit"), page.indexOf("const handlePayment"));
  assert.match(h, /hasAgreedToCurrentTerms\(\)/, "재조회가 없다 — 기존 계정에 재동의를 강요한다");
  assert.doesNotMatch(
    h,
    /recordTermsAgreement\(\)/,
    "승계 경로가 동의를 새로 기록한다 — 기존 계정의 원 동의 시각이 now()로 갈린다",
  );
});
