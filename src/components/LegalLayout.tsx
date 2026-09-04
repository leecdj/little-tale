/**
 * 법정 페이지(약관·처리방침) 공통 껍데기 — 뒤로가기 · 제목 · 시행일 · Footer.
 *
 * 본문은 정적 마크업이다. CMS·MDX 도입 안 함(YAGNI — 문서 2개, 개정 빈도 연 단위).
 * 스타일은 docs/DESIGN.md 토큰만 사용한다(하드코딩 hex/폰트 금지).
 */
import { type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Footer } from "@/components/Footer";
import { LEGAL_EFFECTIVE_DATE } from "@/lib/legalVersion";

interface LegalLayoutProps {
  title: string;
  children: ReactNode;
  /**
   * 시행일 줄을 띄울지. 기본 true(약관·처리방침).
   *
   * 🔴 판매 상품 안내는 false다 — "시행일"은 **약관의 효력 발생일**을 뜻하는 말이라,
   *    상품 페이지에 붙으면 "이 가격이 그날부터 유효하다"로 읽힌다. 게다가 값이
   *    `LEGAL_VERSION`에 묶여 있어 약관을 개정하면 상품 안내 날짜가 같이 움직인다 —
   *    둘은 아무 관계가 없다.
   */
  showEffectiveDate?: boolean;
}

export const LegalLayout = ({ title, children, showEffectiveDate = true }: LegalLayoutProps) => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background font-sans antialiased">
      {/* 본문 랜드마크 — 여기 하나가 약관·처리방침·판매 상품 안내 셋을 덮는다(2026-08-23).
          App.tsx "본문으로 건너뛰기"의 착지점. Footer는 밖에 남는다. */}
      <main id="main" className="mx-auto max-w-3xl px-5 py-8 sm:py-12">
        <button
          onClick={() => navigate(-1)}
          className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          돌아가기
        </button>

        <h1 className="text-2xl font-bold tracking-tight text-foreground break-keep sm:text-3xl">
          {title}
        </h1>
        {showEffectiveDate && (
          // [점화 Phase 2] 함수 호출 — OFF/ON 분기는 legalVersion.ts 참조.
          <p className="mt-2 text-sm text-muted-foreground">시행일: {LEGAL_EFFECTIVE_DATE()}</p>
        )}

        {/* 🔴 임의값 15px → `text-base`(16) [2026-08-23 · 미감 헌장 배치3-B1].
            이 한 줄이 약관·개인정보 지면의 **본문 전체**를 잡는다(렌더 72요소). 15는 Tailwind
            스케일 밖(14/16 사이)이라 활자 게이트에 잡히던 값이고, 부모가 결제 전에 길게 읽는
            지면이라 좁히기보다 **키우는 쪽**이 맞다. 대비는 8.73:1로 넉넉하다(실측).
            ⚠️ `leading-[1.8]`은 임의값이지만 **그대로 둔다** — 한글 장문 가독을 위해 고른 값이고
            Tailwind 눈금(relaxed 1.625 / loose 2.0)에 대응이 없다. 활자 크기와 달리 종수가
            늘어나는 축도 아니다. 바꾸려면 눈으로 판정할 일이지 숫자로 맞출 일이 아니다. */}
        <div className="mt-8 space-y-8 text-base leading-[1.8] text-foreground/90 break-keep">
          {children}
        </div>
      </main>
      <Footer />
    </div>
  );
};

/** 조문 한 개 — 제목 + 본문. */
export const LegalSection = ({ heading, children }: { heading: string; children: ReactNode }) => (
  <section className="space-y-3">
    <h2 className="text-lg font-semibold text-foreground break-keep">{heading}</h2>
    {children}
  </section>
);

/** 불릿 목록 — 조문 안에서 항목을 나열할 때. */
export const LegalList = ({ items }: { items: ReactNode[] }) => (
  <ul className="ml-1 space-y-1.5">
    {items.map((item, i) => (
      <li key={i} className="flex gap-2">
        <span aria-hidden className="mt-[0.6em] h-1 w-1 shrink-0 rounded-full bg-muted-foreground/60" />
        <span>{item}</span>
      </li>
    ))}
  </ul>
);

/** 표 — 수집 항목·국외이전처럼 열이 있는 사실을 담을 때. */
export const LegalTable = ({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) => (
  <div className="overflow-x-auto rounded-xl border border-border/60">
    <table className="w-full border-collapse text-left text-sm">
      <thead>
        <tr className="bg-muted/60">
          {headers.map((h) => (
            <th key={h} className="whitespace-nowrap px-3 py-2.5 font-semibold text-foreground">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i} className="border-t border-border/60 align-top">
            {row.map((cell, j) => (
              <td key={j} className="px-3 py-2.5 text-foreground/85">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
