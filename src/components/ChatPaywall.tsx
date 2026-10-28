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
 * 🔴 [2026-09-16 편집장 결정] **감정 연출의 담당이 바뀌었다.** 주인공 초상 액자를 걷고
 * `PaywallChosenCards`(아이가 고른 카드 한 줄, **정지**)를 세웠다.
 *
 * 금지선은 «얼굴»이 아니라 **«아이에게 말 거는 시각 언어 전부»**다 — 편집장 재판정이자
 * 이 리포 정본과 같은 선이다(`docs/audits/patches/MON-P0-001.md` "시각 언어가 화자를
 * 결정한다" · "호칭 자체가 아니라 **아이를 향해 말하는 것**이 문제다").
 * 그래서 얼굴을 빼는 것만으로는 부족하고, **아이의 보상 어휘**(마법진·공전·별가루·반짝임)도
 * 이 자리에 못 온다. 자세한 경위·기각된 초안은 `PaywallChosenCards` 파일 주석과 그 판례.
 *
 * ⚠️ 무료 구간이 사라져 이 패널의 시각 자산은 여전히 **하나뿐**이고, 그 하나가 이 줄이다.
 *    빼면 이 판은 순수 텍스트 영수증이 된다.
 */
import { Loader2 } from "lucide-react";
import { CheckoutValueStack } from "./CheckoutValueStack";
import {
  DIGITAL_PRICE_LABEL,
  CHAT_PAYWALL_FREE_PRICE_LINE,
  CHAT_PAYWALL_PRICE_LINE,
  CHAT_PAYWALL_FREE_CTA,
} from "@/lib/checkoutProduct";
import { FREE_BOOK_OFFERED } from "@/lib/freeBookOffered";
import { useFreeBookOffer } from "@/hooks/useFreeBookOffer";
import { CHAT_PAYWALL_CTA_ACTION } from "@/lib/paywallCopy";
import { RefundNotice } from "./TermsConsent";
import { trackFunnel } from "@/lib/funnelClient";
import { PaywallChosenCards } from "./PaywallChosenCards";
import type { TheaterPiece } from "@/lib/pieceTheater";

/**
 * [편집장 확정 2026-08-30 O4] 부모에게 말한다. 아이 이름을 넣지 않는다.
 *
 * 🔴 **[2026-10-15 편집장 판정 ⑶-A] 「결제가 필요합니다」를 걷었다.** 바로 아래 가격 줄이
 * 「동화책 한 권 끝까지 무료」를 말해서, **같은 패널 안에서 두 줄이 싸우고 있었다.**
 *
 * ⚠️ **판정은 한 문장이었는데 이 자리는 세 상태다** — 이 줄은 `step` 분기 **위**에 있어
 *    비로그인·로그인·판정중 모두가 본다(AI 가 결정 브리프에 그 사실을 안 적었다). 판정 문구
 *    「계속 만들려면 로그인이 필요해요」를 **그대로 한 줄에 쓰면 로그인한 부모에게 거짓**이다.
 *    그래서 판정의 근거(「실제로 다음에 일어나는 일을 말한다」)를 상태별로 지킨다:
 *      · 비로그인 → 판정 문구 그대로. 다음에 일어나는 일이 **정말 로그인**이다.
 *      · 로그인됨·판정중 → 로그인은 끝났고 무료냐 결제냐는 **다음 화면(시트)** 이 정한다.
 *        여기서 어느 쪽도 약속하지 않는다 — 약속하면 시트에서 거짓이 된다.
 *    되돌리려면 두 상수를 한 줄로 합치면 된다(소비처 1곳).
 */
export const CHAT_PAYWALL_COPY =
  "여기까지가 무료 체험이에요. 이야기를 끝까지 만들고 동화책 한 권으로 완성해 볼까요?";

/** 비로그인 전용 — 판정 ⑶-A 의 문구 그대로. */
export const CHAT_PAYWALL_COPY_LOGIN =
  "여기까지가 무료 체험이에요. 이야기를 끝까지 만들고 동화책 한 권으로 완성하려면 로그인이 필요해요.";


/**
 * 🔴 **「무료」를 말할 수 있는가 — 두 분기가 서로 다른 근거를 쓴다.** (ADR-0068 · B 묶음)
 *
 * · **비로그인(`step === "login"`)** — 자격의 축이 **계정**이라 서버가 답할 수 없다. 그래서
 *   가격 줄은 **낙관적으로** 무료를 말한다(A1 과 같은 자리 · 편집장 판정 「유지」). 못 받는
 *   계정이면 결제 시트가 402 로 되돌린다.
 * · **로그인됨(`step === "gate"`)** — 서버가 답할 수 있다. 그래서 버튼은 **서버가 명시로
 *   참이라 할 때만** 무료를 말한다. 모르거나(조회 실패) 못 받으면 오늘과 같은 결제 문구다 —
 *   아는데도 무료라고 말하면 바로 다음 화면(시트)에서 거짓이 된다.
 */
export const ChatPaywall = ({
  pieces,
  onPay,
  onDismiss,
  pending = false,
  funnelScope,
  step = "gate",
  onLogin,
}: {
  /**
   * 아이가 이 이야기에서 고른 힌트 카드들 — 이 패널의 **유일한 시각 자산**이다.
   * 호출부가 `selectTheaterPieces(theaterPiecesFromMessages(messages))`로 만든다.
   * 빈 배열이면 `PaywallChosenCards`가 스스로 줄을 안 그린다(빈 칸만 있는 줄은 «로딩»으로
   * 읽힌다 — 그 파일 주석). **선택 인자로 바꾸지 말 것**: 호출부가 잊으면 이 패널이
   * 조용히 순수 텍스트 영수증이 된다.
   */
  pieces: readonly TheaterPiece[];
  onPay: () => void;
  onDismiss: () => void;
  /**
   * 🔴 [ADR-0053 D2] **로그인 → 부모 게이트 → 결제.** 이 prop이 boolean이 아닌 이유:
   *
   * 상태가 셋이다 — `"wait"`(세션 해석 중) · `"login"`(비로그인) · `"gate"`(로그인됨).
   * boolean(`needsLogin`)으로 표현하면 `wait`이 **반드시 어느 한쪽으로 접히고**, 둘 다 나쁘다:
   *   - 로그인 쪽으로 접으면 → **세션 있는 부모가 첫 프레임에 로그인을 또 요구받는다.**
   *     `payStepGate.ts`와 `chatEntryGate.ts`가 «감사 P0-5»라는 이름으로 **두 번** 기록해 둔
   *     바로 그 사고다(`useAuth`는 loading 동안 `isLoggedIn`을 false로 계산한다).
   *   - 게이트 쪽으로 접으면 → 비로그인 부모가 어른 확인을 통과한 뒤에야 로그인을 만난다.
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
  /* 🔴 **`gate`(로그인됨) 분기의 버튼만** 이 값을 쓴다 — 비로그인 쪽은 낙관적이라 안 본다
     (위 머리 주석). `'loading'`·`'unavailable'` 은 둘 다 거짓이다: 모르는 것을 무료로 접으면
     바로 다음 화면(결제 시트)에서 거짓이 된다. */
  const { offer: freeOffer } = useFreeBookOffer();
  /* 🪦 [ADR-0072] 무료 한 권 은퇴 — 서버 답이 무엇이든 결제 문구다(두 겹: 훅도 retired 를 준다). */
  const freeEligible = FREE_BOOK_OFFERED && typeof freeOffer === "object" && freeOffer.eligible === true;

  return (
    /**
     * 🔴 [폭 상한 2026-09-15 편집장] `mx-auto max-w-md`가 없으면 데스크탑에서 **864px**이 된다.
     *
     * 이 컴포넌트엔 반응형 분기가 한 줄도 없어 폭이 전부 부모(챗 입력 영역 래퍼,
     * `StoryStudio` `max-w-2xl lg:max-w-4xl`)에서 온다 — 모바일 358px 배치가 lg에서 2.4배로
     * 늘어나고, 그러면 결제 버튼이 **버튼이 아니라 864px 코랄 띠**로 읽힌다(실측 2026-09-15:
     * 1200×687에서 패널이 화면 폭의 72%·면적의 42%를 흰 면으로 덮어 무대 아트를 죽였다).
     * 적용 후 실측: 패널 448px(37%) · CTA 406×44(줄바꿈 0) · 모바일 358px 불변.
     *
     * ⚠️ **부모 래퍼를 좁히지 말 것** — 그 컨테이너는 선택지 카드(`ChoiceCards`)와 공유라
     *    같이 좁아진다. 폭 제어는 이 컴포넌트가 스스로 가진다.
     * 편집장 요청 «≈460px»를 Tailwind 스케일의 이웃 값 `max-w-md`(448px)로 앉혔다 — 차이 2.6%.
     *    (초안은 이 선택의 근거로 미감 헌장 법3·법4를 들었는데 **틀린 인용이라 뺐다** — 그 둘은
     *     비스케일 *반경·간격*을 재는 자이지 폭을 다루지 않고, 형제인 `ChoiceCards`가 이미
     *     `lg:max-w-[80%]` 임의값을 쓴다. 검수 지적 2026-09-15.)
     * ⚠️ 안내문의 `-mx-5 self-stretch border-y`(아래)는 «패널 벽까지 닿는 구획»이 화자 계약
     *    4번째 조항이다. 폭이 줄어 그 줄이 짧아져도 **카드로 되감싸지 말 것** — 테스트는
     *    클래스만 보므로 초록이어도 인상이 바뀔 수 있다(설계검토 2026-09-15 경고).
     */
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
      {/**
       * 🔴 [2026-09-16] 여기 있던 3:4 초상 액자를 **아이가 고른 카드 한 줄**이 대신한다.
       * 한 쌍이라 따로 떼지 말 것: 액자만 빼면 이 패널의 시각 자산이 0이 된다.
       * 왜 «움직이는 극장»이 아니라 «정지한 줄»인지는 `PaywallChosenCards` 파일 주석.
       */}
      <PaywallChosenCards pieces={pieces} />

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
       *    바꾼 것은 **그릇뿐**이다. (문구는 2026-10-15 판정 ⑶-A 로 갱신 — 그 상수 주석 참조.)
       */}
      <p className="-mx-5 self-stretch border-y border-border px-5 py-3.5 text-left text-sm leading-relaxed text-ink break-keep">
        {step === "login" ? CHAT_PAYWALL_COPY_LOGIN : CHAT_PAYWALL_COPY}
      </p>

      {/**
       * 🔴 [2026-09-16 편집장 지시 · 결정 6] **가격이 덧셈보다 먼저 온다.**
       *
       * 종전엔 `ParentGate`(받아올림 덧셈)가 이 자리를 먼저 차지해서, 부모가 화면에서
       * 처음 보는 것이 «17 + 63 =»이었다 — **가격도 CTA도 덧셈을 풀기 전에는 DOM에 없었다**
       * (실측 2026-09-15: `priceVisible:false` · `ctaVisible:false`). 무엇을 사는지 모르는
       * 채로 시험을 치는 화면이었고, 그것이 「전환하고 싶지 않다」의 가장 큰 항이었다.
       *
       * 지금 순서: **무엇을 받는지(가치 스택) → 얼마인지(CTA) → 누르면 그때 어른 확인.**
       * 어른 확인의 목적(아이 단독 결제 차단)은 결제 **직전**에 서도 그대로 달성된다.
       *
       * ⚠️ 🔴 **어른 확인은 사라진 것이 아니라 결제 시트로 옮겨갔다.** `CheckoutSheet`가
       *    `variant === "chatPaywall"`일 때 `ParentalGate`(2초 꾹 누르기)가 아니라
       *    **`ParentGate`(곱셈구구 6~9단 · ADR-0056)** 를 쓴다. 둘은 이름 한 글자 차이의 **다른 장치**이고,
       *    ADR-0053 D6이 «꾹누르기로 통일하지 않는다»를 이미 기각해 뒀다(민법 5조 ·
       *    EU UCPD 부칙 I 28항). 시트 쪽 주석과 `chatPaywallFlow.test.tsx`가 그 계약을 잠근다.
       */}
      <CheckoutValueStack variant="chatPaywall" />

      {step === "wait" ? (
        /* 🔴 세션 해석 중 — 로그인도 결제도 보여주지 않는다. 여기서 성급히 하나를 고르면
           위 `step` 주석의 두 사고 중 하나가 난다. 곧 확정되므로 자리만 지킨다. */
        <div
          className="flex min-h-[44px] w-full items-center justify-center text-sm text-muted-foreground"
          aria-live="polite"
        >
          잠시만요…
        </div>
      ) : step === "login" ? (
        <>
          {/**
            * 🔴 **가격은 버튼 «위»에 온다** (편집장 확정 2026-10-06 — 목업 셋을 보고 「안 2」).
            *
            * ## 두 세션이 같은 구멍을 같은 날 고쳤다
            *
            * 비로그인 분기에만 금액이 없었다 — 아래 결제 분기는 `… · ₩9,900` 을 말하는데
            * 이쪽은 「로그인하고 이어서 만들기」 하나뿐이라, **금액을 알려면 계정을 먼저
            * 만들어야** 했다(라이브 실측: 이 화면 글자 전체에서 `9,900` **0건**).
            *
            * 먼저 머지된 판은 **버튼 «안»**에 붙였다(`… · ₩9,900`). 그 뒤 편집장이
            * 목업 셋을 보고 **버튼 «위» 한 줄**을 골랐다. 그래서 이 판이 그것을 대체한다.
            * 버린 이유: 버튼 안에 넣으면 글자가 길어져 좁은 폰에서 두 줄이 되고,
            * 가격과 행동이 한 덩어리라 **「가격을 읽고 → 결정」 순서가 흐려진다.**
            * 위 한 줄은 「무엇을 → 얼마에 → 누른다」를 지킨다 —
            * 이 파일 위쪽 2026-09-16 지시(**「가격이 덧셈보다 먼저 온다」**)와 같은 결이다.
            *
            * ## 먼저 머지된 판이 적어 둔 근거 (그대로 살린다)
            *
            * ⑴ **비용 비대칭** — 벽에서 이탈하면 버리는 돈이 68원인데, 시트까지 끌고 와서
            *    이탈하면 **계정 1건이 영구 생성**되고 초상 업로드·DB row 가 이미 났다.
            * ⑵ **금지선은 「숫자」가 아니라 「누구의 면인가」**다(MON-P0-001: 잠금 지면은
            *    감정만, 결제 CTA 는 부모 영역). 이 패널은 라운딩 0 · 전폭 가로줄로
            *    **영수증의 시각 가족**에 속한다.
            * ⑶ **가격은 모일 수 없어 수집 루프가 생기지 않는다** — 재화(이용권)와 다르고,
            *    묶음 축과도 별개다(그 결정은 «권당 가격»만 금지하고 단품은 대상이 아니다).
            *    ⚠️ 그 결정을 **번호로 인용하지 않는다** — 해당 ADR 은 아직 main 에 없다.
            *       없는 기록을 근거로 적으면 다음 검수자를 오도한다(검수 지적).
            *
            * ## 두 가지 함정
            * ⚠️ **아래 결제 분기에는 이 줄을 넣지 않는다.** 그쪽 버튼이 이미
            *    `… · ₩9,900` 을 달고 있어, 넣으면 같은 숫자가 두 번 보인다.
            * ⚠️ 항목 **안쪽** 공백은 NBSP 다. 일반 공백이면 한국어 `break-keep` 이
            *    거기서 줄을 끊어 낱말 하나가 혼자 다음 줄로 떨어진다(`paywallCopy.ts` 주석).
            */}
          {/* 🔴 [2026-10-14 · ADR-0068] 한 줄 **전체**가 `checkoutProduct` 의 상수 하나다.
              종전엔 앞머리·금액·접미 셋을 여기서 조립했는데, 첫 권이 무료가 되면서 **금액이
              줄의 끝으로 이동**했다(「… 끝까지 무료 · 다음 책부터 ₩9,900」) — 조립 순서를
              화면이 쥐면 문구를 고칠 때마다 JSX 를 건드려야 하고, NBSP 가 어느 항목에
              속하는지가 두 파일로 갈린다. */}
          <p className="mb-2 text-center text-xs font-semibold text-foreground break-keep">
            {/* 🪦 [ADR-0072] 무료 한 권 은퇴 — 낙관적 무료 약속 대신 값과 「한 번 결제로 끝」. */}
            {FREE_BOOK_OFFERED ? CHAT_PAYWALL_FREE_PRICE_LINE : CHAT_PAYWALL_PRICE_LINE}
          </p>
          <button
            type="button"
            onClick={() => {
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
        </>
      ) : (
        <button
          type="button"
          onClick={() => {
            /**
             * 🔴 [계측 2026-09-16 · 결정 7] **이 단계의 «의미»가 바뀌었다.**
             * 종전 `chat_paywall_gate_passed`는 «부모가 덧셈을 풀었다»였는데, 덧셈이 시트로
             * 옮겨가면서 여기서 잴 수 있는 것은 **«결제하기를 눌렀다»**다. 이름은 유지한다 —
             * 바꾸면 `track-funnel` 재배포가 필요하고(화이트리스트), 그걸 빠뜨리면 새 단계가
             * **조용히 0**이 된다(점화 체크리스트가 «가장 놓치기 쉬운 항목»으로 지목한 자리).
             * 대신 `docs/DASHBOARD.md`의 라벨을 **함께** 고쳤다 — 이름과 뜻이 갈리면
             * 계기판을 읽는 사람이 오독한다.
             *
             * dedup 스코프는 분모(`shown`)와 **같은 것**을 쓴다 — 근거는 funnelScope prop 주석.
             */
            void trackFunnel(
              "chat_paywall_gate_passed",
              funnelScope ? `chat_paywall_gate_passed:${funnelScope}` : undefined,
            );
            onPay();
          }}
          disabled={pending}
          aria-busy={pending}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-70"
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
            /* 🔴 무료로 받을 수 있으면 **금액을 달지 않는다** — 돈이 안 나가는 버튼이다.
               모르거나 못 받으면 오늘과 같다(위 머리 주석의 두 번째 갈래). */
            freeEligible ? (
              <>{CHAT_PAYWALL_FREE_CTA}</>
            ) : (
              <>{CHAT_PAYWALL_CTA_ACTION} · {DIGITAL_PRICE_LABEL}</>
            )
          )}
        </button>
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
