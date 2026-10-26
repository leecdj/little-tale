/**
 * CrossTestCard — 두 리포트 끝의 «다른 테스트도 해 보기» 칸. [2026-10-26 편집장 «다른 테스트 이거 너무 안 튀고 하단이 지저분하다»]
 * 옛 칸은 남색 카드 + 테두리 버튼이라 아래 공유·결과 맞나요 칸들 사이에 묻혔다.
 * 지금: 리포트 **맨 아래**(편집장 «제일 밑에 오고 · 라인이 촌스럽다» 2026-10-26) — 테두리 없이 다른 칸과 같은 카드,
 * 작은 하늘색 머리말 + **하늘색 꽉 찬 버튼** 하나로만 눈에 띈다.
 */
export const CrossTestCard = ({ question, line, cta, onClick, label }: {
  question: string; line: string; cta: string; onClick: () => void; label: string;
}) => (
  <section className="flex flex-col gap-3 rounded-2xl bg-card p-5 shadow-sm" aria-label={label}>
    <p className="text-sm font-semibold text-report-sky">2분 · 열두 장면</p>
    <p className="text-xl font-bold leading-snug break-keep">{question}</p>
    <p className="text-[15px] leading-relaxed text-muted-foreground break-keep">{line}</p>
    {/* 공용 Button(PRIMARY)을 안 쓴다 — 밤 테마가 `from-hero-from` 버튼에 금빛 글로우를 !important 로 건다(index.css `html.lt-night [class*="from-hero-from"]`). */}
    <button type="button" className="h-14 w-full rounded-2xl bg-report-sky px-8 text-lg font-extrabold text-hero-ink transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" onClick={onClick}>{cta}</button>
  </section>
);
