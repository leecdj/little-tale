import { Languages } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PRIMARY } from '@/components/ui/button';

/**
 * 시연이 보여 줄 언어. 랜딩이 파는 두 가지가 그대로다(히어로 배지 「한국어·영어」).
 * [2026-09-17] `AppendixDemo`에서 여기로 옮겼다 — 챗 시연(`ChoiceDemo`)도 같은 스위치를
 * 쓰게 되면서(편집장 지시 «채팅 데모도 한국어·영어 둘 다, 부록처럼») 두 시연이 한 물건을
 * 공유한다. 값·마감을 여기서만 고친다 — 복제하면 두 스위치가 갈린다.
 */
export type DemoLang = 'ko' | 'en';

/**
 * 언어 스위치 — **두 칸짜리 알약**. 시연 안에서 유일하게 «누르라고 있는» 것이다.
 * (부록 시연이 처음 세웠고 챗 시연이 같이 쓴다 — 아래 이력의 «이 시연»은 부록 시연이다.)
 *
 * ## 무엇을 파는 물건인가
 * 전환 기능이 아니라 **사실 한 줄**이다: "이 놀이는 영어로도 돌아간다."
 *
 * 🔴 **이제 조작 대상이면서 표시등이다**(2026-09-05). 시연이 한 바퀴마다 언어를 스스로
 *    갈아 끼우므로(파일 머리 재생 effect), 이 두 칸은 «고를 수 있는 둘»인 동시에
 *    «지금 무엇이 도는지»를 말한다. 종전엔 표시등이 아니었기에 조용해도 됐지만, 지금은
 *    12초마다 여기서 변화가 일어나고 **그 변화가 보여야 사실 한 줄이 전달된다.**
 *
 * ## 마감 규율
 * - **테두리로 상태를 말하지 않는다.** 상태는 언제나 «면»이 말한다 — 그대로다.
 * - 켜진 칸의 면이 **흰색에서 브랜드색으로** 바뀌었다(편집장 결정 D, 2026-09-05).
 *   바뀐 것은 이 컴포넌트가 종전에 골랐던 «흰 면»이지 시스템 규율이 아니다 —
 *   `docs/DESIGN.md`가 이 토큰쌍의 대비를 **4.83:1**로 기록해 뒀다(여기 실측 4.86:1).
 *   ⚠️ 잉크는 흰색이 아니라 코코아(`--hero-ink`)다. 어두운 면 위 흰 글씨에는
 *      `text-white`를 쓴다 — 이 잉크를 쓰면 글씨가 사라진다(DESIGN.md).
 * - 🔴 **면이 단색 코랄에서 상단바 CTA와 같은 그라데이션으로 올라갔다**(편집장 결정 2026-09-20).
 *   같은 날 만들기 폼의 언어 칩(`StoryDetailsCard`)도 같은 면을 받았다 — 제품 안에서
 *   «언어를 고르는 자리»가 셋인데(챗 시연·부록 시연·만들기 폼) 서로 다른 색이면
 *   같은 선택이 세 번 다르게 보인다.
 *   잉크는 그대로다(`--primary-foreground`가 곧 `--hero-ink`) — 바뀐 것은 면뿐인데,
 *   **대비는 오히려 올라갔다: 4.83:1 → 5.26:1**(실측 2026-09-20). 그라데이션 양 끝이
 *   종전 단색 `--primary`(L62%)보다 밝기 때문이다(hero-from L66% · hero-to L72% →
 *   각각 5.26 · 8.58, **최소값이 계약**이다). 대비가 깎이는 방향의 변경이 아니다.
 *   면은 `button.tsx`의 `PRIMARY`를 import 한다(손으로 칠하면 다음 통일에서 빠진다).
 * - 색은 토큰만. 새 hex 0.
 * - 움직임은 마이크로 인터랙션 범위(150~200ms · ease-out). 감속 설정은 `transition-*`이
 *   전역 `prefers-reduced-motion` 규칙에서 함께 멈춘다.
 *
 * ## 접근성
 * - 칸 하나가 **44px 이상**(`min-h-[44px]` + 좌우 여백) — 부모가 폰에서 누른다.
 * - `aria-pressed`로 눌린 칸을 말한다. 라벨은 각 칸의 글자 그 자체다.
 * - ⚠️ 이 컴포넌트는 시연 층(`aria-hidden`) **밖**에 있어야 한다 — 안에 두면 초점 가능한
 *   요소가 숨은 영역에 들어가 WCAG 4.1.2 위반이다(레일 버튼이 `tabIndex={-1}`인 이유).
 */
