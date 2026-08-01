/**
 * socialAuthFlow.test.ts — "소셜로 가입한 사람이 소셜로 다시 로그인할 수 있다"의 불변식.
 *
 * 이게 뚫리면 재방문자 전원이 로그인 불가가 된다(2026-08-01 프로덕션 사고 — 소셜 가입자는
 * 비밀번호가 없어 이메일 경로도 막혀 있어서 **완전 잠김**이었다).
 *
 * 순수 함수만 잠그면 소용없다 — 호출부가 옛 `linkIdentity` 고정이면 똑같이 깨진다.
 * 그래서 **배선까지 함께 잠근다**(`payStepGate.test.ts`와 같은 모델).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import {
  chooseSocialFlow,
  parseOAuthError,
  classifyOAuthFailure,
  socialReturnMessage,
  writeSocialLoginMark,
  readSocialLoginMark,
  clearSocialLoginMark,
  SOCIAL_MARK_KEY,
  SOCIAL_MARK_TTL_MS,
} from "./socialAuthFlow.ts";

const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");

/** 최소 sessionStorage 대역 — 순수 테스트라 브라우저 API를 못 쓴다. */
function fakeStore(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    _map: map,
  };
}

// ── chooseSocialFlow ──────────────────────────────────────────────────────

test("잃을 것이 없으면 진짜 로그인 — 신규·기존 양쪽 다 동작하는 유일한 흐름", () => {
  assert.equal(chooseSocialFlow({ localStoryCount: 0 }), "signin");
});

test("만들던 책이 있으면 연결 — uid 보존이 우선(소실은 되돌릴 수 없다)", () => {
  assert.equal(chooseSocialFlow({ localStoryCount: 1 }), "link");
  assert.equal(chooseSocialFlow({ localStoryCount: 7 }), "link");
});

test("'이미 가입됨'으로 돌아온 재시도는 책이 있어도 로그인 — 연결은 정의상 또 실패한다", () => {
  assert.equal(chooseSocialFlow({ localStoryCount: 3, forceSignIn: true }), "signin");
  assert.equal(chooseSocialFlow({ localStoryCount: 0, forceSignIn: true }), "signin");
});

test("개수를 셀 수 없으면 보존 쪽으로 기운다 — 안전한 실패 방향", () => {
  assert.equal(chooseSocialFlow({ localStoryCount: NaN }), "link");
  assert.equal(chooseSocialFlow({ localStoryCount: undefined as unknown as number }), "link");
});

// ── parseOAuthError ───────────────────────────────────────────────────────

test("실측 착지 주소를 그대로 읽는다 (2026-08-01 프로덕션)", () => {
  const search =
    "?error=server_error&error_code=identity_already_exists" +
    "&error_description=Identity+is+already+linked+to+another+user";
  const hash =
    "#error=server_error&error_code=identity_already_exists" +
    "&error_description=Identity+is+already+linked+to+another+user&sb=";
  const err = parseOAuthError(search, hash);
  assert.equal(err?.kind, "identity_already_exists");
  assert.equal(err?.raw, "identity_already_exists");
});

test("프래그먼트에만 있어도 읽는다 — GoTrue가 양쪽에 싣는다", () => {
  assert.equal(parseOAuthError("", "#error=access_denied")?.kind, "cancelled");
  assert.equal(parseOAuthError("?error_code=email_not_confirmed", "")?.kind, "email_not_confirmed");
});

test("정상 복귀에는 아무 반응도 하지 않는다 — 오탐은 멀쩡한 로그인을 막는다", () => {
  assert.equal(parseOAuthError("", ""), null);
  assert.equal(parseOAuthError("?code=abc123", "#sb="), null);
  assert.equal(parseOAuthError(null, undefined), null);
});

test("모르는 코드는 unknown으로 떨어지되 null이 되지는 않는다 — 침묵이 이 사고의 본체였다", () => {
  const err = parseOAuthError("?error_code=some_new_code", "");
  assert.equal(err?.kind, "unknown");
  assert.equal(err?.raw, "some_new_code");
  assert.equal(classifyOAuthFailure("bad_oauth_state"), "unknown");
});

test("문구에 GoTrue 원문이 새지 않는다 (W2-5)", () => {
  for (const kind of ["identity_already_exists", "email_not_confirmed", "cancelled", "unknown"] as const) {
    const msg = socialReturnMessage(kind, "kakao");
    assert.ok(!/[a-z]+_[a-z]+/.test(msg), `원문 코드 노출: ${msg}`);
    assert.ok(msg.includes("카카오"));
  }
  assert.ok(socialReturnMessage("cancelled", "google").includes("구글"));
});

// ── 표식 ──────────────────────────────────────────────────────────────────

