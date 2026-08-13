/**
 * 사업자 정보 푸터 — 카카오 비즈 심사 + 전자상거래법 표기용.
 *
 * ⚠️ 값 자체는 `lib/businessInfo.ts`가 단일 소스다(그쪽에 옮긴 이유도 그 파일 주석에).
 *    여기는 **표기**만 담당한다.
 */

import { Link } from "react-router-dom";
import { BUSINESS_INFO } from "@/lib/businessInfo";
import { KAKAO_CHAT_URL, supportMailtoUrl } from "@/lib/support";

export const Footer = () => {
  /**
   * 세 번째 칸 = 링크 주소(없으면 그냥 텍스트).
   * 🔴 문의 줄은 반드시 링크여야 한다 — 약관 제8조 ③이 "환불은 문의처로 신청"이라
   *    적어 두는데, 주소가 텍스트뿐이면 소비자가 눈으로 옮겨 적어야 한다(2026-08-05).
   */
  const allRows: Array<[string, string, string?]> = [
    ["상호", BUSINESS_INFO.companyName],
    ["대표자", BUSINESS_INFO.representative],
    ["사업자등록번호", BUSINESS_INFO.registrationNumber],
    ["통신판매업신고번호", BUSINESS_INFO.mailOrderNumber],
    ["주소", BUSINESS_INFO.address],
    ["전화", BUSINESS_INFO.phone],
    ["문의", BUSINESS_INFO.email, supportMailtoUrl()],
    ["카카오톡 문의", "1:1 채팅하기", KAKAO_CHAT_URL],
  ];
  const rows = allRows.filter(([, value]) => value !== "");

  // 배경 = 진초록 토큰의 80% — 원색(155 50% 15%)은 "너무 진하다" 반려(편집장 2026-08-06).
  // 크림 페이지 위 알파 블렌딩이라 명도 ~15%→31%로 오르되 초록 정체성은 남는다(새 hex 0).
  return (
    <footer className="bg-secondary-foreground/80 px-5 py-10 text-xs text-secondary/80">
      <div className="mx-auto max-w-3xl space-y-3">
        <p className="font-sans text-base font-semibold text-secondary">Little Tale</p>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
          {rows.map(([label, value, href]) => (
            <div key={label} className="flex gap-2 leading-relaxed">
              <dt className="shrink-0 text-secondary/55">{label}</dt>
              <dd className="text-secondary/90">
                {href ? (
                  /* 외부 링크(카카오)는 새 탭 — 장바구니·미리보기 도중 문의를 눌러도
                     진행 중인 화면을 잃지 않게. mailto는 탭 전환이 없어 해당 없음. */
                  <a
                    href={href}
                    target={href.startsWith("http") ? "_blank" : undefined}
                    rel={href.startsWith("http") ? "noopener noreferrer" : undefined}
                    className="underline underline-offset-2 hover:text-secondary"
                  >
                    {value}
                  </a>
                ) : (
                  value
                )}
              </dd>
            </div>
          ))}
        </dl>
        {/* 법정 문서 링크 — 전자상거래법상 약관·처리방침은 이용자가 쉽게 찾을 수 있어야 한다.
            Footer가 전역이므로 이 링크가 전 정보성 페이지의 접근 경로가 된다. */}
        <nav className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2">
          {/* 🔴 판매 상품 안내 — 전자상거래법 제13조(거래조건 표시)의 접근 경로이자
              결제대행사 심사가 확인하는 상품 페이지다. 링크를 빼면 그 페이지로 갈 길이 없다
              (2026-08-13 랜딩 블록 → 전용 페이지 이관). */}
          <Link to="/product" className="text-secondary/90 underline underline-offset-2 hover:text-secondary">
            판매 상품 안내
          </Link>
          <span aria-hidden className="text-secondary/30">|</span>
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
