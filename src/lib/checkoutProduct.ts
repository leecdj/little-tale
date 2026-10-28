import { STORYBOOK_PAGE_COUNT } from "./storyConstants.ts";
import { FALLBACK_AUTHOR_NAME } from "./paywallCopy.ts";
import { PERSONA_UI } from "./voicePersonas.ts";
import { isChatPaywallCopyEnabled } from "./chatPaywallFlag.ts";
import { isBookTalkEnabled } from "./bookTalkFlag.ts";
import { backMatterParen, backMatterItems, backMatterNounItem } from "./backMatterCopy.ts";

/**
 * 항목 **안쪽** 공백 — 일반 공백을 쓰면 안 되는 자리다.
 * 한국어 `break-keep`은 "공백에서만 줄을 끊는다"라, 항목 안 공백이 그대로 개행 지점이 된다.
 * 390px 실측(2026-08-05)에서 "··· 평생 / 소장"으로 갈라져 마지막 줄에 "소장" 한 단어만 남았다.
 * NBSP로 묶으면 줄은 항목과 항목 사이(" · ")에서만 끊긴다. 일반 공백으로 되돌리지 말 것.
 *
 * 🔴 **선언 위치를 아래로 내리지 말 것.** 이 파일의 상수들은 모듈 로드 시점에 위에서
 *    아래로 평가된다 — `const`는 호이스팅되지 않으므로 소비처보다 아래 있으면
 *    `ReferenceError`로 모듈 전체가 죽는다(결제 시트가 안 뜬다). 2026-10-06에 값 목록이
 *    NBSP를 쓰기 시작하면서 실제로 그 선 아래에 있었고, 그래서 여기로 올렸다.
 */
const NB = " ";

/** 현재 판매: 디지털 동화책만 (실물 인쇄 없음) */
/**
 * 🔴 순번 주장 금지 (2026-07-31 편집장 결정) — 두 번째 책을 만든 아이에게도 "첫 책"으로
 * 표시돼 거짓이 된다. 제품은 재구매(다음 모험)를 유도하므로 순번을 주장하지 않는다.
 * `checkoutProduct.test.ts`가 이 불변식을 잠근다(형태 목록 = `sequenceClaimGuard.ts`).
 *
 * ⚠️ **[2026-10-15 편집장] 범위가 생겼다 — 이 금칙은 이제 「무조건」이 아니다.**
 *   · **랜딩의 처음 온 부모(`default` 얼굴)** 에게는 **푼다** — 「첫 권 무료」.
 *     근거: ADR-0068 이 발급을 `free_book_grants.user_id`(PK) + `has_paid_book` 차단으로
 *     **계정당 1회**로 만들었고, 돌아온 부모는 `used`·`paid` 얼굴이라 그 문구를 안 본다.
 *     원문 = `questCopy.ts` 의 `priceTitle` 주석.
 *   · **이 파일(결제 상품명·시트)은 그대로 막는다** — `FREE_BOOK_LOGIN_CTA` 처럼 **서버
 *     판정 전** 낙관적으로 뜨는 자리가 섞여 있어, 순번을 쓰면 `used` 계정이 로그인하는
 *     순간 402 와 함께 거짓이 된다.
 *   🔴 이 구분이 없으면 다음 구현자가 `questCopy.ts` 를 「금칙 위반」으로 오독한다.
 */
export const DIGITAL_STORY_PRODUCT = {
  type: "digital" as const,
  name: "우리 아이의 동화책 (디지털)",
  // 🔴 설명 문구를 다시 넣게 되면 실제 제공물만 적는다 — 구 문구 "결제 후 이메일로 링크
  //    발송"은 발송 기능이 존재하지 않는 허위 표시였다(2026-07-29 마케팅 감사 F3).
  //    한 줄 설명(description)은 F8에서 수량화 가치 스택(CHECKOUT_VALUE_STACK)으로 대체돼 제거.
  // [2026-10-26 · ADR-0072] 9,900 → 6,900. 서버 `pricing.ts` 와 한 쌍(`pricingSync.test.ts`).
  price: 6900,
};

export type DigitalCheckoutProduct = typeof DIGITAL_STORY_PRODUCT;

/* ────────────────────── 묶음(3·5권) — 프런트 카탈로그 ────────────────────── */

/**
 * 🔴 **표시 전용이다. 청구액의 진실은 서버다**(`supabase/functions/_shared/pricing.ts`).
 *    프런트는 결제 요청에 **상품 키만** 보내고 금액을 보내지 않는다 —
 *    보내면 위조로 5권을 9,900원에 사는 길이 열린다.
 *    두 곳의 숫자가 갈리면 「화면엔 23,700인데 청구는 다른 금액」이 된다.
 *    `pricingSync.test.ts` 가 두 파일을 읽어 CI 에서 강제한다.
 *
 * ⚠️ 묶음은 `VITE_BUNDLE` 이 꺼져 있으면 **화면에 없다**(`bundleFlag.ts`).
 *    서버도 `BUNDLE_ENABLED` 로 따로 막는다 — 프런트 플래그는 Edge 를 못 막기 때문이다.
 */
export type CheckoutProductKey = "single" | "bundle3" | "bundle5" | "report";

export interface CheckoutProductOption {
  key: CheckoutProductKey;
  /** 몇 권짜리인가 — 지금 여는 책을 포함한다 */
  books: number;
  /** 총액(원) */
  price: number;
  /** 버튼·카드에 쓰는 짧은 이름 */
  label: string;
}

/**
 * 🔴 **기본 선택은 1권이다.** 비싼 쪽을 미리 골라 두지 않는다(다크패턴 금지, ADR-0064).
 *    배열 순서가 곧 화면 순서이고, 첫 항목이 기본값이다.
 */
export const CHECKOUT_PRODUCTS: readonly CheckoutProductOption[] = [
  { key: "single", books: 1, price: 6900, label: "1권" },
  /* 🪦 [ADR-0072] 묶음 둘은 판매 중단 — 값은 **그때 판 값**(서버 카탈로그와 같다). 지난 주문 표시·대조용으로만 남는다. */
  { key: "bundle3", books: 3, price: 23700, label: "3권" },
  { key: "bundle5", books: 5, price: 34500, label: "5권" },
];

/**
 * **화면에 내놓는 것** — [2026-10-26 · ADR-0072] **단권 하나뿐이다.** 묶음(3·5권)은 판매 중단.
 *
 * 🔴 묶음 스위치(`VITE_BUNDLE`)로 끄지 않는 이유: 그 스위치는 약관의 이용권 조항(제7조·제8조 ④)도 쥐고 있고,
 *    서버 쪽 짝(`BUNDLE_ENABLED`)은 `spend-credit`(이미 산 이용권 쓰기)을 쥐고 있다. 끄면 이미 산 부모가
 *    이용권을 못 쓰고 그 규칙이 약관에서 사라진다. 그래서 스위치는 켠 채 두고 **파는 목록**만 줄인다.
 * 🔴 고를 것이 하나면 보드를 그리지 않는다 — `CheckoutSheet` 가 `SELLABLE_CHECKOUT_PRODUCTS.length > 1` 일 때만
 *    `CheckoutBundleChoice` 를 띄운다(한 칸짜리 «고르기»는 고를 게 없는 버튼이다).
 * 🔴 서버도 따로 막는다(`create-payment-order` → 410 `bundle_retired`) — 프런트 목록은 Edge 를 못 막는다.
 */
