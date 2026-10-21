/**
 * 결제 동의 UI — 약관 동의 체크박스 + 환불 제한 고지.
 *
 * 결제 모달은 익명(계정 만들기 단계)과 로그인(결제 시트)이 서로 다른 화면을 쓴다.
 * 동의 문구·환불 고지를 각 화면에 따로 적으면 한쪽만 고쳐지므로 여기 한 곳에 둔다.
 */
import { Link } from "react-router-dom";
import { isChatPaywallCopyEnabled } from "@/lib/chatPaywallFlag";

/**
 * 🔴 환불 제한 고지 (설계 §3-4b — 성공기준 S8)
 *
 * 전자상거래법 제17조 제6항 단서상, 청약철회 제한을 원용하려면
 * **① 그 사실을 소비자가 쉽게 알 수 있는 곳에 명확히 표시**하고
 * ② 시험 사용 상품 등을 제공해야 한다. 우리는 ②를 무료 미리보기로 충족하지만
 * ①이 없었다 — **고지가 없으면 환불 제한 자체가 무효**다. 그래서 결제 버튼 근처에 둔다.
 *
 * 🔒 무료 미리보기 **페이지 수를 여기에 숫자로 쓰지 않는다.** 수량은 화면이 진실이다.
 *    (약관에 수량을 박으면 상수 변경이 약관 개정이 되어 전 유저 재동의가 발생한다.)
 *
 * [2026-08-05 편집장 결정] 121자 → 65자로 압축. 법이 요구하는 건 "명확한 표시"지 "긴 설명"이
 * 아니다. 세 요소는 **하나도 빼지 않았다** — 빼면 요건이 무너지거나 약관과 어긋난다:
 *   ① 회사 귀책 시 전액 환불 (약관 8조 ②와 일치해야 함)
 *   ② 제공 개시 후 환불 제한 (17조 6항이 요구하는 바로 그 표시)
 *   ③ 무료 미리보기 안내 (17조 6항 ②요건 = 시험 사용 제공을 소비자에게 알리는 부분)
 * ⚠️ 더 줄이려면 ③부터가 아니라 **줄이지 말 것** — 셋 다 각자 이유가 있다.
 *
 * [Q3 페이월 2026-08-30] `isChatPaywallCopyEnabled()`로 분기. OFF(현행)는 "결제하면 전체가
 * 바로 열린다"를 말하지만, Q3 모델은 결제 시점에 **남은 이야기**만 열리고 책은 나중에
 * 완성된다 — OFF 문구를 그대로 두면 심사 중인 현행 사이트에는 맞고, 켰을 때는 틀린 설명이
 * 된다. 두 갈래 모두 세 요소(① 회사 귀책 전액 환불 ② 제공 개시 후 제한 ③ 시험 사용 안내)를
 * 유지하고 숫자는 어느 쪽에도 없다 — 이유는 파일 상단 주석.
 *
 * 🔴 [점화 Phase 1 Task 2 후속 — Fix round 1, 2026-09-04 코디네이터 지시] **화면 분기
 * (`variant`)를 추가했다 — 플래그 하나만으로는 부족했다.** `CheckoutSheet`는 레거시
 * (`PreviewStory`, 결제 즉시 완성본 인도)와 챗 페이월(`StoryStudio`, Q4 시점엔 책 미완성)
 * **둘이 공유하는 화면**인데, 이 컴포넌트는 그 사실을 모르고 플래그 하나로만 갈렸다 —
 * 그래서 플래그가 켜지면 **레거시 결제 시트에도** "결제 즉시 다음 이야기가 열리므로"가
 * 떴다. 그 화면엔 "다음 이야기"가 없다(책이 이미 완성돼 있다) — 이 문단이 전상법 17조
 * 6항 요건 ①·②를 담당하는 법정 고지라, 잘못된 시험 사용 설명이 결제 버튼 바로 옆에
 * 뜨는 것은 `CheckoutSheet`의 제목·설명이 겪었던 것과 **완전히 같은 결함**이다
 * (`checkoutProduct.ts`의 `SERVICE_DELIVERY_PERIOD_DETAIL_LEGACY`/`_CHAT_PAYWALL`과
 * 같은 근거). `ChatPaywall.tsx`는 태생부터 챗 페이월 전용이라 `variant="chatPaywall"`을
 * 고정으로 준다. 새 문장은 짓지 않았다 — 기존 두 문장(ON·OFF) 그대로 재사용, 고른 축만
 * 바뀌었다: OFF는 항상 레거시 문장, `variant==="legacy"`도 플래그와 무관하게 레거시
 * 문장(레거시 화면은 플래그를 몰라야 한다), `variant==="chatPaywall"`만 플래그로 갈아탄다.
 */
