/**
 * CheckoutSheet — 결제 시트 **단일 구현**.
 *
 * ## 왜 컴포넌트로 뺐나 (2026-08-30, Q3 챗 페이월 Task 8)
 * 이 시트는 원래 `PreviewStory.tsx`(약 4,000줄) 안에 **인라인**으로만 있었다. Q3 페이월이
 * 챗 한가운데(Q4)에서도 결제를 열어야 하는데, 그때 갈래가 둘이었다:
 *   (A) 시트를 컴포넌트로 빼서 두 화면이 같은 것을 쓴다
 *   (B) `StoryStudio`에 결제 진입을 따로 하나 더 짠다
 * B는 **주문 발급 경로가 두 벌**이 된다는 뜻이다 — 이중과금 방어(`isAlreadyPaidOrder` 409
 * 처리)·토스 가맹 심사 문구(제공기간·환불 고지·계정 주소)·동의 게이트가 두 곳에서
 * 각자 늙는다. 결제에서 그건 가장 비싼 실패 모양이라 A로 갔다.
 *
 * ## 이 컴포넌트가 소유하는 것 = "돈이 나가는 순서"
 * 어른 확인 → 동의 게이트 → 중복 제출 가드 → `payment_started` 계측 → 동의 기록 →
 * (토스 키 있으면) 주문 발급 → 이미 결제됨(409) 분기 → 결제창/위젯 → 리다이렉트
 * (키 없으면) mock 결제 → `confirmPayment` 2회 → 세션 상태(dbStoryId·hasPaid).
 * **이 순서를 화면별로 복제하지 말 것.** 화면마다 다른 것은 아래 콜백 3개뿐이다.
 *
 * ## 화면별로 다른 것(=props로 뺀 것)만 콜백이다
 *  - `onBeforeCheckoutRedirect` — 떠나기 전에 해야 할 일. PreviewStory는 여기서 책을 DB에
 *    백업한다(안 하면 복귀 시 빈 책). 챗에는 백업할 페이지가 없어 넘기지 않는다.
 *  - `onAlreadyPaid` — 서버가 409 already_paid를 준 경우의 착지. 화면마다 갈 곳이 다르다.
 *  - `onPaid` — **mock 경로(토스 키 미주입) 전용** 성공 후속. 토스 경로는 페이지가 언로드되어
 *    여기로 돌아오지 않는다(승인·복귀는 `/payment/success` 착지가 잇는다).
 *
 * 🔴 추출 시 계약: **동작 변경 0.** 문구·클래스·게이트 판정·순서를 그대로 옮겼다.
 *    "정리"하고 싶은 것이 보이면 별도 커밋으로. 이 파일은 심사 통과 문구를 담고 있다.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DIGITAL_STORY_PRODUCT,
  checkoutDisplayName,
  checkoutOrderName,
  checkoutAccountAddress,
  CHECKOUT_ACCOUNT_NOTICE_TAIL,
  SERVICE_DELIVERY_PERIOD_LABEL,
  SERVICE_DELIVERY_PERIOD_DETAIL_LEGACY,
  SERVICE_DELIVERY_PERIOD_DETAIL_CHAT_PAYWALL,
  FREE_BOOK_OFFER_LINE,
  FREE_BOOK_UNAVAILABLE_LINE,
  FREE_BOOK_CTA,
  FREE_BOOK_LOGIN_CTA,
} from "@/lib/checkoutProduct";
import { CheckoutValueStack } from "@/components/CheckoutValueStack";
import { markTabPaid } from "@/lib/tabPaid";
import { RefundNotice, TermsAgreementCheckbox, TermsClickNotice } from "@/components/TermsConsent";
import { ParentalGate } from "@/components/ParentalGate";
import { ParentGate, type ParentGateProblem } from "@/components/ParentGate";
import { STORYBOOK_PAGE_COUNT } from "@/lib/storyConstants";
import { confirmPayment, createPaymentOrder, isAlreadyPaidOrder, spendStoryCredit } from "@/lib/storyPersistence";
import { useCreditBalance } from "@/hooks/useCreditBalance";
import { useFreeBookOffer } from "@/hooks/useFreeBookOffer";
import { claimFreeBook } from "@/lib/freeBook";
import { FREE_BOOK_OFFERED } from "@/lib/freeBookOffered";
import {
  requestPayment,
  openTossPaymentWindow,
  usesPaymentWidget,
  validateTermsConsent,
} from "@/lib/payments";
import { closeTossPaymentWindow } from "@/lib/tossPaymentWindow";
import { recordTermsAgreement, hasAgreedToCurrentTerms } from "@/lib/legalConsent";
import { trackFunnel } from "@/lib/funnelClient";
import { useAuth } from "@/hooks/useAuth";
import { isChatPaywallCopyEnabled } from "@/lib/chatPaywallFlag";
import { isBundleEnabled } from "@/lib/bundleFlag";
import { CheckoutBundleChoice } from "@/components/CheckoutBundleChoice";
import { KakaoLoginButton } from "@/components/KakaoLoginButton";
import {
  CHECKOUT_PRODUCTS,
  SELLABLE_CHECKOUT_PRODUCTS,
  DEFAULT_CHECKOUT_PRODUCT_KEY,
  REPORT_CHECKOUT_PRODUCT,
  REPORT_DELIVERY_DETAIL,
  REPORT_PRODUCT_NAME,
  REPORT_VALUE_STACK,
  findCheckoutProduct,
  type CheckoutProductKey,
} from "@/lib/checkoutProduct";
import { Check } from "lucide-react";

/**
 * 🔴 [점화 Phase 1 Task 2 — 2026-09-04 편집장 확정] 결제 시트 제목·설명의 화면별 분기.
 * `paywallCopy.ts`의 `CHAT_PAYWALL_CTA_ACTION`과 같은 패턴 — 값은 모듈 로드 시 한 번
 * 고정된다(플래그를 매 렌더 다시 읽지 않는다).
 *
 * 레거시(`PreviewStory`, `variant="legacy"` — 기본값)는 이 상수를 아예 참조하지
 * 않는다: 결제 즉시 완성본을 인도하는 화면이라 "전체 동화책 받기"가 계속 참이다.
 * 챗 페이월(`StoryStudio`, `variant="chatPaywall"`)만 Q4 시점의 실제 상태(책 미완성)를
 * 반영한다. OFF면 레거시와 같은 문구로 떨어진다 — 이 화면 자체가 서버 게이트 없이는
 * 도달 불가하므로 실제로 이 갈래를 타는 건 테스트뿐이지만, 그 경우도 "오늘과 같은
 * 문구"가 안전하다(`ChatPaywall.tsx`의 `CHAT_PAYWALL_CTA_ACTION` 주석과 같은 근거).
 */
const DIALOG_TITLE_LEGACY = "전체 동화책 받기";
const DIALOG_TITLE_CHAT_PAYWALL = isChatPaywallCopyEnabled() ? "남은 이야기와 동화책 받기" : DIALOG_TITLE_LEGACY;
/** OFF면 null — 그 경우 아래 소비처가 레거시 설명(STORYBOOK_PAGE_COUNT 문장)을 그대로 쓴다. */
const DIALOG_DESCRIPTION_CHAT_PAYWALL = isChatPaywallCopyEnabled()
  ? "남은 이야기를 이어서 만들고, 완성된 동화책을 내 책장에 저장합니다."
  : null;

/**
 * `CheckoutSheet`를 여는 화면 — 문구·가치 스택이 갈리는 유일한 축(위 상수 주석 참조).
 *
 * [2026-10-20 · ADR-0070] `"report"` = **책 없는 상품**(「우리 아이 기질 리포트」, `/child-report`). 이 시트를 쓰는 이유는
 * 머리주석의 그 이유다 — 주문 발급·이중 제출 가드·어른 확인·동의 게이트·심사 문구가 **한 벌**이어야 한다. 갈리는 것은
 * ⑴상품(`REPORT_CHECKOUT_PRODUCT` 고정 — 묶음·이용권·무료 한 권은 책의 것이라 **안 그린다**) ⑵제목·가치 목록·제공기간 설명·
 * 환불 문장 ⑶책 id 가 없다(`resolveStoryId` 는 부르지 않고 `dbStoryId` 를 세우지 않는다). 책 경로는 한 글자도 다르지 않다.
 */
export type CheckoutSheetVariant = "legacy" | "chatPaywall" | "report";
const DIALOG_TITLE_REPORT = `${REPORT_PRODUCT_NAME} 받기`;

/**
 * 이 책이 **어떻게** 열렸나 — 화면이 사람에게 할 말을 가르는 유일한 축.
 *   `"paid"` 결제 승인 또는 이용권 차감(둘 다 **돈을 낸** 부모다 — 묶음은 먼저 냈다)
 *   `"free"` 계정당 한 권 무료 (ADR-0068)
 */
export type PaidHow = "paid" | "free";

