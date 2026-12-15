/**
 * 사업자 정보 단일 소스 — Footer·법정 페이지(약관·처리방침)·문의 링크·**상단바**(`TopNav`의
 * 인스타 링크)가 함께 읽는다. 개인정보 보호책임자·문의처를 각자 적으면 값이 갈라지므로
 * 여기서만 관리한다.
 *
 * ⚠️ 값은 "사업자등록증과 글자 하나까지 동일하게" 채운다. 카카오 비즈앱 입력값과도
 *    일치해야 심사를 통과한다. 통신판매업 신고 전이면 `mailOrderNumber`를 ""로 두면
 *    Footer에서 그 줄이 자동으로 숨는다.
 *
 * ## 왜 컴포넌트가 아니라 lib에 있나 (2026-08-05)
 * 원래는 `components/Footer.tsx`가 이 상수를 export했다. 그런데 문의 링크 헬퍼
 * (`lib/support.ts`)가 주소를 읽어야 하는데, lib이 컴포넌트를 import하면
 * **순환 참조**가 된다(Footer → support → Footer). 게다가 상수를 top-level에서
 * 읽으므로 순환이 TDZ 오류로 터진다 — 값이 컴포넌트에 얹혀 있던 게 원인이라
 * 값을 컴포넌트 밖으로 내렸다.
 */
// Public copy: the street address, phone number and contact email come from env
// (VITE_BUSINESS_ADDRESS, VITE_BUSINESS_PHONE, VITE_BUSINESS_EMAIL) so they never live in git.
// The deployed site sets them.
export const BUSINESS_INFO = {
  companyName: "리필(Refeel)",
  representative: "이주은",
  registrationNumber: "694-01-04225",
  mailOrderNumber: "제2026-서울마포-0612호",
  /**
   * 🔴 **사업자등록증과 글자 하나까지 같아야 한다** — 상세주소(동·호수)를 빼면 안 된다.
   * 토스페이먼츠 계약 심사 요건이 "사업장 주소(층수 및 동호수까지 기재)"이고,
   * 등록증과 다르면 카드사 심사가 반려된다(2026-08-13 담당자 회신).
   * 전자상거래법 제10조 ①도 초기화면 표시를 요구한다(연결화면 허용은 이용약관뿐).
   * ⚠️ 자택 주소라 짧게 줄이고 싶어지는 자리다 — 줄이면 위 두 가지가 동시에 깨진다.
   *    주소 자체를 바꾸려면 사업자등록 정정 + 통신판매업 변경신고가 먼저다.
   * ⚠️ **카드사 심사 기간(영업일 7~14일)에는 이 값을 수정하면 처음부터 재심사**다.
   */
  address: import.meta.env?.VITE_BUSINESS_ADDRESS ?? "",
  /**
   * 🔴 토스페이먼츠 가맹 심사 필수 표기 — 빈 값이면 Footer가 그 줄을 통째로 숨겨
   *    "유선번호 누락"으로 반려된다(2026-08-05 심사 준비 판정).
   *    허용 번호체계: 070 · 0505 · 전국대표번호 · 080(가운데 첫자리 0 제외) · 휴대폰번호.
   *    0505 안심번호 개통 시 이 값만 교체하면 된다(표기 경로는 Footer 하나).
   */
  phone: import.meta.env?.VITE_BUSINESS_PHONE ?? "",
  email: import.meta.env?.VITE_BUSINESS_EMAIL ?? "", // 문의처 — 약관 제12조와 같은 값
  /**
   * 카카오톡 채널 홈 — 2026-08-05 개설("Little Tale (리틀테일)"), 비즈니스 채널 인증 심사 중.
   * 1:1 채팅 진입은 `/chat`을 붙인 딥링크 — 파생은 `lib/support.ts`가 한다(여기 복제 금지).
   */
  kakaoChannelUrl: "https://pf.kakao.com/_vxmaBX",
  /**
   * 인스타그램 계정 — 상단바(데스크탑)·푸터가 함께 읽는다.
   *
   * 🔴 **한국 계정 핸들이 `@littletale.kids` 로 바뀌었다**(2026-09-21 편집장 확정).
   *    마케팅 리포 `docs/ACCOUNTS.md`(2026-09-02)는 이 핸들을 **영어 계정**으로 적고 있다 —
   *    그 표가 낡은 것이니, 그 문서를 근거로 옛 핸들(`@littletale_official`)로 되돌리지 않는다.
   *    영어 계정이 지금 어느 핸들인지·버퍼 채널 ID 가 어디에 붙는지는 **그 원장이 권위**다
   *    (이 파일은 화면에 보이는 링크 하나만 안다).
   *
   * 🔴 **URL 과 표기는 한 쌍이다** — 푸터가 `instagramHandle` 을 글자로 같이 보여준다
   *    (`Footer.tsx`). 한쪽만 고치면 링크와 글자가 어긋난 채 나간다.
   */
  instagramUrl: "https://www.instagram.com/littletale.kids/",
  instagramHandle: "@littletale.kids",
};
