/**
 * 사업자 정보 푸터 — 카카오 비즈 심사 + 전자상거래법 표기용.
 *
 * ⚠️ 값 자체는 `lib/businessInfo.ts`가 단일 소스다(그쪽에 옮긴 이유도 그 파일 주석에).
 *    여기는 **표기**만 담당한다.
 */

import { isMetaPixelEnabled } from "@/lib/metaPixelFlag";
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
    /**
     * 🔴 이 줄이 **폰의 유일한 인스타 진입점**이다(2026-09-20 편집장 결정 1-A).
     * 상단바 아이콘은 데스크탑 전용인데(360px에서 남는 폭 13px — `TopNav.tsx` 주석),
     * 정작 인스타를 쓰는 사람은 폰이다. 푸터는 전 화면 공통이라 그 구멍을 메운다.
     * ⚠️ 지우면 폰에서 계정으로 갈 길이 0이 된다 — 상단바에 있으니 중복이라고 읽지 말 것.
     */
    ["인스타그램", BUSINESS_INFO.instagramHandle, BUSINESS_INFO.instagramUrl],
  ];
  const rows = allRows.filter(([, value]) => value !== "");

  // 배경 = 진초록 토큰의 80% — 원색(155 50% 15%)은 "너무 진하다" 반려(편집장 2026-08-06).
  // 크림 페이지 위 알파 블렌딩이라 명도 ~15%→31%로 오르되 초록 정체성은 남는다(새 hex 0).
  //
  // 🔴 **잉크는 `--footer-ink` 2종이고, 여기에 알파를 다시 먹이지 않는다** (2026-08-23).
  //    종전엔 이 면 위에 `--secondary` 민트를 얹고 /55·/90·/50·/30으로 깎아 썼는데,
  //    민트 원색부터가 3.79:1이라 **전 줄이 AA 미달**이었다(실측 23건 — 상호·대표자·
  //    통신판매업신고번호 2.22:1 · ⓒ 2.09:1 · 개인정보 처리방침 링크 3.79:1).
  //    전자상거래법 표시 의무 정보가 안 읽히는 상태였다. 사유·대안 비교는 index.css 토큰 주석.
  return (
    <footer className="bg-secondary-foreground/80 px-5 py-10 text-xs text-footer-ink">
      <div className="mx-auto max-w-3xl space-y-3">
        <Link to="/" className="font-sans text-base font-semibold text-footer-ink hover:text-footer-ink-dim">Little Tale</Link>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
          {rows.map(([label, value, href]) => (
            <div key={label} className="flex gap-2 leading-relaxed">
              {/* 라벨 대 값의 구분은 **두 토큰**이 맡는다 — 이 바탕(명도 10%)에서는
                  같은 잉크의 /85조차 4.77:1로 간신히 걸려 알파로는 위계를 못 만든다. */}
              <dt className="shrink-0 text-footer-ink-dim">{label}</dt>
              <dd className="text-footer-ink">
                {href ? (
                  /* 외부 링크(카카오)는 새 탭 — 장바구니·미리보기 도중 문의를 눌러도
                     진행 중인 화면을 잃지 않게. mailto는 탭 전환이 없어 해당 없음. */
                  <a
                    href={href}
                    target={href.startsWith("http") ? "_blank" : undefined}
                    rel={href.startsWith("http") ? "noopener noreferrer" : undefined}
                    className="underline underline-offset-2 hover:text-footer-ink-dim"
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
          <Link to="/product" className="text-footer-ink underline underline-offset-2 hover:text-footer-ink-dim">
            판매 상품 안내
          </Link>
          <span aria-hidden className="text-footer-ink-dim">|</span>
          <Link to="/terms" className="text-footer-ink underline underline-offset-2 hover:text-footer-ink-dim">
            이용약관
          </Link>
          <span aria-hidden className="text-footer-ink-dim">|</span>
          <Link
            to="/privacy"
            className="font-semibold text-footer-ink underline underline-offset-2 hover:text-footer-ink-dim"
          >
            개인정보 처리방침
          </Link>
          {/* 🔴 [2026-10-16 · 메타 픽셀 A안] **페이지 고지**. 처리방침 하나로는 부족하다 —
              메타 약관은 픽셀이 쓰이는 **각 페이지에 눈에 띄는 고지**를 두고, 수집 방식과
              거부 방법을 설명하는 곳으로 연결하라고 한다(Aside 확인분).
              ⚠️ **동의 배너는 띄우지 않는다**(편집장 판정 A안) — 지금 가장 큰 병목이 첫 화면
                 이탈 65%라 그 화면을 배너로 막지 않는다. 개인정보위가 틱톡 건에서 동의 받는
                 주체를 **플랫폼**으로 본 방향과도 맞다.
              ⚠️ Footer 가 전역이라 이 한 줄이 **모든 페이지의 고지**가 된다 — 랜딩에만 달면
                 「각 페이지」 요건을 못 채운다. 그래서 랜딩이 아니라 여기다. */}
          {/* 🔴 **픽셀과 같은 스위치**(편집장 2026-10-16) — 픽셀이 꺼진 동안 이 링크가 보이면
              「쓰지도 않는 도구를 안내」하는 꼴이고, 그 7일은 첫 화면이 「추적 도구는 쓰지
              않아요」라고 말하는 기간이라 서로 어긋난다. 셋이 같은 순간에 뒤집힌다. */}
          {isMetaPixelEnabled() && (
            <>
              <span aria-hidden className="text-footer-ink-dim">|</span>
              <Link
                to="/privacy#ads"
                className="text-footer-ink underline underline-offset-2 hover:text-footer-ink-dim"
              >
                광고 측정 도구 안내
              </Link>
            </>
          )}
        </nav>

        <p className="pt-2 text-footer-ink-dim">
          © {new Date().getFullYear()} Little Tale. All rights reserved.
        </p>
      </div>
    </footer>
  );
};

export default Footer;