export interface CheckoutSheetProps {
  /** 시트가 열려 있는가 — 여는 판단(로그인 게이트·계측)은 부모가 한다. */
  open: boolean;
  /** 닫기 요청. 결제 진행 중(`isPaying`)에는 이 컴포넌트가 알아서 막는다. */
  onOpenChange: (open: boolean) => void;
  /**
   * 결제 대상 스토리 id를 **누를 때** 해석한다. 렌더 시점 값이 아니라 함수인 이유:
   * PreviewStory는 `sessionStorage.dbStoryId`를 결제 직전에 읽어야 하고(그 사이에 값이
   * 채워질 수 있다), StoryStudio는 ref(`dbStoryIdRef.current`)가 진실이다.
   * 🔴 두 화면이 각자 sessionStorage를 읽게 두면 안 된다 — 챗에는 **이전 이야기의**
   *    dbStoryId가 남아 있을 수 있어 남의 책에 주문이 붙는다.
   */
  resolveStoryId: () => string | null;
  /** 상품 카드 표기용(`《제목》 — {이름} 작가의 동화책`). 없으면 상품명 폴백. */
  storyTitle?: string;
  authorName?: string;
  /**
   * 어른 확인(STEP 1.5)을 이미 통과한 상태로 열 것인가.
   *
   * 🔴 [2026-09-16 정정] 챗 페이월은 이제 **true로 열지 않는다.** 종전엔 `ChatPaywall`이
   * 결제 버튼 **앞**에 게이트를 세웠기 때문에 두 번 풀지 않게 하려고 true였는데, 편집장
   * 지시로 순서가 «가격 먼저 → 누르면 어른 확인»으로 바뀌면서 그 전제가 사라졌다.
   * 이제 챗 경로의 어른 확인은 **여기가 유일한 자리**다.
   */
  adultVerifiedInitially?: boolean;
  /**
   * 어른 확인 문제를 고정한다 — **테스트·검수 하네스 전용**. 생략하면 매 마운트마다 새로 뽑는다.
   * (`variant === "chatPaywall"`의 곱셈 게이트에만 쓰인다.)
   */
  parentGateProblem?: ParentGateProblem;
  /**
   * 결제창으로 **떠나기 직전** 1회. 실패해도 결제는 계속된다(호출측이 삼킨다).
   * PreviewStory: 화면의 책을 DB에 백업 — 없으면 복귀했을 때 빈 책이다.
   */
  onBeforeCheckoutRedirect?: (storyId: string) => Promise<void>;
  /** 서버 409 already_paid — 결제창을 열지 않았다. 세션 상태는 이미 세워져 있다. */
  onAlreadyPaid: (paidStoryId: string | null) => void;
  /**
   * 책이 열렸다. 시트를 닫는 것도 이 콜백의 몫이다.
   *
   * 🔴 **`how` 가 「무엇을 말할지」를 정한다.** 세 경로가 이 콜백을 공유하는데(결제 승인 ·
   *    이용권 차감 · 무료 한 권), 받은 쪽이 셋을 구분할 수단이 **없었다** — 그래서 무료로
   *    열린 책에도 「결제 완료!」가 떴다(ADR-0068 배선 때 드러났다).
   *
   * ⚠️ **옵셔널로 두지 않았다.** `how?` 였다면 무료 경로에서 빼먹어도 타입이 통과하고,
   *    화면은 조용히 「결제 완료!」를 띄운다 — 돈을 안 낸 부모에게 거짓말하는 쪽이다.
   *    받는 쪽은 인자를 무시해도 되지만(TS 는 적은 인자를 허용한다 — `StoryStudio` 가 그렇다)
   *    **보내는 쪽은 반드시 말해야 한다.**
   */
  onPaid: (how: PaidHow) => void;
  /**
   * [점화 Phase 1 Task 2] 어느 화면이 열었는가 — 위 `DIALOG_TITLE_CHAT_PAYWALL` 주석 참조.
   * 기본값 "legacy": 호출부를 늘리지 않고 이 prop을 빠뜨려도 오늘과 같은 문구가 뜬다
   * (`PreviewStory`가 실제로 이 값을 생략한다 — 명시적으로 "legacy"를 적을 필요가 없다).
   */
  variant?: CheckoutSheetVariant;
  /**
   * [2026-10-10 «결제 3단계 이내»] 로그인 안 한 손님에게 **이 시트에서 바로** 고르고 카카오로 떠나게 한다.
   * 주면, 무세션일 때 결제 버튼이 «카카오로 계속하고 ₩… 결제»가 되고 누르면 `onKakao(고른 상품)`.
   * 떠나지 못하면 false를 돌려준다(시트가 오류를 보인다). `onOtherLogin`은 구글·이메일 손님용 작은 길.
   */
  loginFirst?: {
    onKakao: (productKey: CheckoutProductKey) => Promise<boolean>;
    onOtherLogin: () => void;
  };
  /**
   * 카카오에서 돌아온 직후 — 이 상품으로 **묻지 않고** 결제창을 연다(시트에서 이미 고르고 동의했다).
   * 열릴 때 한 번만 쓴다.
   */
  autoStartProductKey?: CheckoutProductKey | null;
  /**
   * [2026-10-10 편집장 «1분 책 결제 창이 15분 것과 다르다 — 15분 것이 맞다»] 부모가 만든 1분 책.
   * 제목·가치 목록은 15분(챗 페이월) 판을 쓰고, 제공기간·환불 문장은 레거시 그대로 둔다 — 1분 책은 결제 때
   * 이야기가 이미 다 있어 «이야기를 마치면 완성» 문장이 사실이 아니다.
   */
  quickBook?: boolean;
  /** 자동 결제(`autoStartProductKey`)가 끝났다 — 결제창을 띄웠든, 이용권이 있어 멈췄든, 실패했든. 호출부가 «여는 중» 화면을 거둔다. */
  onAutoStartSettled?: () => void;
}