export const SELLABLE_CHECKOUT_PRODUCTS: readonly CheckoutProductOption[] =
  CHECKOUT_PRODUCTS.filter((o) => o.key === "single");

export const DEFAULT_CHECKOUT_PRODUCT_KEY: CheckoutProductKey = "single";

/* ────────────────── [ADR-0070 피봇] 책 없는 상품 — 「우리 아이 기질 리포트」 ────────────────── */

/**
 * 🔴 **`CHECKOUT_PRODUCTS` 에 넣지 않는다.** 그 배열은 책 결제 시트가 「몇 권」을 고르는 보드라,
 *    리포트가 거기 들어가면 책을 사는 부모에게 리포트 칸이 뜬다. 리포트는 `CheckoutSheet`
 *    `variant="report"` 가 **이 상수 하나**로 그린다. `books: 0` = 책이 없다(서버 `pricing.ts` 와 한 쌍 —
 *    `pricingSync.test.ts` 가 금액을 대조한다).
 */
export const REPORT_CHECKOUT_PRODUCT: CheckoutProductOption = { key: "report", books: 0, price: 9900, label: "리포트" };

/** 결제 시트 제목·주문명(토스 결제창 표기 — 아이 이름을 싣지 않는다, `checkoutOrderName` 과 같은 이유). */
export const REPORT_PRODUCT_NAME = "우리 아이 기질 리포트";

/**
 * 리포트 결제 시트의 가치 목록 — «9,900원이 무엇을 여는가»만. 보증·환불은 `RefundNotice` 가 맡는다(중복 금지).
 * 🔴 문안 계약(ADR-0070 · `childReport.ts` 머리주석): 진단·검사·과학 근거를 말하지 않는다. 「상위 n%」 대신
 *    **참여한 아이 중 같은 유형 비율**을 말한다 — 아이를 줄 세우지 않는다.
 */
export const REPORT_VALUE_STACK: readonly string[] = [
  "우리 아이 기질 유형 카드 1장 (저장·공유)",
  "두 축의 위치 그래프 + 참여한 아이들 중 같은 유형 비율",
  "오늘 밤 아이에게 그대로 해 볼 한 가지",
  "24시간 안에 가입 이메일로 받는 맞춤 편지 (사람이 읽고 씁니다)",
];

/**
 * 리포트의 제공기간 설명 — 라벨은 「결제 즉시」 **그대로**(`SERVICE_DELIVERY_PERIOD_LABEL` · `deliveryPeriodLock.test.ts`).
 * 결제와 동시에 리포트 화면(유형·그래프·오늘 밤)이 열리므로 제공은 그 순간 시작·완료되고, 맞춤 편지는
 * 이미 제공된 리포트에 **더해지는** 것이다 — 라벨이 거짓이 되지 않는 구조로 상품을 잘랐다(ADR-0070).
 */
export const REPORT_DELIVERY_DETAIL =
  "결제와 동시에 리포트 화면이 열려요. 맞춤 편지는 24시간 안에 가입 이메일로 보내 드려요.";

/** 권당 가격 — **결제 시트 표시 전용**. 페이월(챗 벽)에는 쓰지 않는다(ADR-0064 결정 7). */
export function perBookPrice(o: CheckoutProductOption): number {
  return Math.round(o.price / o.books);
}

/**
 * 「따로 사면 N원」 — 취소선 옆에 붙는 **레이블이 계약이다**(ADR-0064).
 *
 * 🪦 [ADR-0072] 묶음 판매 중단으로 화면에서 쓰이지 않는다(보드가 안 뜬다). 9,900 은 **묶음을 팔던 때의 단권가**다 —
 *    현재 단권가(6,900)로 바꾸면 3권 칸이 「₩20,700 작대기 옆 ₩23,700」이 되어 거짓이 된다. 묶음을 되살리려면 값부터 다시 정한다.
 * 🔴 「할인」이라고 쓰지 않는다. 우리는 **저렴**한 것이지 할인하는 것이 아니다 —
 *    할인은 「원래 비싼데 깎아 준다」를 뜻하고, 그러면 정가가 부풀려졌다는 인상을 남긴다.
 */
export function separatelyPrice(o: CheckoutProductOption): number {
  return o.books * 9900;
}

/* 🪦 `SEPARATELY_LABEL`("따로 사면") 은 **은퇴했다**(편집장 2026-10-06 「그 워딩 없애고
   숫자만, 진짜 하는 것처럼 깔끔하게」). 작대기 옆에 레이블 없이 금액만 선다.
   남겨 두면 소비처 0건의 orphan 이 되고, 다음 사람이 「쓰던 건가」를 다시 판정해야 한다.

   되살리려거든 이유부터 확인할 것: 레이블의 일은 「작대기가 *원래 이 값이었다*로 읽히는 것」을
   막는 거였다. 지금은 **1권 칸이 ₩9,900 을 바로 옆에 보여주므로** 부모가 29,700 = 9,900 × 3 을
   그 자리에서 검산할 수 있어 그 역할이 화면 배치로 넘어갔다 — 세로 카드 시절엔 그게 없었다. */

/** 상품 키로 찾기 — 모르는 키는 `null`(서버와 같은 입장: 기본값으로 떨어뜨리지 않는다). */
export function findCheckoutProduct(key: unknown): CheckoutProductOption | null {
  return CHECKOUT_PRODUCTS.find((p) => p.key === key) ?? null;
}

/**
 * 🔴 서비스 제공기간 — **표기 자체가 결제 심사 요건이다**(2026-08-13 토스페이먼츠 계약 심사).
 *
 * 토스 요건: *"구매자가 배송기간 또는 서비스제공기간을 인지할 수 있도록 상품 페이지 내에
 * 명확히 기재되어 있어야 함."* 종전엔 사이트·약관 어디에도 이 표기가 0건이었다.
 *
 * 값의 근거 — 무형재화의 제공기간은 "결제 시점부터 제공이 **종료**되는 시점까지"다.
 * 우리 상품은 결제와 동시에 전체 열람 권한이 열리므로(약관 제7조 ③) 제공은 그 순간 완료된다.
 * 그 뒤의 "다시 읽기 무제한"은 제공기간이 아니라 이미 제공된 콘텐츠의 보관이다.
 * ⚠️ 이걸 "1년"·"무제한"으로 바꾸지 말 것 — 12개월 초과는 토스 정책상 **입점 불가**이고,
 *    6개월을 넘기면 가상계좌 결제수단을 못 쓴다.
 *
 * "통상 5분"에 **통상**을 붙인 이유: 삽화는 외부 이미지 모델이 굽고 일시 실패 시 재시도가
 * 붙는다(`IMAGE_GEN_CONCURRENCY` 워커 + 페이지별 수동 재시도). 단정하면 표시·광고가 거짓이
 * 되는 구간이 실제로 존재한다. 지연 시의 구제는 약관 제8조 ②(회사 귀책 전액 환불)가 맡는다.
 *
 * 🔒 [2026-09-04 코디네이터 판정 — Fix round 2] **이 라벨은 두 화면(variant) 어디서도
 * 바꾸지 않는다.** 점화 스윕이 "챗 페이월도 화면별 분기가 필요한 문구 아닌가"로 짚었으나,
 * 편집장 판단은 그대로 두라는 것이었다: 무형재화의 제공은 **결제가 되는 그 순간 시작**되고
 * (Q3 모델에서도 결제 즉시 남은 챗이 곧바로 풀린다), 라벨이 말하는 것은 시작 시점이지
 * 종료 시점이 아니다 — 그래서 "결제 즉시"는 두 화면 모두에서 참이다. 무엇이 달라지는가
 * (제공이 **완료**되는 시점 — 즉시 vs 챗을 마친 뒤)는 이 라벨이 아니라 바로 다음 문장
 * (`SERVICE_DELIVERY_PERIOD_DETAIL_LEGACY`/`_CHAT_PAYWALL`)이 담당한다. 이 필드는 토스
 * 심사가 직접 보는 값이라 되돌리지 않는 결정이다 — 다음 스윕에서 다시 열지 말 것.
 */
