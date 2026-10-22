import { ChevronLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * TestQuestionScreen — 두 테스트(기질 리포트 · 양육 테스트)가 **같이 쓰는** 문항 한 화면.
 *
 * [2026-10-21 두 테스트 개선 PR3 #8·#9·#10] 기질은 한 장씩·진행 막대, 양육은 아래로 쌓이는 스크롤·별 12개·A/B 배지였다 — 하나로 맞춘다.
 *  - 한 화면 한 장면 · «이전» · 진행 막대 · «n / 12»(지금 보는 장면 번호 — 옛 양육 화면은 답한 수를 보여 «장면 2»에 «1 / 12»였다)
 *  - 그림은 화면 높이의 약 40%까지 — 질문과 두 보기가 스크롤 없이 한 화면에(390×844 · 375×667 · 데스크톱)
 *  - 별 12개·A/B 배지 없음(별은 별점으로 읽혔다)
 */
export const TestQuestionScreen = <V extends number>({
  index, total, lead, scene, img, options, value, onPick, onBack,
}: {
  index: number; total: number;
  /** 문장 위 머리줄 — 누구 얘기인지(«서아는 이럴 때 어떻게 하나요?» · «이럴 때 나는?»). */
  lead: string;
  scene: string; img: string;
  options: readonly { label: string; v: V }[];
  value?: V; onPick: (v: V) => void; onBack: () => void;
}) => (
  <section className="flex flex-col gap-3" aria-label={`장면 ${index + 1}`}>
    <div className="flex items-center justify-between gap-3">
      <button type="button" onClick={onBack} className="flex min-h-11 items-center gap-1 text-sm text-muted-foreground" aria-label="이전 장면"><ChevronLeft aria-hidden className="h-5 w-5" />이전</button>
      <p className="text-sm font-semibold text-muted-foreground tabular-nums">{index + 1} / {total}</p>
    </div>
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/40" aria-hidden>
      <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${((index + 1) / total) * 100}%` }} />
    </div>
    <article className="overflow-hidden rounded-2xl bg-card shadow-sm">
      <img src={img} alt="" className="block max-h-[40vh] w-full object-cover [@media(max-height:720px)]:max-h-[28vh]" loading="eager" decoding="async" />
      <div className="flex flex-col gap-3 p-4">
        <p className="text-base font-semibold text-primary break-keep">{lead}</p>
        <h1 className="text-lg font-semibold leading-snug break-keep sm:text-xl">{scene}</h1>
        <div className="flex flex-col gap-2" role="radiogroup" aria-label={scene}>
          {options.map((o) => {
            const on = value === o.v;
            return (
              <button
                key={o.label} type="button" role="radio" aria-checked={on} onClick={() => onPick(o.v)}
                className={cn('flex min-h-14 w-full items-center rounded-xl border px-4 py-3 text-left text-base transition-colors break-keep',
                  on ? 'border-primary bg-primary/15 font-semibold' : 'border-border bg-card hover:bg-muted/50')}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      </div>
    </article>
  </section>
);
