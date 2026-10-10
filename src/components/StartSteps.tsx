import { BookOpen, Sparkles, Wand2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { START_COPY, type StartLang } from '@/lib/landingStartCopy';

/**
 * 랜딩 시작 폼의 세 걸음 띠 — 「① 이야기 고르기 › ② 주인공 만들기 › ③ 시작!」.
 *
 * [2026-10-09 편집장] 첫 화면 테마 타일이 «누르는 것»으로 안 읽힐까 봐 시안 셋을 띄웠고 **B(걸음 띠)** 가 골렸다.
 * 그리고 «1단계와 2단계 스타일이 너무 다르다» — 그래서 두 카드(테마 고르기 · 주인공)가 **같은 카드 껍데기와
 * 같은 이 띠**를 쓴다.
 *
 * [2026-10-10 편집장 «안 예쁘다 — 스펙트럼처럼 다음 걸음 갈수록 밝아지게, 카드 상단을 다 써서 깔끔·화려하게,
 *  진짜 동화책 세상 속으로 들어가는 것처럼»] 알약 셋 → **카드 머리를 가로지르는 밤하늘 띠.**
 * - 걸음 색 = 스펙트럼: ① 보랏빛 밤 → ② 분홍 새벽 → ③ 금빛 아침. 지나온·지금 걸음만 불이 켜지고 앞 걸음은 흐리다.
 * - 잇는 줄이 지금 걸음까지 그 색으로 차오르고, 띠 바탕도 걸음마다 한 톤 밝아진다(밤 → 새벽).
 * - 카드 맨 위에 **가장자리까지** 붙는다 — 부르는 쪽이 카드 패딩 밖(첫 자식)에 둔다. 카드의 `overflow-hidden`이 모서리를 깎는다.
 * 📏 360px에서 세 칸(각 ~110px) — 낱말은 칸 아래 한 줄. 낱말을 늘리면 360부터 다시 잴 것.
 */
const SPECTRUM = [  // hsl 세 값 — 투명도를 붙여 쓰려고 `hsl()`을 벗겨 둔다
  { Icon: BookOpen, hsl: '262 85% 72%' },
  { Icon: Wand2, hsl: '325 88% 72%' },
  { Icon: Sparkles, hsl: '43 98% 64%' },
] as const;

/** 걸음마다 한 톤 밝아지는 띠 바탕 (밤 → 새벽). */
const BAND_BG: Record<1 | 2, string> = {
  1: 'linear-gradient(120deg, hsl(248 55% 22%) 0%, hsl(262 52% 32%) 60%, hsl(276 46% 36%) 100%)',
  2: 'linear-gradient(120deg, hsl(256 52% 28%) 0%, hsl(292 48% 38%) 55%, hsl(334 58% 46%) 100%)',
};

export function StartSteps({ current, lang = 'ko' }: { current: 1 | 2; lang?: StartLang }) {
  const copy = START_COPY[lang];
  const glowAt = `${(current - 1) * 33.333 + 16.667}%`;
  return (
    <div
      className="relative overflow-hidden px-2 pt-6 pb-5 sm:pt-7 sm:pb-6"
      style={{ background: BAND_BG[current] }}
    >
      {/* 별 — 정적인 점 몇 개(움직임 없음) */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-80 [background-image:radial-gradient(1.5px_1.5px_at_8%_30%,#fff,transparent),radial-gradient(1px_1px_at_26%_78%,#fff,transparent),radial-gradient(1px_1px_at_44%_18%,#fff,transparent),radial-gradient(1.5px_1.5px_at_63%_70%,#fff,transparent),radial-gradient(1px_1px_at_79%_24%,#fff,transparent),radial-gradient(1.5px_1.5px_at_94%_62%,#fff,transparent)]"
      />
      {/* 지금 걸음 뒤로 번지는 빛 */}
      <span
        aria-hidden
        className="pointer-events-none absolute -top-10 h-36 w-48 -translate-x-1/2 rounded-full blur-2xl transition-[left] duration-700"
        style={{ left: glowAt, background: `hsl(${SPECTRUM[current - 1].hsl})`, opacity: 0.35 }}
      />

      {/* 띠 아랫단 스펙트럼 — 보라 → 분홍 → 금. 지금 걸음까지는 밝게, 앞은 흐리게(덮개). */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1"
        style={{ background: `linear-gradient(90deg, ${SPECTRUM.map((c) => `hsl(${c.hsl})`).join(', ')})` }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-0 right-0 h-1 bg-black/55 transition-[width] duration-700"
        style={{ width: `${100 - current * 33.333}%` }}
      />

      <ol className="relative grid grid-cols-3" aria-label={copy.stepsAria(current)}>
        {/* 잇는 줄 — 첫 칸 가운데 ~ 끝 칸 가운데. 지금 걸음까지 스펙트럼으로 차오른다. */}
        <span aria-hidden className="absolute left-[16.667%] right-[16.667%] top-[18px] sm:top-5 h-[3px] -translate-y-1/2 rounded-full bg-white/15" />
        <span
          aria-hidden
          className="absolute left-[16.667%] top-[18px] sm:top-5 h-[3px] -translate-y-1/2 rounded-full transition-[width] duration-700"
          style={{
            width: `${(current - 1) * 33.333}%`,
            background: `linear-gradient(90deg, hsl(${SPECTRUM[0].hsl}), hsl(${SPECTRUM[current - 1].hsl}))`,
            boxShadow: `0 0 10px hsl(${SPECTRUM[current - 1].hsl})`,
          }}
        />
        {copy.steps.map((label, i) => {
          const n = i + 1;
          const lit = n <= current;
          const now = n === current;
          const { Icon, hsl } = SPECTRUM[i];
          const color = `hsl(${hsl})`;
          return (
            <li
              key={label}
              aria-current={now ? 'step' : undefined}
              className="relative flex flex-col items-center gap-1.5"
            >
              <span
                className={cn(
                  'relative grid h-9 w-9 sm:h-10 sm:w-10 place-items-center rounded-full transition-all duration-500',
                  lit ? 'text-[hsl(250_45%_14%)]' : 'border border-white/25 bg-white/5 text-white/45',
                  now && 'scale-110',
                )}
                style={lit ? { background: color, boxShadow: `0 0 0 ${now ? 5 : 3}px hsl(${hsl} / .22), 0 0 ${now ? 22 : 12}px ${color}` } : undefined}
              >
                {now && (
                  <span
                    aria-hidden
                    className="absolute inset-0 rounded-full motion-safe:animate-ping opacity-40 [animation-duration:2.4s]"
                    style={{ background: color }}
                  />
                )}
                <Icon aria-hidden className="relative h-[18px] w-[18px] sm:h-5 sm:w-5" strokeWidth={2.4} />
              </span>
              <span
                className={cn(
                  'whitespace-nowrap text-xs sm:text-sm font-bold tracking-tight transition-colors',
                  now ? 'text-white' : lit ? 'text-white/75' : 'text-white/45',
                )}
                style={now ? { textShadow: `0 0 12px ${color}` } : undefined}
              >
                <span className="sr-only">{n}. </span>{label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
