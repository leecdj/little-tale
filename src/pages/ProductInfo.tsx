/**
 * 판매 상품 안내 — 전자상거래법 제13조(거래조건 표시) + 결제대행사 심사용 상품 페이지.
 *
 * ## 왜 별도 페이지인가 (2026-08-13 편집장 결정)
 * 처음엔 랜딩 하단에 같은 내용을 블록으로 붙였다. 관례상 틀린 건 아니지만 —
 * 국내 쇼핑몰은 대부분 이 표를 단다 — 보통은 **상품 상세 페이지**에 붙는다.
 * 우리는 상품 상세 페이지가 없어서 랜딩에 얹었고, 그래서 랜딩 하단이 정보표로 끝났다.
 *
 * 페이지로 빼면 두 가지가 같이 해결된다:
 *   ① 랜딩이 전환 자산으로 남는다(정보 고지는 여기가 맡는다)
 *   ② 심사에 제출할 주소가 해시(`/#product-info`)가 아니라 진짜 경로가 된다 —
 *      해시는 SPA에서 브라우저 기본 스크롤이 엘리먼트보다 먼저 끝나 동작하지 않았다.
 *
 * 🔒 숫자·문구는 `checkoutProduct`·`storyConstants` 단일 소스만 읽는다.
 *    여기에 값을 복제하면 결제 시트와 갈라지고, 그건 "상품 금액 ≠ 결제 금액" 반려 사유다.
 */
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useNightChrome } from "@/hooks/useNightChrome";
import { LegalLayout } from "@/components/LegalLayout";
import {
  DIGITAL_PRICE_LABEL,
  DIGITAL_STORY_PRODUCT,
  REPORT_CHECKOUT_PRODUCT,
  REPORT_DELIVERY_DETAIL,
  REPORT_PRODUCT_NAME,
  SERVICE_DELIVERY_PERIOD_DETAIL,
  SERVICE_DELIVERY_PERIOD_LABEL,
} from "@/lib/checkoutProduct";
import { STORYBOOK_PAGE_COUNT } from "@/lib/storyConstants";
import { isChatPaywallCopyEnabled } from "@/lib/chatPaywallFlag";
import { isBookTalkEnabled } from "@/lib/bookTalkFlag";
import { backMatterTail } from "@/lib/backMatterCopy";

/** 항목 한 줄 — 라벨/값 2열. 모바일에서도 라벨이 붙어 있어야 무엇의 값인지 안 흩어진다. */
const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-1 sm:grid-cols-[7rem_minmax(0,1fr)]">
    <dt className="text-muted-foreground">{label}</dt>
    <dd className="text-foreground break-keep">{children}</dd>
  </div>
);

/* [2026-10-09 편집장 «브랜드 톤과 안 맞는 곳 전수조사»] 짧은 안내 + 주액션이 있는 «틀» 화면이라 밤 테마.
   `LegalLayout`은 이용약관·개인정보와 공유하므로(그 둘은 «긴 글 = 낮», DESIGN.md §3-N) 레이아웃이 아니라 이 화면을 감싼다. */