export const SERVICE_DELIVERY_PERIOD_LABEL = "결제 즉시";

/** [Q3 페이월 O1] 결제 시점에 책이 아직 없다 — "전체 동화책이 열려요"가 거짓이 된다. */
const DELIVERY_DETAIL_CHAT_PAYWALL =
  "결제와 동시에 남은 이야기가 모두 열려요. 이야기를 마치면 동화책이 완성되고, 삽화 생성까지 통상 5분 이내에 완료됩니다.";
const DELIVERY_DETAIL_PREVIEW =
  "결제와 동시에 전체 동화책이 열려요. 삽화 생성까지 통상 5분 이내에 완료됩니다.";

/**
 * 🔴 [점화 Phase 1 Task 2 후속 — 2026-09-04 코디네이터 지시] 위 두 문장을 **소비처별로
 * 다른 축**으로 게이트한다. 새 문장은 짓지 않는다 — 위 둘 그대로 재사용.
 *
 * `/product`·홈(`ProductInfo.tsx`·`HomePage.tsx`)은 **특정 구매 화면이 아니라 상품 자체를
 * 설명하는 정적 페이지**다 — 게이트가 켜지면 상품의 실제 제공 모델이 "결제 → 계속 만들기 →
 * 완성"으로 바뀌므로, 이 둘은 **플래그만** 보고 갈아탄다(화면 구분 없음). 그래서
 * `SERVICE_DELIVERY_PERIOD_DETAIL`(아래)은 그대로 둔다 — 이름도 값도 안 바꾼다.
 *
 * `CheckoutSheet`는 다르다 — **특정 결제 화면**이고 `PreviewStory`(레거시)·`StoryStudio`
 * (챗 페이월) 둘이 **공유**한다. Task 2가 이 시트의 제목·설명·가치 스택은 화면별
 * (`variant`)로 쪼갰는데 이 문구만 플래그 전역으로 남아 있었다 — 그래서 플래그가 켜지면
 * **레거시(PreviewStory) 시트에도** "남은 이야기가 모두 열려요"가 뜬다. 그 화면은 결제
 * 시점에 책이 이미 완성돼 있어 그 문장이 그 자리에서 **거짓**이다("남은 이야기"가 없다).
 * 제목·설명과 같은 축(`variant`)으로 쪼갠다 — 레거시는 무조건 `DELIVERY_DETAIL_PREVIEW`,
 * 챗 페이월만 플래그로 갈아탄다(플래그 OFF면 레거시와 같은 문장 — 안전한 기본값).
 */
export const SERVICE_DELIVERY_PERIOD_DETAIL_LEGACY = DELIVERY_DETAIL_PREVIEW;
export const SERVICE_DELIVERY_PERIOD_DETAIL_CHAT_PAYWALL = isChatPaywallCopyEnabled()
  ? DELIVERY_DETAIL_CHAT_PAYWALL
  : DELIVERY_DETAIL_PREVIEW;

/** `/product`·홈 전용 — 화면이 아니라 **플래그만** 본다(위 판정 주석 참조). 값·이름 불변. */
export const SERVICE_DELIVERY_PERIOD_DETAIL = isChatPaywallCopyEnabled()
  ? DELIVERY_DETAIL_CHAT_PAYWALL
  : DELIVERY_DETAIL_PREVIEW;

/** UI 공용 가격 라벨 — 결제 게이트·리본이 같은 표기를 쓰는 단일 소스 */
export const DIGITAL_PRICE_LABEL = `₩${DIGITAL_STORY_PRODUCT.price.toLocaleString("ko-KR")}`;

/* ─────────────────────────────────────────────────────────────────────────────
 * 「계정당 한 권은 끝까지 무료」의 문구 셋 (ADR-0068 · 편집장 확정 2026-10-14)
 *
 * 🔴 **여기 사는 이유 = `DIGITAL_PRICE_LABEL` 때문이다.** 안내 줄이 가격을 말하는데,
 *    `paywallCopy.ts` 에 두면 그 파일이 이 파일을 import 해야 하고 — 이 파일은 이미
 *    `paywallCopy.ts` 의 `FALLBACK_AUTHOR_NAME` 을 import 한다(맨 위). 순환이 되면
 *    top-level `const` 가 평가 순서에 따라 `undefined` 로 읽혀 화면에
 *    「다음 책부터 undefined.」가 찍힌다. 옮기지 말 것.
 *
 * 🔴 **가격 숫자를 문구에 직접 적지 않는다** — 위 라벨에서 꽂는다. 적으면 가격을 바꾸는
 *    날 이 줄만 옛 가격으로 굳는다(같은 부류 사고의 이유로 `LANDING_VALUE_STACK` 도
 *    수량을 상수에서 조립한다).
 * ────────────────────────────────────────────────────────────────────────── */

/**
 * 잠금 화면에서 **왜 무료인지**를 말하는 한 줄. 버튼 위에 선다.
 *
 * 🔴 「다음 책부터 ₩9,900」 쪽만 NBSP 로 묶는다 — 일반 공백이면 `break-keep` 이 거기서
 *    줄을 끊어 **금액만 다음 줄에 혼자 남는다**(2026-10-06 편집장 지적: 「않아요」가 그렇게
 *    떨어졌다). 문장과 문장 사이는 일반 공백이라, 좁은 폰에서는 거기서만 끊긴다.
 */
export const FREE_BOOK_OFFER_LINE = `첫${NB}권은 끝까지 무료예요. 다음${NB}책부터${NB}${DIGITAL_PRICE_LABEL}.`;

/**
 * 🔴 **이 제품에서 유일하게 「약속하고 못 지킬 수 있는」 자리의 문구.**
 *
 * 비로그인 부모에게는 서버가 자격을 답할 수 없어(`useFreeBookOffer` 머리 주석) 무료 안내를
 * **낙관적으로** 보여 준다. 로그인하고 보니 이미 쓴 계정이면 발급이 402 로 떨어지고,
 * 그때 이 줄로 결제 화면에 되돌린다.
 *
 * 🔴 **가격을 다시 말하지 않는다** — 바로 아래 결제 버튼이 이미 말한다. 같은 자리의 선례인
 *    이용권 소진 안내(`CheckoutSheet` 의 「남은 이용권이 없어요. 결제로 열어 주세요.」)도
 *    가격을 반복하지 않는다. 길어지면 거절을 두 번 말하는 꼴이 된다.
 */