export const DemoLangSwitch = ({
  lang,
  onSwitch,
  className,
  ariaLabel,
}: {
  lang: DemoLang;
  onSwitch: (next: DemoLang) => void;
  className?: string;
  /** 어느 시연의 스위치인지 — 두 시연이 한 페이지에 있어 스크린리더가 둘을 갈라야 한다. */
  ariaLabel: string;
}) => (
  <div
    role="group"
    aria-label={ariaLabel}
    /* [2026-09-05] **트랙을 실하게 세운다**(편집장 "필터가 더 튀면 좋겠어").
       종전은 `bg-muted/50` — 섹션 바닥(옅은 청회색) 위에서 반투명 크림이라 트랙이 거의
       사라졌고, 흰 알약 하나만 떠 있어 «스위치»로 안 읽혔다. 카드 면 + 헤어라인 +
       얕은 그림자로 **바닥에서 한 켜 떠 있는 물건**이 된다(`AppendixDemo`의 `ArtFrame`과 같은 마감).
       색은 토큰만 — 새 hex 0. */
    className={cn(
      'flex w-fit items-center gap-1 rounded-full p-1',
      'bg-card border border-black/[0.06] shadow-sm',
      className,
    )}
  >
    {/* 아이콘은 «이건 언어를 고르는 물건»을 글자보다 먼저 말한다 — 두 칸이 다 글자라
        무게가 균일해서 컨트롤로 안 붙던 자리를 잡아 준다. 장식이 아니라 이름표다. */}
    <Languages className="ml-2 mr-0.5 h-4 w-4 shrink-0 text-foreground/50" aria-hidden />
    {(['ko', 'en'] as const).map((v) => {
      const on = lang === v;
      return (
        <button
          key={v}
          type="button"
          aria-pressed={on}
          onClick={() => onSwitch(v)}
          className={cn(
            'min-h-[44px] rounded-full px-4 text-base font-bold leading-none',
            'transition-colors duration-200 ease-out',
            /* 켜진 칸 = 면이 차오른다(테두리로 상태를 말하지 않는다 — 파일 머리 규율).
               🔴 **채움이 흰 면이 아니라 브랜드색이다**(편집장 결정 D, 2026-09-05) — 위
                  「마감 규율」의 «흰 면»에서 의도적으로 벗어난 자리다. 이유는 이 스위치가
                  이제 **표시등을 겸하기 때문**이다: 안 눌러도 12초마다 저절로 넘어가는데,
                  그 순간이 안 보이면 «영어로도 돈다»가 전달되지 않는다. 흰 면은 조용히
                  바뀌고 코랄은 눈에 걸린다. 규율을 못 본 것이 아니라 이 자리에서만 접었다.
               꺼진 칸의 잉크를 70% → 80%로 올린다: 종전엔 안 켜진 쪽이 «비활성»으로
               읽혀 두 칸이 **고를 수 있는 둘**로 안 보였다. */
            /* ⚠️ `shadow-sm`이 PRIMARY의 글로우를 덮는다 — 알약 안의 44px 칸이라
                  랜딩용 `0 6px 16px`는 과하다(상단바 `NAV_CTA`와 같은 처방).
                  `cn`이 twMerge라 **뒤에 온 shadow가 이긴다.** 종전 마감 그대로다. */
            /* 🔴 `font-bold`를 **PRIMARY 뒤에 다시 적는다.** PRIMARY는 `font-extrabold`를
                  들고 오는데, 그러면 켜진 칸만 굵어져 **글자 폭이 변한다** — 이 스위치는
                  12초마다 저절로 넘어가므로 그 폭 변화가 무한 반복되는 움찔거림이 된다.
                  두 칸의 굵기를 묶어 두는 것이 이 한 낱말의 일이다(지우지 말 것). */
            on
              ? [PRIMARY, 'shadow-sm font-bold']
              : 'text-foreground/80 hover:bg-muted/60 hover:text-foreground',
          )}
        >
          {v === 'ko' ? '한국어' : 'English'}
        </button>
      );
    })}
  </div>
);
