/**
 * 결제 동의 UI — 약관 동의 체크박스 + 환불 제한 고지.
 *
 * 결제 모달은 익명(계정 만들기 단계)과 로그인(결제 시트)이 서로 다른 화면을 쓴다.
 * 동의 문구·환불 고지를 각 화면에 따로 적으면 한쪽만 고쳐지므로 여기 한 곳에 둔다.
 */
import { Link } from "react-router-dom";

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
 */
export const RefundNotice = () => (
  <p className="rounded-lg bg-muted/50 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
    책이 완성되지 않거나 페이지가 누락되는 등 회사의 문제로 정상 열람이 어려운 경우에는{" "}
    <strong className="text-foreground/80">전액 환불</strong>해 드립니다. 결제 완료 즉시 전체
    동화책이 열리므로 그 외에는 <strong className="text-foreground/80">환불이 제한</strong>됩니다 —
    무료 미리보기로 미리 확인해 주세요.
  </p>
);

interface TermsAgreementCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/**
 * 약관 동의 체크박스 — 반드시 **실제 문서로 링크**한다.
 * 링크 없는 맨 텍스트는 "동의 대상을 볼 수 없는 동의"라 동의로서 유효하지 않다(설계 §1-5 결함 2).
 *
 * `target="_blank"` — 모달 안에서 이동하면 입력값이 유실되어 결제 플로우가 끊긴다.
 */
export const TermsAgreementCheckbox = ({ checked, onChange }: TermsAgreementCheckboxProps) => (
  <label className="mt-2 flex cursor-pointer items-start gap-2 text-xs text-muted-foreground">
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="mt-0.5"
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
