/**
 * [게임화 1단계] 마스코트 리액션 오버레이 — 스펙 §3.3
 * 입력 영역 위 중앙에 0.8~1.2초 표시 (표시/해제는 StoryStudio가 durationMs 타이머로).
 * 마스코트 = 키프레임 트랙 재생, 파티클 = 글리프 SVG가 솟구치며 페이드 (전부 m.* — reducedMotion 자동 존중).
 *
 * [S5b] 짝수 질문(장면 완성) 답변 시 sceneIndex를 받으면:
 *  ① 강도 경사 — 진행할수록 마스코트가 커지고 파티클이 늘어남(sceneReactionIntensity).
 *  ② 조각 fly-to — 축하 그 순간 이야기 조각 하나가 캐릭터에서 튀어나와 헤더(위)로 쏘아 올라감.
 *     별도 단계가 아니라 빵빠레와 한 박자 — "내가 조각을 모았다"가 시야 안에서 보인다.
 */
import { m } from "motion/react";
import { type Reaction, sceneReactionIntensity } from "@/lib/mascotReaction";
import { GameGlyph } from "@/components/GameGlyph";

interface MascotReactionProps {
  reaction: Reaction;
  /** 동반자 마스코트 초상 — 없으면 파티클만 */
  imageUrl?: string;
  /** 장면 완성(짝수 질문)이면 1~4. 없으면(홀수 질문) 강도 경사·조각 fly-to 없음. */
  sceneIndex?: number | null;
}

export const MascotReaction = ({ reaction, imageUrl, sceneIndex }: MascotReactionProps) => {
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
  // fly-to 상승 거리 — 입력영역(bottom-36)에서 헤더(상단)까지 뷰포트의 ~2/3 (SSR 폴백 640).
  const flyRise = (typeof window !== "undefined" ? window.innerHeight : 640) * 0.66;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-36 z-40 flex justify-center" aria-hidden>
      <div className="relative">
        {imageUrl && (
          <m.img
            src={imageUrl}
            alt=""
            animate={reaction.anim}
            transition={{ duration: sec, ease: "easeInOut" }}
            style={{ scale: intensity }}
            className="h-20 w-20 rounded-full border-2 border-card object-cover shadow-lg"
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

        {/* [S5b] 조각 fly-to — 캐릭터에서 조각이 크게 팡 튀어나와 헤더(위)로 천천히 쏘아 올라감.
                크고(48×40)·느리고(1.7s)·강한 글로우 = 빵빠레 중에도 확실히 눈에 띄게. 헤더 조각이 이어서 채워짐. */}
        {isSceneComplete && (
          <m.span
            initial={{ opacity: 0, x: 0, y: 0, scale: 0.3 }}
            animate={{
              opacity: [0, 1, 1, 1, 0],
              // 캐릭터 앞에서 크게 팡 → 위(헤더)로 곡선 상승
              y: [0, -30, -flyRise * 0.5, -flyRise * 0.9, -flyRise],
              x: [0, 6, 12, 18, 22],
              scale: [0.3, 1.9, 1.4, 1.1, 0.85],
            }}
            transition={{ duration: 1.7, ease: [0.34, 0.02, 0.2, 1], times: [0, 0.14, 0.5, 0.82, 1] }}
            className="absolute left-1/2 top-1 h-12 w-10 -translate-x-1/2 [filter:drop-shadow(0_0_12px_hsl(12_85%_58%/0.95))]"
          >
            <GameGlyph name="piece" className="h-full w-full" />
          </m.span>
        )}
      </div>
    </div>
  );
};