test("표식 왕복 — provider와 returnTo가 살아 돌아온다", () => {
  const store = fakeStore();
  writeSocialLoginMark(store, { provider: "kakao", returnTo: "/story-studio/preview", at: 1000 });
  const mark = readSocialLoginMark(store, 1000 + 60_000);
  assert.equal(mark?.provider, "kakao");
  assert.equal(mark?.returnTo, "/story-studio/preview");
  assert.equal(mark?.failure, undefined);
});

test("만료·시계역행·손상은 전부 null — 옛 표식으로 엉뚱한 안내를 하지 않는다", () => {
  const store = fakeStore();
  writeSocialLoginMark(store, { provider: "google", returnTo: null, at: 1000 });
  assert.equal(readSocialLoginMark(store, 1000 + SOCIAL_MARK_TTL_MS + 1), null);
  assert.equal(readSocialLoginMark(store, 999), null);

  assert.equal(readSocialLoginMark(fakeStore({ [SOCIAL_MARK_KEY]: "{broken" }), 0), null);
  assert.equal(readSocialLoginMark(fakeStore({ [SOCIAL_MARK_KEY]: '{"provider":"kakao"}' }), 1), null); // at 없음
  assert.equal(readSocialLoginMark(fakeStore(), 0), null);
});

test("provider를 모르면 표식을 버리지 않고 null로 강등한다 — 침묵보다 낫다", () => {
  const junk = fakeStore({ [SOCIAL_MARK_KEY]: '{"provider":"naver","at":1,"returnTo":"/x"}' });
  const mark = readSocialLoginMark(junk, 1);
  assert.equal(mark?.provider, null);
  assert.equal(mark?.returnTo, "/x");
  assert.ok(socialReturnMessage("unknown", null).includes("소셜"));
});

test("failure는 아는 값만 통과한다", () => {
  const store = fakeStore();
  writeSocialLoginMark(store, {
    provider: "kakao", returnTo: null, at: 5, failure: "identity_already_exists",
  });
  assert.equal(readSocialLoginMark(store, 5)?.failure, "identity_already_exists");

  const junk = fakeStore({ [SOCIAL_MARK_KEY]: '{"provider":"kakao","at":5,"failure":"lol"}' });
  assert.equal(readSocialLoginMark(junk, 5)?.failure, undefined);
});

test("clear는 실제로 지운다 — 남으면 다음 로그인에 옛 배너가 뜬다", () => {
  const store = fakeStore();
  writeSocialLoginMark(store, { provider: "kakao", returnTo: null, at: 0 });
  clearSocialLoginMark(store);
  assert.equal(readSocialLoginMark(store, 0), null);
});

// ── 배선 가드 ─────────────────────────────────────────────────────────────

test("[배선] Login이 chooseSocialFlow로 흐름을 고른다 — linkIdentity 고정이면 사고 재발", () => {
  const src = readFileSync(join(srcDir, "pages/Login.tsx"), "utf8");
  assert.ok(src.includes("chooseSocialFlow"), "Login.tsx가 chooseSocialFlow를 쓰지 않는다");
  assert.ok(src.includes("signInWithOAuth"), "Login.tsx에 진짜 로그인 경로가 없다");
});

