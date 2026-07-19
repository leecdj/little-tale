/**
 * 결제 게이트웨이 추상화 — 단일 진입점.
 *
 * 현재는 mock(1.5s 지연 후 성공). Toss 실결제는 심사 통과 후 아래 seam만 채우면 활성화된다:
 *   1. env `VITE_TOSS_CLIENT_KEY` 주입
 *   2. `@tosspayments/tosspayments-sdk`의 `loadTossPayments(clientKey)` 로드
 *   3. 결제창(`payment.requestPayment`) 호출 → successUrl/failUrl 리다이렉트
 *   4. 리다이렉트 착지에서 `paymentKey·orderId·amount`를 confirm-payment Edge로 전달(서버 검증)
 *
 * 서버측 승인(payment_status='paid')은 반드시 confirm-payment Edge(service role)가 담당한다 —
 * 이 함수는 "결제창 결과"만 반환하고, DB 마킹은 하지 않는다(권한 분리).
 */

export interface PaymentRequest {
  /** 결제 대상 스토리 id (없으면 진행중 row를 서버가 해석) */
  storyId: string | null;
  /** 결제 금액(원) */
  amount: number;
  /** 주문명(결제창 표기) */
  orderName: string;
}

export interface PaymentResult {
  ok: boolean;
  error?: string;
  /** Toss 활성화 시: 결제 승인에 필요한 키(현 mock 단계에선 undefined) */
  paymentKey?: string;
  orderId?: string;
}

/**
 * 결제창 호출. mock 단계에선 1.5s 후 성공.
 *
 * ⚠️ Toss seam: `VITE_TOSS_CLIENT_KEY`가 있으면 실제 Toss 결제창을 띄우도록 이 분기를 채운다.
 * 현재는 키가 있어도 결제창 UI/리다이렉트 배선이 없으므로 mock으로 폴백한다(런타임 오작동 방지).
 */
export async function requestPayment(_req: PaymentRequest): Promise<PaymentResult> {
  const clientKey =
    typeof import.meta !== "undefined"
      ? (import.meta.env?.VITE_TOSS_CLIENT_KEY as string | undefined)
      : undefined;

  if (clientKey) {
    // TODO(toss/Phase 3D): 심사 통과 후 활성화.
    //   const { loadTossPayments } = await import("@tosspayments/tosspayments-sdk");
    //   const toss = await loadTossPayments(clientKey);
    //   const payment = toss.payment({ customerKey });
    //   await payment.requestPayment({
    //     method: "CARD",
    //     amount: { currency: "KRW", value: _req.amount },
    //     orderId, orderName: _req.orderName,
    //     successUrl, failUrl,   // 착지에서 confirm-payment 호출
    //   });
    // 결제창은 리다이렉트로 흐름을 넘기므로 여기서 return이 아니라 리다이렉트로 종료된다.
    // 배선 전까지는 아래 mock으로 폴백(키만 넣고 UI 미배선 시 조용히 죽지 않게).
  }

  // mock: 1.5s 후 성공 (Toss 미배선 단계)
  await new Promise((r) => setTimeout(r, 1500));
  return { ok: true };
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