export const FREE_BOOK_UNAVAILABLE_LINE = "무료 한 권은 이미 쓰셨어요.";

/**
 * 무료로 열린 직후의 확인 한 줄(결제 경로는 결제 완료 화면이 받으므로 여기만 비어 있었다).
 *
 * 🔴 둘째 문장을 지우지 말 것 — 그림은 **병렬로 뒤따라 도착한다**. 「끝까지 열렸어요」만
 *    말하면 빈 그림 자리를 「덜 열렸다」로 읽는다. 「평생·영구」로 늘리는 것도 금지
 *    (아래 존속 약속 금지 테스트가 막는다).
 */
export const FREE_BOOK_OPENED_TITLE = "끝까지 열렸어요.";

/**
 * 🔴 **이 문장을 지우지 말 것.** 그림은 **병렬로 뒤따라** 도착한다 — 「끝까지 열렸어요」만
 *    말하면 빈 그림 자리를 「덜 열렸다」로 읽는다.
 */
export const FREE_BOOK_OPENED_DESC = "그림이 곧 도착해요.";

/*
 * [2026-10-14] `FREE_BOOK_OPENED_LINE`(두 토막을 이은 한 줄) **삭제**. 화면은 토스트라
 * 토막 둘을 각각 받고, 그 한 줄을 읽는 **비테스트 소비처가 0건**이었다 — 테스트만 쓰는
 * 상수는 orphan 이다(검수 지적 · 커널 P1 「producer 만 있고 consumer 0건 = 실패」).
 * 편집장 편집판은 코드가 아니라 일회성 아티팩트였다.
 * ⚠️ 되살리고 싶으면 **읽는 화면을 먼저** 만들 것.
 */

/*
 * 🪦 [2026-10-26 · ADR-0072] **위아래 `FREE_BOOK_*` 문구는 화면에 뜨지 않는다** — 무료 한 권 은퇴
 *    (`freeBookOffered.ts` 의 `FREE_BOOK_OFFERED === false`). 소비처(`CheckoutSheet`·`PaywallGate`·`PreviewStory`)가
 *    전부 그 스위치나 서버 자격(`eligible`, 이제 늘 거짓) 뒤에 있다 — `freeBookRetired.test.tsx` 가 그 도달 불가를 잠근다.
 *    스위치를 다시 켤 때의 문구라 지우지 않았다.
 */

/** 무료 칸의 큰 버튼. 가격을 말하지 않는다 — 돈이 안 나가는 버튼이다. */
export const FREE_BOOK_CTA = "끝까지 무료로 보기";

/**
 * 비로그인 부모가 보는 카카오 버튼. **낙관적 약속**이다(자격은 계정 축이라 로그인 전에 모른다 —
 * `CheckoutSheet` 의 `freePromise` 주석). 자격이 없으면 로그인 뒤 402 로 되돌린다.
 *
 * 🔴 여기 리터럴로 두는 이유 = **자[尺] 가 이 파일만 훑는다.** 화면에 인라인으로 적으면
 *    순번 금칙(「첫 책」류) 전수 검사 밖으로 빠진다.
 */
export const FREE_BOOK_LOGIN_CTA = "카카오로 계속하고 끝까지 무료로 보기";

/**
 * 🔴 [2026-10-16 편집장 · Aside 로그아웃 실화면] **잠긴 미리보기의 큰 버튼.**
 *
 * 무엇이 문제였나 — 잠긴 화면의 큰 버튼이 「Mina의 전체 동화책 받기 · ₩9,900」이라 **첫 권 무료
 * 약속이 아예 안 보였다.** 무료는 그 ₩9,900 버튼을 눌러 결제 시트에 들어가야 맨 아래에서만
 * 보였다 — 자격을 묻는 자리(`useFreeBookOffer`)가 시트 **안**에만 있었기 때문이다.
 *
 * `FREE_BOOK_LOGIN_CTA`(「카카오로 **계속하고**」)와 낱말이 다른 이유: 그쪽은 이미 시트에 들어와
 * 흐름을 **잇는** 자리고, 여기는 **들어가는 자리**다. 편집장 지시 문구 그대로다.
 */
export const FREE_BOOK_LOCKED_CTA = "카카오로 로그인하고 끝까지 무료로 보기";

/**
 * 무료 버튼 **아래**로 내려간 가격. 큰 버튼이 무료를 말하므로 금액은 작게, 그리고 **다음 책의 값**
 * 으로만 말한다 — 이 책에는 결제가 없으니 「한 권 ₩9,900」만 적으면 거짓이 된다.
 * 🔴 금액을 손으로 적지 않는다(`DIGITAL_PRICE_LABEL` 에서 꽂는다) — 가격을 바꾸는 날 이 줄만
 *    옛 가격으로 굳는다(A3 에서 겪은 그 함정).
 */
export const FREE_BOOK_NEXT_PRICE_NOTE = (price: string) => `다음 책부터 한 권 ${price}`;

/**
 * 챗 결제벽의 **가격 줄** — 비로그인 부모가 보는 유일한 금액 표시다. (B1 · 편집장 2026-10-14)
 *
 * 종전: 「동화책 한 권 ₩9,900 · 한 번 결제로 끝」 — 「또 돈 나가나?」를 끄는 말이었다.
 * 지금: 첫 권이 무료가 됐으므로 **같은 질문에 다른 사실**로 답한다 — 이 권은 공짜고
 *       다음 권부터 값이 있다. 그래서 「한 번 결제로 끝」은 쓸 수 없다(이 책엔 결제가 없다).
 *
 * 🔴 **이 줄은 비로그인 분기에만 선다.** 로그인한 부모 쪽은 버튼이 금액을 지므로, 여기까지
 *    넣으면 같은 숫자가 두 번 보인다(`priceBeforeLogin.test.ts` 가 그 중복을 막는다).
 * 🔴 **낙관적 약속이다** — 자격의 축이 계정이라 로그인 전에는 서버가 답할 수 없다(A1 과 같은
 *    자리 · 편집장 판정 「유지」). 못 받는 계정이면 결제 시트가 402 로 되돌린다.
 * 🔴 **항목 안쪽은 전부 NBSP.** 항목 사이(" · ")만 일반 공백이라, 줄은 거기서만 끊긴다 —
 *    일반 공백을 쓰면 「무료」나 금액이 혼자 다음 줄로 떨어진다(2026-10-06 편집장 지적).
 */
export const CHAT_PAYWALL_FREE_PRICE_LINE =
  `첫${NB}권${NB}끝까지${NB}무료 · 다음${NB}책부터${NB}${DIGITAL_PRICE_LABEL}`;

/**
 * [2026-10-26 · ADR-0072] 챗 결제벽의 **가격 줄** — 무료 한 권 은퇴 뒤의 문구(비로그인 분기 · 위 줄의 자리).
 *
 * ADR-0068 이전의 문구로 돌아간다: 「또 돈 나가나?」에 답하는 「한 번 결제로 끝」이 다시 **참**이다 —
 * 이 책에 결제가 있고, 구독이 아니다. 금액은 라벨에서 꽂는다(가격을 바꾸는 날 이 줄만 굳지 않게).
 * 🔴 항목 안쪽은 NBSP — 위 줄과 같은 이유.
 */
export const CHAT_PAYWALL_PRICE_LINE =
  `동화책${NB}한${NB}권${NB}${DIGITAL_PRICE_LABEL} · 한${NB}번${NB}결제로${NB}끝`;

