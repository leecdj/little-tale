import { Fragment } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * 랜딩 시작 폼의 세 걸음 띠 — 「① 이야기 고르기 › ② 주인공 › ③ 시작!」.
 *
 * [2026-10-09 편집장] 첫 화면 테마 타일이 «누르는 것»으로 안 읽힐까 봐 시안 셋을 띄웠고 **B(걸음 띠)** 가 골렸다.
 * 그리고 «1단계와 2단계 스타일이 너무 다르다» — 그래서 두 카드(테마 고르기 · 주인공)가 **같은 카드 껍데기와
 * 같은 이 띠**를 쓴다. 지금 단계만 브랜드 면으로 칠해 «어디까지 왔나»를 보인다.
 */
const STEPS = ['이야기 고르기', '주인공', '시작!'] as const;

export function StartSteps({ current }: { current: 1 | 2 }) {
  return (
    <ol className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm font-bold" aria-label={`시작까지 세 걸음 — 지금 ${current}단계`}>
      {STEPS.map((label, i) => (
        <Fragment key={label}>
          {i > 0 && <ChevronRight aria-hidden className="h-3.5 w-3.5 text-muted-foreground" />}
          <li
            aria-current={i + 1 === current ? 'step' : undefined}
            className={cn(
              'rounded-full px-2.5 py-1',
              i + 1 === current ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
            )}
          >
            {['①', '②', '③'][i]} {label}
          </li>
        </Fragment>
      ))}
    </ol>
  );
}
