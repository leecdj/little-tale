import { cn } from '@/lib/utils';
import { START_COPY, startLang } from '@/lib/landingStartCopy';

/**
 * 랜딩 시작 카드 오른쪽 위의 「한 | EN」 토글(2026-10-09 편집장 — 언어 라디오를 1단계 본문에서 걷고 작게 올렸다).
 * 기본은 한국어. EN이면 ①·② 카드 문구가 영어가 되고 책도 영어로 나온다(`landingStartCopy.ts`).
 * ARIA 라디오 패턴 — 탭 정지는 고른 것 하나, 좌우 화살표로 옮긴다.
 */
const OPTIONS = [
  { value: 'ko', label: '한' },
  { value: 'en', label: 'EN' },
] as const;

export function StartLangToggle({ language, setLanguage }: { language: string; setLanguage: (v: string) => void }) {
  const copy = START_COPY[startLang(language)];
  return (
    <div className="inline-flex shrink-0 rounded-full bg-muted p-0.5" role="radiogroup" aria-label={copy.langAria}>
      {OPTIONS.map((o) => {
        const on = startLang(language) === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            data-lang={o.value}
            lang={o.value}
            onClick={() => setLanguage(o.value)}
            onKeyDown={(e) => {
              if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
              e.preventDefault();
              const next = o.value === 'ko' ? 'en' : 'ko';
              setLanguage(next);
              (e.currentTarget.parentElement?.querySelector(`[data-lang="${next}"]`) as HTMLElement | null)?.focus();
            }}
            className={cn(
              'min-h-8 min-w-10 rounded-full px-2.5 text-xs font-bold transition-colors',
              on ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