export const CheckoutSheet = ({
  open,
  onOpenChange,
  resolveStoryId,
  storyTitle,
  authorName,
  adultVerifiedInitially = false,
  parentGateProblem,
  onBeforeCheckoutRedirect,
  onAlreadyPaid,
  onPaid,
  variant = "legacy",
  loginFirst,
  autoStartProductKey,
  quickBook = false,
  onAutoStartSettled,
}: CheckoutSheetProps) => {
  const isReport = variant === "report";
  const lookVariant: CheckoutSheetVariant = quickBook ? "chatPaywall" : variant;
  const dialogTitle = isReport ? DIALOG_TITLE_REPORT : lookVariant === "chatPaywall" ? DIALOG_TITLE_CHAT_PAYWALL : DIALOG_TITLE_LEGACY;
  // `user`는 결제 시트의 계정 주소 고지에만 쓴다(ADR-0031 오타 방어).
  const { user, isAnonymous, loading: authLoading } = useAuth();
  /**
   * [2026-10-10 편집장 실기 «1권을 결제했는데 책장에 이용권이 남았다고 나온다 — 이용권을 쓸까요? 물었어야지»]
   * 묶음(3권)을 산 부모의 남은 이용권을 이 시트도 본다. 있으면 맨 위에 «이용권으로 열기»를 먼저 보이고,
   * 로그인 복귀 뒤의 자동 결제도 멈춘다(묻지 않고 돈을 받지 않는다). 차감·결제 마킹은 서버 `spend-credit` 한 트랜잭션.
   */
  const { balance: creditBalance, refresh: refreshCredit } = useCreditBalance();
  /* [ADR-0070] 리포트에는 이용권 축이 없다(책을 여는 권한) — 보유자여도 0 으로 접는다(이용권 칸·버튼 양보 둘 다 책의 규칙). */
  const creditCount = user && typeof creditBalance === "number" && !isReport ? creditBalance : 0;
  /**
   * 「계정당 한 권은 끝까지 무료」 (ADR-0068). **이용권 칸과 같은 규율로 배선한다** — 위 주석의
   * 사고(「묻지 않고 돈을 받았다」)가 여기서 더 아프기 때문이다: 무료 자격이 있는 부모에게
   * 결제창을 열면 **공짜로 줄 수 있었던 책에 돈을 받는다.**
   *
   * 🔴 **`freeEligible` 은 서버가 명시로 참일 때만 참이다.** `'loading'`·`'unavailable'`
   *    (비로그인·익명·조회 실패)은 전부 거짓이다 — 모르는 것을 자격 있음으로 접으면
   *    「무료로 보기가 떴는데 눌러도 안 열리는」 상태가 결제 화면에서 난다(`freeBook.ts` 머리 주석).
   *
   * 🔴 **이용권이 있으면 무료 칸을 안 보인다.** 이미 돈을 낸 부모에게 「무료」를 내밀면
   *    「왜 내가 냈나」가 된다. 그 경우엔 이용권 칸이 이 책을 여는 길이다.
   */
  const { offer: freeOfferForBook, refresh: refreshFree } = useFreeBookOffer();
  /* [ADR-0070] 리포트에는 무료 한 권이 **없다**(책을 여는 권한이다) — 자격이 있어도 이 시트에서는 «없음»으로 접는다.
     아래 판정식(`freeEligible`·`freePanel`)은 자[尺]가 리터럴로 쥐고 있어 건드리지 않고, **입력**을 접는다. */
  const freeOffer = isReport ? ("unavailable" as const) : freeOfferForBook;
  /* 🪦 [ADR-0072] 스위치가 꺼져 있으면 서버 답이 무엇이든 무료 칸을 안 그린다(훅도 이미 retired 를 주지만 두 겹으로 막는다). */
  const freeEligible = FREE_BOOK_OFFERED && typeof freeOffer === "object" && freeOffer.eligible === true;
  /** 무료 칸을 그리는 조건 — 로그인 상태에서 서버가 자격을 확인했고, 이용권은 없다. */
  const freePanel = freeEligible && creditCount === 0;
  /* 처음 한 번만 기다린다(검수 지적) — 한 번 그린 뒤에는 이용권 다시 세기·토큰 갱신으로 «loading»이 와도 몸통을 내리지 않는다.
     4초가 넘으면 이용권 칸 없이 그린다(결제는 늘 가능 · 자동 결제는 잔량을 못 셌으면 멈춘다). */
  /* 🔴 무료 자격도 **같은 한 번**에 기다린다 — 따로 기다리면 「결제하기」가 먼저 뜨고 한 박자
     뒤 「무료로 보기」로 바뀌어, 2026-10-10 편집장 실기(「창이 두 번 떴다」)와 같은 모양이 된다.
     4초 초과 시엔 무료 칸 없이 그린다(기존 규율 그대로 — 결제는 늘 가능하다). */
  const settled = (!user || creditBalance !== "loading") && (!user || freeOffer !== "loading");
  const [sheetReady, setSheetReady] = useState(() => !authLoading && settled);
  useEffect(() => {
    if (sheetReady) return;
    if (!authLoading && settled) { setSheetReady(true); return; }
    const t = window.setTimeout(() => setSheetReady(true), 4000);
    return () => window.clearTimeout(t);
  }, [sheetReady, authLoading, settled]);
  /**
   * [감사 P0-3] 어른 확인(parental gate) 통과 여부 — 결제 시트 앞의 아동 오결제 방지.
   * 로그인-재방문 유저는 CTA→"결제하기" 원탭이라(동의 이력 있으면 체크박스도 생략)
   * 아이 혼자 결제가 가능했다. dev 키 "pay-checkout"은 결제 시트 자체를
   * 검수하는 키라 통과 상태로 시작한다(게이트 화면 검수는 "pay-gate").
   */
  /**
   * 몇 권을 사는가 (묶음 Task 8 · ADR-0064).
   *
   * 🔴 **기본은 1권.** 비싼 쪽을 미리 골라 두면 「안 고르면 더 내는」 구조가 된다(다크패턴 금지).
   * 🔴 플래그가 꺼져 있으면 이 값은 **영원히 'single'** 이고 선택 UI 도 안 그린다 —
   *    `bundleGate.ts`(서버)가 따로 막지만, 프런트가 묶음 키를 보내는 일 자체가 없어야
   *    400 이 뜨는 화면을 아무도 못 본다.
   * ⚠️ 시트를 닫았다 열면 1권으로 **되돌아간다**. 지난번 선택을 기억하면
   *    「분명 1권 눌렀는데 3권으로 결제됐다」가 생긴다 — 되돌리기 어려운 쪽이 기본이면 안 된다.
   */
  /* 🪦 [ADR-0072] 묶음 판매 중단 — 스위치(`VITE_BUNDLE`)는 켠 채 두므로(약관 이용권 조항·이용권 쓰기가 그 스위치를 본다)
     **파는 목록이 둘 이상일 때만** 고르기 보드를 띄운다. 지금은 단권 하나라 이 값은 거짓 = 단권 한 칸 화면이다. */
  const bundleOn = isBundleEnabled() && SELLABLE_CHECKOUT_PRODUCTS.length > 1;
  const [productKey, setProductKey] = useState<CheckoutProductKey>(DEFAULT_CHECKOUT_PRODUCT_KEY);
  const selectedProduct = isReport
    ? REPORT_CHECKOUT_PRODUCT
    : findCheckoutProduct(bundleOn ? productKey : DEFAULT_CHECKOUT_PRODUCT_KEY) ?? CHECKOUT_PRODUCTS[0];

  const [adultVerified, setAdultVerified] = useState(adultVerifiedInitially);
  /**
   * 결제위젯 모드인가 — 주입된 클라이언트 키가 결정한다(`payments.ts` 상단 주석).
   * 빌드 타임 상수라 렌더마다 값이 흔들리지 않는다.
   */
  const paymentWidgetMode = usesPaymentWidget();
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [payEmailError, setPayEmailError] = useState("");
  const [isPaying, setIsPaying] = useState(false);
  /**
   * 이 결제에서 약관 동의를 받아야 하는가.
   * 기본 true(fail-closed) — 조회가 끝나기 전이나 실패했을 때 동의를 건너뛰면
   * 동의 없는 결제가 생긴다. 반대 비용은 이미 동의한 유저의 체크 한 번뿐이다.
   */
  const [requiresConsent, setRequiresConsent] = useState(true);

  /**
   * 시트가 **닫힘→열림**으로 바뀌는 순간의 초기화. 종전 `PreviewStory.openPayModal`이
   * 하던 일을 그대로 옮긴 것이다(계측 `paywall_shown`만 부모에 남겼다 — 그건 시트가 아니라
   * "CTA를 눌렀다"의 계측이라 화면마다 스테이지 이름이 다르다).
   *
   * 🔴 [Fix round 3 — Critical 1, 2026-08-31] **`prevOpenRef`(닫힘→열림 전이 감지)를 걷어냈다.**
   *
   *    라운드 2가 `key={useReopenKey(open)}`을 붙이면서 이 가드가 **자기 자신을 죽였다.**
   *    `useReopenKey`는 `open`이 false→true로 바뀌는 **바로 그 렌더에서** key를 올리므로
   *    (react.dev "Adjusting some state when a prop changes" 패턴 — effect 한 틱 뒤가 아니다),
   *    부모의 실제 모양(key + open이 같이 바뀐다)에서는 이 컴포넌트가 **항상 `open=true`로
   *    새로 마운트**된다. 그러면 `useRef(open)`은 마운트 시점에 이미 `true`이고,
   *    `if (!open || wasOpen) return`의 `wasOpen`이 매번 참이라 **열림 전이 본문이 한 번도
   *    실행되지 않았다** — `hasAgreedToCurrentTerms()` 호출 0회, `requiresConsent`가
   *    fail-closed 초기값 `true`에 고정. 라이브(플래그 OFF, 심사 중)에서 이미 동의한
   *    재방문 구매자가 **결제 때마다 약관 체크박스를 다시 체크**했고(merge-base가 일부러
   *    감추던 것 — 재동의 강요 = 전환율 손실), `recordTermsAgreement()`가 결제 경로에
   *    네트워크 왕복을 한 번 더 얹었다. "플래그 OFF ⇒ merge-base와 동일"의 실제 위반.
   *
   *    두 처방 중 **가드 삭제**를 골랐다(다른 안 = key를 두고 조회를 마운트 시점으로 옮기기):
   *      ① key가 이미 "열림 1회 = 인스턴스 1개"를 보장한다. 그 위에 전이 감지를 또 두면
   *         **같은 사실을 두 곳이 각자 세는 것**이라, 오늘처럼 한쪽이 다른 쪽을 무효화해도
   *         타입·테스트 어디에도 안 걸린다. 세는 곳을 하나로 줄이는 것이 근본 수정이다.
   *      ② 이 가드가 지키려던 유일한 사례(마운트 시점에 이미 열린 dev 검수 키
   *         `?popup=pay-checkout`)는 **`adultVerifiedInitially` 시드가 이미 덮는다** —
   *         그 키는 `adultVerifiedInitially={devPopupKey === "pay-checkout"}`로 들어오므로
   *         본문이 돌아도 `setAdultVerified(true)`가 되어 검수 상태가 그대로 선다.
   *         (`?popup=pay-gate`는 seed가 false라 게이트 화면 — 역시 의도대로다.)
   *         오히려 가드가 있을 때 그 키는 동의 조회조차 못 해 체크박스가 늘 떠 있었다.
   *      ③ 부모가 key를 떼는 날에도 동작이 맞다 — `open` false→true 리렌더에서 이 effect가
   *         다시 돌아 같은 초기화를 한다(`[open, adultVerifiedInitially]` deps).
   *    남은 계약: **열림 1회당 `hasAgreedToCurrentTerms()` 정확히 1회.**
   *    부모 합성(key + open 동시 전환)을 통과하는 실렌더 증명 =
   *    `checkoutSheetReopenKeyComposition.test.tsx`.
   *
   * 🔴 [Fix round 1 — Important 1] **`useEffect`가 아니라 `useLayoutEffect`다.** 종전
   *    `useEffect`는 커밋 이후 **비동기로**(페인트 뒤) 실행된다는 보장만 있다 — React 18은
   *    passive effect가 페인트 전에 반드시 끝난다고 약속하지 않는다. 그 창에서, 같은
   *    페이지 세션 안에서 시트를 다시 열면 `open`이 true로 바뀐 렌더가 **아직 리셋되지
   *    않은 이전 상태**(`adultVerified` true·`requiresConsent` false·`payEmailError` 잔존)
   *    로 먼저 커밋돼 결제 버튼이 있는 STEP 2가 한 프레임 노출된 뒤에야 어른 확인
   *    화면으로 되돌아갈 수 있었다 — 정확히 감사 P0-3(어른 확인 없이 결제 버튼 노출)이
   *    막으려는 그 창이다. `useLayoutEffect`는 커밋 직후·페인트 **전**에 동기로 실행되므로
   *    브라우저가 그 중간 프레임을 그릴 기회 자체가 없다("동작 변경 0"의 유일한 위반이었다).
   */
  useLayoutEffect(() => {
    if (!open) return;
    /* [2026-10-09 페이월 계측] 시트가 열린 수 — `paywall_shown`(벽을 봄)과 `payment_started`(결제 버튼) 사이의 칸. */
    trackFunnel("checkout_opened");
    setPayEmailError("");
    // 시트를 열 때마다 어른 확인을 다시 받는다 — 세션에 남기면 아이가 나중에 혼자
    // 다시 열었을 때 게이트가 사라진다(억지력 목적상 열림 단위가 맞다).
    setAdultVerified(adultVerifiedInitially);
    // 이력을 조회해 이미 동의했으면 체크박스를 생략한다(재동의 강요 = 전환율 손실).
    setRequiresConsent(true); // 조회 완료 전까지 fail-closed
    void hasAgreedToCurrentTerms().then((agreed) => setRequiresConsent(!agreed));
  }, [open, adultVerifiedInitially]);

  /**
   * [축 B 2026-09-05] **시트가 닫히거나 사라지면 토스 결제창도 함께 걷는다.**
   *
   * 결제창은 우리 트리 밖(`document.body`)에 살아서 이 컴포넌트보다 오래 남는다. 남겨 두면
   * 그 디머(`z-index: 9999998` · `pointer-events: auto`)가 화면 전체의 클릭을 먹어
   * **새로고침 말고는 빠져나갈 길이 없다**(브라우저 재현 — `tossPaymentWindow.ts` 주석).
   *
   * 뒤로가기·bfcache 복귀는 그 모듈이 스스로 받는다. 여기는 «시트를 닫았다»만 책임진다 —
   * 두 축이 겹쳐도 `closeTossPaymentWindow`가 멱등이라 안전하다.
   * 열려 있는 동안(`open`)엔 아무 일도 하지 않는다: 그때 걷으면 결제창을 우리가 죽인다.
   */
  useEffect(() => {
    if (open) return;
    closeTossPaymentWindow();
  }, [open]);
  useEffect(() => () => closeTossPaymentWindow(), []);

  // 결제 — 게이트웨이는 payments.requestPayment / openTossPaymentWindow 단일 진입점 경유.
  const loginMode = !user && !!loginFirst;
  /**
   * 🔴 **비로그인 부모에게는 낙관적으로 약속한다.** 자격의 축이 계정이라 로그인 전에는 서버가
   *    답할 수 없다(`useFreeBookOffer` 머리 주석). 그래서 로그인 버튼은 무료를 말하고,
   *    로그인 뒤 못 받는 계정이면 `claimFree` 가 402 를 받아 `FREE_BOOK_UNAVAILABLE_LINE`
   *    으로 결제 화면에 되돌린다 — **이 제품에서 유일하게 「약속하고 못 지킬 수 있는」 자리**라
   *    그 되돌리는 분기가 반드시 있어야 한다(아래 `claimFree`).
   *
   * ⚠️ **`loginMode` 아래에 둔다** — 위 무료 파생값 자리에 두면 `const` 는 호이스팅되지 않아
   *    TDZ `ReferenceError` 로 **시트 전체가 안 뜬다**(`checkoutProduct.ts` 의 `NB` 선언 위치
   *    주석과 같은 사고).
   */
  /* 🪦 [ADR-0072] 무료 한 권 은퇴 — 비로그인 낙관적 약속도 하지 않는다(서버가 410 을 준다). */
  const freePromise = FREE_BOOK_OFFERED && (loginMode || freePanel) && !isReport;

  /**
   * 🔴 **무료 한 권의 측정** (ADR-0068 · T3). 시트 몸통이 뜬 뒤 **세션 1회**.
   *
   * 두 칸이 여기서 갈린다 — 같은 화면인데 **다른 사람**이다:
   *   `free_book_offered`   자격 있는 부모에게 무료가 떴다 → 발급의 분모
   *   `second_book_paywall` 무료를 **이미 쓴** 계정이 값을 다시 만났다 → 두 번째 책의 분모
   *
   * ⚠️ `'loading'`·`'unavailable'` 에서는 **아무것도 세지 않는다.** 모르는 상태를 어느 칸에
   *    넣어도 그 칸이 거짓이 된다(조회 실패가 「두 번째 책」으로 세어지면 판정이 부풀고,
   *    「무료가 떴다」로 세어지면 분모가 부푼다). 세지 않는 쪽이 정직하다.
   * ⚠️ 비로그인(`loginMode`)도 세지 않는다 — 그때 보이는 무료 문구는 **낙관적 약속**이지
   *    서버 판정이 아니다(A1). 로그인 뒤 다시 이 효과가 돌면서 제 칸에 들어간다.
   */
  useEffect(() => {
    if (!open || !sheetReady || loginMode) return;
    if (typeof freeOffer !== "object") return; // 모른다 — 세지 않는다
    /* 🔴 삼항이 아니라 두 문장이다 — **단계 이름이 리터럴로 보여야** 자[尺]와 사람이 둘 다
       「이 칸을 누가 쏘나」를 grep 한 번으로 찾는다. 계측은 조용히 죽는 종류라 찾기 쉬운 쪽이 싸다. */
    /* 🔴 **분모를 화면·서버와 같은 기준으로 맞춘다**(검수 [경고 3·4]).
       ⑴ `free_book_offered` 는 **칸이 실제로 뜬** 경우만 — 화면 조건은 `freePanel`
          (= 자격 있음 **그리고** 이용권 0)이다. `eligible` 만 보면 이용권 보유자처럼
          **칸이 안 뜨는데도** 세어져 「떴는데 안 눌렀다」가 거짓으로 커진다.
       ⑵ `second_book_paywall` 은 **무료를 이미 쓴** 계정만 — `eligible:false` 는 너무 넓어서
          처음부터 돈 내고 산 부모·이용권 보유자까지 들어간다. 판정 분자를 서버가
          `free_book_grants` 로 세므로, 분모도 같은 사람(`already_granted`)이어야 한다. */
    if (freePanel) void trackFunnel("free_book_offered");
    else if (freeOffer.reason === "already_granted") void trackFunnel("second_book_paywall");
  }, [open, sheetReady, loginMode, freeOffer, freePanel]);

  /* [ADR-0070] 리포트의 복귀 자동 결제 — 이용권·무료 한 권의 축이 없으므로 가드 없이 바로. `handlePayment` 는 아래에서 정의되지만
     호출 시점(효과 안)에는 존재한다. 이름을 따로 둔 이유 = 아래 효과의 자[尺](`freeBookCheckoutWiring.test.ts`)가 책 경로의
     「무료 가드 → 결제 호출」 순서를 `void handlePayment(` 의 위치로 재기 때문이다 — 책 가드를 건드리지 않는다. */
  const autoPayReport = () => handlePayment({ productKey: "report", agreed: true }).finally(() => onAutoStartSettled?.());
  /* 카카오에서 돌아왔다 — 고른 상품으로 바로 결제창. 버튼 누름(시트 아래 «계속하면 동의» 안내)이 동의였다. */
  const autoStartedRef = useRef(false);
  useEffect(() => {
    if (!open || !autoStartProductKey || !user || !adultVerified || autoStartedRef.current) return;
    if (creditBalance === "loading") return; // 이용권을 다 센 뒤에 정한다
    if (freeOffer === "loading") return;     // 무료 자격도 다 받은 뒤에 정한다 (아래 이유)
    autoStartedRef.current = true;
    setProductKey(autoStartProductKey);
    /* [ADR-0070] 리포트는 이용권·무료 한 권의 축이 **없다**(둘 다 책을 여는 길). 카카오에서 돌아왔으면 바로 결제창. */
    if (isReport) { void autoPayReport(); return; }
    // 이용권이 있거나, 잔량을 못 셌다(조회 실패) — 묻지 않고 돈을 받지 않는다. 시트에서 한 번 누르게 한다(검수 지적).
    if (creditCount > 0 || typeof creditBalance !== "number") { onAutoStartSettled?.(); return; }
    /* 🔴 **여기 온 부모가 누른 버튼은 `FREE_BOOK_LOGIN_CTA`(「…끝까지 무료로 보기」)다.**
       그래서 이 효과는 **무료 축이 결론나기 전에는 결제창을 열지 않는다** — 셋 다 멈춘다.
       (검수 FAIL 2건 반영 — 초판은 `freeEligible` 만 보고 나머지 둘에서 결제창을 열었다.)

       ⚠️ **결과: 정식 계정의 「복귀 즉시 결제」는 사실상 은퇴한다.** 셋이 그 계정의 모든 상태를
          덮기 때문이다. 한 탭이 늘어나는 대신, 「무료」를 누른 부모가 말 없이 결제창을 보는 일이
          없어진다. 둘은 **양립할 수 없다** — 버튼이 무료를 말하는 한 복귀가 결제창일 수 없다.
          되돌리려면 A1 라벨(무료 약속)을 되돌려야 한다. 편집장 판정 대상. */
    if (freeEligible) {
      // ⑴ 받을 수 있다 — 발급도 묻지 않고 하지 않는다. 무료 칸에서 한 번 누르게 한다.
      onAutoStartSettled?.();
      return;
    }
    if (FREE_BOOK_OFFERED && freeOffer === "unavailable" && !isAnonymous) {
      /* ⑵ **모른다**(정식 계정인데 조회가 실패했다 — `fetchFreeBookOffer` 가 error 를 여기로 접는다).
         이용권의 「잔량을 못 셌다」와 **같은 규율**로 멈춘다. 모르는 것을 「자격 없음」으로 접고
         결제창을 열면, Edge 일시 장애 한 번에 무료 권한이 있는 부모에게 돈을 받는다.
         익명 세션은 제외한다 — 그쪽은 애초에 자격의 주체가 못 되고(Edge 가 403), 무료를
         약속받은 적도 없다(`loginMode` 가 거짓이라 가격 라벨을 봤다). */
      onAutoStartSettled?.();
      return;
    }
    /* 🪦 [ADR-0072] 은퇴한 동안엔 ⑶ 을 타지 않는다 — 「무료 한 권은 이미 쓰셨어요」는 거짓이고, 복귀한 부모가 누른 버튼은
       「카카오로 계속하고 ₩… 결제」였으므로 결제창을 그대로 여는 것이 그 버튼의 약속이다(ADR-0068 이전 동작). */
    if (FREE_BOOK_OFFERED && typeof freeOffer === "object") {
      /* ⑶ **못 받는다**(이미 썼거나 결제한 책이 있다). 여기가 **약속을 거둬들이는 자리**다 —
         말 없이 결제창을 열면 「무료」를 누른 부모가 이유도 모른 채 금액을 본다. 시트에 이유를
         적고 멈춘다(`claimFree` 의 402 분기와 같은 문구 · 같은 뜻). */
      setPayEmailError(FREE_BOOK_UNAVAILABLE_LINE);
      void trackFunnel("free_book_blocked"); // 약속했는데 못 받았다 — 복귀 경로
      onAutoStartSettled?.();
      return;
    }
    void handlePayment({ productKey: autoStartProductKey, agreed: true }).finally(() => onAutoStartSettled?.());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, autoStartProductKey, user, isAnonymous, adultVerified, creditBalance, freeOffer]);

  const spendCredit = async () => {
    setPayEmailError("");
    const storyId = resolveStoryId();
    if (!storyId) { setPayEmailError("책을 찾지 못했어요. 잠시 후 다시 시도해 주세요."); return; }
    setIsPaying(true);
    /* 결제창 경로와 같이 **먼저 책을 DB에 백업**한다 — 이미 그린 무료 쪽 그림이 남아야 열린 뒤 새로 그리지 않는다. */
    if (onBeforeCheckoutRedirect) {
      // 백업은 8초까지만 기다린다(검수 지적 — DB 쓰기에 시간 제한이 없다). 실패·초과는 열기를 막지 않는다.
      await Promise.race([onBeforeCheckoutRedirect(storyId).catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
    }
    const { result } = await spendStoryCredit(storyId);
    refreshCredit();
    if (result === "opened" || result === "already") {
      sessionStorage.setItem("dbStoryId", storyId);
      markTabPaid();
      setIsPaying(false);
      onPaid("paid"); // 묶음 값을 **먼저 낸** 부모다 — 무료가 아니다
      return;
    }
    setPayEmailError(result === "none" ? "남은 이용권이 없어요. 결제로 열어 주세요." : "이용권을 쓰지 못했어요. 잠시 후 다시 시도해 주세요.");
    setIsPaying(false);
  };

  /**
   * 무료 한 권으로 이 책을 연다 (ADR-0068). **`spendCredit` 과 같은 모양을 일부러 유지한다** —
   * 둘 다 「돈을 받지 않고 책을 여는」 경로라, 모양이 갈리면 한쪽만 고치는 사고가 난다
   * (이 리포가 결제 플래그에서 세 번 겪은 축 · DEV-LESSONS C27).
   *
   * 발급·열기는 서버 `claim_free_book` **한 트랜잭션**이다(나뉘면 「권한은 썼는데 책은 안 열린」
   * 상태가 남고, 그때 환불할 결제 기록조차 없다 — ADR-0068 ④).
   */
  const claimFree = async () => {
    setPayEmailError("");
    const storyId = resolveStoryId();
    if (!storyId) { setPayEmailError("책을 찾지 못했어요. 잠시 후 다시 시도해 주세요."); return; }
    setIsPaying(true);
    /* 이용권 경로와 **같이** 먼저 책을 DB에 백업한다 — 이미 그린 무료 쪽 그림이 남아야 열린 뒤
       새로 굽지 않는다. 8초 상한·실패 무시도 그대로(그 함수 주석 참조). */
    if (onBeforeCheckoutRedirect) {
      await Promise.race([onBeforeCheckoutRedirect(storyId).catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
    }
    const { result } = await claimFreeBook(storyId);
    /* 🔴 **일시 장애('error')에서는 자격을 다시 세지 않는다.** 재조회가 또 실패하면 `'unavailable'`
       이 되어 **무료 칸이 영영 사라지고**, 「잠시 후 다시 시도」를 눌러야 할 버튼이 화면에 없다.
       이 칸은 곧 약속이라, 이용권 칸과 달리 사라지는 쪽이 비싸다(검수 지적). */
    if (result !== "error") refreshFree();
    if (result === "opened" || result === "already") {
      sessionStorage.setItem("dbStoryId", storyId);
      markTabPaid();
      setIsPaying(false);
      onPaid("free");
      return;
    }
    /* 🔴 **402 = 자격 없음**을 실패와 가른다. 「다시 시도해 주세요」를 권하면 부모가 같은 버튼을
       계속 누른다 — 될 수 없는 일이다. `refreshFree()` 가 위에서 이미 돌아 무료 칸이 사라지고,
       이 줄이 결제가 길이라는 것을 말한다. 가격은 바로 아래 결제 버튼이 말하므로 반복하지 않는다. */
    /* 🔴 402 만 센다 — `'error'`(일시 장애)는 **자격이 없는 것이 아니다**. 섞으면 「상한이
       작동한다」로 읽히는 수에 네트워크 실패가 들어가 판정이 거짓이 된다. */
    if (result === "used") void trackFunnel("free_book_blocked");
    setPayEmailError(result === "used" ? FREE_BOOK_UNAVAILABLE_LINE : "무료로 열지 못했어요. 잠시 후 다시 시도해 주세요.");
    setIsPaying(false);
  };

  const startKakao = async () => {
    if (!loginFirst) return;
    setPayEmailError("");
    setIsPaying(true);
    trackFunnel("quick_lock_login");
    const left = await loginFirst.onKakao(selectedProduct.key);
    if (!left) {
      setPayEmailError("카카오 로그인을 열지 못했어요. 잠시 후 다시 시도해 주세요.");
      setIsPaying(false);
    }
  };

  const handlePayment = async (opts?: { productKey?: CheckoutProductKey; agreed?: boolean }) => {
    setPayEmailError("");
    const product = isReport
      ? REPORT_CHECKOUT_PRODUCT
      : (opts?.productKey && findCheckoutProduct(bundleOn ? opts.productKey : DEFAULT_CHECKOUT_PRODUCT_KEY)) || selectedProduct;

    // [감사 P0-3] 이중 방어 — 게이트 화면이 렌더 분기로 결제 버튼을 가리지만,
    // 상태 꼬임·미래 리팩터로 버튼이 노출돼도 requestPayment까지는 못 간다.
    if (!adultVerified) {
      setPayEmailError("부모님 확인이 필요해요.");
      return;
    }

    // 🔴 동의 게이트 — 로그인 유저는 계정 만들기 단계를 건너뛰므로 이 경로가 **유일한** 관문이다.
    // 과거엔 이 검사가 없어 로그인 유저가 동의 없이 결제했다(설계 §1-5 결함 3).
    const consent = validateTermsConsent({ agreedTerms: agreedTerms || !!opts?.agreed, requiresConsent });
    if (!consent.ok) {
      setPayEmailError(consent.error ?? "약관에 동의해주세요");
      return;
    }

    // ⚠️ 중복 제출 가드는 **첫 await보다 앞**에 둔다. 아래 동의 기록이 네트워크 왕복이라,
    // 이 줄이 그 뒤로 가면 왕복하는 동안 결제 버튼이 살아 있어 더블클릭에 이중 결제가 난다
    // (mock 단계에선 무해하지만 Toss 실결제가 붙는 순간 실제 이중 과금이 된다).
    setIsPaying(true);
    // 결제창까지 **도달한** 수. mock/Toss 공통 지점에 둔다 — Toss 분기 안에 두면
    // 키 미주입인 현 프로덕션에서 영원히 0이라 라이브 전 계측이 통째로 죽는다.
    trackFunnel("payment_started");

    // 계정은 이미 존재하므로(로그인 상태) 유령 기록 위험이 없다 — 동의한 그 시점에 남긴다.
    // 결제 성공 여부와 무관하다: 동의는 결제의 결과가 아니라 결제의 전제다.
    if (requiresConsent) {
      const rec = await recordTermsAgreement();
      if (!rec.ok) console.error("[legal] 동의 이력 기록 실패(결제는 계속):", rec.error);
      else setRequiresConsent(false);
    }

    // ── Toss 실결제(키 주입 시) — 서버 주문 발급 → 결제창 리다이렉트 ──
    // 승인은 /payment/success 착지가 confirm-payment로 마친다(이 함수는 여기서 끝).
    // 키 미주입(현 프로덕션)이면 이 블록은 통째로 건너뛰어 아래 mock 경로 그대로다.

    const tossClientKey = import.meta.env?.VITE_TOSS_CLIENT_KEY as string | undefined;
    if (tossClientKey) {
      // 🔴 **무엇을 사는지만** 보낸다. 금액은 서버가 카탈로그에서 꺼낸다 —
      //    클라이언트가 금액을 말할 수 있으면 1원으로 책을 여는 길이 생긴다.
      //    플래그 OFF 면 `selectedProduct` 가 항상 단품이라 보내는 값도 오늘과 같다.
      // [ADR-0070] 리포트는 책이 없다 — 책 id 를 묻지 않는다(서버도 `report` 면 책 경로를 타지 않는다).
      const order = await createPaymentOrder(isReport ? undefined : resolveStoryId() ?? undefined, product.key);
      if (!order.ok) {
        // 🔴 이미 산 책이면 **결제창을 열지 않고 그 책으로 보낸다**(서버 409 already_paid).
        // 이 경로가 실제로 도달하는 이유: 결제 후 빈 책 착지(R4)·오래 켜둔 탭·다른 기기에서
        // 화면이 "미결제"로 보이면 결제 버튼이 다시 뜬다. 고객이 "책이 안 보여서 다시 결제"하는
        // 것이 가장 흔한 이중과금 시나리오다 — 라이브 키에선 실제 이중 청구가 된다.
        if (isAlreadyPaidOrder(order)) {
          if (order.paidStoryId) sessionStorage.setItem("dbStoryId", order.paidStoryId);
          markTabPaid();
          setIsPaying(false);
          onAlreadyPaid(order.paidStoryId ?? null);
          return;
        }
        setPayEmailError("주문을 만들지 못했어요. 잠시 후 다시 시도해주세요.");
        setIsPaying(false);
        return;
      }
      // 리다이렉트 착지(/payment/success·fail)가 이 값으로 이야기를 복원한다 —
      // 서버가 해석한 row id라 legacy(no-dbStoryId) 세션에서도 안전하다.
      // 책 없는 주문(`report`)은 `storyId: null` — 세우면 다음 책 결제가 null 문자열을 책 id 로 읽는다.
      if (order.storyId) sessionStorage.setItem("dbStoryId", order.storyId);
      // 🔴 떠나기 전에 화면의 상태를 영속화한다 — PreviewStory는 책을 DB에 넣고(없으면 복귀 시
      // 빈 책), 챗은 넘기지 않는다(넣을 페이지가 없다). await로 기다린다: 결제창이 뜨면 이 탭은
      // 언로드되어 fire-and-forget은 유실될 수 있다.
      if (onBeforeCheckoutRedirect && order.storyId) await onBeforeCheckoutRedirect(order.storyId);
      // 위젯이면 토스가 결제수단 팝업을 띄우고, 아니면(_ck_ 키) 종전 결제창으로 간다.
      // 어느 쪽이든 청구액의 진실은 서버 원장이고, confirm-payment가 승인 응답과 대조한다.
      const pay = paymentWidgetMode
        ? await openTossPaymentWindow({
            amount: order.amount, // 서버 원장 금액 — 표시가와 어긋나면 pricingSync 가드가 CI에서 잡는다
            orderId: order.orderId,
            orderName: isReport ? REPORT_PRODUCT_NAME : checkoutOrderName(storyTitle),
          })
        : await requestPayment({
            storyId: order.storyId,
            amount: order.amount,
            orderName: isReport ? REPORT_PRODUCT_NAME : checkoutOrderName(storyTitle),
            order: { orderId: order.orderId, amount: order.amount },
          });
      if (pay.redirected) {
        // 🔴 위젯 결제창은 **떠 있기만 하고 페이지는 그대로**다. 결제를 누르면 그때 언로드된다.
        //    구매자가 창을 그냥 닫으면 알 방법이 없으므로(닫힘 이벤트 없음) 버튼을 되살린다 —
        //    안 그러면 "결제 처리 중..."에 갇혀 다시 결제할 수 없다.
        //    결제창 경로(_ck_)는 즉시 리다이렉트라 이 줄이 실행돼도 화면이 곧 사라진다.
        if (paymentWidgetMode) setIsPaying(false);
        return;
      }
      setPayEmailError(pay.error || "결제창을 열지 못했어요. 잠시 후 다시 시도해주세요.");
      setIsPaying(false);
      return;
    }

    /* 🔴 **mock 결제는 묶음을 모른다**(검수 지적 2026-10-07).
       이 분기는 Toss 키가 **둘 다 없을 때만** 탄다(로컬 QA). 서버 주문을 만들지 않으므로
       원장도 없고, 그래서 `grantFromLedger` 가 안 돌아 **이용권이 0장 적립된다.**
       화면은 「결제 성공」이라 말하는데 다음 책에서 벽을 다시 만나는 — **소리 없는** 실패다.
       라이브는 테스트 키가 선배선돼 있어(PR#566) 이 분기를 안 타지만, 로컬에서 `VITE_BUNDLE`
       만 켜고 QA 하면 바로 걸린다. 조용히 끝내지 말고 **눈에 보이게** 막는다. */
    if (product.key !== DEFAULT_CHECKOUT_PRODUCT_KEY && !isReport) {
      setPayEmailError(
        "이 환경에서는 묶음을 살 수 없어요. Toss 키를 넣고 다시 시도해 주세요(로컬 전용 안내).",
      );
      setIsPaying(false);
      return;
    }

    /* [ADR-0070] 리포트 mock(Toss 키 없음 — 로컬 QA 전용): 서버 주문도 책도 없으므로 `confirmPayment` 를 부르지 않는다
       (mock 모드의 confirm 은 「유저의 진행 중 책」을 찾아 마킹하는 함수라, 책이 없는 손님에겐 404 이고 있는 손님에겐
       **남의 책을 연다**). 1.5초 mock 결제 뒤 바로 열린 것으로 친다 — 라이브는 테스트 키가 선배선돼 이 분기를 안 탄다. */
    if (isReport) {
      const pay = await requestPayment({ storyId: null, amount: product.price, orderName: REPORT_PRODUCT_NAME });
      setIsPaying(false);
      if (!pay.ok) { setPayEmailError(pay.error || "결제에 실패했어요. 잠시 후 다시 시도해주세요."); return; }
      onPaid("paid");
      return;
    }

    const paidStoryIdForPayment = resolveStoryId();
    const pay = await requestPayment({
      storyId: paidStoryIdForPayment,
      amount: product.price,
      // [F8] 주문명 개인화는 제목까지만 — 아이 이름은 제3자(토스) 결제 기록에
      // 전파되므로 넣지 않는다(checkoutOrderName 주석 참조). 화면 표기와 의도적으로 다르다.
      orderName: checkoutOrderName(storyTitle),
    });
    if (!pay.ok) {
      setPayEmailError(pay.error || "결제에 실패했어요. 잠시 후 다시 시도해주세요.");
      setIsPaying(false);
      return;
    }

    // 결제 표시(payment_status=paid) — 서버측 confirm-payment(service role)가 유일 경로.
    // dbStoryId 있으면 그 row, 없으면 서버가 유저의 in-progress row를 해석해 마킹한다.
    // ⚠️ 서버 confirm이 성공하기 전엔 클라를 "결제됨"으로 올리지 않는다 — 먼저 올리면 confirm 실패 시
    // 유저는 "결제 완료"를 보는데 유료 이미지가 전부 서버 게이트 402로 막히는 침묵 고장이 된다.
    // (TODO Toss: 실결제 붙이면 requestPayment 성공 = 과금 완료라 여기 실패는 환불/재승인 플로우 필요.)
    let confirmed = await confirmPayment(paidStoryIdForPayment ?? undefined);
    if (!confirmed.ok) confirmed = await confirmPayment(paidStoryIdForPayment ?? undefined); // 일시 오류 재시도 1회
    if (!confirmed.ok) {
      setPayEmailError("결제 확인에 실패했어요. 잠시 후 '결제하기'를 다시 눌러주세요.");
      setIsPaying(false);
      return; // 모달 유지 — hasPaid 미설정으로 서버·클라 상태 일관(양쪽 다 미결제)
    }
    // 레거시(no-dbStoryId) 결제: 서버가 마킹한 row id를 회수해 저장 — 이게 없으면 이후
    // 유료 페이지 이미지 요청(storyId 필수)이 서버 게이트 402에 막혀 결제하고도 그림을 못 받는다.
    if (!paidStoryIdForPayment && confirmed.storyId) {
      sessionStorage.setItem("dbStoryId", confirmed.storyId);
    }
    markTabPaid();

    // [감사 P0-2③] 해금은 즉시, 복구는 백그라운드 — confirm 성공 시점에 모달을 닫는다.
    // 과거엔 텍스트 복구·완성 영속을 이 자리에서 await해 "결제 처리 중..."이 최악 수 분 고정됐다.
    setIsPaying(false);
    /* 🔴 **판정 숫자(`second_book_paid`)는 여기서 세지 않는다 — 서버가 센다.**
       이 자리는 **mock 결제에서만 닿는다**(실결제는 토스로 리다이렉트되고 승인은
       `confirm-payment` 가 한다). 처음엔 여기서 셌고, 그래서 **실결제에서 한 번도 안 쏘이는**
       죽은 계측이었다(검수 발견). 지금은 `confirm-payment` 가 `free_book_grants` 행 유무로
       센다 — 그게 「무료를 겪은 부모」의 정확한 정의이기도 하다. */
    onPaid("paid");
  };

  return (
      <Dialog
        open={open}
        onOpenChange={(o) => { if (!isPaying) onOpenChange(o); }}
      >
        <DialogContent
          /* 🔴 결제위젯이 붙으면 시트가 결제수단 목록만큼 길어져 390×844에서 버튼이 화면 밖으로
             나간다(중심 배치라 넘친 만큼이 위아래로 잘린다). dvh를 쓰는 이유: 모바일 주소창이
             접혔다 펴질 때 vh는 갱신되지 않아 잘린 채로 굳는다. */
          /* 🔴 [2026-10-15 편집장 판정 «판단 화면만 낮»] **시트를 밤에서 낮으로 되돌린다.**
             2026-10-09 «결제 팝업도 밤으로»를 뒤집는 결정이다 — 그때는 「틀은 전부 밤」의 일관성이
             근거였고, 지금은 **낯선 부모가 돈을 낼지 판단하는 유일한 화면**이라는 쪽이 이겼다.
             (ADR-0068 이후 이 시트는 「무료로 받을지」를 고르는 자리이기도 하다.)

             🔴 **클래스를 떼는 것이 곧 구현이다 — 새 색을 칠하지 않는다.** `DESIGN.md` §3-N 이
             이미 「겹(다이얼로그·시트, 포털·루트 밖) = 밝은 면 그대로, 강조색만 금빛」을 규칙으로
             두고 있고(`index.css` 의 `html.lt-night [role="dialog"]`), 10-09 에 이 시트만 그
             규칙의 **예외**로 뺐던 것이다. 예외를 걷으면 시스템의 기본으로 돌아간다.

             같이 걷은 것 둘: `bg-background` 는 `DialogContent` 베이스에 이미 있어 **중복**이고,
             `border-white/10` 은 **어두운 면을 전제한 테두리**라 밝은 면에서 보이지 않는다
             (베이스의 `border` = `--border` 토큰이 두 면 모두에서 맞다).

             ⚠️ 토스 결제위젯은 iframe 이라 자기 색(흰 바탕)으로 그려진다 — 이제 시트도 밝으니
                그 자리가 **따로 떠 보이던 문제가 사라진다**(10-09 주석이 「흰 카드로 남는 것이
                정상」이라 적어 둔 그 자리다). */
          className="max-h-[85dvh] overflow-y-auto outline-none focus:outline-none focus-visible:outline-none sm:max-w-[420px]"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          {/* [2026-10-10 편집장 실기 «결제 창이 나오고 지직거리더니 새 결제 창이 또 나와서 그제서야 이용권이 보였다»]
              로그인 확인(«카카오로 계속») → 결제 버튼 → 이용권 칸이 1초 안에 차례로 바뀌어 «창이 두 번 떴다»로 보였다.
              로그인·이용권 확인이 끝날 때까지 한 자리에서 기다렸다가 **한 번에** 그린다. */}
          {!sheetReady ? (
            <div className="flex min-h-[240px] flex-col items-center justify-center gap-3" role="status" aria-label="결제 창을 준비하는 중">
              <DialogTitle className="sr-only">{dialogTitle}</DialogTitle>
              <DialogDescription className="sr-only">결제 창을 준비하는 중</DialogDescription>
              <Loader2 className="h-7 w-7 animate-spin text-primary" aria-hidden />
            </div>
          ) : !adultVerified ? (
            /* ── STEP 1.5 · 어른 확인 (로그인 fast-path 전용 — 감사 P0-3) ──
                계정 생성 경로는 4필드 타이핑이 어른 확인을 겸하므로 이 화면을 안 거친다. */
            <>
              <DialogHeader>
                {/* 🔴 [Fix round 1, 2026-09-04 — 코디네이터 지시] 종전엔 이 STEP만 무조건
                    레거시 리터럴이었다. 오늘은 `StoryStudio`가 `adultVerifiedInitially`를
                    항상 true로 줘서 챗 페이월이 이 STEP을 그릴 일이 없어 무해했지만, 그
                    전제가 바뀌는 날 조용히 챗 페이월에 레거시 문구가 새는 자리였다 — STEP 2와
                    같은 variant 분기를 줘서 그 의존을 아예 없앤다(문구는 이미 승인된 것을
                    재사용 — 새 문구 아님). */}
                <DialogTitle className="font-jua text-2xl font-normal">{dialogTitle}</DialogTitle>
                {/* [2026-07-30] 부제는 화면에서 뺀다 — 바로 아래 상품 카드가 같은 내용을
                    체크리스트로 이미 말하고 있어 중복이었다. a11y용으로만 남긴다
                    (Radix Dialog는 Description이 없으면 aria-describedby 경고를 낸다). */}
                <DialogDescription className="sr-only">
                  {isReport
                    ? REPORT_DELIVERY_DETAIL
                    : variant === "chatPaywall" && DIALOG_DESCRIPTION_CHAT_PAYWALL
                    ? DIALOG_DESCRIPTION_CHAT_PAYWALL
                    : `전체 ${STORYBOOK_PAGE_COUNT}페이지 삽화를 완성해 내 책장에 저장합니다.`}
                </DialogDescription>
              </DialogHeader>
              {/**
               * 🔴 **챗 페이월은 «곱셈구구», 나머지는 «2초 꾹 누르기»다. 통일하지 말 것.**
               *
               * 이름이 한 글자 차이라(`ParentGate` ↔ `ParentalGate`) 같은 장치로 읽히는데,
               * 막는 것이 다르다:
               *   - `ParentalGate`(꾹 누르기) — 자기 주석이 적용 범위를 «어린 아동의 **우발
               *     탭**»으로 적어 뒀다. 의도적 결제를 막는 장치가 아니다. 레거시 경로는
               *     계정 생성(4필드 타이핑)이 어른 확인을 **겸하므로** 이걸로 충분했다.
               *   - `ParentGate`(곱셈구구 6~9단 — ADR-0056) — 챗 페이월에는 어른 확인을 겸하는
               *     것이 **하나도 없다.** 이 게이트가 유일한 방어선이다.
               *
               * ADR-0053 D6이 이 구분을 못박았다: «**꾹누르기로 통일하지 않는다.**»
               * 근거는 민법 5조(부모 동의 없는 아이의 결제 = 취소)와 EU UCPD 부칙 I 28항이다.
               * ⚠️ D6의 «받아올림 덧셈» 부분은 **ADR-0056이 곱셈구구로 대체**했다 — 바꾼 축은
               *    난이도가 아니라 인출 방식이고(어른=즉답 인출·아이=한 학기 늦은 내용),
               *    «꾹누르기 금지»는 그대로다.
               *
               * ⚠️ 여기를 `ParentalGate` 하나로 합치면 **결제 방어선이 조용히 내려간다** —
               *    여덟 살에게 2초 누르기는 장벽이 아니다. 실제로 이 작업의 초안이 그
               *    실수를 했고 설계검수가 잡았다(2026-09-15).
               */}
              {variant === "chatPaywall" ? (
                <ParentGate problem={parentGateProblem} onPass={() => { trackFunnel("checkout_gate_passed"); setAdultVerified(true); }} />
              ) : (
                <ParentalGate onVerified={() => setAdultVerified(true)} />
              )}
              <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                  className="w-full h-11 text-muted-foreground"
                >
                  취소
                </Button>
              </DialogFooter>
            </>
          ) : (
            /* ── STEP 2 · 결제 시트 (로그인 유저는 이 단계만 — 이메일 재입력 없음) ── */
            <>
              {/*
                🔴 [Fix round 1 — Important 3, 2026-08-31 → 점화 Phase 1 Task 2에서 해소,
                2026-09-04] **DialogTitle·DialogDescription도 CheckoutValueStack과 같은
                결함이었다** — task-8-report.md의 "CheckoutValueStack 재확인"과 완전히 같은
                축을 이 둘이 함께 겪었다.

                "전체 동화책 받기" / "전체 N페이지 삽화를 완성해 내 책장에 저장합니다"는 결제
                즉시 완성된 책 전체가 열린다는 **레거시 즉시인도 모델**의 문장이다. 이 시트가
                `StoryStudio`(Q4 챗 페이월)에서도 열리게 된 뒤로는, 결제하는 순간 책이 아직
                존재하지 않는(Q1~Q4만 답한) 상태에서도 같은 문장이 뜨면 안 됐다 —
                `PAYWALL_CTA_ACTION`이 라운드 3~5에서 겪은 것과 같은 오도.

                **해소(편집장 확정 2026-09-04)** — `PAYWALL_CTA_ACTION`/`CHAT_PAYWALL_CTA_ACTION`
                과 같은 패턴으로 화면별로 쪼갰다: `variant === "legacy"`(기본값,
                `PreviewStory` 전용)는 아래 리터럴 그대로, `variant === "chatPaywall"`
                (`StoryStudio` 전용)만 위 `DIALOG_TITLE_CHAT_PAYWALL`/`DIALOG_DESCRIPTION_
                CHAT_PAYWALL`로 갈아탄다.
              */}
              <DialogHeader>
                <DialogTitle className="font-jua text-2xl font-normal">{dialogTitle}</DialogTitle>
                {/* [2026-07-30] 부제는 화면에서 뺀다 — 바로 아래 상품 카드가 같은 내용을
                    체크리스트로 이미 말하고 있어 중복이었다. a11y용으로만 남긴다
                    (Radix Dialog는 Description이 없으면 aria-describedby 경고를 낸다). */}
                <DialogDescription className="sr-only">
                  {isReport
                    ? REPORT_DELIVERY_DETAIL
                    : variant === "chatPaywall" && DIALOG_DESCRIPTION_CHAT_PAYWALL
                    ? DIALOG_DESCRIPTION_CHAT_PAYWALL
                    : `전체 ${STORYBOOK_PAGE_COUNT}페이지 삽화를 완성해 내 책장에 저장합니다.`}
                </DialogDescription>
              </DialogHeader>
              {/* grid-cols-[minmax(0,1fr)] — DialogContent와 같은 이유(그 주석 참조). 중첩 grid라
                  바깥만 고쳐도 이 트랙이 다시 min-content로 벌어져 카드가 우측으로 넘친다. */}
              {/* 🔴 「한 권은 끝까지 무료」 칸 (ADR-0068). **이용권 칸과 같은 자리·같은 규격**이다 —
                  둘 다 「돈을 받지 않고 이 책을 여는」 길이라 부모가 같은 모양으로 읽어야 한다.
                  동시에 뜰 일은 없다: `freePanel` 이 `creditCount === 0` 을 요구한다. */}
              {freePanel && !loginMode && (
                <div className="mt-1 rounded-xl border-2 border-primary/70 bg-primary/10 px-4 py-3">
                  <p className="text-sm font-bold text-foreground break-keep">{FREE_BOOK_OFFER_LINE}</p>
                  <Button variant="hero" size="lg" className="mt-2.5 w-full font-sans font-bold" disabled={isPaying} onClick={() => { void claimFree(); }}>
                    {isPaying ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : null}
                    {FREE_BOOK_CTA}
                  </Button>
                </div>
              )}
              {creditCount > 0 && !loginMode && !isReport && (
                <div className="mt-1 rounded-xl border-2 border-primary/70 bg-primary/10 px-4 py-3">
                  <p className="text-sm font-bold text-foreground break-keep">이용권 {creditCount}장이 남아 있어요</p>
                  <p className="mt-0.5 text-xs text-muted-foreground break-keep">전에 산 묶음의 이용권으로 이 책을 바로 열 수 있어요. 결제는 하지 않아요.</p>
                  <Button variant="hero" size="lg" className="mt-2.5 w-full font-sans font-bold" disabled={isPaying} onClick={() => { void spendCredit(); }}>
                    {isPaying ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : null}
                    이용권 1장으로 이 책 열기
                  </Button>
                </div>
              )}
              <div className="grid grid-cols-[minmax(0,1fr)] gap-2 py-3">
                {/* [정렬] 이전에는 좌(이름+설명) ↔ 우(가격) 좌우 배치라, 390px에서 설명이 2줄로
                    감기면 가격이 두 줄 사이에 어정쩡하게 걸렸다. 가격을 제품명과 같은 baseline에
                    두고 설명은 아래 전폭으로 내린다 — 감기든 말든 가격 정렬이 흔들리지 않는다. */}
                <div className="rounded-xl border border-border/60 bg-card px-4 py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    {/* [F8] 일반 상품명 대신 아이의 작품명 — "《제목》 — {이름} 작가의 동화책".
                        truncate 유지: 제목이 길어도 가격 정렬이 안 흔들린다.
                        ⚠️ min-w-0 필수 — flex item의 기본 min-width:auto는 min-content(=nowrap
                        통짜 제목 폭)라, 없으면 truncate가 **한 번도 작동하지 않고** 카드를 밀어낸다. */}
                    <p className="min-w-0 font-medium text-foreground text-sm truncate">
                      {isReport ? REPORT_PRODUCT_NAME : checkoutDisplayName(storyTitle, authorName)}
                    </p>
                    {/* 🔴 선택지가 있으면 이 자리의 금액은 **중복**이다 — 바로 아래 「1권 ₩9,900」
                        칸이 같은 수를 다시 말한다(실측 2026-10-06: 한 화면에 ₩9,900 이 두 번 떴다).
                        그래서 묶음이 켜져 있으면 제목만 남기고, 금액은 선택 보드와 결제 버튼이 진다.
                        꺼져 있으면 오늘과 같다 — 그때는 이 줄이 금액을 말하는 유일한 자리다. */}
                    {bundleOn && !isReport ? null : (
                      <p className="font-bold text-foreground whitespace-nowrap">
                        ₩{selectedProduct.price.toLocaleString("ko-KR")}
                      </p>
                    )}
                  </div>
                  {/* [F8] 한 줄 설명 → 수량화 가치 스택. 문구 단일 소스 = checkoutProduct.
                      variant 분기는 위 DialogTitle과 같은 축(CHECKOUT_VALUE_STACK 주석 참조). */}
                  {/* 🔴 선택은 값 목록 **위**에 온다 — 「몇 권인가」가 정해져야 아래 목록이
                      무엇의 목록인지 뜻이 선다. 플래그 OFF 면 이 줄은 통째로 없다(오늘과 동일). */}
                  {bundleOn && !isReport ? (
                    <CheckoutBundleChoice value={productKey} onChange={setProductKey} />
                  ) : null}
                  <div className="mt-2">
                    {isReport ? (
                      /* [ADR-0070] 리포트의 가치 목록 — `CheckoutValueStack` 과 같은 모양(책 목록을 그 컴포넌트에 섞지 않는다). */
                      <ul className="grid gap-1.5 text-xs text-foreground/90">
                        {REPORT_VALUE_STACK.map((item) => (
                          <li key={item} className="flex items-start gap-1.5">
                            <Check className="w-3.5 h-3.5 text-primary shrink-0 mt-px" aria-hidden />
                            <span className="break-keep leading-relaxed">{item}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <CheckoutValueStack variant={lookVariant === "report" ? "legacy" : lookVariant} />
                    )}
                  </div>
                  {/* 🔴 서비스 제공기간 — 토스 가맹 심사 요건("구매자가 인지할 수 있도록 상품
                      페이지 내에 명확히 기재"). 랜딩 '판매 상품 안내'(`/product`·홈)와
                      **문구 원본**은 같지만 게이트 축은 다르다 — 그 둘은 상품 자체를
                      설명하는 정적 페이지라 플래그만 보고 갈아타면 되고(그래서
                      `SERVICE_DELIVERY_PERIOD_DETAIL`을 그대로 쓴다), 여기는 레거시·챗
                      페이월이 **공유하는 특정 결제 화면**이라 위 DialogTitle·값 스택과
                      같은 `variant` 축으로 쪼갠다.
                      🔴 [2026-09-04 코디네이터 지시로 수정] 종전엔 이 자리가 플래그 전역
                      상수(`SERVICE_DELIVERY_PERIOD_DETAIL`)를 그대로 썼다 — 그러면 플래그가
                      켜졌을 때 **레거시(PreviewStory) 시트에도** "남은 이야기가 모두
                      열려요"가 뜬다. 그 화면은 결제 시점에 책이 이미 완성돼 있어 "남은
                      이야기"가 존재하지 않으므로 그 문장이 거짓이 된다 — 켜는 순서(이 문서
                      정본 = `2026-09-04-paywall-ignition-checklist.md` 행 14)가 "프런트
                      먼저 켜도 안전하다"고 말하는 전제 자체가 이 화면 분기가 끝났다는
                      것이었는데, 이 문구만 그 분기 밖에 남아 그 전제를 깨고 있었다. */}
                  {/* 🔴 **라벨은 접지 않는다.** 「서비스 제공기간 · 결제 즉시」가 토스 가맹 심사
                      요건의 그 필드이고, 묶음을 재심사 없이 팔 수 있는 조건이 **이 값이 기존과
                      동일한 것**이다(`deliveryPeriodLock.test.ts` 머리 주석 — 토스 1:1 회신
                      「동일하시다면 별도 검토 없이 판매 가능」). 접거나 링크로 빼면
                      「상품 페이지 내에 명확히 기재」가 흔들린다.
                      ⚠️ 접는 것은 **뒤따르는 설명 문장**뿐이다(편집장 2026-10-06 「구지 필요 없는
                         말이 많다」). 같은 화면 안에 그대로 있고 한 번 눌러 펴면 보인다. */}
                  <details className="group mt-2 border-t border-border/50 pt-2">
                    <summary className="flex cursor-pointer list-none items-center gap-1 text-[11px] text-muted-foreground marker:hidden">
                      <span className="font-medium text-foreground/80">서비스 제공기간</span>
                      <span className="text-foreground/80">{SERVICE_DELIVERY_PERIOD_LABEL}</span>
                      <span className="ml-auto underline underline-offset-2">자세히</span>
                    </summary>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground break-keep">
                      {isReport
                        ? REPORT_DELIVERY_DETAIL
                        : variant === "chatPaywall"
                        ? SERVICE_DELIVERY_PERIOD_DETAIL_CHAT_PAYWALL
                        : SERVICE_DELIVERY_PERIOD_DETAIL_LEGACY}
                    </p>
                  </details>
                </div>

                {/* 🔴 결제수단은 이 시트에 **그리지 않는다** — '결제하기'를 누르면 토스가
                    결제창 팝업으로 띄운다(`openTossPaymentWindow`). 근거는 그 함수 주석.
                    한때 주문서형 위젯으로 여기에 결제수단 6종 + 카드사 목록 + 토스 약관을
                    인라인으로 그렸는데, 모달 스크롤이 1,165px이 되어 편집장이 반려했다.
                    되돌리려거든 그 무게부터 감당할 것. */}

                {/* 전상법 17조 6항 요건 ① — 결제 버튼 근처의 환불 제한 고지. 고지가 없으면 제한이 무효다.
                    🔴 [Fix round 1, 2026-09-04] variant를 넘긴다 — 안 넘기면(기본값 "legacy")
                    레거시 문장으로 떨어지는데, 이 STEP 2는 두 화면이 공유하는 자리라 챗
                    페이월에서 열렸을 때도 레거시 문장이 뜬다(TermsConsent.tsx 주석 참조). */}
                <RefundNotice variant={variant} />

                {/* [ADR-0031 §이메일 검증] 오타 방어의 실물 — 근거는 checkoutProduct의 주석.
                    결제 버튼 바로 위여야 한다: 상품 카드 옆에 두면 "무엇을 사는가"에 섞여 읽히고,
                    주소는 **결제를 누르기 직전**에 봐야 자각으로 이어진다. */}
                {/* ⚠️ 주소 자체는 **접지 않는다** — 이 줄의 일은 오타 자각이고(ADR-0031 §이메일 검증),
                    접으면 안 펴 본 사람에게는 없는 것과 같다. 접는 것은 뒤의 비밀번호 설명뿐이다. */}
                {checkoutAccountAddress(user?.email) && (
                  <details className="text-xs text-muted-foreground">
                    <summary className="flex cursor-pointer list-none items-center gap-1 break-keep marker:hidden">
                      <span>저장될 곳</span>
                      <span className="font-semibold text-foreground break-all">
                        {checkoutAccountAddress(user?.email)}
                      </span>
                      <span className="ml-auto shrink-0 underline underline-offset-2">자세히</span>
                    </summary>
                    <p className="mt-1 leading-relaxed break-keep">{CHECKOUT_ACCOUNT_NOTICE_TAIL}</p>
                  </details>
                )}

                {/* 로그인 유저는 계정 만들기 단계를 건너뛰므로 동의 체크박스가 여기에 있어야 한다.
                    이미 현재 버전에 동의한 유저에게는 표시하지 않는다(재동의 강요 방지). */}
                {requiresConsent && !loginMode && (
                  <TermsAgreementCheckbox
                    checked={agreedTerms}
                    onChange={(checked) => { setAgreedTerms(checked); if (payEmailError) setPayEmailError(""); }}
                  />
                )}

                {payEmailError && <p className="text-xs text-destructive">{payEmailError}</p>}
              </div>
              <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
                {loginMode ? (
                  <>
                    {/* 무세션 손님 — 여기서 고른 그대로 카카오로 떠났다가 돌아오면 묻지 않고 결제창이 열린다(`quickPayLogin.ts`).
                        버튼 규격(카카오 노란색·심볼)은 로그인 화면과 같은 `KakaoLoginButton`. */}
                    <KakaoLoginButton
                      onClick={() => { void startKakao(); }}
                      loading={isPaying}
                      /* 🔴 무료를 **낙관적으로** 약속하는 자리(위 `freePromise` 주석). 로그인 뒤
                         못 받는 계정이면 `claimFree` 가 402 로 되돌린다. 자격을 모르는 채
                         「결제」라고만 쓰면, 공짜로 받을 수 있었던 부모가 가격을 보고 떠난다. */
                      label={freePromise ? FREE_BOOK_LOGIN_CTA : `카카오로 계속하고 ₩${selectedProduct.price.toLocaleString("ko-KR")} 결제`}
                    />
                    <TermsClickNotice action="계속하면" />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => loginFirst?.onOtherLogin()}
                      disabled={isPaying}
                      className="w-full h-10 text-muted-foreground"
                    >
                      다른 방법으로 로그인
                    </Button>
                  </>
                ) : (
                <Button
                  /* 무료 칸·이용권 칸이 떠 있으면 그쪽이 주 버튼이다 — 돈을 받는 쪽이 `hero` 로
                     남으면 공짜로 열 수 있는 부모를 결제로 끌어당긴다(다크패턴 금지). */
                  variant={creditCount > 0 || freePanel ? "outline" : "hero"}
                  size="lg"
                  onClick={() => { void handlePayment(); }}
                  disabled={isPaying}
                  className="w-full font-sans font-bold"
                >
                  {/* [감사 P2] 진행 표시가 텍스트 교체뿐이라 "멈춘 화면"으로 읽혔다. 지금은 mock이라
                      짧지만 Toss 실결제가 붙으면 수 초 정적이 된다 — 돈을 낸 직후라 가장 비싼 정적이다.
                      스피너는 기능성 모션이라 reduced-motion에서도 유지된다(index.css 정책). */}
                  {isPaying ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden />
                      결제 처리 중...
                    </>
                  ) : (
                    `₩${selectedProduct.price.toLocaleString("ko-KR")} 결제하기`
                  )}
                </Button>
                )}
                {!loginMode && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                  disabled={isPaying}
                  className="w-full h-11 text-muted-foreground"
                >
                  취소
                </Button>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
  );
};
