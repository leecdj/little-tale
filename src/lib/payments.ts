/**
 * 결제 게이트웨이 추상화 — 단일 진입점.
 *
 * 흐름: env 키 → SDK 로드 → 결제 UI → successUrl/failUrl 리다이렉트 →
 *       착지에서 `paymentKey·orderId·amount`를 confirm-payment Edge로 전달(서버 검증).
 *
 * 서버측 승인(payment_status='paid')은 반드시 confirm-payment Edge(service role)가 담당한다 —
 * 이 모듈은 "결제 UI 결과"만 반환하고, DB 마킹은 하지 않는다(권한 분리).
 *
 * ## 경로가 둘인 이유 — 토스는 키 유형으로 연동 방식을 강제한다 (2026-08-13)
 *
 * 토스 공식 FAQ: *"결제위젯 연동 시에는 **결제위젯 연동 키**를, 결제창 및 브랜드페이 API 개별
 * 연동 시에는 **API 개별 연동 키**를 사용해야 합니다."* 두 키는 발급처가 다르고 서로 호환되지
 * 않는다 — `_gck_`(위젯) / `_ck_`(API 개별). 그래서 연동 방식을 코드 상수로 고르면 안 되고,
 * **주입된 키가 무엇인지**로 골라야 한다. `isWidgetClientKey()`가 그 판정이다.
 *
 *   `_gck_` 키 → 결제위젯(`widgets`)  — 신청한 결제수단 4종이 모두 노출된다(토스 권장 연동)
 *   `_ck_`  키 → 결제창(`payment`)    — 카드 단독. 위젯 전환 이전의 경로이자 롤백 경로
 *   키 없음  → mock                    — 키 미주입 환경(로컬·CI)의 현행 동작 그대로
 *
 * ⚠️ **클라이언트 키와 서버 시크릿 키는 같은 유형의 쌍이어야 한다.** 한쪽만 바꾸면 결제창은
 *    열리는데 confirm-payment가 402로 죽는다(2026-07-30 실사고 — memory: toss-two-keys).
 *    즉 Vercel `VITE_TOSS_CLIENT_KEY`와 Supabase `TOSS_SECRET_KEY`는 **항상 함께** 교체한다.
 */

import { trackTossPaymentWindow } from "./tossPaymentWindow.ts";

export interface PaymentRequest {
  /** 결제 대상 스토리 id (없으면 진행중 row를 서버가 해석) */
  storyId: string | null;
  /** 결제 금액(원) — 표시용. Toss 모드의 청구액은 order.amount(서버 원장)가 진실. */
  amount: number;
  /** 주문명(결제창 표기) */
  orderName: string;
  /**
   * Toss 모드 전용 — create-payment-order Edge가 발급한 서버 주문.
   * 없으면 mock으로 동작한다(키만 있고 주문이 없는 상태에서 조용히 죽지 않게).
   */
  order?: { orderId: string; amount: number };
}

export interface PaymentResult {
  ok: boolean;
  error?: string;
  /**
   * Toss 모드: 결제창으로 리다이렉트를 시작함 — 페이지가 곧 언로드되므로
   * 호출측은 에러 표시 없이 조용히 리턴해야 한다(승인은 /payment/success 착지가 처리).
   */
  redirected?: boolean;
}

/**
 * 주입된 Toss 클라이언트 키. 없으면 undefined(=mock 경로).
 * `typeof import.meta` 가드는 node --test 환경(import.meta.env 부재)용 — 제거하지 말 것.
 */
export function tossClientKey(): string | undefined {
  const key =
    typeof import.meta !== "undefined"
      ? (import.meta.env?.VITE_TOSS_CLIENT_KEY as string | undefined)
      : undefined;
  return key?.trim() ? key.trim() : undefined;
}

