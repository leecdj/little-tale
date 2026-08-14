/**
 * review_gate.test.ts — 검수 게이트의 **판정**을 잠근다.
 *
 * 이 게이트가 잘못되면 두 방향으로 죽는다:
 *  - 너무 넓으면 → 문서 수정마다 막혀서 `--no-verify`가 습관이 되고 **가드 전체가 죽는다**
 *  - 너무 좁으면 → 결제·Edge 변경이 검수 없이 나간다(이 파일이 생긴 이유)
 * 그래서 **양성·음성 대조를 둘 다** 둔다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { needsReview, findReviewTrailer, blockMessage, RADIUS_RULES } from "./review_gate.ts";

// ── 양성: 반드시 걸려야 하는 것 ──────────────────────────────────────
test("Edge 함수 변경은 검수 대상 (배포가 따로라 조용히 미반영된다)", () => {
  const v = needsReview(["supabase/functions/toss-webhook/index.ts"]);
  assert.equal(v.required, true);
  assert.match(v.hits[0].why, /Edge|배포/);
});

test("결제·인증 경로는 검수 대상 — **폴더가 아니라 파일 이름**으로 잡는다", () => {
  // 🔴 초판은 `^src/(lib|pages)/…` 프리픽스였고 아래 5개(hooks·components)를 **전부 놓쳤다**
  //    (2026-08-14 reviewer [심각]). 게이트가 막으려던 바로 그 사고 유형이라 회귀를 박아 둔다.
  for (const p of [
    "src/lib/payStepGate.ts",
    "src/lib/payments.ts",
    "src/lib/claimStory.ts",
    "src/lib/auth.ts",
    "src/pages/Login.tsx",
    "src/pages/PreviewStory.tsx",
    // ↓ 초판 미탐 5건 — 위치가 달라서 빠졌던 것들
    "src/hooks/useAuth.ts",
    "src/hooks/useOAuthReturn.ts",
    "src/components/GoogleLoginButton.tsx",
    "src/components/KakaoLoginButton.tsx",
    "src/components/PaywallGate.tsx",
    // ↓ 인증·동의 라이브러리 — 폴더가 바뀌어도 이름으로 잡힌다
    "src/lib/socialAuthFlow.ts",
    "src/lib/kakaoAccount.ts",
    "src/lib/legalConsent.ts",
  ]) {
    assert.equal(needsReview([p]).required, true, `${p}가 검수 대상에서 빠졌다`);
  }
});

test("🔴 오탐 금지: `authorLetter`는 인증이 아니다 — 단어 경계가 없으면 걸린다", () => {
  // 오탐은 "안전한 방향"이 아니다. 정상 작업이 막히면 --no-verify가 습관이 되고 게이트가 죽는다.
  for (const p of ["src/lib/authorLetter.ts", "src/lib/authorLetter.test.ts"]) {
    assert.equal(needsReview([p]).required, false, `${p}가 오탐으로 걸렸다`);
  }
});

test("공유 디자인 토큰은 검수 대상 (한 줄이 전 화면을 바꾼다)", () => {
  assert.equal(needsReview(["src/index.css"]).required, true);
  assert.equal(needsReview(["tailwind.config.ts"]).required, true);
});

test("가드 테스트 수정은 검수 대상 — 계약을 바꾸는 일이다", () => {
  // 실제로 이번 세션에서 가드 5개를 고쳤다. "통과시키려 약화"인지 사람이 봐야 한다.
  for (const p of [
    "src/lib/launchCriticalGuards.test.ts",
    "src/lib/payStepGate.test.ts",
    "supabase/functions/_shared/clientFunnelWiring.test.ts",
    "scripts/review_gate.test.ts",
  ]) {
    assert.equal(needsReview([p]).required, true, `${p}가 검수 대상에서 빠졌다`);
  }
});

test("마이그레이션·Edge 설정도 검수 대상", () => {
  assert.equal(needsReview(["supabase/migrations/20260814_x.sql"]).required, true);
  assert.equal(needsReview(["supabase/config.toml"]).required, true);
});

// ── 음성 대조: 막으면 안 되는 것 ─────────────────────────────────────
test("문서만 바꾼 push는 통과한다 — 안 그러면 --no-verify가 습관이 된다", () => {
  const v = needsReview([
    "docs/BACKLOG.md",
    "docs/DEV-LESSONS.md",
    "docs/history/sprint-log/2026-08-14-x.md",
    "README.md",
  ]);
  assert.equal(v.required, false);
  assert.deepEqual(v.hits, []);
});

test("평범한 UI 컴포넌트는 통과한다", () => {
  const v = needsReview(["src/components/ui/TypingIndicator.tsx", "src/components/WaveDivider.tsx"]);
  assert.equal(v.required, false);
});

test("자동 백업(_versions)은 소스가 아니다 — 걸리면 안 된다", () => {
  // DEV-LESSONS L5: 확장자가 같아 모든 도구가 코드로 오해한다.
  const v = needsReview(["src/pages/_versions/PreviewStory_20260813-202801.tsx"]);
  assert.equal(v.required, false);
});

test("섞여 있으면 걸린다 — 위험 경로 하나면 충분하다", () => {
  const v = needsReview(["docs/BACKLOG.md", "src/index.css", "README.md"]);
  assert.equal(v.required, true);
  assert.equal(v.hits.length, 1, "안 걸려야 할 문서까지 hits에 들어갔다");
  assert.equal(v.hits[0].path, "src/index.css");
});

// ── 트레일러 판독 ────────────────────────────────────────────────────
test("Reviewed-by 트레일러를 읽는다 (PASS·FAIL 둘 다)", () => {
  assert.deepEqual(findReviewTrailer(["feat: x\n\nReviewed-by: reviewer (PASS)"]),
    { kind: "reviewed", detail: "reviewer (PASS)" });
  assert.equal(findReviewTrailer(["fix: y\n\nReviewed-by: reviewer (FAIL → 6건 반영)"]).kind, "reviewed");
});

test("Review-skip은 사유를 남긴다 — 기록 없는 통과를 만들지 않기 위해", () => {
  const v = findReviewTrailer(["docs: 오타\n\nReview-skip: 오탈자 1자 — 로직 무변경"]);
  assert.equal(v.kind, "skipped");
  assert.match(v.detail, /오탈자/);
});

test("여러 커밋 중 하나만 있어도 통과 — push 단위로 본다", () => {
  const v = findReviewTrailer(["wip: a", "wip: b", "fix: c\n\nReviewed-by: reviewer (PASS)"]);
  assert.equal(v.kind, "reviewed");
});

test("트레일러가 없으면 null — 본문에 '리뷰어' 단어만 있는 것은 트레일러가 아니다", () => {
  assert.equal(findReviewTrailer(["fix: reviewer가 지적한 것 반영"]).kind, null);
  assert.equal(findReviewTrailer([""]).kind, null);
});

// ── 안내문 ───────────────────────────────────────────────────────────
test("막을 때는 따라 할 수 있는 절차를 같이 낸다", () => {
  const msg = blockMessage(needsReview(["supabase/functions/toss-webhook/index.ts"]));
  assert.match(msg, /Reviewed-by:/, "고치는 방법이 안 나온다");
  assert.match(msg, /Review-skip:/, "탈출구가 안 나온다");
  assert.match(msg, /toss-webhook/, "어느 파일 때문인지 안 나온다");
  assert.match(msg, /no-verify/, "--no-verify를 쓰지 말라는 안내가 없다");
});

test("규칙마다 '왜'가 붙어 있다 — 이유 없는 차단은 무시당한다", () => {
  for (const r of RADIUS_RULES) {
    assert.ok(r.why.trim().length > 10, `이유가 비었다: ${r.pattern}`);
  }
});
