/**
 * kakaoTalkLoginCore.ts — 카카오톡 앱으로 바로 로그인(«원탭»)의 **순수 판정** (노드 테스트용).
 *
 * [2026-10-10 편집장 피드백 «카카오 로그인이 병목 — 다른 곳은 원탭인데 여기선 일일이 입력해야 한다»]
 * 원인(실측): Supabase OAuth는 카카오 **웹 로그인 화면**(accounts.kakao.com)을 거친다. 폰에서 그 화면은
 * 위에 «카카오톡으로 로그인» 버튼, 아래에 아이디·비밀번호 칸을 함께 띄워 «입력해야 하는 곳»으로 읽히고,
 * 인스타그램 앱 안 브라우저에서는 카카오톡이 잘 안 열려 결국 입력하게 된다.
 * 해법: 카카오 JS SDK `Kakao.Auth.authorize({ throughTalk: true })` — 웹 화면을 건너뛰고 **카카오톡 앱을 바로** 연다.
 * 인가 코드는 그대로 Supabase 콜백으로 가고(같은 redirect_uri · state), 세션 교환은 종전과 같다.
 */

/** 카카오 «JavaScript 키» — 브라우저에 노출되는 **공개 키**다(비밀 아님). 웹 도메인은 카카오 콘솔에 등록돼 있다(편집장 2026-10-10). */
export const KAKAO_JS_KEY: string = import.meta.env?.VITE_KAKAO_JS_KEY ?? "";
/**
 * 🔴 [2026-10-10 실기 KOE006 «등록하지 않은 리다이렉트 URI»] 카카오 새 콘솔은 **JavaScript 키에 리다이렉트 URI를 따로** 등록한다 —
 * Supabase 콜백(https://littletale.supabase.co/auth/v1/callback)이 REST 키에만 있어 카카오톡 앱 로그인이 거절됐다.
 * 콘솔에 등록할 때까지 꺼 뒀다가, 같은 날 편집장이 JavaScript 키 리다이렉트 URI에 등록 → 다시 켬.
 * 다시 KOE006이 나면 여기만 false로(종전 웹 로그인으로 즉시 돌아간다).
 */
export const KAKAO_TALK_DIRECT_ENABLED = true;
export const KAKAO_SDK_URL = "https://t1.kakaocdn.net/kakao_js_sdk/2.7.6/kakao.min.js";
/** SRI — 2026-10-10 내려받아 계산. SDK 버전을 올리면 다시 계산한다. */
export const KAKAO_SDK_INTEGRITY = "sha384-WAtVcQYcmTO/N+C1N+1m6Gp8qxh+3NlnP7X1U7qP6P5dQY/MsRBNTh+e1ahJrkEm";

/** 카카오톡 앱으로 넘길 만한 기기인가 — 폰·태블릿만. 데스크탑은 종전 웹 로그인(QR 포함)이 낫다. */
export function isMobileUA(ua: string): boolean {
  return /Android|iPhone|iPad|iPod/i.test(ua);
}

/**
 * 카카오톡 앱으로 넘길 것인가 — 폰 브라우저(사파리·크롬)에서만.
 * 🔴 [2026-10-10 편집장 실기 «인스타 앱 안에서 누르니 아이디·비밀번호 화면»] 인스타그램 같은 앱 안 브라우저에서는 카카오톡을
 * 못 열고 **사파리로 튕겨 나가** 거기서 카카오 로그인 화면이 떴다(앱 안에 남아 있던 카카오 로그인 기록을 못 쓰고, 돌아와도
 * 로그인 검증값·만들던 책은 앱 안 브라우저에 있다). 앱 안에서는 그 자리에서 카카오 웹 로그인으로 — 사주아이와 같은 길.
 * 카카오톡 안 브라우저도 넘기지 않는다(카카오가 그 안에서 바로 로그인시켜 준다).
 */
export function shouldHandOffToKakaoTalk(ua: string): boolean {
  return isMobileUA(ua) && !/KAKAOTALK/i.test(ua) && inAppBrowserName(ua) === null;
}

/**
 * 앱 안 브라우저(인스타그램·페이스북·스레드·라인) — 구글은 이 안에서 로그인을 **막는다**(disallowed_useragent).
 * 카카오톡 앱 안 브라우저는 제외 — 거기서는 카카오 로그인이 오히려 가장 매끄럽다.
 */
export function inAppBrowserName(ua: string): string | null {
  if (/KAKAOTALK/i.test(ua)) return null;
  if (/Instagram/i.test(ua)) return "인스타그램";
  if (/Barcelona|Threads/i.test(ua)) return "스레드";
  if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)) return "페이스북";
  if (/\bLine\//i.test(ua)) return "라인";
  return null;
}

export interface KakaoAuthorizeParams {
  redirectUri: string;
  state: string;
  scope: string;
}

/** Supabase가 카카오로 보내는 주소(kauth.kakao.com/oauth/authorize?...)에서 SDK에 넘길 값을 꺼낸다. 이상하면 null. */
export function parseKakaoAuthorize(location: string | null | undefined): KakaoAuthorizeParams | null {
  if (!location) return null;
  let u: URL;
  try { u = new URL(location); } catch { return null; }
  if (u.protocol !== "https:" || u.hostname !== "kauth.kakao.com" || u.pathname !== "/oauth/authorize") return null;
  const redirectUri = u.searchParams.get("redirect_uri") ?? "";
  const state = u.searchParams.get("state") ?? "";
  const scope = u.searchParams.get("scope") ?? "";
  if (!redirectUri.startsWith("https://") || !redirectUri.endsWith("/auth/v1/callback") || !state) return null;
  return { redirectUri, state, scope };
}

/** 중계 함수가 받아도 되는 주소인가 — 우리 Supabase의 카카오 authorize만. */
export function isOurKakaoAuthorizeUrl(url: string, allowedHosts: readonly string[]): boolean {
  let u: URL;
  try { u = new URL(url); } catch { return false; }
  return u.protocol === "https:" && allowedHosts.includes(u.hostname)
    && u.pathname === "/auth/v1/authorize" && u.searchParams.get("provider") === "kakao";
}