/**
 * 결제위젯 연동 키인가 — 토스가 위젯용으로 따로 발급하는 키만 `_gck_`를 포함한다
 * (`test_gck_…` / `live_gck_…`). API 개별 연동 키(`test_ck_…`)로 `widgets()`를 부르면
 * SDK가 런타임에 거부하므로, **연동 방식은 키가 정한다**(모듈 상단 주석 참조).
 */
export function isWidgetClientKey(clientKey?: string | null): boolean {
  return typeof clientKey === "string" && clientKey.includes("_gck_");
}

/** 지금 이 번들이 결제위젯으로 결제하는가 — UI가 위젯 렌더 영역을 띄울지 판단하는 단일 기준. */
export function usesPaymentWidget(): boolean {
  return isWidgetClientKey(tossClientKey());
}

/**
 * 결제창(Payment Window) 호출 — **API 개별 연동 키(`_ck_`) 전용 경로**.
 * 위젯 전환(2026-08-13) 이후로는 롤백 경로다: 위젯이 프로덕션에서 실패하면 `_ck_` 키 쌍으로
 * 되돌리는 것만으로 이 경로가 다시 산다. 신규 기능은 위젯 쪽에 붙인다.
 *
 * - 키 + `order`가 있으면: Toss 결제창(리다이렉트 플로우).
 *   successUrl/failUrl 착지(/payment/success·fail)가 confirm-payment 승인을 이어받는다.
 * - 없으면: mock(1.5s 후 성공) — 키 미주입 환경의 현행 동작 그대로.
 */
export async function requestPayment(_req: PaymentRequest): Promise<PaymentResult> {
  const clientKey = tossClientKey();

  if (clientKey && _req.order) {
    try {
      // 동적 import — 키 미주입 번들에선 SDK가 로드되지 않는다
      const { loadTossPayments, ANONYMOUS } = await import("@tosspayments/tosspayments-sdk");
      const toss = await loadTossPayments(clientKey);
      // 완전 익명 1회성 플로우(PRODUCT.md) — 비회원 결제 상수 사용, 고객 식별자 미전파
      const payment = toss.payment({ customerKey: ANONYMOUS });
      await payment.requestPayment({
        method: "CARD",
        amount: { currency: "KRW", value: _req.order.amount }, // 서버 원장 금액 — 재계산 금지
        orderId: _req.order.orderId,
        orderName: _req.orderName,
        successUrl: `${window.location.origin}/payment/success`,
        failUrl: `${window.location.origin}/payment/fail`,
      });
      // 정상 경로는 리다이렉트로 페이지를 떠난다 — 여기 도달해도 성공으로 치지 않는다.
      return { ok: false, redirected: true };
    } catch (e) {
      return { ok: false, error: paymentErrorMessage(e) };
    }
  }

  // mock: 1.5s 후 성공 (Toss 미배선 단계)
  await new Promise((r) => setTimeout(r, 1500));
  return { ok: true };
}

/* ────────────────────────── 결제위젯(Payment Widget) 경로 ────────────────────────── */

export interface OpenPaymentWindowRequest {
  /** 표시·설정 금액(원). 청구액의 진실은 서버 원장이며, 승인 시 confirm-payment가 대조한다. */
  amount: number;
  /** create-payment-order가 발급한 서버 주문 id */
  orderId: string;
  /** 결제창·영수증에 남는 주문명 */
  orderName: string;
}