test("[배선] Login이 redirectTo를 **항상** 지정한다 — 없으면 Site URL(랜딩)로 튕긴다", () => {
  const src = readFileSync(join(srcDir, "pages/Login.tsx"), "utf8");
  // 옛 코드: `options: returnTo ? { redirectTo: … } : undefined`
  assert.ok(
    !/returnTo\s*\?\s*\{\s*redirectTo/.test(src),
    "redirectTo가 returnTo 유무에 조건부다 — returnTo 없는 경로가 랜딩으로 착지한다",
  );
});

test("[배선] 앱 루트가 OAuth 실패 수신부를 물고 있다 — 이게 없으면 다시 침묵한다", () => {
  const src = readFileSync(join(srcDir, "App.tsx"), "utf8");
  assert.ok(src.includes("useOAuthReturn"), "App.tsx에 useOAuthReturn 배선이 없다");
});

test("[배선] Login은 **실패 표식일 때만** returnTo를 폴백으로 쓴다", () => {
  // reviewer 지적 2026-08-01: 성공한 왕복의 표식은 착지가 로그인 화면이 아니라 소비되지 않고
  // TTL(15분)까지 남는다. 조건 없이 폴백으로 쓰면 같은 탭의 다음 로그인이 옛 목적지로 끌려간다.
  const src = readFileSync(join(srcDir, "pages/Login.tsx"), "utf8");
  assert.match(
    src,
    /m\?\.failure\s*\?\s*m\.returnTo\s*:\s*null/,
    "표식 returnTo 폴백에 failure 조건이 없다 — 옛 성공 시도의 목적지가 샌다",
  );
});

test("[배선] 성공 왕복이면 수신부가 남은 표식을 거둔다", () => {
  const src = readFileSync(join(srcDir, "hooks/useOAuthReturn.ts"), "utf8");
  assert.match(
    src,
    /!stale\.failure[\s\S]{0,80}clearSocialLoginMark/,
    "성공 복귀에서 표식을 안 거둔다 — 다음 로그인에 옛 목적지가 남는다",
  );
});

test("[배선] 결제 화면도 왕복 전에 표식을 남긴다 — 실패해도 결제로 돌아와야 한다", () => {
  // 이 버튼은 link 고정이라 재가입자에게는 반드시 실패한다. 표식이 없으면 수신부가 returnTo를
  // 몰라 /login으로만 보내고, 로그인해도 /my-library에 떨어져 20분짜리 결제 맥락이 사라진다.
  const src = readFileSync(join(srcDir, "pages/PreviewStory.tsx"), "utf8");
  assert.match(src, /writeSocialLoginMark\(/, "결제 화면이 왕복 표식을 남기지 않는다");
  const at = src.indexOf("writeSocialLoginMark(");
  const call = src.indexOf("auth.linkIdentity(");
  assert.ok(at > 0 && call > 0 && at < call, "표식이 linkIdentity 호출보다 뒤에 있다 — 이미 떠난 뒤다");
  assert.match(src, /clearSocialLoginMark\(/, "떠나지 못했을 때 표식을 거두지 않는다(고아 표식)");
});

test("[배선] TopNav 로그인이 돌아올 곳을 알려준다", () => {
  const src = readFileSync(join(srcDir, "components/TopNav.tsx"), "utf8");
  assert.ok(/\/login\?returnTo=/.test(src), "TopNav 로그인에 returnTo가 없다 — 성공해도 랜딩으로 간다");
});

// ── 채팅 진입 게이트 ON (2026-08-01 실사용 지적) ────────────────────────────
// 로그아웃한 재방문자는 익명 세션 + 로컬 기록 N권이다(signOut이 기록을 안 지운다).
// 그걸 "잃을 것 있음"으로 읽어 link를 고르면 GoTrue가 identity_already_exists로
// 튕겨서 **매번 두 번 눌러야** 로그인된다. 게이트 ON에서는 익명이 만든 책이 없다.

test("🔴 게이트 ON이면 로컬 기록이 있어도 로그인 — 2번 클릭의 근원을 끊는다", () => {
  assert.equal(chooseSocialFlow({ localStoryCount: 7, gateEnabled: true }), "signin");
});

test("게이트 ON은 판정 불가(NaN)도 로그인 — 보존할 익명 작업이 정의상 없으므로", () => {
  assert.equal(chooseSocialFlow({ localStoryCount: NaN, gateEnabled: true }), "signin");
});

test("게이트 OFF(롤백)에서는 옛 판정 그대로 — flag 하나로 완전 원복", () => {
  for (const gateEnabled of [false, undefined]) {
    assert.equal(
      chooseSocialFlow({ localStoryCount: 2, gateEnabled }),
      "link",
      `gateEnabled=${gateEnabled}에서 link가 사라졌다 — 롤백 시 익명 작업이 소실된다`,
    );
  }
});

test("[배선] Login이 세 판정 전부에 게이트 flag를 넘긴다 — 하나만 빠져도 그 경로가 옛 동작", () => {
  const src = readFileSync(join(srcDir, "pages/Login.tsx"), "utf8");
  assert.match(src, /const chatGateEnabled = isChatLoginGateEnabled\(\)/);
  // chooseSocialFlow 1건 + anonymousLossWarning 3건(로그인·소셜·재설정) = 4건
  const injected = src.match(/gateEnabled:\s*chatGateEnabled/g) ?? [];
  assert.equal(
    injected.length,
    4,
    `gateEnabled 주입이 ${injected.length}건이다 — chooseSocialFlow 1 + anonymousLossWarning 3 = 4여야 한다`,
  );
});

test("[배선] 라우트가 채팅 진입을 집행한다 — 홈 클릭만 막으면 직접 URL로 샌다", () => {
  const src = readFileSync(join(srcDir, "App.tsx"), "utf8");
  assert.match(src, /resolveChatEntryGate/, "App이 게이트 판정을 안 쓴다 — 직접 URL 구멍");
  assert.match(
    src,
    /path="\/story-studio\/:id\?"\s+element=\{<StoryStudioRoute\s*\/>\}/,
    "story-studio 라우트가 가드를 거치지 않는다",
  );
  // authLoading 동안 리다이렉트하면 로그인한 사용자가 매번 튕긴다 — wait 분기 필수
  assert.match(src, /gate === "wait"/, "authLoading 대기 분기가 없다(로그인 사용자 튕김)");
});