export const RefundNotice = ({ variant = "legacy" }: { variant?: "legacy" | "chatPaywall" | "report" }) => {
  const showChatPaywallCopy = variant === "chatPaywall" && isChatPaywallCopyEnabled();
  return (
    <p className="rounded-lg bg-muted/50 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
      {variant === "report" ? (
        /* [ADR-0070] 책 없는 상품 — 「책이 잘못 만들어지면」이 거짓이라 문장을 따로 둔다. 구조(전액 환불 보증 선행 → 제한)는 같다. */
        <>
          리포트가 열리지 않거나 맞춤 편지가 24시간 안에 오지 않는 등 회사의 문제가 있으면{" "}
          <strong className="text-foreground/80">전액 환불</strong>해 드려요. 결제하면 리포트가 바로 열려 그 외에는{" "}
          <strong className="text-foreground/80">환불이 제한</strong>되니, 유형 미리보기로 먼저 확인해 주세요.
        </>
      ) : showChatPaywallCopy ? (
        <>
          그림이 빠지는 등 책이 잘못 만들어지면 <strong className="text-foreground/80">전액 환불</strong>해
          드려요. 결제 즉시 다음 이야기가 열리므로{" "}
          <strong className="text-foreground/80">단순 변심 환불은 제한</strong>돼요. 결제 전 무료 대화로
          먼저 확인해 주세요.
        </>
      ) : (
        <>
          책이 잘못 만들어지면 <strong className="text-foreground/80">전액 환불</strong>해 드려요.
          결제하면 전체가 바로 열려 그 외에는{" "}
          <strong className="text-foreground/80">환불이 제한</strong>되니, 무료 미리보기로 먼저
          확인해 주세요.
        </>
      )}
    </p>
  );
};

interface TermsAgreementCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/**
 * 약관 동의 체크박스 — 반드시 **실제 문서로 링크**한다.
 * 링크 없는 맨 텍스트는 "동의 대상을 볼 수 없는 동의"라 동의로서 유효하지 않다(설계 §1-5 결함 2).
 *
 * `target="_blank"` — 모달 안에서 이동하면 입력값이 유실되어 결제 플로우가 끊긴다.
 *
 * 🔴 터치 타깃 — 이 동의는 **가입과 결제 두 경로를 모두 막는 필수 관문**이다(Login·PreviewStory).
 * 실측(mobile-flow 감사 2026-08-13): 브라우저 기본 체크박스는 13×13px이고 감싼 label이
 * `items-start`라 실효 탭 영역이 **301×16px**이었다 — 세로 16px은 Apple HIG 44pt / Material 48dp의
 * 3분의 1이다. 폰에서 손가락으로 못 맞히는 관문이 퍼널 두 곳에 있었다.
 * 처방: 체크박스 자체를 18px로 키우고 label에 세로 패딩을 줘 **탭 영역 높이를 44px 이상**으로.
 * 글자 크기(text-xs)는 그대로 둔다 — 커지면 결제 화면에서 약관이 본문을 밀어낸다.
 */
export const TermsAgreementCheckbox = ({ checked, onChange }: TermsAgreementCheckboxProps) => (
  <label className="mt-2 flex min-h-[44px] cursor-pointer items-center gap-2 py-2 text-xs text-muted-foreground">
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="h-[18px] w-[18px] shrink-0"
    />
    <span>
      <Link
        to="/terms"
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="font-medium text-primary underline underline-offset-2"
      >
        이용약관
      </Link>{" "}
      및{" "}
      <Link
        to="/privacy"
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="font-medium text-primary underline underline-offset-2"
      >
        개인정보 처리방침
      </Link>
      에 동의합니다.
    </span>
  </label>
);

/**
 * [2026-10-10 편집장 피드백 «카카오 로그인이 병목 — 다른 곳은 원탭»] 소셜 버튼용 **누르면 동의** 안내.
 * 체크박스 한 번을 덜어 «원탭»에 가깝게 — 버튼 바로 아래에서 **실제 문서로 링크**하고(위 체크박스와 같은 근거),
 * 누른 순간을 동의로 보고 기록은 종전 그대로 남긴다(`Login.tsx` requireSocialConsent → markTermsConsentPending, ADR-0028).
 * 이메일 **가입** 폼은 체크박스를 그대로 쓴다(그쪽은 «가입하기» 한 번에 여러 입력이 걸려 있다).
 */
export const TermsClickNotice = ({ action = "계속하면" }: { action?: string }) => (
  <p className="text-center text-xs leading-relaxed text-muted-foreground break-keep">
    {action}{" "}
    <Link to="/terms" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-2">이용약관</Link>{" "}
    및{" "}
    <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-2">개인정보 처리방침</Link>에
    동의하는 것으로 봐요.
  </p>
);
