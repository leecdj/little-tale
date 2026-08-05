/**
 * 사업자 정보 단일 소스 — Footer·법정 페이지(약관·처리방침)·문의 링크가 함께 읽는다.
 * 개인정보 보호책임자·문의처를 각자 적으면 값이 갈라지므로 여기서만 관리한다.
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
export const BUSINESS_INFO = {
  companyName: "리필(Refeel)",
  representative: "이주은",
  registrationNumber: "694-01-04225",
  mailOrderNumber: "제2026-서울마포-0612호",
  address: "[비공개 주소]",
  phone: "", // 비우면 그 줄 자동 숨김
  email: "[비공개 메일]", // 문의처 — 약관 제12조와 같은 값
};
