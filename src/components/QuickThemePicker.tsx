import { SelectableTile } from '@/components/ui/SelectableTile';
import { STORY_THEMES } from '@/lib/storyThemes';
import { trackFunnel } from '@/lib/funnelClient';
import { cn } from '@/lib/utils';

/**
 * QuickThemePicker — 랜딩 **첫 화면의 한 단계 시작**(2026-10-09 편집장 결정 · 「랜딩 한 단계 시작」 지시서).
 *
 * 왜: 광고 방문 98~99%가 이야기를 시작하지 않고 나갔다. 종전 흐름은 «버튼 → 맨 아래로 스크롤 →
 * 테마+언어 → 다음 → 이름+주인공 → 시작»으로, 잠자리 광고에서 들어온 부모에게 «양식 작성»으로 보였다.
 * 이제 첫 화면에 테마 그림 타일이 바로 있고 **누르면 그 자리에서 주인공 카드로 넘어간다**(다음 버튼 없음).
 *
 * - 순서(테마 → 주인공)는 그대로다 — 그림 한 번 누르기가 이름 타이핑보다 가볍다(인앱에서 키보드가 안 뜬다).
 * - 언어는 **미리 고른 작은 토글**이다(브라우저 언어가 en이면 English) — 선택은 남아 있어 계약은 그대로다.
 *   종전 언어 칩의 «결과물 언어가 바뀐다» 경고(StoryDetailsCard 주석)는 그대로 유효해, 고른 쪽은 브랜드 면으로 또렷하다.
 * - A/B 없이 전원 적용이다(트래픽이 실험 판정 하한 «군당 시작 30»에 한 달 넘게 걸린다 — 전후 비교로 본다).
 */
const LANGUAGES = [
  { value: 'ko', label: '한국어', flag: '🇰🇷' },
  { value: 'en', label: 'English', flag: '🇺🇸' },
];

export function QuickThemePicker({
  theme, language, setLanguage, onPick, freeNote,
}: {
  /** 타일 아래 한 줄 — 무료 범위 문구(페이월 플래그에 따라 갈린다, HomePage가 정한다). */
  freeNote: string;
  theme: string;
  language: string;
  setLanguage: (v: string) => void;
  /** 타일을 누른 순간 — 부모가 테마를 저장하고 주인공 단계로 넘긴다. */
  onPick: (theme: string) => void;
}) {
  return (
    <div className="w-full">
      <p className="text-center sm:text-left text-base sm:text-lg font-bold text-foreground break-keep">
        오늘 밤은 어떤 이야기?
      </p>
      {/* 폰 3열 2줄 · 데스크탑 6열 1줄 — 종전 StoryDetailsCard의 편집장 결정(2026-10-08 «테마 타일이 쓸데없이 크다»)과 같은 배치. */}
      <div className="mt-3 grid grid-cols-3 sm:grid-cols-6 gap-2" role="group" aria-label="이야기 유형 고르기">
        {STORY_THEMES.map((t, index) => (
          <SelectableTile
            key={t.value}
            layout="grid"
            selected={theme === t.value}
            onClick={() => {
              /* 테마 먼저 흐름의 «폼 첫 손대기» — 종전 StoryDetailsCard(first)와 같은 단계 이름(세션 1회). */
              trackFunnel('creation_form_started');
              onPick(t.value);
            }}
            imageSrc={t.image}
            label={t.label}
            style={{ animationDelay: `${Math.min(index, 6) * 40}ms` }}
          />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-2">
        <div className="inline-flex rounded-full bg-muted p-1" role="radiogroup" aria-label="이야기 언어 — 대화와 동화책이 이 언어로 나와요">
          {LANGUAGES.map((l) => (
            <button
              key={l.value}
              type="button"
              role="radio"
              aria-checked={language === l.value}
              /* ARIA 라디오 패턴 — 그룹 안에서 탭 정지는 고른 것 하나, 좌우 화살표로 옮긴다. */
              tabIndex={language === l.value ? 0 : -1}
              onKeyDown={(e) => {
                if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                e.preventDefault();
                const i = LANGUAGES.findIndex((x) => x.value === language);
                const step = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
                const next = LANGUAGES[(i + step + LANGUAGES.length) % LANGUAGES.length];
                setLanguage(next.value);
                (e.currentTarget.parentElement?.querySelector(`[data-lang="${next.value}"]`) as HTMLElement | null)?.focus();
              }}
              data-lang={l.value}
              onClick={() => setLanguage(l.value)}
              className={cn(
                'min-h-9 rounded-full px-3 text-sm font-bold transition-colors',
                language === l.value ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <span aria-hidden className="mr-1">{l.flag}</span>{l.label}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground break-keep">{freeNote}</p>
      </div>
    </div>
  );
}