const ProductInfo = () => {
  useNightChrome();
  return (
  <div className="theme-night">
  <LegalLayout title="판매 상품 안내" showEffectiveDate={false}>
    <div className="rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-3 border-b border-border/50 pb-4">
        {/* `text-lg`(18) 명시 [2026-08-23 · 배치3-B1]. 종전엔 크기를 안 줘서 `LegalLayout`
            본문(16)을 물려받았는데, 상품명과 가격은 이 지면의 **두 축**이라 위계가 같아야 한다.
            가격이 이미 18이므로 상품명도 18로 맞춘다 — 그 결과 이 화면 활자가 12·14·18·24
            **네 종**이 되어 헌장 정본 조합(메타/본문/제목/최상위)과 정확히 겹친다. */}
        <p className="min-w-0 font-sans text-lg font-semibold text-foreground">
          {DIGITAL_STORY_PRODUCT.name}
        </p>
        {/* 부가세 포함 여부는 가격 옆에 붙인다 — 아래 표에 '판매 가격' 줄을 따로 두면
            같은 금액이 한 화면에 두 번 나와 어느 쪽이 청구액인지 흐려진다. */}
        <p className="whitespace-nowrap text-right">
          <span className="text-lg font-bold text-foreground">{DIGITAL_PRICE_LABEL}</span>
          <span className="block text-xs font-normal text-muted-foreground">부가가치세 포함</span>
        </p>
      </div>

      {/* [「낱말놀이 2 + 속마음 질문 2」 2026-10-01 · Task 9·16] 아래 "상품 구성" 줄의 뒤장
          꼬리절은 `backMatterTail`이 센다 — ON이면 "낱말놀이 부록 2장 + 속마음 질문 2장". 단일
          소스는 `backMatterCopy.ts`(페이월 게이트·결제 시트와 숫자가 갈라지지 않는 이유).
          ⚠️ 문장을 줄바꿈하지 않는다 — 식(`{}`) 바로 앞뒤에서 JSX가 줄바꿈 공백을
          지워 버려 "장 +낱말놀이"처럼 띄어쓰기가 사라질 수 있다(실측). */}
      <dl className="mt-4 space-y-3 text-sm">
        <Row label="상품 구성">
          아이가 만든 동화책 1권(본문 {STORYBOOK_PAGE_COUNT}장 + 삽화 {STORYBOOK_PAGE_COUNT}장 + {backMatterTail(isBookTalkEnabled())}) · 목소리 낭독 · 링크 공유 · 내 책장 보관
        </Row>
        <Row label="서비스 제공기간">
          <strong className="font-semibold">{SERVICE_DELIVERY_PERIOD_LABEL}</strong> —{" "}
          {SERVICE_DELIVERY_PERIOD_DETAIL}
        </Row>
        <Row label="제공 방식">디지털 콘텐츠(온라인 열람) — 배송되는 실물 상품이 아니에요.</Row>
        <Row label="환불 정책">
          {/* [Q3 페이월 2026-08-30] 이 지면은 결제대행사가 직접 심사하는 상품 페이지다 —
              여기서 이야기하는 모델이 실제 결제 흐름과 다르면 그 자체가 반려 사유가 된다.
              Terms.tsx 8조와 같은 어휘("남은 이야기 만들기와 완성될 동화책 전체" /
              "이야기 만들기 대화의 앞부분")로 맞춘다. */}
          {isChatPaywallCopyEnabled()
            ? "책이 완성되지 않거나 페이지·삽화가 누락되는 등 회사의 문제로 정상 열람이 어려우면 전액 환불해 드려요. 결제 즉시 남은 이야기 만들기와 완성될 동화책 전체의 이용 권한이 열리는 디지털 상품이라 그 외에는 환불이 제한돼요. 결제 전 무료 구간(이야기 만들기 대화의 앞부분)으로 먼저 확인해 주세요."
            : "책이 완성되지 않거나 페이지·삽화가 누락되는 등 회사의 문제로 정상 열람이 어려우면 전액 환불해 드려요. 결제 즉시 전체가 열리는 디지털 상품이라 그 외에는 환불이 제한돼요. 결제 전 무료 미리보기로 먼저 확인해 주세요."}{" "}
          {/* 🔴 `text-primary` → `text-primary-ink` [2026-08-23]. 코랄 본문은 흰 면에서 **3.00:1**로
              AA 미달이었다(실측). 알파를 올려도 안 된다 — 코랄은 밝은 지면에서 3:1이 천장이다
              (원장 판례 #9). 그래서 배치1이 만든 어두운 코랄 잉크를 쓴다: **5.51:1**. */}
          <Link to="/terms" className="font-medium text-primary-ink underline underline-offset-2">
            이용약관 제8조에서 전문 보기
          </Link>
        </Row>
      </dl>
    </div>

    {/* [2026-10-20 · ADR-0070] 둘째 상품 — 「우리 아이 기질 리포트」. 전자상거래법 13조 표시는 상품마다 있어야 한다.
        숫자·문구는 `checkoutProduct` 단일 소스(결제 시트 `variant="report"` 와 같은 상수). 제공기간 라벨은 책과 같은
        「결제 즉시」 — 결제와 동시에 리포트 화면이 열리고, 맞춤 편지는 그 위에 더해진다(라벨 잠금 근거는 그 상수 주석). */}
    <div className="rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-3 border-b border-border/50 pb-4">
        <p className="min-w-0 font-sans text-lg font-semibold text-foreground">{REPORT_PRODUCT_NAME}</p>
        <p className="whitespace-nowrap text-right">
          <span className="text-lg font-bold text-foreground">₩{REPORT_CHECKOUT_PRODUCT.price.toLocaleString("ko-KR")}</span>
          <span className="block text-xs font-normal text-muted-foreground">부가가치세 포함</span>
        </p>
      </div>
      {/* [2026-10-21 · ADR-0071] 결제벽을 걷었다 — 더 팔지 않는다. 이미 결제한 분의 환불 기준 때문에 표시는 남긴다. */}
      <p className="mt-4 rounded-xl bg-muted/40 px-4 py-3 text-sm font-semibold text-foreground break-keep">2026년 10월 21일부터 판매하지 않아요. 기질 리포트는 이제 무료로 열려요. 이미 결제하신 분께는 아래 기준이 그대로 적용돼요.</p>
      <dl className="mt-4 space-y-3 text-sm">
        <Row label="상품 구성">
          부모가 아이에 관해 열두 장면에 답하면 받는 기질 유형 카드 1장 · 두 축 그래프 · 오늘 밤 해 볼 한 가지 · 24시간 안에 이메일로 받는 맞춤 편지
        </Row>
        <Row label="서비스 제공기간">
          <strong className="font-semibold">{SERVICE_DELIVERY_PERIOD_LABEL}</strong> — {REPORT_DELIVERY_DETAIL}
        </Row>
        <Row label="제공 방식">디지털 콘텐츠(온라인 열람 + 이메일) — 배송되는 실물 상품이 아니에요. 임상 검사나 진단이 아니에요.</Row>
        <Row label="환불 정책">
          리포트가 열리지 않거나 맞춤 편지가 24시간 안에 오지 않는 등 회사의 문제가 있으면 전액 환불해 드려요. 결제 즉시 리포트가 열리는 디지털 상품이라 그 외에는 환불이 제한되니, 결제 전 유형 미리보기로 먼저 확인해 주세요.{" "}
          <Link to="/terms" className="font-medium text-primary-ink underline underline-offset-2">
            이용약관 제8조에서 전문 보기
          </Link>
        </Row>
      </dl>
    </div>

    <p className="text-sm text-muted-foreground break-keep">
      {/* [Q3 페이월 Fix round 2 · Finding 1] :66-74에서 8조 어휘로 이미 분기한 같은 페이지의
          바로 아래 문단 — 여기만 그대로 두면 위 "환불 정책" 줄과 이 줄이 서로 다른 모델을
          말하는 자기모순이 이 지면(결제대행사 심사 대상) 안에서 생긴다. */}
      {/* [2026-10-21 · ADR-0068] 「앞부분(미리보기)까지 무료」는 계정당 한 권이 끝까지 무료가 된 뒤로 거짓이었다.
          무료 한 권은 1분·15분 두 길(플래그 ON·OFF) 모두에서 같아 분기하지 않는다. 결제대행사 심사 지면이라
          실제 흐름(첫 권 무료 → 둘째 책부터 결제)과 같은 말만 쓴다. 약관 정의(제2조 무료 미리보기)는 «범위는 서비스 화면에 표시»라 어긋나지 않는다. */}
      {/* 🪦 [2026-10-26 · ADR-0072] 무료 한 권 은퇴 — 무료는 결제 전 앞부분뿐이다. 이 지면은 결제대행사 심사 지면이라
          실제 흐름(앞부분 무료 → 한 권씩 결제)과 같은 말만 쓴다. */}
      {`이야기 만들기의 앞부분은 무료로 이용할 수 있고, 동화책은 원하실 때만 한 권에 ${DIGITAL_PRICE_LABEL}이 결제됩니다. 구독이 아니며, 결제 전 카드 등록이나 자동결제 등록 절차는 없습니다.`}
    </p>

    <p>
      {/* raw `<Link>`에 `bg-primary`를 직접 칠하던 것을 `<Button asChild>`로 옮겼다
          [2026-08-23 · A4 후속]. 이 지면의 유일한 주액션인데 A4의 1계층 통일이 **컴포넌트 밖이라
          닿지 않아** 혼자 평평한 코랄로 남아 있었다. 이제 `PRIMARY` 단일 원본을 쓴다 —
          버튼 면을 손으로 칠하면 그 자리는 다음 통일에서도 또 빠진다. */}
      <Button asChild className="rounded-full">
        <Link to="/">동화책 만들러 가기</Link>
      </Button>
    </p>
  </LegalLayout>
  </div>
  );
};

export default ProductInfo;
