/**
 * ReportPoints — 두 리포트(기질 `/child-report` · 양육 `/parenting-test`)의 «항목 셋» 칸. [2026-10-26 편집장 색 회신 C + P4 밤하늘]
 * 지금까지는 칸마다 같은 남색 카드 · 같은 금빛 제목 · 같은 회색 설명이라 튀는 곳이 없었다(편집장 «색이 다 비슷해서 튀지도 않고»).
 *  - 칸 제목 = 색 칩, 항목 = 번호 원 + 굵은 줄 + 설명.
 *  - 칸 색: 첫 칸(이런 아이 · 잘하고 있는 것) = 밤하늘(`--report-sky`), 둘째 칸(도와주세요 · 연습) = 금빛(`--primary`).
 *  - 설명 안의 따옴표 말(“…” 그대로 할 말 · ‘…’ 아이 속말)은 밝은 하늘색 굵은 글씨 — 리포트의 핵심이 «그대로 할 말»이라 먼저 눈에 들게.
 *    🔴 «하지 말 말»(“뛰지 마!” 같은 흔히 하는 말)은 문안에서 **곧은 따옴표 "…"** 로 쓴다 — 굽은 따옴표만 강조하므로 피할 말이 할 말처럼 튀지 않는다.
 */
import type { ReportPoint } from '@/lib/childReport';
import { cn } from '@/lib/utils';

const QUOTE = /(“[^”]*”|‘[^’]*’)/;

/** 따옴표 말만 강조한다 — 문안을 쪼개지 않고 화면에서만. `onGold` = 금빛 카드 위(색 대신 굵기만). */
export const Quoted = ({ text, onGold = false }: { text: string; onGold?: boolean }) => (
  <>
    {text.split(QUOTE).map((part, i) =>
      i % 2 === 1
        ? <span key={i} className={cn('font-bold', !onGold && 'text-report-sky-ink')}>{part}</span>
        : part,
    )}
  </>
);

const TONE = {
  sky: { bg: 'bg-report-sky/15', text: 'text-report-sky', num: 'bg-report-sky text-hero-ink' },
  gold: { bg: 'bg-primary/15', text: 'text-primary', num: 'bg-primary text-hero-ink' },
} as const;

export const ReportPoints = ({ title, items, tone }: { title: string; items: readonly ReportPoint[]; tone: keyof typeof TONE }) => (
  <section className="flex flex-col gap-4 rounded-2xl bg-card p-5 shadow-sm" aria-label={title}>
    {/* 밤 테마가 h2 글자색을 크림으로 고정한다(index.css `.theme-night h2`) — 색은 안쪽 span 에 준다. */}
    <h2 className={cn('self-start rounded-full px-3 py-1 text-sm font-semibold break-keep', TONE[tone].bg)}><span className={TONE[tone].text}>{title}</span></h2>
    <ol className="flex flex-col gap-5">
      {items.map((t, i) => (
        <li key={t.lead} className="flex gap-3">
          <span aria-hidden className={cn('mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold', TONE[tone].num)}>{i + 1}</span>
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-base font-bold leading-snug break-keep">{t.lead}</p>
            <p className="text-[15px] leading-relaxed text-muted-foreground break-keep"><Quoted text={t.body} /></p>
          </div>
        </li>
      ))}
    </ol>
  </section>
);
