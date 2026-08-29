import { useEffect, useRef, useState } from 'react';
import { GAME_DEMO_CLIPS, clipSrc, type ClipVariant } from '@/lib/gamePlayDemoCopy';
import { useInViewOnce } from '@/hooks/useInViewOnce';
import { cn } from '@/lib/utils';

/**
 * 랜딩 "게임 시연" — 아이가 게임에서 무엇을 하는지 **재생해서 보여준다.**
 *
 * 🔴 여기 나오는 영상은 **실제 제품 화면을 녹화한 것**이다(모션그래픽·연출 아님).
 *    캡처 = `scripts/capture_game.mjs`가 `/game-demo?slot=`을 폰 세로로 그대로 녹화한다.
 *    게임을 고치면 같은 명령으로 다시 뽑는다 — 영상은 **자동으로 안 바뀐다**(스펙 §7).
 *    문구·클립 목록은 `gamePlayDemoCopy.ts`가 단일 출처다. 여기서 문자열을 새로 쓰지 말 것 —
 *    금칙 4종(배경 선택·학습효과·후기형식·무조건 종료 약속)이 그 파일에서만 지켜진다.
 *
 * 🔴 **형식이 형제 시연 둘과 달라야 한다.**
 *    챗 시연(`ChoiceDemo`)은 **세로로 자라고**(버블 → 카드 → 결과가 아래로 쌓인다),
 *    부록 시연(`AppendixDemo`)은 **제자리에서 장을 넘긴다**(펼침 틀 고정, 종이 위 내용만 교체).
 *    여기는 **화면 하나가 통째로 갈린다** — 게임이 실제로 화면 전체를 덮는 경험이기 때문이다
 *    (`GameStage`가 `h-full w-full`). 그래서 지면은 폰 세로 비율 하나로 고정이다.
 *    ⚠️ 기기 흉내(베젤·노치)는 만들지 않는다. 이건 "화면"이지 "기기"가 아니다.
 *
 * ## 재생 규칙 — **한 편만, 끊기지 않고** (편집장 판정 2026-08-29)
 * 종전엔 세 편이 차례로 이어 재생되고 한 바퀴 뒤 멈췄다. 편집장이 둘 다 뒤집었다:
 * «한 번에 이어가는 게 아니라 **버튼이 눌린 것만** 시연» · «계속 움직여야 해, **무한재생하듯이**».
 *  - `loop` — 고른 한 편이 끝나면 되감아 다시 돈다. 랜딩을 스치듯 보는 사람에게 시연이
 *    "이미 끝난 정지 화면"으로 보이던 문제를 없앤다.
 *  - `onEnded` 자동 전환 **없음** — 편을 바꾸는 건 사람의 탭뿐이다. 그래서 썸네일이 장식이
 *    아니라 실제 조작이 되고, 보고 싶은 한 편에 머물 수 있다.
 *
 * ⚠️ **WCAG 2.2.2와의 거래를 알고 한다.** 5초 넘게 자동으로 움직이는 콘텐츠엔 멈출 수단이
 *    있어야 하는데, 무한 루프로 가면서 종전의 «한 바퀴 뒤 정지»가 사라졌다(`ChoiceDemo`의
 *    `MAX_CYCLES`가 푼 방식). 남은 완화는 둘이고, 그게 이 화면의 방어 전부다:
 *    (a) **뷰포트에 들어와야** 시작한다(`useInViewOnce`). `preload="none"`이라 그전엔 네트워크
 *        요청도 0건이다 — 랜딩 첫 화면(LCP)에 영상 무게가 얹히지 않는다.
 *    (b) `prefers-reduced-motion: reduce`면 **아예 재생하지 않고** 포스터로 정지한다 —
 *        움직임에 취약한 사용자에게 이 화면은 애초에 정지 그림이다.
 *    되살릴 일이 생기면 정지 버튼이 아니라 `loop`를 떼는 쪽이 이 리포의 선례에 가깝다.
 */