/**
 * [2026-10-26 · ADR-0072] 책 버튼 밑 한 줄(`FreeBookLine`) — 무엇이 무료이고 한 권이 얼마인가.
 * 「미리보기 무료」는 사실이다(1분 만들기 = 앞 몇 장 · 아이가 직접 = 대화 앞부분). 금액은 라벨에서 꽂는다.
 * 🔴 항목 안쪽은 NBSP — 「한 권 / ₩6,900」으로 금액이 혼자 떨어지지 않게.
 */
export const BOOK_PREVIEW_PRICE_LINE = `미리보기${NB}무료 · 한${NB}권${NB}${DIGITAL_PRICE_LABEL}`;

/** 챗 결제벽의 큰 버튼 — 무료로 받을 수 있는 부모에게. 금액을 달지 않는다(돈이 안 나간다). */
export const CHAT_PAYWALL_FREE_CTA = "끝까지 만들고 무료로 받기";

/**
 * 주문명·표기용 제목 정리 — 공백 정규화 + 길면 말줄임.
 * 상한 근거: Toss orderName 최대 100자. 제목을 30자로 자르면 접두·접미를 더해도
 * 여유 있게 상한 아래이고, 영수증 한 줄에서 안 깨진다.
 */
const MAX_TITLE_CHARS = 30;
function normalizeTitle(storyTitle?: string): string | null {
  const t = storyTitle?.trim().replace(/\s+/g, " ");
  if (!t) return null;
  return t.length > MAX_TITLE_CHARS ? `${t.slice(0, MAX_TITLE_CHARS - 1)}…` : t;
}

/** "어린 작가" 폴백·미입력을 실명과 구분 — paywallCopy와 같은 판정. */
function realAuthorName(authorName?: string): string | null {
  const name = authorName?.trim();
  return name && name !== FALLBACK_AUTHOR_NAME ? name : null;
}

/**
 * 결제 시트 **화면 표기** 상품명 (F8 — 2026-07-29 마케팅 감사) —
 * 일반명 "디지털 동화책" 대신 아이의 작품으로 부른다: "《제목》 — {이름} 작가의 동화책".
 * 폴백: 제목 없음 → "{이름} 작가의 동화책" / 이름 없음 → "우리 아이의 동화책" 프레임
 * / 둘 다 없음 → 기본 상품명.
 */
export function checkoutDisplayName(storyTitle?: string, authorName?: string): string {
  const title = normalizeTitle(storyTitle);
  const author = realAuthorName(authorName);
  if (!title && !author) return DIGITAL_STORY_PRODUCT.name;
  const suffix = author ? `${author} 작가의 동화책` : "우리 아이의 동화책";
  return title ? `《${title}》 — ${suffix}` : suffix;
}

/**
 * Toss **주문명(orderName)** — 결제창·영수증·결제사(토스페이먼츠) 기록에 남는 값.
 * ⚠️ 화면 표기와 달리 **아이 이름을 넣지 않는다**: 주문명은 제3자 결제 기록으로
 * 전파·보존되므로 아동 이름 포함은 불필요한 개인정보 제공이다(최소수집 원칙).
 * 제목(창작물 명칭)까지만 개인화한다.
 */
export function checkoutOrderName(storyTitle?: string): string {
  const title = normalizeTitle(storyTitle);
  return title ? `《${title}》 — 우리 아이의 동화책` : DIGITAL_STORY_PRODUCT.name;
}

/**
 * 가치 스택 (F8) — 결제가 여는 것 전부를 **수량**으로 말한다. 결제 시트가 소비.
 * 🔒 수량은 상수 참조만 — 상수가 바뀌면 문구가 따라온다(수량 복제 금지).
 * 🔴 실제 제공물만(F3 교훈). "5개 언어"는 넣지 않는다 — 언어는 책 생성 시 1개를
 *    고르는 구조라(StoryDetailsCard "완성된 책은 선택한 언어로") 이 결제가 5개
 *    언어를 제공하는 게 아니다. 넣으면 허위 표시가 된다.
 *
 * [2026-08-05 편집장 결정] 낱말놀이 부록 항목 추가. 페이월 게이트는 `CHECKOUT_VOLUME_PAREN`
 * 으로 "(본문 15장 + 낱말놀이 4장)"이라 **약속하는데**, 정작 무엇을 사는지 항목으로 세어 주는
 * 결제 시트에서 부록이 빠져 있었다 — 게이트가 판 것과 시트가 명세한 것이 달랐다.
 * 🔒 "이 책 전용"은 사실이다: 낱말은 테마·배경·분기로 결정론 선택돼 책마다 다르다
 *    (`selectAppendixWords`). "책에 나온 낱말"로는 쓰지 말 것 — 본문에서 추출하는 게
 *    아니라 그 책의 세계에 맞춰 고르는 구조라, 그 표현은 허위가 된다(F3 교훈).
 * 🔒 부록 수량은 본문과 **다른 상수**다(APPENDIX_PAGE_COUNT). 15를 복제하지 말 것.
 */
/**
 * 부록 낱말의 출처를 **거짓으로 말하는** 표현들. 이 문자열이 소비자 화면에 나가면 허위 표시다.
 *
 * 근거(F3 교훈 · 편집장 결정 2026-08-05): 낱말은 본문에서 추출하는 게 아니라 테마·배경·분기로
 * `selectAppendixWords`가 **먼저 고른다**. 승인된 대체 표현은 위 스택의 **"이 책 전용"**.
 *
 * 🔴 여기가 **유일한 원본**이다(2026-08-06 신설). 종전엔 이 목록이 `checkoutProduct.test.ts`
 *    안에만 있어서 결제 시트 밖에서는 아무도 못 봤고, 실제로 랜딩 부록 섹션이 같은 문구를
 *    다시 심었다(검수에서 잡힘). 새 소비자 화면에 부록 문구를 쓰면 이 목록으로 잰다.
 *
 * ⚠️ **목록을 임의로 늘리지 말 것 — 이건 편집장 판정이다.** 리포 안에 반대 방향의 근거가 있다:
 *    `wordDictionary.test.ts`는 "부록 낱말이 그 책 산문에 실제로 나온다"를 **테스트로 강제**하고
 *    (`appendixTypes.ts`의 `branch` 필드가 존재하는 이유가 그것), 그 주장을 지키려 만들어졌다.
 *    다만 그 게이트는 **nature 테마만** 돈다(`wholeBook("nature", …)`) — 나머지 5테마는 미검증이다.
 *    즉 "책에서 나온"이 참인지는 아직 6테마 전체로 증명되지 않았다. 판정 전까지 목록은 이대로 둔다.
 */
export const APPENDIX_WORD_BANNED_PHRASES: readonly string[] = [
  "책에 나온",
  "책 속 낱말",
  "이야기에 나온",
];

