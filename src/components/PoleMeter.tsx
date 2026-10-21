import { cn } from '@/lib/utils';

/**
 * PoleMeter — 두 극 사이 어디쯤인가(아이 기질 리포트 · 양육 테스트의 두 축).
 *
 * [2026-10-21 리드 마그넷 패널 D3-A] 옛 막대는 **오른쪽 극 비율**을 늘 왼쪽부터 채웠다 — 왼쪽 극이 60%로 굵게 강조돼도
 * 막대는 40%까지만 차서 반대로 읽혔다(390px 실측). 이제 **센 쪽 극에서부터** 그 비율만큼 채운다. 축 이름은 막대 위 한 줄
 * (가운데 좁은 칸에서 두 줄로 꺾이던 것).
 */
export const PoleMeter = ({ label, low, high, pct }: { label: string; low: string; high: string; /** 오른쪽(high) 극 % */ pct: number }) => {
  const right = pct >= 50;
  const share = right ? pct : 100 - pct;
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-sm font-semibold text-muted-foreground break-keep">{label}</p>
      <div
        className="relative h-2 w-full overflow-hidden rounded-full bg-muted/40"
        role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={share}
        aria-label={`${label}: ${right ? high : low} ${share}%`}
      >
        <div className={cn('absolute inset-y-0 rounded-full bg-primary transition-[width]', right ? 'right-0' : 'left-0')} style={{ width: `${Math.max(share, 3)}%` }} />
        <span aria-hidden className="absolute inset-y-0 left-1/2 w-px bg-foreground/40" />
      </div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className={cn('break-keep', right ? 'text-muted-foreground' : 'font-semibold')}>{low} {100 - pct}%</span>
        <span className={cn('break-keep text-right', right ? 'font-semibold' : 'text-muted-foreground')}>{high} {pct}%</span>
      </div>
    </div>
  );
};
