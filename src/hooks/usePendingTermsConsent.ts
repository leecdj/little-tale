/**
 * usePendingTermsConsent — 소셜 로그인 왕복 후 **동의 기록을 마무리**한다 (ADR-0028).
 *
 * 왜 앱 루트인가: 소셜 복귀 착지점은 로그인 화면이 아니라 `returnTo`(대개 `/story-studio/new`)다.
 * 로그인 화면에 두면 그 화면을 다시 지나지 않는 정상 경로에서 **영영 실행되지 않는다.**
 * 그래서 앱 루트(`App.tsx`)에 둔다 — 어느 경로로 복귀하든 한 번은 지나는 유일한 자리다.
 *
 * 🔴 **정식 세션일 때만 기록한다.** 익명이면 소셜 연결이 실패·취소된 것이고, 그 상태로 기록하면
 * 사라질 익명 계정에 동의가 붙는다(유령 기록). 표식은 그때도 소비된다 — 남겨 두면 다음 로그인이
 * 동의하지 않은 채로 기록될 수 있다.
 *
 * 실패는 조용하다. 기록 실패로 로그인·챗을 막지 않는다 — 그 경우 결제 화면이 다시 묻는다.
 */
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { consumePendingTermsConsent, hasPendingTermsConsentMark } from "@/lib/pendingTermsConsent";
import { recordTermsAgreement } from "@/lib/legalConsent";

export function usePendingTermsConsent() {
  useEffect(() => {
    let cancelled = false;

    const finish = async () => {
      const store = typeof sessionStorage !== "undefined" ? sessionStorage : undefined;
      /**
       * 🔴 표식이 없으면 **여기서 끝난다 — 서버 왕복 0회**(2026-08-04).
       * 이 훅은 앱 루트라 모든 페이지 로드에서 돈다. 전엔 표식 유무와 무관하게 `getUser()`를
       * 먼저 쳤고, supabase-js가 auth 작업을 락으로 줄 세우는 탓에 그 왕복이 **그 페이지의
       * 모든 데이터 조회 앞에 머리로 섰다**(책장 실측: stories 조회가 1271ms까지 시작 못 함).
       * 소셜 복귀는 세션당 많아야 한 번인데 비용은 매 로드가 내고 있었다.
       *
       * ⚠️ 아래 "세션을 먼저 확인한다"는 규율은 그대로다 — 여기서는 **보기만** 하고(소비 아님),
       * 소비는 여전히 세션 조회가 성공한 뒤에 한다.
       */
      if (!hasPendingTermsConsentMark(store)) return;
      // 세션을 **먼저** 확인한다 — 표식 소비가 세션 조회보다 앞서면, 조회가 실패했을 때
      // 표식만 사라지고 기록은 안 되는 조합이 생긴다.
      const { data, error } = await supabase.auth.getUser();
      if (cancelled) return;
      const user = error ? null : data?.user;
      if (!user) return; // 세션 미확정 — 표식을 남겨 둔다(다음 마운트에서 재시도)

      if (!consumePendingTermsConsent(store, Date.now())) return;
      if (user.is_anonymous) return; // 연결 실패·취소 — 표식만 소비하고 기록은 하지 않는다

      const rec = await recordTermsAgreement();
      if (!rec.ok) console.error("[legal] 소셜 가입 동의 기록 실패(흐름은 계속):", rec.error);
    };

    void finish();
    return () => { cancelled = true; };
  }, []);
}
