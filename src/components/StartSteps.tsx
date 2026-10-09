import { Fragment } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { START_COPY, type StartLang } from '@/lib/landingStartCopy';

/**
 * 랜딩 시작 폼의 세 걸음 띠 — 「① 이야기 고르기 › ② 주인공 › ③ 시작!」.
 *
 * [2026-10-09 편집장] 첫 화면 테마 타일이 «누르는 것»으로 안 읽힐까 봐 시안 셋을 띄웠고 **B(걸음 띠)** 가 골렸다.
 * 그리고 «1단계와 2단계 스타일이 너무 다르다» — 그래서 두 카드(테마 고르기 · 주인공)가 **같은 카드 껍데기와
 * 같은 이 띠**를 쓴다. 지금 단계만 브랜드 면으로 칠해 «어디까지 왔나»를 보인다.
 * 📏 한 줄이 계약이다 — 360px(갤럭시)에서 11px·좌우 6px로 한 줄, 380px부터 12px. 낱말을 늘리면 360부터 다시 잴 것.
 */
export function StartSteps({ current, lang = 'ko' }: { current: 1 | 2; lang?: StartLang }) {
  const copy = START_COPY[lang];
  return (
    <ol className="flex flex-wrap items-center gap-1 sm:gap-1.5 text-[11px] min-[380px]:text-xs sm:text-sm font-bold" aria-label={copy.stepsAria(current)}>
      {copy.steps.map((label, i) => (
        <Fragment key={label}>
          {i > 0 && <ChevronRight aria-hidden className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-muted-foreground" />}
          <li
            aria-current={i + 1 === current ? 'step' : undefined}
            className={cn(
              'whitespace-nowrap rounded-full px-1.5 min-[380px]:px-2 sm:px-2.5 py-1',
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