/**
 * 🔴 [Task 8 재확인 2026-08-31 → 점화 Phase 1 Task 2에서 해소, 2026-09-04]
 * 이 목록의 "전체 공개" 프레이밍은 **레거시 즉시인도 모델** 전제다 — 결제 시점에 책이
 * 이미 완성돼 있어 결제가 그 자리에서 전량을 연다.
 *
 * `CheckoutSheet.tsx`가 `PreviewStory` 전용이던 동안은 그 전제가 참이었다. Task 8이
 * `CheckoutSheet`를 `StoryStudio`(챗 페이월, Q4)와 공유하게 되면서 **이 컴포넌트가 그리는
 * 값 스택도 Q4 결제 화면에 함께 뜬다** — 그런데 Q4 시점엔 책이 존재하지 않는다(Q1~Q4만
 * 답한 상태). "전체 공개"는 그 순간 즉시 언락을 약속하는 것처럼 읽혀 `PAYWALL_CTA_ACTION`
 * 이 라운드 3~5에서 겪은 것과 같은 종류의 오도다(`paywallCopy.ts` 상단 주석).
 *
 * **해소(편집장 확정 2026-09-04)**: `PAYWALL_CTA_ACTION` / `CHAT_PAYWALL_CTA_ACTION`과
 * 정확히 같은 패턴으로 화면별로 쪼갰다. 이 상수(`CHECKOUT_VALUE_STACK`)는 **레거시
 * 전용이라 플래그와 무관하게 이 문구 그대로**다 — `PreviewStory`는 결제 즉시 완성본을
 * 인도하므로 "전체 공개"가 계속 참이다. 챗 페이월(`StoryStudio` → `CheckoutSheet
 * variant="chatPaywall"`)은 아래 `CHECKOUT_VALUE_STACK_CHAT_PAYWALL`을 대신 쓴다 —
 * 첫 줄만 "이야기를 마치면 전부"로 바뀌고 나머지 항목(부록·목소리·공유·소장)은 편집장이
 * 새로 확정한 바가 없어 그대로 공유한다(`CHECKOUT_VALUE_STACK_REST`).
 */
const CHECKOUT_VALUE_STACK_FIRST_LINE_LEGACY =
  `본문 ${STORYBOOK_PAGE_COUNT}페이지 + 삽화 ${STORYBOOK_PAGE_COUNT}장, 전체 공개`;

/**
 * [점화 Phase 1 Task 2 — 편집장 확정 2026-09-04] 챗 페이월 전용 첫 줄. `CHAT_PAYWALL_CTA_ACTION`
 * 과 같은 이유로 플래그 게이트를 둔다 — 이 화면 자체가 서버 게이트 없이는 도달 불가하므로
 * 실제로 OFF 갈래를 타는 건 테스트뿐이지만, 그 경우도 "오늘과 같은 문구"가 안전하다.
 */
const CHECKOUT_VALUE_STACK_FIRST_LINE_CHAT_PAYWALL = isChatPaywallCopyEnabled()
  ? `동화책${NB}${STORYBOOK_PAGE_COUNT}쪽, 그림${NB}${STORYBOOK_PAGE_COUNT}장`
  : CHECKOUT_VALUE_STACK_FIRST_LINE_LEGACY;

/**
 * [「낱말놀이 2 + 속마음 질문 2」 2026-10-01 · Task 9·16] 뒤장 줄은 이제 `backMatterItems`가
 * 센다 — ON이면 「낱말놀이 2장」·「속마음 질문 2장」 **두 줄**로 펼쳐진다(그래서 스프레드).
 * 단일 소스는 `backMatterCopy.ts` — 페이월 게이트(`CHECKOUT_VOLUME_PAREN`)와 숫자가
 * 갈라지지 않는 이유가 그것이다. OFF면 오늘과 같은 한 줄 그대로.
 */
const CHECKOUT_VALUE_STACK_REST: readonly string[] = [
  ...backMatterItems(isBookTalkEnabled()),
  `${PERSONA_UI.length}가지 목소리로 끝까지 읽어주기`,
  "링크 하나로 가족에게 보내기",
  // [2026-08-05 편집장 결정 E1] "내 책장 영구 저장 — 언제든 다시 읽기"에서 바꿨다.
  // 🔴 "영구/평생"은 **우리가 통제할 수 없는 것을 약속하는 말**이다 — 회사가 문을 닫으면
  //    거짓이 되고, 부모가 손에 쥘 사본도 없다(PDF 저장은 2026-08-04에 제거, 되살리지 않기로 확정).
  //    지킬 수 있는 것만 말한다: 책장에 있다는 사실과, 읽는 횟수에 제한이 없다는 사실.
  //    서비스 종료 시의 처리는 약관 제13조가 따로 약속한다.
  "내 책장에 보관 — 다시 읽기 무제한",
];

/** 레거시(`PreviewStory`) 전용 — 플래그와 무관하게 항상 이 문구. */
export const CHECKOUT_VALUE_STACK: readonly string[] = [
  CHECKOUT_VALUE_STACK_FIRST_LINE_LEGACY,
  ...CHECKOUT_VALUE_STACK_REST,
];

/**
 * 챗 페이월 전용 나머지 줄 — **명사만** (편집장 확정 2026-10-06 「안 B」).
 *
 * ## 무엇이 바뀌었나
 *
 * 편집장 지적: 「너무 지저분하다 · dash 말고 깔끔하게 어떤 밸류를 얻는지 보이게」.
 * 목업 셋을 실제 패널 모양으로 렌더해 드리고 「안 B — 명사만」을 받았다. 네 가지가 바뀐다:
 *
 *   ⑴ **대시(—) 전부 제거.** 종전엔 한 줄이 「무엇 — 왜 좋은지」 두 가지를 말했다.
 *      이제 한 줄은 한 가지만 말한다.
 *   ⑵ **「링크 하나로 가족에게 보내기」 삭제** (편집장 명시 지시 「이건 없애자」).
 *      이건 받는 **물건**이 아니라 할 수 있는 **행동**이라 다른 줄과 층위가 달랐다.
 *      🔴 기능을 끈 게 아니다 — 공유는 그대로 산다(F9). 값 **목록에서만** 뺀다.
 *   ⑶ **「페이지」→「쪽」.**
 *   ⑷ 부록 줄이 두 줄 → **한 줄**(`backMatterNounItem`. 그 함수 주석에 「교육 부록」·
 *      「이 책 전용」이 왜 여기엔 없는지의 판정 경위가 있다).
 *
 * ## 적용 범위 — 결제 벽 + 랜딩 (레거시 시트는 제외)
 *
 * 편집장 회신 머리말이 **「결제 벽 값 목록」**이었고, 그래서 처음엔 이 화면 하나였다.
 * ⚠️ 그 상태가 남긴 간극을 여기 적어 뒀었다 — **랜딩이 결제 벽보다 한 줄(공유)을 더 말한다**,
 *    「랜딩까지 정리하려면 편집장 판정을 한 번 더 받아야 한다」. **2026-10-07에 그 판정이 났다**
 *    (`LANDING_VALUE_STACK` 머리 주석). 랜딩은 이제 같은 네 줄이고, 플래그 ON에서 이 배열과
 *    **문자열까지 같다**(`landingValueStack.test.tsx`가 그 일치를 잠근다).
 * 🔴 **레거시 시트(`PreviewStory` → `CHECKOUT_VALUE_STACK`)는 여전히 제외다** —
 *    **플래그 OFF 롤백 경로라 byte-identical이 계약**이기 때문이다(`checkoutCopySplit.test.ts`
 *    머리 주석). 셋을 "통일"하려 들지 말 것.
 *
 * ## 플래그
 *
 * `CHAT_PAYWALL_CTA_ACTION`·`CHECKOUT_VALUE_STACK_FIRST_LINE_CHAT_PAYWALL`과 **같은 게이트**를
 * 쓴다. OFF면 레거시 배열 그대로라 `checkoutCopySplit.test.ts`의 「첫 줄만 다르다」 계약이
 * OFF에서 그대로 성립한다(그 파일은 `node --test`라 항상 OFF를 본다 — ON 갈래의 증거는
 * vitest 쪽 `chatPaywallFlow.test.tsx`가 댄다).
 */
