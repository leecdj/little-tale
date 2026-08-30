/**
 * Q3 페이월 — 챗 한가운데에서 뜨는 결제 패널.
 *
 * ⚠️ 화자는 **부모**다. `PaywallGate.tsx:96-106`의 계약을 그대로 이식한다:
 *   - 캐릭터 아바타 금지
 *   - 말풍선 라운딩(rounded-[18px_18px_18px_5px]) 금지 — 꼬리가 붙는 순간 캐릭터의 말이 된다
 *   - 아이 호칭("{이름} 작가님") 금지
 * 근거: docs/audits/2026-07-31-monetization.md MON-P0-001 (EU AI Act Art.5(1)(b) pester-power)
 *
 * 감정 연출은 주인공 초상(ADR-0045 리빌 편지)이 담당한다 — 무료 구간이 사라져
 * 이것이 유일한 시각 자산이다.
 */
import { useState } from "react";
import { ParentGate, type ParentGateProblem } from "./ParentGate";
import { DIGITAL_PRICE_LABEL } from "@/lib/checkoutProduct";
import { CHAT_PAYWALL_CTA_ACTION } from "@/lib/paywallCopy";
import { RefundNotice } from "./TermsConsent";
import { trackFunnel } from "@/lib/funnelClient";

/** [편집장 확정 2026-08-30 O4] 부모에게 말한다. 아이 이름을 넣지 않는다. */
export const CHAT_PAYWALL_COPY =
  "여기까지가 무료 체험이에요. 이야기를 끝까지 만들고 동화책 한 권으로 완성하려면 결제가 필요합니다.";

export const ChatPaywall = ({
  portraitUrl,
  onPay,
  onDismiss,
  problem,
}: {
  portraitUrl?: string;
  onPay: () => void;
  onDismiss: () => void;
  problem?: ParentGateProblem;
}) => {
  const [passed, setPassed] = useState(false);

  return (
    <div className="flex w-full flex-col items-center gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
      {portraitUrl && (
        <img
          src={portraitUrl}
          alt=""
          className="h-32 w-24 rounded-xl object-cover"
        />
      )}

      {/* 안내 카드 — 말풍선이 아니다. 라운딩은 rounded-2xl만 쓴다. */}
      <p className="w-full rounded-2xl border border-border bg-background px-3.5 py-2.5 text-center text-sm leading-snug text-ink break-keep">
        {CHAT_PAYWALL_COPY}
      </p>

      {passed ? (
        <button
          type="button"
          onClick={onPay}
          className="w-full rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
        >
          {CHAT_PAYWALL_CTA_ACTION} · {DIGITAL_PRICE_LABEL}
        </button>
      ) : (
        <ParentGate
          onPass={() => {
            setPassed(true);
            // 부모 게이트 통과 = 어른이 실제로 관여했다. shown 대비 비율이 게이트 난이도의 실측이다.
            void trackFunnel("chat_paywall_gate_passed");
          }}
          problem={problem}
        />
      )}

      <RefundNotice />

      {/* 🔴 탭 영역 44px 이상 — TermsConsent.tsx:49-51의 처방과 동일: 글자 크기(text-xs)는
          그대로 두고 min-h+padding으로 탭 높이만 키운다. patch 전엔 무패딩 text-xs로
          실효 높이가 약 16px였다(Apple HIG 44pt / Material 48dp 미달). */}
      <button
        type="button"
        onClick={() => {
          // "나중에 할게요". dismissed/shown이 높으면 Q3이 이르다는 뜻이다.
          void trackFunnel("chat_paywall_dismissed");
          onDismiss();
        }}
        className="inline-flex min-h-[44px] items-center justify-center px-2 text-xs text-muted-foreground underline underline-offset-2"
      >
        나중에 할게요
      </button>
    </div>
  );
};
