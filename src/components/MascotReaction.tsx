/**
 * [게임화 1단계] 마스코트 리액션 오버레이 — 스펙 §3.3
 * 입력 영역 위 중앙에 0.8~1.2초 표시 (표시/해제는 StoryStudio가 durationMs 타이머로).
 * 마스코트 = 키프레임 트랙 재생, 파티클 = 글리프 SVG가 솟구치며 페이드 (전부 m.* — reducedMotion 자동 존중).
 *
 * [S5b] 짝수 질문(장면 완성) 답변 시 sceneIndex를 받으면:
 *  ① 강도 경사 — 진행할수록 마스코트가 커지고 파티클이 늘어남(sceneReactionIntensity).
 *  ② 조각 fly-to — 조각 하나가 캐릭터 그림 **중앙(뒤)에서** 작게 튀어나와 곡선을 그리며
 *     헤더의 조각 트래커 자리로 날아가 **박힌다**(도착 순간 헤더 슬롯이 스프링·소리로 받는다).
 *     빵빠레와 한 박자 — "내가 조각을 모았다"가 시야 안에서 보인다. (원본 목업 flyto-demo 기준)
 */
import { useLayoutEffect, useRef, useState } from "react";
import { m } from "motion/react";
import { type Reaction, sceneReactionIntensity } from "@/lib/mascotReaction";
import { fragmentTargetIndex } from "@/lib/storyFragments";
import { GameGlyph } from "@/components/GameGlyph";

/** 조각 fly-to 재생 길이(ms). StoryStudio 언마운트 타이머가 이 값 이상을 확보해야 조각이 도착 전 사라지지 않음.
 *  [성장 책] 타겟이 헤더(먼 거리)에서 무대 위 책(가까운 거리)으로 바뀌어 1700→1000으로 단축 — 짧고 또렷. */
export const FLY_DURATION_MS = 1000;

interface MascotReactionProps {
  reaction: Reaction;
  /** 동반자 마스코트 초상 — 없으면 파티클만 */
  imageUrl?: string;
  /** 장면 완성(짝수 질문)이면 1~4. 없으면(홀수 질문) 강도 경사·조각 fly-to 없음. */
  sceneIndex?: number | null;
  /** 조각이 헤더 트래커에 박히는 순간(fly 종료) 호출 — 수집음 재생용. 장면 완성일 때만 발화. */
  onFlyComplete?: () => void;
}