const CHECKOUT_VALUE_STACK_REST_CHAT_PAYWALL: readonly string[] = isChatPaywallCopyEnabled()
  ? [
      backMatterNounItem(isBookTalkEnabled()),
      `${PERSONA_UI.length}가지${NB}목소리${NB}낭독`,
      // 🔴 「영구/평생」으로 바꾸지 말 것 — 이유는 위 `CHECKOUT_VALUE_STACK_REST`의 같은 줄 주석.
      //    쉼표 **뒤 한 곳만** 일반 공백이다(끊길 자리를 우리가 고른다).
      `내${NB}책장에${NB}보관, 다시${NB}읽기${NB}무제한`,
    ]
  : CHECKOUT_VALUE_STACK_REST;

/** 챗 페이월(`StoryStudio`) 전용 — 플래그 ON이면 첫 줄도 나머지도 「안 B」 문구다. */
export const CHECKOUT_VALUE_STACK_CHAT_PAYWALL: readonly string[] = [
  CHECKOUT_VALUE_STACK_FIRST_LINE_CHAT_PAYWALL,
  ...CHECKOUT_VALUE_STACK_REST_CHAT_PAYWALL,
];

/**
 * 랜딩 「이런 동화책이 완성돼요」 섹션 — **한 권에 담기는 것** (편집장 결정 2-A, 2026-09-17).
 *
 * 외부 피드백(CoLearn 비교)이 짚은 유효타 하나가 «무엇을 사는가가 흐리다»였다 — 제공물 명세가
 * 결제 시트에만 있고 랜딩은 시연 넷에 흩어 놓았다. 그래서 결제 시트와 **같은 재료**로 랜딩에도
 * 한 번 센다: 수량은 같은 상수(`STORYBOOK_PAGE_COUNT`·`WORDPLAY_SLOTS_WITH_TALK`·`TALK_SLOTS`·
 * `PERSONA_UI`)에서 온다 — 두 자리가 다른 수를 말할 수 없다.
 *
 * ## [편집장 확정 2026-10-07] 여섯 줄 → **네 줄**
 *
 * 2026-10-06에 챗 페이월이 「안 B — 명사만」으로 정리될 때 랜딩은 범위 밖이라 여섯 줄로
 * 남았고, 그 커밋이 주석에 **「랜딩까지 정리하려면 편집장 판정을 한 번 더 받아야 한다」**고
 * 적어 뒀다(`CHECKOUT_VALUE_STACK_REST_CHAT_PAYWALL` 머리 주석). 그 판정이 났다. 네 가지가
 * 챗 페이월과 **같은 방식**으로 바뀐다:
 *
 *   ⑴ **대시(—) 제거.** 한 줄이 「무엇 — 왜 좋은지」 두 가지를 말하지 않는다.
 *   ⑵ **「링크 하나로 가족에게 보내기」 삭제.** 받는 **물건**이 아니라 할 수 있는 **행동**이라
 *      다른 줄과 층위가 달랐다. 🔴 기능을 끈 게 아니다 — 공유는 그대로 산다(F9).
 *   ⑶ **부록 두 줄 → 한 줄**(`backMatterNounItem`). 낱말놀이·속마음 질문은 **같은 뒤 4장**이라
 *      두 줄로 세면 뒤장이 여덟 장인 것처럼 읽힌다.
 *   ⑷ **「페이지」→「쪽」**, 「삽화」→「그림」 — 결제 시트와 같은 낱말.
 *
 * 결과가 `CHECKOUT_VALUE_STACK_CHAT_PAYWALL`과 **문자열까지 같다**(플래그 ON 기준 —
 * `checkoutProduct.test.ts`가 그 일치를 잠근다). 두 화면이 같은 약속을 하는 것이 이 정리의
 * 목적이므로, 한쪽만 고치면 그 테스트가 붉어진다.
 *
 * 🔴 **그런데 플래그를 타지 않는다** — `CHECKOUT_VALUE_STACK_REST_CHAT_PAYWALL`은
 *    `isChatPaywallCopyEnabled()` 뒤에 있지만 여기는 없다. 랜딩은 **결제 롤아웃 플래그의
 *    소관이 아니다**(누구나 보는 공개 페이지이고, Q3 게이트를 끄는 날 랜딩 카피가 옛 여섯
 *    줄로 되돌아가는 것은 아무도 의도한 바가 아니다). 숫자가 갈라질 길은 여전히 없다 —
 *    양쪽 다 `backMatterCounts` 하나를 통과한다(`backMatterCopy.ts` 머리 주석).
 * 🔴 `VITE_BOOK_TALK`는 **탄다** — 그건 롤아웃 플래그가 아니라 **책에 실제로 무엇이 들었는가**
 *    이기 때문이다. OFF면 「낱말놀이 4쪽」 한 줄이고 줄 수는 그대로 넷이다.
 *
 * 첫 줄은 결제 접미가 없다: 「전체 공개」(레거시)·「이야기를 마치면 전부」(챗 페이월)는
 * **결제 시점의 인도 방식**을 말하는 접미라 아직 아무것도 시작하지 않은 랜딩에선 뜻이 없다.
 * 가격은 여기 넣지 않는다 — 랜딩 가격 노출은 별도 결정(1-A, 런칭 A/B)이다.
 *
 * ⚠️ **공백은 NBSP다** — 소비처(`LandingValueStack`)가 `break-keep`으로 렌더하므로 항목
 *    안쪽이 일반 공백이면 「속마음 질문 / 2쪽」처럼 낱말 하나가 혼자 다음 줄로 떨어진다.
 *    쉼표 **뒤 한 곳만** 일반 공백이다 — 끊길 자리를 우리가 고른다(`backMatterNounItem` 주석).
 * ⚠️ 이 목록은 **폰에서 안 보인다**(편집장 2026-09-23 3차 판정 — `StoryVarietyShowcase.tsx`의
 *    `hidden sm:block` 주석). 되살릴지는 그 판정의 소관이고 여기서 정하지 않는다.
 */
const LANDING_VALUE_STACK_REST: readonly string[] = [
  backMatterNounItem(isBookTalkEnabled()),
  `${PERSONA_UI.length}가지${NB}목소리${NB}낭독`,
  // 🔴 「영구/평생」으로 바꾸지 말 것 — 이유는 `CHECKOUT_VALUE_STACK_REST`의 같은 줄 주석.
  `내${NB}책장에${NB}보관, 다시${NB}읽기${NB}무제한`,
];

export const LANDING_VALUE_STACK: readonly string[] = [
  `동화책${NB}${STORYBOOK_PAGE_COUNT}쪽, 그림${NB}${STORYBOOK_PAGE_COUNT}장`,
  ...LANDING_VALUE_STACK_REST,
];

