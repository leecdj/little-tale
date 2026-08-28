import { useEffect, useRef, useState } from 'react';
import { GAME_DEMO_CLIPS, clipSrc } from '@/lib/gamePlayDemoCopy';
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
 * ⚠️ 자동 재생인 이유는 `ChoiceDemo`와 같다 — 클릭을 요구하면 대부분 누르지 않아 시연이
 *    없는 것과 같아진다. 대신 셋으로 방어한다:
 *    (a) **뷰포트에 들어와야** 시작한다(`useInViewOnce`). `preload="none"`이라 그전엔 네트워크
 *        요청도 0건이다 — 랜딩 첫 화면(LCP)에 영상 무게가 얹히지 않는다.
 *    (b) 3편을 돌면 **스스로 멈춘다.** 무한 자동재생은 **WCAG 2.2.2** 위반인데(5초 넘게 자동
 *        갱신되는 콘텐츠엔 멈출 수단이 있어야 한다) 랜딩에 정지 버튼을 두는 건 과하다.
 *        `ChoiceDemo`가 `MAX_CYCLES`로 푼 것과 같은 해법이다.
 *    (c) `prefers-reduced-motion: reduce`면 아예 재생하지 않고 포스터로 정지한다.
 *    썸네일 탭은 언제나 열려 있고, 사람이 만지면 자동 순환을 그만둔다.
 */
export const GamePlayDemo = () => {
  const { ref, inView } = useInViewOnce<HTMLDivElement>();
  const [index, setIndex] = useState(0);
  /** 한 바퀴(3편)를 다 보여줬거나 사람이 만졌나 — 그 뒤로는 자동 전환을 하지 않는다 */
  const [stopped, setStopped] = useState(false);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);

  const reduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (!inView || reduced || stopped) return;
    const v = videos.current[index];
    if (!v) return;
    void v.play().catch(() => {
      /* 자동재생 차단(저전력 모드 등) — 포스터가 남으므로 화면이 죽지는 않는다 */
    });
    return () => v.pause();
  }, [inView, reduced, stopped, index]);

  /** 한 편이 끝나면 다음으로. 마지막이면 멈춘다 — 되감아 다시 돌리지 않는다 */
  const handleEnded = (i: number) => {
    if (i !== index) return;                       // 지난 편의 늦은 이벤트는 무시
    if (i + 1 >= GAME_DEMO_CLIPS.length) { setStopped(true); return; }
    setIndex(i + 1);
  };

  /** 썸네일 탭 = 그 편으로. 사람이 골랐으면 그 뒤 순환은 사람 몫이다 */
  const pick = (i: number) => { setStopped(true); setIndex(i); };

  return (
    <div ref={ref} className="flex flex-col items-center gap-5">
      {/* 화면 카드 — 폰 세로 비율. 바닥은 무대와 같은 peach라 로딩 중에도 흰 구멍이 안 생긴다
          (`GameStage`가 아이리스 바깥을 같은 색으로 까는 것과 같은 이유). */}
      <div className="relative w-[210px] sm:w-[240px] aspect-[9/19.5] overflow-hidden rounded-[22px] bg-peach shadow-xl">
        {GAME_DEMO_CLIPS.map((c, i) => (
          <video
            key={c.slot}
            ref={(el) => { videos.current[i] = el; }}
            className={cn(
              'absolute inset-0 h-full w-full object-cover transition-opacity duration-300 motion-reduce:transition-none',
              i === index ? 'opacity-100' : 'opacity-0',
            )}
            poster={clipSrc(c.slot, 'jpg')}
            preload="none"
            muted
            playsInline
            disablePictureInPicture
            aria-label={c.alt}
            onEnded={() => handleEnded(i)}
          >
            <source src={clipSrc(c.slot, 'webm')} type="video/webm" />
            <source src={clipSrc(c.slot, 'mp4')} type="video/mp4" />
          </video>
        ))}
      </div>

      <div className="flex gap-2">
        {GAME_DEMO_CLIPS.map((c, i) => (
          <button
            key={c.slot}
            type="button"
            aria-pressed={i === index}
            onClick={() => pick(i)}
            className={cn(
              'rounded-xl bg-card px-3 py-2 text-xs font-semibold text-foreground shadow-sm transition motion-reduce:transition-none',
              i === index ? 'ring-2 ring-primary' : 'opacity-70 hover:opacity-100',
            )}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
};
