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
 * [2026-10-10 편집장 «높이 줄이고 이모지(아이콘) 없이 그냥 텍스트로»] 동그라미·아이콘을 걷고 **글자 한 줄 띠**로.
 *   지금 걸음 = 흰 글자 + 그 걸음 스펙트럼 색 빛, 지나온 걸음 = 그 색 글자, 앞 걸음 = 흐린 글자. 아랫단 스펙트럼 줄은 그대로 «얼마나 왔나»를 진다.
 * [2026-10-10 편집장 «글자가 너무 밝아 눈이 아프다»] 지금 걸음 = 흰 88% + 옅은 빛 하나, 지나온 = 스펙트럼 70%, 앞 = 흰 35%.
 * 📏 360px에서 세 칸(각 ~110px) 한 줄. 낱말을 늘리면 360부터 다시 잴 것.
 */
const SPECTRUM = ['262 85% 76%', '325 88% 76%', '43 98% 66%'] as const; // hsl 세 값 — 투명도를 붙여 쓰려고 `hsl()`을 벗겨 둔다

/** 걸음마다 한 톤 밝아지는 띠 바탕 (밤 → 새벽). */
const BAND_BG: Record<1 | 2, string> = {
  1: 'linear-gradient(120deg, hsl(248 55% 22%) 0%, hsl(262 52% 32%) 60%, hsl(276 46% 36%) 100%)',
  2: 'linear-gradient(120deg, hsl(256 52% 28%) 0%, hsl(292 48% 38%) 55%, hsl(334 58% 46%) 100%)',
};

export function StartSteps({ current, lang = 'ko' }: { current: 1 | 2; lang?: StartLang }) {
  const copy = START_COPY[lang];
  return (
    <div className="relative overflow-hidden px-2 py-3 sm:py-3.5" style={{ background: BAND_BG[current] }}>
      {/* 별 — 정적인 점 몇 개(움직임 없음) */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-80 [background-image:radial-gradient(1.5px_1.5px_at_8%_30%,#fff,transparent),radial-gradient(1px_1px_at_26%_78%,#fff,transparent),radial-gradient(1px_1px_at_44%_18%,#fff,transparent),radial-gradient(1.5px_1.5px_at_63%_70%,#fff,transparent),radial-gradient(1px_1px_at_79%_24%,#fff,transparent),radial-gradient(1.5px_1.5px_at_94%_62%,#fff,transparent)]"
      />
      {/* 띠 아랫단 스펙트럼 — 보라 → 분홍 → 금. 지금 걸음까지는 밝게, 앞은 흐리게(덮개). */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1"
        style={{ background: `linear-gradient(90deg, ${SPECTRUM.map((c) => `hsl(${c})`).join(', ')})` }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-0 right-0 h-1 bg-black/55 transition-[width] duration-700"
        style={{ width: `${100 - current * 33.333}%` }}
      />

      <ol className="relative grid grid-cols-3" aria-label={copy.stepsAria(current)}>
        {copy.steps.map((label, i) => {
          const n = i + 1;
          const lit = n <= current;
          const now = n === current;
          return (
            <li
              key={label}
              aria-current={now ? 'step' : undefined}
              className={cn(
                'whitespace-nowrap text-center text-[13px] sm:text-sm tracking-tight transition-colors',
                now ? 'font-bold' : 'font-semibold',
                !lit && 'text-white/35',
              )}
              style={now ? { color: 'hsl(0 0% 100% / .88)', textShadow: `0 0 8px hsl(${SPECTRUM[i]} / .45)` } : lit ? { color: `hsl(${SPECTRUM[i]} / .7)` } : undefined}
            >
              <span className="sr-only">{n}. </span>{label}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
