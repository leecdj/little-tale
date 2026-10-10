import { test } from "node:test";
import assert from "node:assert/strict";
import { inAppBrowserName, isMobileUA, isOurKakaoAuthorizeUrl, parseKakaoAuthorize, shouldHandOffToKakaoTalk } from "./kakaoTalkLoginCore.ts";

const IPHONE_SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const IG_IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0.0.0";
const FB_ANDROID = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/480.0.0.0]";
const KAKAO_IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.9.0";
const MAC_CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129 Safari/537.36";

test("폰·태블릿만 카카오톡 앱으로 — 데스크탑은 종전 웹 로그인", () => {
  assert.equal(isMobileUA(IPHONE_SAFARI), true);
  assert.equal(isMobileUA(FB_ANDROID), true);
  assert.equal(isMobileUA(MAC_CHROME), false);
});

test("앱 안 브라우저 — 인스타·페북은 잡고, 카카오톡 안은 잡지 않는다", () => {
  assert.equal(inAppBrowserName(IG_IOS), "인스타그램");
  assert.equal(inAppBrowserName(FB_ANDROID), "페이스북");
  assert.equal(inAppBrowserName(KAKAO_IOS), null);
  assert.equal(inAppBrowserName(IPHONE_SAFARI), null);
});

test("카카오 주소에서 SDK 값 꺼내기 — 다른 호스트·콜백이 아닌 주소·state 없음은 거절", () => {
  const ok = "https://kauth.kakao.com/oauth/authorize?client_id=x&redirect_uri=https%3A%2F%2Flittletale.supabase.co%2Fauth%2Fv1%2Fcallback&response_type=code&scope=account_email%20profile_image&state=abc";
  assert.deepEqual(parseKakaoAuthorize(ok), {
    redirectUri: "https://littletale.supabase.co/auth/v1/callback", state: "abc", scope: "account_email profile_image",
  });
  assert.equal(parseKakaoAuthorize(ok.replace("kauth.kakao.com", "evil.example.com")), null);
  assert.equal(parseKakaoAuthorize(ok.replace("%2Fauth%2Fv1%2Fcallback", "%2Fsteal")), null);
  assert.equal(parseKakaoAuthorize(ok.replace("&state=abc", "")), null);
  assert.equal(parseKakaoAuthorize(null), null);
  assert.equal(parseKakaoAuthorize("not a url"), null);
});

test("중계는 우리 Supabase의 카카오 authorize만 받는다", () => {
  const hosts = ["your-project-ref.supabase.co", "littletale.supabase.co"];
  assert.equal(isOurKakaoAuthorizeUrl("https://your-project-ref.supabase.co/auth/v1/authorize?provider=kakao&redirect_to=x", hosts), true);
  assert.equal(isOurKakaoAuthorizeUrl("https://your-project-ref.supabase.co/auth/v1/authorize?provider=google", hosts), false);
  assert.equal(isOurKakaoAuthorizeUrl("https://evil.supabase.co/auth/v1/authorize?provider=kakao", hosts), false);
  assert.equal(isOurKakaoAuthorizeUrl("http://littletale.supabase.co/auth/v1/authorize?provider=kakao", hosts), false);
});

test("카카오톡으로 넘기는 건 폰 브라우저에서만 — 인스타 앱 안은 그 자리에서(사파리로 튕기지 않게)", () => {
  const IG = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22A3354 Instagram 350.0.0.0.0 (iPhone15,2; iOS 18_0; ko_KR)";
  const TALK = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.8.5";
  const ANDROID_FB = "Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/450.0]";
  assert.equal(shouldHandOffToKakaoTalk(IPHONE_SAFARI), true);
  assert.equal(shouldHandOffToKakaoTalk(IG), false);
  assert.equal(shouldHandOffToKakaoTalk(TALK), false);
  assert.equal(shouldHandOffToKakaoTalk(ANDROID_FB), false);
  assert.equal(shouldHandOffToKakaoTalk("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Safari/605.1.15"), false);
});
