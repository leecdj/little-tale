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
import { PORTRAIT_ASPECT_CSS, PORTRAIT_FIT_CLASS } from "@/lib/portraitAspect";

/** [편집장 확정 2026-08-30 O4] 부모에게 말한다. 아이 이름을 넣지 않는다. */
export const CHAT_PAYWALL_COPY =
  "여기까지가 무료 체험이에요. 이야기를 끝까지 만들고 동화책 한 권으로 완성하려면 결제가 필요합니다.";

export const ChatPaywall = ({
  portraitUrl,
  onPay,
  onDismiss,
  problem,
  pending = false,
  funnelScope,
  step = "gate",
  onLogin,
}: {
  portraitUrl?: string;
  onPay: () => void;
  onDismiss: () => void;
  problem?: ParentGateProblem;
  /**
   * 🔴 [ADR-0053 D2] **로그인 → 부모 게이트 → 결제.** 이 prop이 boolean이 아닌 이유:
   *
   * 상태가 셋이다 — `"wait"`(세션 해석 중) · `"login"`(비로그인) · `"gate"`(로그인됨).
   * boolean(`needsLogin`)으로 표현하면 `wait`이 **반드시 어느 한쪽으로 접히고**, 둘 다 나쁘다:
   *   - 로그인 쪽으로 접으면 → **세션 있는 부모가 첫 프레임에 로그인을 또 요구받는다.**
   *     `payStepGate.ts`와 `chatEntryGate.ts`가 «감사 P0-5»라는 이름으로 **두 번** 기록해 둔
   *     바로 그 사고다(`useAuth`는 loading 동안 `isLoggedIn`을 false로 계산한다).
   *   - 게이트 쪽으로 접으면 → 비로그인 부모가 덧셈을 푼 뒤에야 로그인을 만난다.
   *
   * 기본값이 `"gate"`인 이유: 이 컴포넌트를 단독으로 렌더하는 테스트·검수 하네스가 있고,
   * 그 경우 종전 동작이 안전한 기본값이다.
   */
  step?: "wait" | "login" | "gate";
  /** `step === "login"`에서만 쓰인다. 표식을 심고 `/login`으로 보내는 것은 호출부 책임. */
  onLogin?: () => void;
  /**
   * 🔴 [Fix round 3 — 계측 단위] 이 페이월 노출의 dedup 스코프. 부모(`StoryStudio`)가
   * `chat_paywall_shown`을 쏠 때 얼린 값을 그대로 받아, 분자(`gate_passed`·`dismissed`)가
   * **분모와 같은 단위**로 세지게 한다. 없으면 `trackFunnel`의 기본 키(단계 이름 = 탭 세션
   * 단위)로 떨어져, 한 탭에서 두 이야기가 페이월을 만났을 때 분자·분모가 서로 다른 것을
   * 센다(근거 = `StoryStudio`의 `chatPaywallFunnelScopeRef` 주석).
   * 선택 인자인 이유: 이 컴포넌트를 단독으로 렌더하는 테스트·검수 하네스가 있고,
   * 그 경우 종전 동작(단계 이름 dedup)이 안전한 기본값이다.
   */
  funnelScope?: string;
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
        /**
         * 🔴 [점화 Phase 1 Task 4 — 2026-09-04 편집장 판정 → Fix round 1 강화] "말하는
         * 얼굴"이 아니라 "만들어지는 책"으로 읽히게 액자화한다 — MON-P0-001(초상+말풍선
         * 배치가 «캐릭터가 결제를 조른다»로 읽혀 이전 페이월을 통째로 뜯어낸 전례) 재발
         * 방지. 계약(아바타·비대칭 라운딩·아이 호칭 금지)은 파일 상단 주석·
         * ChatPaywall.test.tsx 그대로다.
         *
         * 🔴 [Fix round 1 — 검수 지적] **첫 시도는 액자가 사실상 안 보였다.** `bg-card`
         * 위에 `bg-card` 액자를 border-border(1px)·shadow-sm로 얹었더니 부모 패널과 색이
         * 같아 윤곽이 죽었고, 아래 전폭 안내 카드와 짝지어 다시 "얼굴+말풍선 한 쌍"으로
         * 읽혔다(검수자 표현: "매치드 페어"). 처방 셋:
         *   ① **배경을 실제로 다르게** — 액자는 `bg-muted`(HSL L 94%), 부모 패널은
         *      `bg-card`(L 100%), 안내 카드는 `bg-background`(L 97%) — 세 층이 서로
         *      다른 톤이라 액자가 "이 패널에 놓인 별도의 사물"로 보인다(매트보드처럼
         *      사진을 감싸는 여백을 `p-1.5`로 줘 매트지 위에 얹힌 인화지처럼 보이게 함).
         *   ② **테두리·그림자를 올린다** — `border-2`(1px→2px)·`shadow-md`(sm→md, 물리적
         *      으로 들려 있는 느낌).
         *   ③ **크기·간격으로 짝을 깬다** — 초상 높이를 32→28로 줄여 전폭 안내 카드와
         *      시각적 비중이 같지 않게 하고, `mb-1`로 안내 카드와의 간격을 부모의
         *      `gap-4`보다 더 벌린다(같은 gap이면 "같은 층위의 두 조각"으로 읽힌다).
         * 라운딩은 `rounded-xl` 하나뿐이라 네 모서리가 대칭이다(비대칭 반경 = 말풍선
         * 꼬리 금지, ChatPaywall.test.tsx의 classListHasAsymmetricRadius가 계속 잠근다).
         *
         * 캡션은 화면에 새 산문을 얹지 않는다 — 편집장이 정확한 문구를 낼 예정이라
         * 그때까지 보류한다(코디네이터 2026-09-04). 대신 `alt`에
         * `CharacterRevealParcel.tsx`가 이미 쓰는 것과 같은 어휘("주인공 모습")를 그대로
         * 옮겨 접근성 트리에서만 "이것은 이야기의 주인공이다"를 말한다 — 시각 신호(액자)는
         * 아이가, 이름(alt)은 스크린리더로 듣는 부모가 받는다. 어느 쪽도 아이를 부르지 않는다.
         * 비율·담는 방식은 리빌 편지와 같은 상수(`portraitAspect.ts`).
         */
        <div className="mb-1 rounded-xl border-2 border-border bg-muted p-1.5 shadow-md">
          <div className="overflow-hidden rounded-lg">
            <img
              src={portraitUrl}
              alt="주인공 모습"
              className={`h-28 ${PORTRAIT_FIT_CLASS} bg-card`}
              style={{ aspectRatio: PORTRAIT_ASPECT_CSS }}
            />
          </div>
        </div>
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
      ) : step === "wait" ? (
        /* 🔴 세션 해석 중 — 로그인도 게이트도 보여주지 않는다. 여기서 성급히 하나를 고르면
           위 `step` 주석의 두 사고 중 하나가 난다. 곧 확정되므로 자리만 지킨다. */
        <div
          className="flex min-h-[44px] w-full items-center justify-center text-sm text-muted-foreground"
          aria-live="polite"
        >
          잠시만요…
        </div>
      ) : step === "login" ? (
        <button
          type="button"
          onClick={() => {
            // 분모(`shown`)와 **같은 스코프**를 쓴다 — 근거는 `funnelScope` prop 주석.
            // 이 값이 없으면 «로그인 요구가 먹는 비용»을 잴 수 없다(ADR-0053 §0).
            void trackFunnel(
              "chat_paywall_login_started",
              funnelScope ? `chat_paywall_login_started:${funnelScope}` : undefined,
            );
            onLogin?.();
          }}
          className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
        >
          로그인하고 이어서 만들기
        </button>
      ) : (
        <ParentGate
          onPass={() => {
            setPassed(true);
            // 부모 게이트 통과 = 어른이 실제로 관여했다. shown 대비 비율이 게이트 난이도의 실측이다.
            // dedup 스코프는 분모(shown)와 **같은 것**을 쓴다 — 근거는 funnelScope prop 주석.
            void trackFunnel(
              "chat_paywall_gate_passed",
              funnelScope ? `chat_paywall_gate_passed:${funnelScope}` : undefined,
            );
          }}
          problem={problem}
        />
      )}

      {/* [Fix round 1, 2026-09-04] 이 컴포넌트는 태생부터 챗 페이월 전용이라 variant를
          고정으로 준다 — 기본값("legacy")에 맡기면 여기서도 레거시 문장이 뜬다. */}
      <RefundNotice variant="chatPaywall" />

      {/* 🔴 탭 영역 44px 이상 — TermsConsent.tsx:49-51의 처방과 동일: 글자 크기(text-xs)는
          그대로 두고 min-h+padding으로 탭 높이만 키운다. patch 전엔 무패딩 text-xs로
          실효 높이가 약 16px였다(Apple HIG 44pt / Material 48dp 미달). */}
      <button
        type="button"
        onClick={() => {
          // "나중에 할게요". dismissed/shown이 높으면 Q3이 이르다는 뜻이다.
          void trackFunnel(
            "chat_paywall_dismissed",
            funnelScope ? `chat_paywall_dismissed:${funnelScope}` : undefined,
          );
          onDismiss();
        }}
        className="inline-flex min-h-[44px] items-center justify-center px-2 text-xs text-muted-foreground underline underline-offset-2"
      >
        나중에 할게요
      </button>
    </div>
  );
};
