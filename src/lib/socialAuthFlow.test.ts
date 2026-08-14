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
  parseOAuthError,
  isAuthEmailLanding,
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

// ── chooseSocialFlow는 제거됐다 (2026-08-02, ADR-0031) ─────────────────────
// 판정의 두 갈래(link=익명 작업물 보존 / signin=세션 교체)는 익명 세션이 있을 때만
// 의미가 있었다. 익명이 사라져 판정이 상수로 무너졌고, 남는 답은 언제나 signInWithOAuth다.
// 관련 테스트 7건(순수 판정 4 + 게이트 ON/OFF 3)이 함께 사라졌다 — 검증할 분기가 없다.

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

test("[배선] Login에 진짜 로그인 경로가 있다", () => {
  const src = readFileSync(join(srcDir, "pages/Login.tsx"), "utf8");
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

/**
 * 🔴 [③-B 2026-08-14] 옛 가드는 **"결제 화면도 왕복 전에 표식을 남긴다"** 였다.
 *
 * 그 왕복(결제 시트 → 카카오 `linkIdentity` → 복귀)은 **익명 세션에 카카오 신원을 붙이는**
 * 경로였다. 익명이 폐기되면서(가입 API 422 · `signInAnonymously` 호출부 0건) 시작점인
 * 계정 생성 단계가 사라졌고, `linkIdentity` 호출도 함께 없어졌다.
 *
 * 표식(`writeSocialLoginMark`)의 계약 자체는 **살아 있다** — 로그인 화면의 소셜 왕복이
 * 그대로 쓴다(위 테스트들이 지킨다). 사라진 것은 "결제 화면에서 출발하는 왕복"뿐이다.
 *
 * 🚫 되살리려면 익명 로그인 재도입 결정이 선행이다(ADR-0024 §2).
 */
test("🚫 [③-B] 결제 화면에서 출발하는 소셜 왕복이 없다 (익명 폐기로 제거)", () => {
  // ⚠️ 주석을 걷어내고 본다 — 위 설명 주석이 같은 낱말을 담고 있어 원문 grep은 자기 자신에 걸린다.
  const src = readFileSync(join(srcDir, "pages/PreviewStory.tsx"), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
  assert.ok(
    !src.includes("auth.linkIdentity("),
    "결제 화면에 linkIdentity가 되살아났다 — 그건 익명 세션에 신원을 붙이는 장치다",
  );
  assert.ok(
    !src.includes("KAKAO_RESUME_KEY"),
    "결제 화면에 카카오 복귀 표식이 되살아났다 — 쓰는 곳이 없으면 영원히 안 도는 코드가 된다",
  );
});

test("[배선] TopNav 로그인이 돌아올 곳을 알려준다", () => {
  const src = readFileSync(join(srcDir, "components/TopNav.tsx"), "utf8");
  assert.ok(/\/login\?returnTo=/.test(src), "TopNav 로그인에 returnTo가 없다 — 성공해도 랜딩으로 간다");
});

test("[배선] Login의 소셜은 signInWithOAuth 하나뿐 — linkIdentity가 되살아나면 실패", () => {
  // [2026-08-02 교체] 옛 계약은 "gateEnabled를 네 판정에 전부 주입할 것"이었다. 그 판정들이
  // 모두 사라졌으므로(chooseSocialFlow · anonymousLossWarning ×3) 주입할 대상이 없다.
  // 지금 지켜야 하는 것은 **로그인 화면에 link 갈래가 되살아나지 않는 것**이다 —
  // 되살아나면 ADR-0029가 고친 사고(소셜 가입자 전원 로그인 불가)가 그대로 재발한다.
  const src = readFileSync(join(srcDir, "pages/Login.tsx"), "utf8");
  assert.ok(src.includes("signInWithOAuth"), "Login.tsx에 진짜 로그인 경로가 없다");
  assert.ok(
    !/auth\.linkIdentity\(/.test(src),
    "로그인 화면에 linkIdentity가 되살아났다 — 이미 그 소셜로 가입한 사람이 항상 거절된다",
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

/* ── 인증 메일 착지 경로 보호 (2026-08-03 실사고) ──────────────────────────────── */

test("🔒 /reset-password는 소셜 복귀 처리가 가로채지 않는다", () => {
  // 실측 재현: 만료된 재설정 링크가 이 주소로 되돌아온다.
  //   https://littletale.co.kr/reset-password#error=access_denied&error_code=otp_expired
  // 이걸 소셜 실패로 읽으면 비밀번호를 잊은 부모가 "소셜 로그인에 실패했어요"를 보고 막힌다.
  assert.equal(isAuthEmailLanding("/reset-password"), true);
  assert.equal(isAuthEmailLanding("/reset-password/"), true, "트레일링 슬래시도 같은 화면이다");
  // 음성 대조 — 소셜이 실제로 돌아오는 경로는 계속 처리돼야 한다.
  for (const p of ["/login", "/", "/my-library", "/story-studio/preview", "/reset-password-x"]) {
    assert.equal(isAuthEmailLanding(p), false, `${p}까지 막으면 소셜 실패가 다시 침묵한다`);
  }
  assert.equal(isAuthEmailLanding(null), false);
});

test("🔒 훅이 그 경로에서 실제로 조기 반환한다 (판정만 있고 배선이 없으면 무의미)", () => {
  const src = readFileSync(new URL("../hooks/useOAuthReturn.ts", import.meta.url), "utf8");
  assert.match(
    src,
    /if\s*\(\s*isAuthEmailLanding\(window\.location\.pathname\)\s*\)\s*return;/,
    "조기 반환이 사라졌다 — 만료된 재설정 링크가 다시 소셜 실패로 오분류된다",
  );
  // 조기 반환은 parseOAuthError **앞**이어야 한다. 뒤면 표식이 이미 쓰여 유령 배너가 남는다.
  assert.ok(
    src.indexOf("isAuthEmailLanding(") < src.indexOf("parseOAuthError("),
    "조기 반환이 parseOAuthError 뒤로 밀렸다 — 소셜 실패 표식이 먼저 쓰인다",
  );
});

test("🔒 만료 화면이 도달 가능하고 만료를 만료라고 말한다", () => {
  const src = readFileSync(new URL("../pages/ResetPassword.tsx", import.meta.url), "utf8");
  assert.match(src, /error_code"\)\s*===\s*"otp_expired"/, "만료 판정이 사라졌다");
  assert.match(src, /링크가 만료됐어요/, "만료 전용 문구가 사라졌다");
  assert.match(src, /새 링크 받기/, "여기서 나가는 길이 사라지면 막다른 화면이 된다");
});
