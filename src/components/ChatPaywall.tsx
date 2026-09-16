/**
 * Q3 페이월 — 챗 한가운데에서 뜨는 결제 패널.
 *
 * ⚠️ 화자는 **부모**다. `PaywallGate.tsx:96-106`의 계약을 그대로 이식한다:
 *   - 캐릭터 아바타 금지
 *   - 말풍선 라운딩(rounded-[18px_18px_18px_5px]) 금지 — 꼬리가 붙는 순간 캐릭터의 말이 된다
 *   - 아이 호칭("{이름} 작가님") 금지
 * 근거: docs/audits/2026-07-31-monetization.md MON-P0-001 (EU AI Act Art.5(1)(b) pester-power)
 *
 * 🔴 [Fix round 4] **계약의 셋을 다 지켜도 같은 인상이 났다** — 그래서 넷째가 붙는다:
 *   - 안내문을 **말풍선 계열 표면**(둥근 모서리 + 자기 채움 + 가운데 정렬)에 담지 않는다.
 * 계약이 「꼬리」와 「아바타」만 금지했기 때문에, 꼬리 없는 둥근 채움 카드는 세 조항을 전부
 * 통과하면서도 챗의 시각 가족 안에 그대로 남았다(리허설 판정 B). 화자를 정하는 것은
 * 꼬리가 아니라 **그릇 전체**다. 아래 안내문 위 주석이 그 넷을 항목으로 적는다.
 *
 * 🔴 [2026-09-16 편집장 결정] **감정 연출의 담당이 바뀌었다.** 여기 있던 주인공 초상 액자를
 * 걷고 `PaywallTheater`(아직 안 켜진 조각 극장)를 세웠다.
 *
 * 편집장이 **금지선을 «얼굴과 화자»로 못박았다**(교정쇄 2판 결정 5) — 캐릭터가 얼굴을 내밀거나
 * 아이에게 말을 걸면 안 되고, 그 외 시각 연출은 자유다. 그 정의 아래에서 이 교체는 후퇴가
 * 아니라 전진이다: 위험의 원천이 얼굴이었는데 **극장에는 얼굴이 아예 없다**(아이가 고른
 * 사물뿐이고, 사물은 아무에게도 말을 걸지 않는다).
 *
 * ⚠️ 무료 구간이 사라져 이 패널의 시각 자산은 여전히 **하나뿐**이고, 그 하나가 극장이다.
 *    극장을 빼면 이 판은 순수 텍스트 영수증이 된다.
 */
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { ParentGate, type ParentGateProblem } from "./ParentGate";
import { DIGITAL_PRICE_LABEL } from "@/lib/checkoutProduct";
import { CHAT_PAYWALL_CTA_ACTION } from "@/lib/paywallCopy";
import { RefundNotice } from "./TermsConsent";
import { trackFunnel } from "@/lib/funnelClient";
import { PaywallTheater } from "./PaywallTheater";
import type { TheaterPiece } from "@/lib/pieceTheater";

/** [편집장 확정 2026-08-30 O4] 부모에게 말한다. 아이 이름을 넣지 않는다. */
export const CHAT_PAYWALL_COPY =
  "여기까지가 무료 체험이에요. 이야기를 끝까지 만들고 동화책 한 권으로 완성하려면 결제가 필요합니다.";


export const ChatPaywall = ({
  pieces,
  onPay,
  onDismiss,
  problem,
  pending = false,
  funnelScope,
  step = "gate",
  onLogin,
}: {
  /**
   * 아이가 이 이야기에서 고른 힌트 카드들 — 극장이 공전시킬 «조각».
   * 호출부가 `selectTheaterPieces(theaterPiecesFromMessages(messages))`로 만든다.
   * 빈 배열이면 극장이 스스로 렌더를 포기한다(빈 궤도는 «로딩»으로 읽힌다 — 그 파일 주석).
   */
  pieces: readonly TheaterPiece[];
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
      {/**
       * 🔴 [2026-09-16] 여기 있던 3:4 초상 액자를 극장이 대신한다 — 근거는 파일 상단 주석.
       * 한 쌍이라 따로 떼지 말 것: 액자만 빼면 이 패널의 시각 자산이 0이 된다.
       */}
      <PaywallTheater pieces={pieces} />

      {/**
       * 🔴 [Fix round 4 — 2026-09-04] **안내문을 말풍선 계열 표면에서 빼냈다.**
       *
       * round 1~3은 계약의 **문자**(아바타 없음·비대칭 라운딩 없음·아이 호칭 없음)를 지키고도
       * 같은 인상을 냈다. 리허설이 실챗에서 찍은 화면이 이유를 보여준다
       * (`docs/superpowers/plans/rehearsal-shots/on-09-paywall-in-chat-live.png`): 이 패널
       * **바로 위**가 밀리의 진짜 원형 아바타 + 진짜 말풍선이고, 그 아래에서 이 문구가
       * **둥근 모서리 · 연한 채움 · 가운데 정렬 카드**(구: `rounded-2xl bg-background text-center`)
       * 안에 앉아 있었다. 같은 세로축에서 같은 «둥근 채움 덩어리 + 가운데 글»이 한 번 더
       * 반복되면, 여섯 살은 그것을 **밀리가 한 번 더 말한 것**으로 읽는다. 초상을 다시
       * 액자화해도 안 풀린 이유가 이것이다 — 문제는 얼굴이 아니라 **말을 담는 그릇**이었다.
       *
       * 그래서 그릇을 없앤다. 이 문단이 챗의 시각 가족에서 이탈하는 축 넷:
       *   ① **라운딩 0** — 챗의 모든 발화체(AI 버블 `rounded-[18px…]` · 사용자 버블 ·
       *      힌트 카드 `rounded-2xl`, DESIGN §7.4·§7.5)는 예외 없이 둥글다.
       *   ② **채움 0** — 자기 배경이 없다. 부모 패널의 `bg-card` 위에 글자만 놓인다.
       *      말풍선은 «면»이고, 이건 면이 아니다.
       *   ③ **가운데 정렬 아님(`text-left`)** — 발화는 가운데로 모이고, 고지·약관·영수증은
       *      왼쪽에 붙는다. 오른쪽 끝이 들쭉날쭉한 것(ragged right)이 문서의 표식이다.
       *   ④ **전폭 가로줄(`-mx-5 self-stretch border-y`)** — 말풍선은 **절대** 담는 그릇의
       *      벽에 닿지 않는다(항상 안쪽으로 떠 있다). 패널 좌우 패딩을 음수 마진으로 상쇄해
       *      경계선을 패널 벽까지 밀면, 그 순간 이것은 «누군가의 말»이 아니라 **화면의 한 구획**
       *      = 설정 화면의 안내 행·영수증의 항목줄이 된다. `self-stretch`인 이유는 부모가
       *      `items-center`라 `w-full`로는 폭이 안 늘고 오른쪽으로 삐져나가기 때문이다.
       *
       * ⚠️ 되돌리지 말 것 — 특히 «가독성을 위해» 다시 카드로 감싸는 절충. 그게 정확히
       *    round 1~3이 한 일이고, 시각 언어가 화자를 결정한다(PaywallGate.tsx:96-106).
       * ⚠️ 문구 자체는 편집장 확정본(`CHAT_PAYWALL_COPY`)이라 손대지 않는다.
       *    바꾼 것은 **그릇뿐**이다.
       */}
      <p className="-mx-5 self-stretch border-y border-border px-5 py-3.5 text-left text-sm leading-relaxed text-ink break-keep">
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
