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
import { Loader2 } from "lucide-react";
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
  pending = false,
}: {
  portraitUrl?: string;
  onPay: () => void;
  onDismiss: () => void;
  problem?: ParentGateProblem;
  /**
   * [Fix round 2] 결제 버튼을 누른 뒤 `openChatCheckout`이 DB 저장을 기다리는 동안(§Critical
   * 수정 이후 이 await가 생겼다) — 참이면 버튼이 **눌러도 반응 없는 채로 몇 초 서 있는**
   * 상태가 된다. 부모가 지갑을 여는 그 순간에 "고장났나"로 읽히면 안 되고, 재탭도
   * 조용히 삼키지 말고 버튼 자체가 눌리지 않는 걸로 보여야 한다(`CheckoutSheet`의
   * `isPaying` 패턴과 동일 — 이 컴포넌트만 없었다).
   */
  pending?: boolean;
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
          disabled={pending}
          aria-busy={pending}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-70"
        >
          {/* [Fix round 2] CheckoutSheet.tsx의 isPaying 패턴과 동일 — 텍스트만 바뀌는 게
              아니라 스피너로 "지금 뭔가 하고 있다"를 준다. 이 자리는 부모가 돈을 쓰기로
              결정하는 그 순간이라 무반응이 가장 비싼 실패 모양이다. */}
          {pending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              처리 중…
            </>
          ) : (
            <>{CHAT_PAYWALL_CTA_ACTION} · {DIGITAL_PRICE_LABEL}</>
          )}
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
