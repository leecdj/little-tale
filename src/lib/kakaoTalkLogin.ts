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