export const GamePlayDemo = () => {
  const { ref, inView } = useInViewOnce<HTMLDivElement>();
  const [index, setIndex] = useState(0);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);

  const reduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /**
   * 가로/세로 두 벌 중 이 화면의 것. **크롭이 아니라 따로 찍은 영상**이다 — 근거는
   * `gamePlayDemoCopy.ts`의 `ClipVariant` 주석(피하기는 주인공과 장애물이 프레임 양 끝이라
   * 가로를 잘라 세로를 만들 수 없다).
   *
   * ⚠️ 마운트 때 한 번만 정한다. 창 크기를 바꾸며 영상을 갈아 끼우면 재생이 끊기는데,
   *    랜딩에서 그 상황은 드물고 어느 쪽을 봐도 같은 장면이다. `md`(768) 경계는
   *    이 파일이 아니라 Tailwind 기본값과 같은 값이다.
   * ⚠️ `<source media>`를 쓰지 않는 이유: 그 속성은 `<picture>`에서만 확실히 동작하고
   *    `<video>`에서는 브라우저가 무시한다.
   */
  const [variant] = useState<ClipVariant>(() =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(min-width: 768px)').matches
      ? 'wide'
      : 'tall',
  );

  /**
   * **고른 한 편만** 돈다. 편이 바뀌면 지난 편은 `cleanup`에서 멈추고 0으로 되감긴다 —
   * 되감지 않으면 다시 골랐을 때 끝부분부터 재생돼 «다시 보여 달라»가 안 먹는다.
   */
  useEffect(() => {
    if (!inView || reduced) return;
    const v = videos.current[index];
    if (!v) return;
    void v.play().catch(() => {
      /* 자동재생 차단(저전력 모드 등) — 포스터가 남으므로 화면이 죽지는 않는다 */
    });
    return () => { v.pause(); v.currentTime = 0; };
  }, [inView, reduced, index]);

  /** 썸네일 탭 = 그 편으로. **편을 바꾸는 유일한 길**이다(자동 전환 없음) */
  const pick = (i: number) => setIndex(i);

  return (
    <div ref={ref} className="flex flex-col items-center gap-5">
      {/* 화면 카드 — 폰 세로 비율. 바닥은 무대와 같은 peach라 로딩 중에도 흰 구멍이 안 생긴다
          (`GameStage`가 아이리스 바깥을 같은 색으로 까는 것과 같은 이유). */}
      {/* 지면 비율 = 그 영상의 비율. 세로는 9:14.3(390×620 촬영), 가로는 16:10(1440×900).
          ⚠️ 세로를 실기기 비율(9:19.5)로 두면 폭 220px에서 높이가 476px가 되어 폰 랜딩에서
             한 화면을 거의 다 먹는다. 620으로 찍어 350px로 줄였다(편집장 지적 2026-08-29). */}
      <div
        className={cn(
          'relative overflow-hidden rounded-[22px] bg-peach shadow-xl',
          variant === 'wide'
            ? 'w-full max-w-[760px] aspect-[16/10]'
            : 'w-[220px] aspect-[390/620]',
        )}
      >
        {GAME_DEMO_CLIPS.map((c, i) => (
          <video
            key={c.slot}
            ref={(el) => { videos.current[i] = el; }}
            className={cn(
              'absolute inset-0 h-full w-full object-cover transition-opacity duration-300 motion-reduce:transition-none',
              i === index ? 'opacity-100' : 'opacity-0',
            )}
            poster={clipSrc(c.slot, variant, 'jpg')}
            preload="none"
            muted
            loop
            playsInline
            disablePictureInPicture
            aria-label={c.alt}
          >
            <source src={clipSrc(c.slot, variant, 'webm')} type="video/webm" />
            <source src={clipSrc(c.slot, variant, 'mp4')} type="video/mp4" />
          </video>
        ))}
      </div>

      {/* 게임 고르기 — **텍스트 알약이 아니라 그 게임의 실제 장면**이다(편집장 판정 2026-08-29
          "게임 선택 배지가 안 이쁘다"). 포스터가 이미 있으므로 문자로 설명할 이유가 없다.

          🔴 상태를 **테두리로 말하지 않는다.** 이 리포의 마감 언어는 «두꺼운 색 테두리 + 옅은
             채움 조합 금지»(AppendixDemo 헤더 — 편집장 "촌스러움" 판정)이고, 상태는 **채움
             강도**가 진다. 그래서 고른 것은 또렷하고 나머지는 물러난다. 무지개/코랄 정체성은
             라벨 위 **작은 점 하나**에만 남긴다(같은 문서의 "작은 점·배지에만").
          ⚠️ `ring`·`outline`으로 되돌리지 말 것 — 그게 정확히 반려된 모양이다. */}
      <div className="flex items-start justify-center gap-2.5 sm:gap-3">
        {GAME_DEMO_CLIPS.map((c, i) => (
          <button
            key={c.slot}
            type="button"
            aria-pressed={i === index}
            onClick={() => pick(i)}
            className={cn(
              'group flex w-[84px] sm:w-[104px] flex-col items-center gap-1.5 rounded-xl transition',
              'motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-4',
              'focus-visible:outline-primary',
              i === index ? 'opacity-100' : 'opacity-55 hover:opacity-85',
            )}
          >
            <img
              src={clipSrc(c.slot, variant, 'jpg')}
              alt=""
              aria-hidden
              loading="lazy"
              decoding="async"
              className={cn(
                'h-[52px] sm:h-[60px] w-full rounded-xl object-cover transition',
                'motion-reduce:transition-none',
                i === index ? 'shadow-md saturate-100' : 'shadow-sm saturate-[.65]',
              )}
            />
            <span className="flex items-center gap-1">
              {/* 무지개 정체성은 이 점 하나에만 — 고른 것에만 켜진다 */}
              <span
                aria-hidden
                className={cn(
                  'h-1.5 w-1.5 rounded-full transition motion-reduce:transition-none',
                  i === index ? 'bg-primary' : 'bg-transparent',
                )}
              />
              <span
                className={cn(
                  'text-[11px] sm:text-xs leading-tight break-keep',
                  i === index ? 'font-bold text-foreground' : 'font-semibold text-muted-foreground',
                )}
              >
                {c.label}
              </span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
