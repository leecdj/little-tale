/**
 * 사업자 정보 푸터 — 카카오 비즈 심사 + 전자상거래법 표기용.
 *
 * ⚠️ 아래 BUSINESS_INFO 값을 "사업자등록증과 글자 하나까지 동일하게" 채우세요.
 *    카카오 비즈앱 입력값과도 일치해야 심사를 통과합니다.
 *    - 통신판매업 신고 전이면 mailOrderNumber는 "" 로 두면 그 줄이 자동으로 숨겨집니다.
 *    - 값 채운 뒤 배포(Vercel)되면 그 URL로 카카오 재심사 넣으면 됩니다.
 */

const BUSINESS_INFO = {
  companyName: "리필(Refeel)",
  representative: "이주은",
  registrationNumber: "694-01-04225",
  mailOrderNumber: "제2026-서울마포-0612호",
  address: "[비공개 주소]", // ⚠️ 등록증과 대조 ('서울별시' 오타로 보여 '서울특별시'로 입력)
  phone: "[비공개 전화번호]",
  email: "", // 도메인 이메일(help@...) 만들면 입력. 비우면 그 줄 자동 숨김
};

export const Footer = () => {
  const allRows: Array<[string, string]> = [
    ["상호", BUSINESS_INFO.companyName],
    ["대표자", BUSINESS_INFO.representative],
    ["사업자등록번호", BUSINESS_INFO.registrationNumber],
    ["통신판매업신고번호", BUSINESS_INFO.mailOrderNumber],
    ["주소", BUSINESS_INFO.address],
    ["전화", BUSINESS_INFO.phone],
    ["이메일", BUSINESS_INFO.email],
  ];
  const rows = allRows.filter(([, value]) => value !== "");

  return (
    <footer className="border-t border-border/60 bg-muted/30 px-5 py-8 text-xs text-muted-foreground">
      <div className="mx-auto max-w-3xl space-y-3">
        <p className="text-sm font-bold text-foreground">Little Tale</p>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex gap-2 leading-relaxed">
              <dt className="shrink-0 text-muted-foreground/80">{label}</dt>
              <dd className="text-foreground/90">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="pt-2 text-muted-foreground/70">
          © {new Date().getFullYear()} Little Tale. All rights reserved.
        </p>
      </div>
    </footer>
  );
};

export default Footer;