/**
 * 결제위젯 **결제창형**(`renderPaymentWindow`) — '결제하기'를 누르면 토스가 결제수단 팝업을 띄운다.
 *
 * ## 왜 주문서형이 아닌가 (2026-08-13 편집장 결정)
 * 처음엔 주문서형(`renderPaymentMethods`)으로 붙여 결제수단 목록을 시트 **안에** 그렸다.
 * 그랬더니 한 모달에 상품 카드 + 가치 스택 + 제공기간 + 결제수단 6종 + 카드사 목록 +
 * 토스 약관 + 환불 고지 + 계정 고지 + 우리 약관 + 결제 버튼이 전부 들어가
 * 모바일에서 스크롤 1,165px이 됐다 — "결제하기를 눌러야 결제수단이 나와야지, 지금은 너무 복잡하다".
 *
 * 트레이드오프는 알고 고른다: 토스가 주문서형을 미는 근거가 "결제까지 이동하는 화면 수가 줄어
 * 이탈률이 준다"인데 팝업형은 화면이 하나 는다. 다만 우리 시트는 이미 책 위에 뜬 모달이라
 * 그 안에 주문서를 통째로 넣는 것이 더 무거웠다. 심사 요건은 양쪽 동일하다(같은 결제위젯·같은 키).
 *
 * ## 순서가 계약이다
 * `setAmount` → `renderPaymentWindow` → `on('paymentRequest')` → `requestPayment`.
 * 금액을 먼저 넣지 않으면 `NotSetupAmountError`가 난다(토스 v2 규격).
 *
 * ⚠️ `variantKey`를 넘기지 않는다 — 상점관리자에 그 이름의 UI가 없으면 렌더가 통째로 실패한다.
 *    생략하면 기본 UI가 뜨고, 결제수단 on/off는 상점관리자에서 코드 배포 없이 바뀐다.
 *
 * @returns `redirected: true` = 결제창이 떴다. 이후 사용자가 결제를 누르면 페이지가 언로드된다.
 *          창을 그냥 닫는 경우엔 **이벤트가 없다** — 호출측은 버튼을 다시 살려 둬야 한다
 *          (안 그러면 "결제 처리 중..."에서 영영 못 빠져나온다).
 *
 * 🔴 그리고 되살릴 것이 버튼만이 아니다(2026-09-05). 이 창은 우리 트리 밖 `document.body`에
 *    살아서 시트보다 오래 남는다 — **호출측은 시트를 닫을 때 `closeTossPaymentWindow()`도
 *    불러야 한다.** 안 부르면 뒤로가기로 나간 창의 디머가 남아 화면 전체가 잠긴다.
 *    (뒤로가기·bfcache 복귀는 `tossPaymentWindow`가 스스로 받는다.)
 */
export async function openTossPaymentWindow(
  req: OpenPaymentWindowRequest,
): Promise<PaymentResult> {
  const clientKey = tossClientKey();
  if (!isWidgetClientKey(clientKey)) {
    return { ok: false, error: "결제위젯 연동 키가 아니에요." };
  }
  try {
    // 동적 import — 키 미주입 번들에선 SDK가 로드되지 않는다(결제창 경로와 같은 이유).
    const { loadTossPayments, ANONYMOUS } = await import("@tosspayments/tosspayments-sdk");
    const toss = await loadTossPayments(clientKey!);
    // 완전 익명 1회성 결제(PRODUCT.md) — 고객 식별자를 토스로 전파하지 않는다.
    const widgets = toss.widgets({ customerKey: ANONYMOUS });
    await widgets.setAmount({ currency: "KRW", value: req.amount });

    const paymentWindow = await widgets.renderPaymentWindow();
    /**
     * 🔴 **정리 책임을 넘긴다** — 안 넘기면 뒤로가기로 나간 결제창이 `document.body`에
     * 그대로 남아(디머 `z-index: 9999998` · `pointer-events: auto`) 아래 화면의 클릭을
     * 전부 먹는다. 재현·계약은 `tossPaymentWindow.ts` 상단 주석과 그 테스트.
     */
    trackTossPaymentWindow(paymentWindow);
    paymentWindow.on("paymentRequest", async () => {
      // 구매자가 팝업 안에서 결제를 눌렀다 — 리다이렉트 플로우로 넘긴다.
      // 금액은 다시 넘기지 않는다(위에서 setAmount한 값 = 서버 원장 금액).
      await widgets.requestPayment({
        orderId: req.orderId,
        orderName: req.orderName,
        successUrl: `${window.location.origin}/payment/success`,
        failUrl: `${window.location.origin}/payment/fail`,
      });
    });

    return { ok: false, redirected: true };
  } catch (e) {
    return { ok: false, error: paymentErrorMessage(e) };
  }
}

