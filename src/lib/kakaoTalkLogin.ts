import { supabase } from "@/integrations/supabase/client";
import {
  KAKAO_JS_KEY, KAKAO_SDK_INTEGRITY, KAKAO_SDK_URL, parseKakaoAuthorize,
} from "@/lib/kakaoTalkLoginCore";

/**
 * 카카오톡 앱으로 바로 로그인 — 판정·근거는 `kakaoTalkLoginCore.ts` 머리 주석.
 *
 * 흐름: Supabase가 만든 authorize 주소(PKCE 포함, 브라우저에 검증값 저장됨) → 중계 함수 `kakao-authorize`가
 *       서버에서 한 번 따라가 카카오 주소(redirect_uri·state·scope)를 돌려준다(브라우저는 교차 출처 리다이렉트를 못 읽는다)
 *       → `Kakao.Auth.authorize({ throughTalk: true, redirectUri, state, scope })` → 카카오톡 → Supabase 콜백 → 종전과 같은 복귀.
 *
 * 🔴 **어느 단계든 실패하면 false** — 호출부는 종전 웹 로그인으로 그대로 간다. 로그인이 막히는 일은 없다.
 */
type KakaoSdk = {
  isInitialized: () => boolean;
  init: (key: string) => void;
  Auth: { authorize: (o: { redirectUri: string; state?: string; scope?: string; throughTalk?: boolean }) => void };
  /** [2026-10-26] 카카오톡 공유 — 같은 SDK(2.7.6)에 들어 있다. 앱 설정에 공유가 꺼져 있으면 없을 수 있어 선택. */
  Share?: { sendDefault: (o: Record<string, unknown>) => void };
};

let sdkPromise: Promise<KakaoSdk | null> | null = null;

function loadKakaoSdk(timeoutMs = 6000): Promise<KakaoSdk | null> {
  const w = window as unknown as { Kakao?: KakaoSdk };
  if (w.Kakao) return Promise.resolve(w.Kakao);
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = KAKAO_SDK_URL;
    s.integrity = KAKAO_SDK_INTEGRITY;
    s.crossOrigin = "anonymous";
    s.async = true;
    const timer = setTimeout(() => resolve(null), timeoutMs);
    s.onload = () => { clearTimeout(timer); resolve(w.Kakao ?? null); };
    s.onerror = () => { clearTimeout(timer); sdkPromise = null; resolve(null); };
    document.head.appendChild(s);
  });
  return sdkPromise;
}

/** 로그인 화면이 열릴 때 미리 받아 두면 버튼을 누른 뒤 기다림이 준다. */
export function prefetchKakaoSdk(): void {
  void loadKakaoSdk();
}

export async function handOffToKakaoTalk(supabaseAuthorizeUrl: string): Promise<boolean> {
  try {
    const [sdk, relay] = await Promise.all([
      loadKakaoSdk(),
      supabase.functions.invoke("kakao-authorize", { body: { url: supabaseAuthorizeUrl } }),
    ]);
    if (!sdk || relay.error) return false;
    const params = parseKakaoAuthorize((relay.data as { location?: string } | null)?.location);
    if (!params) return false;
    if (!sdk.isInitialized()) sdk.init(KAKAO_JS_KEY);
    sdk.Auth.authorize({ ...params, throughTalk: true });
    return true;
  } catch (e) {
    console.warn("[kakao-talk] 앱 로그인 실패 — 웹 로그인으로:", e instanceof Error ? e.message : e);
    return false;
  }
}

/**
 * [2026-10-26 리포트 공유] 카카오톡 공유(피드 템플릿) — 로그인과 같은 SDK·같은 앱 키를 쓴다.
 * 🔴 실패하면 false — 호출부가 폰 공유 창·링크 복사로 넘어간다(공유가 막혀 화면이 멈추는 일은 없다).
 * 이미지는 카카오가 가져갈 수 있는 **절대 주소의 jpg/png** 여야 한다(webp 는 안 그려질 수 있다).
 */
export async function shareToKakao(o: { title: string; description: string; imageUrl: string; url: string; buttonTitle: string }): Promise<boolean> {
  try {
    const sdk = await loadKakaoSdk();
    if (!sdk) return false;
    if (!sdk.isInitialized()) sdk.init(KAKAO_JS_KEY);
    if (!sdk.Share?.sendDefault) return false;
    sdk.Share.sendDefault({
      objectType: 'feed',
      content: { title: o.title, description: o.description, imageUrl: o.imageUrl, link: { mobileWebUrl: o.url, webUrl: o.url } },
      buttons: [{ title: o.buttonTitle, link: { mobileWebUrl: o.url, webUrl: o.url } }],
    });
    return true;
  } catch {
    return false;
  }
}
