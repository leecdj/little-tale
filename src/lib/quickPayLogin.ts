/**
 * [2026-10-10 «결제 3단계 이내»] 로그인 안 한 1분 책 손님의 결제 = ① 시트에서 고르고 «카카오로 계속» → ② 카톡 확인
 * → ③ 돌아오면 바로 토스 결제창. 종전엔 «로그인 필요» 창 → 로그인 화면 → 카카오 → 복귀 → 곱셈 문제 → 고르고 동의
 * → 결제창(7걸음)이었다.
 *
 * 이 파일이 갖는 것은 둘이다.
 *  - (`quickPayAuto.ts`) 왕복을 넘어 «무엇을 사려 했나»를 들고 가는 표식(`quick_pay_auto_v1`) — 돌아온 화면이 시트를 다시 묻지 않고
 *    바로 결제창을 연다. 오래된 표식은 버린다(어제 누른 것이 오늘 결제창을 띄우면 안 된다).
 *  - 카카오 로그인 출발 — `Login.startSocial`과 같은 길(동의 표식 → 폰이면 카톡 앱 → 실패하면 웹 로그인).
 */
import { supabase } from "@/integrations/supabase/client";
import { markTermsConsentPending, clearPendingTermsConsent } from "@/lib/pendingTermsConsent";
import { handOffToKakaoTalk } from "@/lib/kakaoTalkLogin";
import { shouldHandOffToKakaoTalk, KAKAO_TALK_DIRECT_ENABLED } from "@/lib/kakaoTalkLoginCore";
import { QUICK_PAY_AUTO_KEY } from "@/lib/quickPayAuto";

/**
 * 카카오로 로그인하러 떠난다. 떠나면 돌아오지 않는다(true를 기다릴 일이 없다).
 * 떠나지 못했으면 표식을 거두고 false — 시트가 오류를 보여 준다.
 * 버튼 누름이 곧 약관 동의다(버튼 아래 `TermsClickNotice` · ADR-0028의 표식 → 앱 루트 기록 길).
 */
export async function startKakaoForQuickPay(returnPath: string): Promise<boolean> {
  const store = typeof sessionStorage !== "undefined" ? sessionStorage : undefined;
  markTermsConsentPending(store, Date.now());
  const redirectTo = `${window.location.origin}${returnPath}`;
  try {
    if (KAKAO_TALK_DIRECT_ENABLED && shouldHandOffToKakaoTalk(navigator.userAgent)) {
      const { data: talk, error: talkErr } = await supabase.auth.signInWithOAuth({
        provider: "kakao", options: { redirectTo, skipBrowserRedirect: true },
      });
      if (!talkErr && talk?.url) {
        if (await handOffToKakaoTalk(talk.url)) return true;
        window.location.assign(talk.url);
        return true;
      }
    }
    const { error } = await supabase.auth.signInWithOAuth({ provider: "kakao", options: { redirectTo } });
    if (!error) return true;
    console.error("[quickPay] kakao signin failed:", error.message);
  } catch (e) {
    console.error("[quickPay] kakao signin threw:", e instanceof Error ? e.message : e);
  }
  clearPendingTermsConsent(store);
  try { store?.removeItem(QUICK_PAY_AUTO_KEY); } catch { /* noop */ }
  return false;
}