/**
 * 결제 시트 **계정 주소 고지** — ADR-0031 §이메일 검증이 오타 대책으로 지목한 바로 그 장치.
 *
 * 이 제품은 확인 메일을 강제하지 않는다(가입 시 = 게이트 차단, 결제 시 = 최고가 자리 마찰).
 * 그 대가로 오타 난 주소가 계정에 그대로 남고, **비밀번호를 잊는 순간 산 책을 영구히 잃는다.**
 * 대책은 "가장 비싼 자리에서 주소를 되읽어 주기" 하나뿐이다 — 여기가 그 자리다.
 *
 * ⚠️ 문구가 **행동을 지시하지 않는** 이유: 여기서 주소가 틀렸다고 "다른 계정으로 로그인하세요"를
 * 시키면 지금 만든 이야기가 그 계정에 없어 **작업이 사라진다**(승계는 별도 경로 — BACKLOG LATER).
 * 그래서 주소를 **복구와 묶어서** 보여주기만 한다 — 틀렸다는 자각이 목적이고, 그 자각이
 * 결제 전에 문의로 이어지는 것이 책을 잃는 것보다 낫다.
 *
 * [2026-08-05 편집장 결정] 47자 → 30자 압축. 다만 **복구 커플링은 남긴다** —
 * 처음 판정은 "뒤 문장(재설정 링크)은 문제가 생긴 뒤에 알아도 되니 삭제"였는데,
 * `checkoutProduct.test.ts`의 🔒 가드가 그 반대를 이미 잠가 두고 있었다:
 * **주소를 복구와 묶지 않으면 부모가 그 줄을 읽을 이유가 없다.** 맞는 지적이다 —
 * 맨 주소 한 줄은 "그냥 표시"로 읽히고 스캔당해, 오타 자각이라는 이 장치의 목적 자체가 죽는다.
 * 그래서 지우는 대신 같은 뜻을 짧게 말한다. 두 가드(재로그인 금지 · 복구 커플링) 모두 유효.
 *
 * 🔒 [2026-09-04 코디네이터 판정 — Fix round 2] **이 문구도 두 화면 어디서도 바꾸지 않는다.**
 * 점화 스윕이 함께 짚었으나, 여기 적힌 것은 "어디에 저장되고 오타 나면 어디로 복구 링크가
 * 가는가"뿐이다 — 계정·비밀번호 인프라는 Q3 모델이 바뀌어도 그대로이므로 두 화면 모두에서
 * 참이다. 책이 **이미 존재한다**는 주장이 없다("동화책이 저장돼요"가 아니라 "책장에
 * 저장돼요" — 책장이라는 그릇의 저장 위치를 말할 뿐, 그 안의 책 상태를 말하지 않는다).
 * 되돌리지 않는 결정 — 다음 스윕에서 다시 열지 말 것.
 */
export const CHECKOUT_ACCOUNT_NOTICE_TAIL = "책장에 저장돼요. 비밀번호 재설정 링크도 이 주소로 갑니다.";

/** 표시할 계정 주소 — 없으면(소셜 미제공 등) 고지 자체를 걸지 않는다. */
export function checkoutAccountAddress(email?: string | null): string | null {
  const trimmed = email?.trim();
  return trimmed ? trimmed : null;
}

/**
 * 페이월 게이트(책 안) 한 줄 압축형 — 게이트는 좁아서 스택 대신 이 줄을 쓴다.
 * 앞에 `paywallParentFrame(authorName)` + `CHECKOUT_VOLUME_PAREN`이 붙어 렌더된다
 * (PaywallGate): `지우의 책 (본문 15장 + 낱말놀이 4장) · 목소리 5종 낭독 · …`.
 *
 * [2026-08-05 편집장 결정 ①] "삽화 N장" → "낱말놀이 N". 게이트는 책 **안**에 있어
 * 삽화는 바로 위 증거 스트립이 이미 그림으로 보여주고 있고, 낱말놀이는 이 줄 말고는
 * 어디서도 값으로 세어주지 않았다(결제 시트 `CHECKOUT_VALUE_STACK`은 삽화를 계속 센다).
 * [2026-08-05 편집장 결정 ②] 그 분량은 이 줄에서 빠져 `CHECKOUT_VOLUME_PAREN`으로 갔다 —
 * 이유는 그쪽 주석. 여기 남는 것은 **혜택**뿐이다.
 */

/**
 * 소유 프레이밍에 붙는 **분량 괄호** — `paywallParentFrame`이 만든 "{이름}의 책" 바로 뒤에
 * 온다: `지우의 책 (본문 15장 + 낱말놀이 4장) · 목소리 …`.
 *
 * [2026-08-05 편집장 결정 ②] 전엔 분량이 " · " 나열의 **첫 항목**이었다("지우의 책 ·
 * 본문 15페이지·낱말놀이 5페이지 · 목소리 …"). 그래서 분량이 목소리·공유·소장과 **같은
 * 층위의 혜택**으로 읽혔고, 구분자가 두 종류(` · `와 `·`)로 섞여 어디까지가 한 항목인지도
 * 흐렸다. 분량은 혜택이 아니라 **그 책이 무엇인지**를 말한다 — 괄호로 내려 이름에 붙인다.
 * 단위도 "페이지" → "장"(책은 장으로 센다).
 *
 * 🔒 두 숫자는 서로 다른 상수다(본문 ≠ 부록). 하드코딩 금지.
 * 🔒 괄호 안은 **전부 NBSP** — 아래 NB 주석의 이유가 그대로 적용된다. 한 덩어리로 붙어야
 *    "(본문 10장 +" / "낱말놀이 4장)"으로 갈라지지 않는다.
 *
 * [「낱말놀이 2 + 속마음 질문 2」 2026-10-01 · Task 9·16] 괄호 문구는 이제 `VITE_BOOK_TALK`
 * 플래그를 따른다 — ON이면 "(본문 10장 + 낱말놀이 2장 + 속마음 질문 2장)". 단일 소스는
 * `backMatterCopy.ts`의 `backMatterParen` — OFF면 위 예시(오늘 문구)와 byte-identical이다.
 */
export const CHECKOUT_VOLUME_PAREN = backMatterParen(isBookTalkEnabled());

/**
 * [2026-08-05 편집장 결정 E1] 마지막 항목이 `평생 소장`이었다.
 *
 * 🔴 "평생"은 지킬 수 없는 약속이다 — 회사 존속을 약속하는 말인데 그건 우리 통제 밖이고,
 *    서버 밖에 남는 사본도 없다(PDF 저장 제거 = 2026-08-04, 되살리지 않기로 확정).
 *
 * 그런데 이 문구의 **진짜 세일즈 포인트는 기간이 아니라 "구독이 아니다"** 였다. 그걸 정확히
 * 말한 것이 `한 번 결제로 끝`이고, 이쪽이 지금 100% 사실이면서 부모가 실제로 품는 질문
 * ("또 돈 나가나?")에 정면으로 답한다. 약해진 게 아니라 축이 바뀐 것이다.
 * ⚠️ "평생"·"영구"로 되돌리지 말 것 — `checkoutProduct.test.ts`가 막는다.
 */
export const CHECKOUT_VALUE_LINE = [
  `목소리${NB}${PERSONA_UI.length}종${NB}낭독`,
  `링크${NB}공유`,
  `한${NB}번${NB}결제로${NB}끝`,
].join(" · ");
