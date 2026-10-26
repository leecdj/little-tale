/**
 * CrossTestCard — 두 리포트 끝의 «다른 테스트도 해 보기» 칸. [2026-10-26 편집장 «다른 테스트 이거 너무 안 튀고 하단이 지저분하다»]
 * 옛 칸은 남색 카드 + 테두리 버튼이라 아래 공유·결과 맞나요 칸들 사이에 묻혔다.
 * 지금: 추천 동화 바로 아래에 두고, 하늘색(`--report-sky`) 바탕·테두리 + **하늘색 꽉 찬 버튼** — 금빛 주 버튼(동화 만들기) 다음으로 눈에 띄는 단 하나.
 */
export const CrossTestCard = ({ question, line, cta, onClick, label }: {
  question: string; line: string; cta: string; onClick: () => void; label: string;
}) => (
  <section className="flex flex-col gap-3 rounded-2xl border-2 border-report-sky/60 bg-report-sky/10 p-5" aria-label={label}>
    <p className="text-xl font-bold leading-snug break-keep">{question}</p>
    <p className="text-[15px] leading-relaxed text-muted-foreground break-keep">{line}</p>
    {/* 공용 Button(PRIMARY)을 안 쓴다 — 밤 테마가 `from-hero-from` 버튼에 금빛 글로우를 !important 로 건다(index.css `html.lt-night [class*="from-hero-from"]`). */}
    <button type="button" className="h-14 w-full rounded-2xl bg-report-sky px-8 text-lg font-extrabold text-hero-ink transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" onClick={onClick}>{cta}</button>
  </section>
);
