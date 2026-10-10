import { ChevronRight } from 'lucide-react';
import { StartSteps } from '@/components/StartSteps';
import { STORY_THEMES } from '@/lib/storyThemes';
import { trackFunnel } from '@/lib/funnelClient';
import { cn } from '@/lib/utils';
import { START_COPY, THEME_LABEL_EN, THEME_VALUES, startLang } from '@/lib/landingStartCopy';

/**
 * QuickThemePicker — 랜딩 **첫 화면의 한 단계 시작**(2026-10-09 편집장 결정 · 「랜딩 한 단계 시작」 지시서).
 *
 * 왜: 광고 방문 98~99%가 이야기를 시작하지 않고 나갔다. 종전 흐름은 «버튼 → 맨 아래로 스크롤 →
 * 테마+언어 → 다음 → 이름+주인공 → 시작»으로, 잠자리 광고에서 들어온 부모에게 «양식 작성»으로 보였다.
 * 이제 첫 화면에 테마 그림 타일이 바로 있고 **누르면 그 자리에서 주인공 카드로 넘어간다**(다음 버튼 없음).
 *
 * - 순서(테마 → 주인공)는 그대로다 — 그림 한 번 누르기가 이름 타이핑보다 가볍다(인앱에서 키보드가 안 뜬다).
 * - 언어는 카드 오른쪽 위 「한 | EN」 토글이고 **한국어가 기본**이다(편집장 2026-10-09). EN이면 ①·② 카드가 영어가 된다.
 * - A/B 없이 전원 적용이다(트래픽이 실험 판정 하한 «군당 시작 30»에 한 달 넘게 걸린다 — 전후 비교로 본다).
 *
 * 🔴 편집장 지적 «사람들이 이게 누르는 거라고 모를 것 같다» — 시안 셋 중 **B(걸음 띠 + 타일마다 › 배지)** 로 확정.
 *    다음 단계(주인공 카드)와 **같은 카드 껍데기·같은 띠**를 쓴다(«1·2단계 스타일이 너무 다르다» — `StartSteps`).
 */
export function QuickThemePicker({
  theme, language, setLanguage, onPick,
}: {
  theme: string;
  language: string;
  setLanguage: (v: string) => void;
  /** 타일을 누른 순간 — 부모가 테마를 저장하고 주인공 단계로 넘긴다. */
  onPick: (theme: string) => void;
}) {
  const lang = startLang(language);
  const copy = START_COPY[lang];
  const pick = (value: string) => {
    /* 테마 먼저 흐름의 «폼 첫 손대기» — 종전 StoryDetailsCard(first)와 같은 단계 이름(세션 1회). */
    trackFunnel('creation_form_started');
    onPick(value);
  };

  return (
    /* 카드 껍데기 = `BookCreationCard`와 같은 클래스(편집장 «1·2단계 스타일 통일»). 바꾸면 둘 다 바꾼다. */
    <div className="w-full bg-card rounded-xl border border-border/60 shadow-xl ring-4 ring-card overflow-hidden">
      {/* [2026-10-10] 걸음 띠는 카드 머리를 가장자리까지 쓴다 — 패딩은 그 아래 몸통에만. */}
      <StartSteps current={1} lang={lang} />
      <div className="px-5 sm:px-6 pt-4 sm:pt-5 pb-5">
      <h2 className="text-xl sm:text-2xl font-bold text-foreground break-keep">{copy.themeTitle}</h2>

      {/* [2026-10-10 편집장 «복잡해 보이고 사진이 너무 작다 — 테마 사진이 안 보인다»] 큰 그림 타일(3×2)로 되돌리고,
          그림 아래에 배우는 마음 한 단어(크게) + 이야기 이름(작게)만 얹는다. 한 줄 설명은 걷었다(카드가 다시 복잡해진다). */}
      <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5 lg:gap-3" role="group" aria-label={copy.themeGroupAria}>
        {STORY_THEMES.map((t) => {
          const v = THEME_VALUES[lang][t.value];
          const themeName = lang === 'en' ? THEME_LABEL_EN[t.value] ?? t.label : t.label;
          return (
            <button
              key={t.value}
              type="button"
              onClick={() => pick(t.value)}
              aria-pressed={theme === t.value}
              aria-label={`${v?.value ?? themeName} — ${themeName}`}
              className={cn(
                'group relative aspect-square overflow-hidden rounded-xl border border-border/60 shadow-md',
                'transition-transform duration-200 ease-out hover:-translate-y-1 active:scale-[.96] motion-reduce:transition-none',
                'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/50',
                theme === t.value && 'ring-2 ring-primary',
              )}
            >
              <img src={t.image} alt="" aria-hidden decoding="async" className="absolute inset-0 h-full w-full object-cover" />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/40 to-transparent pt-10 pb-2 text-center">
                <span className="block px-1 text-[15px] min-[380px]:text-lg sm:text-xl font-black leading-tight text-white drop-shadow break-keep">{v?.value ?? themeName}</span>
                <span className="block text-xs font-semibold leading-tight text-white/85">{lang === 'en' ? `${themeName} story` : `${themeName} 이야기`}</span>
              </span>
              <span aria-hidden className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-primary text-primary-foreground shadow">
                <ChevronRight className="h-4 w-4" />
              </span>
            </button>
          );
        })}
      </div>

      {/* [2026-10-09 편집장 «무료 줄이 꼭 필요해?»] 타일 아래 무료 줄은 걷었다 — 맨 아래 「무료로 시작해요 · 9,900원」과
          FAQ가 같은 말을 한다. 남은 것은 EN일 때 «책이 영어로 나온다» 한 줄뿐. */}
      {copy.enNote && <p className="mt-4 text-center sm:text-left text-sm font-semibold text-primary">{copy.enNote}</p>}
      </div>
    </div>
  );
}
