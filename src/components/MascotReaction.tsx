/**
 * [게임화 1단계] 마스코트 리액션 오버레이 — 스펙 §3.3
 * 입력 영역 위 중앙에 0.8~1.2초 표시 (표시/해제는 StoryStudio가 durationMs 타이머로).
 * 마스코트 = 키프레임 트랙 재생, 파티클 = 글리프 SVG가 솟구치며 페이드 (전부 m.* — reducedMotion 자동 존중).
 *
 * 홀수 질문(장면 미완성) 선택 직후의 소소한 리액션 전용. 장면 완성(짝수)의 조각 보상은
 * MomentReward(중앙 조각 팡→트래커)가 담당한다 — 여기엔 조각 fly-to가 없다(보상 순간 B, 2026-07-24).
 */
import { m } from "motion/react";
import { type Reaction } from "@/lib/mascotReaction";
import { GameGlyph } from "@/components/GameGlyph";

interface MascotReactionProps {
  reaction: Reaction;
  /** 동반자 마스코트 초상 — 없으면 파티클만 */
  imageUrl?: string;
}

export const MascotReaction = ({ reaction, imageUrl }: MascotReactionProps) => {
  const sec = reaction.durationMs / 1000;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-36 z-40 flex justify-center" aria-hidden>
      <div className="relative">
        {imageUrl && (
          <m.img
            src={imageUrl}
            alt=""
            animate={reaction.anim}
            transition={{ duration: sec, ease: "easeInOut" }}
            /* object-contain + bg-card = 3:4 커스텀 캐릭터도 전신 다 보이게(원 안 빈틈은 카드색으로 채움).
               크기 104px. 1:1 빌트인은 fit 변화 없음 — 3:4에서만 잘림 해소. */
            className="h-[104px] w-[104px] rounded-full border-2 border-card bg-card object-contain shadow-lg"
          />
        )}
        {reaction.particles.map((p, i) => (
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
      </div>
    </div>
  );
};