export const MascotReaction = ({ reaction, imageUrl, sceneIndex, onFlyComplete }: MascotReactionProps) => {
  const sec = reaction.durationMs / 1000;
  const isSceneComplete = sceneIndex != null;
  const { scale: intensity, extraParticles } = isSceneComplete
    ? sceneReactionIntensity(sceneIndex)
    : { scale: 1, extraParticles: 0 };
  // 기본 파티클 + 강도 경사 추가분(뒤쪽으로 이어붙임 — 진행할수록 더 화려)
  const particles = [
    ...reaction.particles,
    ...Array.from({ length: extraParticles }, (_, k) => reaction.particles[k % reaction.particles.length]),
  ];

  // fly-to 목적지 = 방금 완성한 장면의 헤더 조각 슬롯. 마운트 시 실제 화면 좌표를 측정해
  // 캐릭터 중앙(anchor)에서 그 슬롯까지의 델타(dx,dy)를 구한다 — 헤더가 화면 정중앙이 아니어도
  // (뒤로가기·우측버튼 비대칭) 각 조각(1~5)이 제 자리에 박힌다. 측정 전엔 렌더 보류(플래시 방지).
  const anchorRef = useRef<HTMLDivElement>(null);
  const [flyTarget, setFlyTarget] = useState<{ dx: number; dy: number } | null>(null);

  useLayoutEffect(() => {
    if (!isSceneComplete) return;
    // 폴백: 헤더 상단까지 곧장 위로(뷰포트 − 230, 최소 300). 슬롯을 못 찾을 때만.
    const fallback = { dx: 14, dy: -Math.max(300, window.innerHeight - 230) };
    const anchor = anchorRef.current;
    if (!anchor) {
      setFlyTarget(fallback);
      return;
    }
    const a = anchor.getBoundingClientRect();
    const startX = a.left + a.width / 2;
    const startY = a.top + a.height / 2;
    const idx = fragmentTargetIndex(sceneIndex);
    // 모바일·데스크탑 트래커가 둘 다 DOM에 있으므로(한쪽은 display:none) 보이는 것(width>0)만 선택.
    const slot = Array.from(document.querySelectorAll<HTMLElement>(`[data-story-fragment="${idx}"]`)).find(
      (el) => el.getBoundingClientRect().width > 0,
    );
    if (!slot) {
      setFlyTarget(fallback);
      return;
    }
    const r = slot.getBoundingClientRect();
    setFlyTarget({ dx: r.left + r.width / 2 - startX, dy: r.top + r.height / 2 - startY });
  }, [isSceneComplete, sceneIndex]);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-36 z-40 flex justify-center" aria-hidden>
      <div className="relative" ref={anchorRef}>
        {imageUrl && (
          <m.img
            src={imageUrl}
            alt=""
            animate={reaction.anim}
            transition={{ duration: sec, ease: "easeInOut" }}
            style={{ scale: intensity }}
            /* relative z-10 — 조각이 이 그림 '뒤에서' 나오도록(조각은 z-auto).
               object-contain + bg-card = 3:4 커스텀 캐릭터도 전신 다 보이게(원 안 빈틈은 카드색으로 채움).
               크기 80→104px(×1.3). 1:1 빌트인은 fit 변화 없음 — 3:4에서만 잘림 해소. */
            className="relative z-10 h-[104px] w-[104px] rounded-full border-2 border-card bg-card object-contain shadow-lg"
          />
        )}
        {particles.map((p, i) => (
          <m.span
            key={i}
            initial={{ opacity: 0, y: 0, scale: 0.4, rotate: 0 }}
            animate={{
              opacity: [0, 1, 1, 0],
              y: -44 - i * 14,
              scale: [0.4, 1.2, 1, 0.9],
              rotate: i % 2 === 0 ? 24 : -24,
            }}
            transition={{ duration: sec, delay: i * 0.09, ease: "easeOut" }}
            className="absolute"
            style={{ top: "-6px", left: `${i * 30 - 24}px` }}
          >
            <GameGlyph name={p} className="h-6 w-6" />
          </m.span>
        ))}

        {/* [S5b] 조각 fly-to — 작은 조각이 캐릭터 그림 중앙(뒤)에서 팡 튀어나와 곡선을 그리며
                측정한 헤더 슬롯(dx,dy)으로 날아가 박힌다. 도착(onAnimationComplete) 순간 onFlyComplete로 수집음.
                중앙 앵커는 margin으로(변환은 motion x/y가 점유). 목적지 측정 후에만 렌더(플래시 방지). */}
        {isSceneComplete && flyTarget && (
          <m.span
            initial={{ opacity: 0, x: 0, y: 0, scale: 0.3 }}
            animate={{
              opacity: [0, 1, 1, 1, 0],
              // 캐릭터 중앙에서 작게 팡 → 측정한 슬롯 좌표로 곡선 상승해 박힘
              y: [0, -18, flyTarget.dy * 0.5, flyTarget.dy * 0.9, flyTarget.dy],
              x: [0, flyTarget.dx * 0.12, flyTarget.dx * 0.5, flyTarget.dx * 0.82, flyTarget.dx],
              scale: [0.3, 1.4, 1.05, 0.9, 0.72],
            }}
            transition={{ duration: FLY_DURATION_MS / 1000, ease: [0.4, 0, 0.2, 1], times: [0, 0.16, 0.55, 0.85, 1] }}
            onAnimationComplete={() => onFlyComplete?.()}
            style={{ top: "50%", left: "50%", marginTop: "-10px", marginLeft: "-8px" }}
            className="absolute h-5 w-4 [filter:drop-shadow(0_0_6px_hsl(12_80%_60%/0.75))]"
          >
            <GameGlyph name="piece" className="h-full w-full" />
          </m.span>
        )}
      </div>
    </div>
  );
};