/**
 * 토스 SDK 예외 → 사용자 문구. 취소는 오류가 아니므로 문구를 분리한다
 * (결제창·위젯이 같은 코드를 던지므로 두 경로가 공유한다).
 */
export function paymentErrorMessage(e: unknown): string {
  const code = (e as { code?: string } | null)?.code;
  if (code === "USER_CANCEL" || code === "PAY_PROCESS_CANCELED") {
    return "결제가 취소되었어요.";
  }
  console.error("[payments] toss requestPayment failed", e);
  return "결제창을 열지 못했어요. 잠시 후 다시 시도해주세요.";
}

export interface TermsConsentInput {
  /** 체크박스 상태 */
  agreedTerms: boolean;
  /**
   * 이 결제에서 약관 동의가 필요한가.
   * 이미 **현재 버전**(LEGAL_VERSION)에 동의한 이력이 있는 유저만 false —
   * 판정은 `hasAgreedToCurrentTerms()`(profiles.terms_agreed_at/terms_version)가 한다.
   */
  requiresConsent: boolean;
}

/**
 * 약관 동의 게이트 — 결제 경로 **전부**가 통과해야 하는 단일 관문.
 *
 * 익명 유저(계정 만들기 단계)와 로그인 유저(결제 시트)가 서로 다른 화면을 쓰기 때문에
 * 검사를 각 화면에 흩어놓으면 한쪽이 조용히 빠진다 — 실제로 그렇게 빠져 있었다(설계 §1-5 결함 3).
 * 그래서 판단은 여기 한 곳에 두고 양쪽이 이 함수를 호출한다.
 */
export function validateTermsConsent(input: TermsConsentInput): { ok: boolean; error?: string } {
  if (!input.requiresConsent) return { ok: true };
  if (!input.agreedTerms) return { ok: false, error: "약관에 동의해주세요" };
  return { ok: true };
}

export interface PaymentAccountFormInput extends Partial<TermsConsentInput> {
  /** 익명(=회원가입 필요) 여부 — false면 비밀번호 검증을 건너뛴다(계정에 이미 비번 존재) */
  isAnonymous: boolean;
  email: string;
  password: string;
  passwordConfirm: string;
  agreedTerms: boolean;
}

/**
 * 계정 생성 폼 순수 검증. UI에 의존하지 않아 단위 테스트 가능(플로우 분기 회귀 방지).
 *
 * ⚠️ 검사 순서가 계약이다 — **약관 동의는 `isAnonymous` 분기보다 앞에서** 판정한다.
 * 과거엔 `if (!input.isAnonymous) return { ok: true }`가 약관 검사보다 먼저 있어서
 * 로그인 유저가 동의 절차를 통째로 건너뛰고 결제할 수 있었다(설계 §1-5 결함 3).
 * 비밀번호 검증만 익명 전용이다 — 그건 로그인 유저에게 물을 이유가 없는 값이라서다.
 */
export function validatePaymentAccountForm(
  input: PaymentAccountFormInput,
): { ok: boolean; error?: string } {
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim());
  if (!emailOk) return { ok: false, error: "올바른 이메일 주소를 입력해주세요" };

  if (input.isAnonymous) {
    if (input.password.length < 6) return { ok: false, error: "비밀번호는 6자 이상이어야 해요" };
    if (input.password !== input.passwordConfirm) {
      return { ok: false, error: "비밀번호가 일치하지 않아요" };
    }
  }

  // 익명은 항상 신규 동의 대상(계정이 지금 생긴다) — requiresConsent 미지정 시 true로 본다.
  return validateTermsConsent({
    agreedTerms: input.agreedTerms,
    requiresConsent: input.requiresConsent ?? true,
  });
}
