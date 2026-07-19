/**
 * 사업자 정보 푸터 — 카카오 비즈 심사 + 전자상거래법 표기용.
 *
 * ⚠️ 아래 BUSINESS_INFO 값을 "사업자등록증과 글자 하나까지 동일하게" 채우세요.
 *    카카오 비즈앱 입력값과도 일치해야 심사를 통과합니다.
 *    - 통신판매업 신고 전이면 mailOrderNumber는 "" 로 두면 그 줄이 자동으로 숨겨집니다.
 *    - 값 채운 뒤 배포(Vercel)되면 그 URL로 카카오 재심사 넣으면 됩니다.
 */

import { Link } from "react-router-dom";

/**
 * 사업자 정보 단일 소스 — Footer와 법정 페이지(약관·처리방침)가 함께 읽는다.
 * 개인정보 보호책임자·문의처를 법정 페이지에 다시 적으면 값이 갈라지므로 여기서만 관리한다.
 */
export const BUSINESS_INFO = {
  companyName: "리필(Refeel)",
  representative: "이주은",
  registrationNumber: "694-01-04225",
  mailOrderNumber: "제2026-서울마포-0612호",
  address: "[비공개 주소]",
  phone: "", // 비우면 그 줄 자동 숨김
  email: "[비공개 메일]", // 문의 이메일
};

export const Footer = () => {
  const allRows: Array<[string, string]> = [
    ["상호", BUSINESS_INFO.companyName],
    ["대표자", BUSINESS_INFO.representative],
    ["사업자등록번호", BUSINESS_INFO.registrationNumber],
    ["통신판매업신고번호", BUSINESS_INFO.mailOrderNumber],
    ["주소", BUSINESS_INFO.address],
    ["전화", BUSINESS_INFO.phone],
    ["문의", BUSINESS_INFO.email],
  ];
  const rows = allRows.filter(([, value]) => value !== "");

  return (
    <footer className="bg-secondary-foreground px-5 py-10 text-xs text-secondary/80">
      <div className="mx-auto max-w-3xl space-y-3">
        <p className="font-sans text-base font-semibold text-secondary">Little Tale</p>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex gap-2 leading-relaxed">
              <dt className="shrink-0 text-secondary/55">{label}</dt>
              <dd className="text-secondary/90">{value}</dd>
            </div>
          ))}
        </dl>
        {/* 법정 문서 링크 — 전자상거래법상 약관·처리방침은 이용자가 쉽게 찾을 수 있어야 한다.
            Footer가 전역이므로 이 링크가 전 정보성 페이지의 접근 경로가 된다. */}
        <nav className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2">
          <Link to="/terms" className="text-secondary/90 underline underline-offset-2 hover:text-secondary">
            이용약관
          </Link>
          <span aria-hidden className="text-secondary/30">|</span>
          <Link
            to="/privacy"
            className="font-semibold text-secondary underline underline-offset-2 hover:text-secondary"
          >
            개인정보 처리방침
          </Link>
        </nav>

        <p className="pt-2 text-secondary/50">
          © {new Date().getFullYear()} Little Tale. All rights reserved.
        </p>
      </div>
    </footer>
  );
};

export default Footer;
