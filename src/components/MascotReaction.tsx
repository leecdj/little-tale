/**
 * [게임화 1단계] 마스코트 리액션 오버레이 — 스펙 §3.3
 * 입력 영역 위 중앙에 0.8~1.2초 표시 (표시/해제는 StoryStudio가 durationMs 타이머로).
 * 마스코트 = 키프레임 트랙 재생, 파티클 = 글리프 SVG가 솟구치며 페이드 (전부 m.* — reducedMotion 자동 존중).
 *
 * 홀수 질문(장면 미완성) 선택 직후의 소소한 리액션 전용. 장면 완성(짝수)의 조각 보상은
 * MomentReward(중앙 조각 팡→트래커)가 담당한다 — 여기엔 조각 fly-to가 없다(보상 순간 B, 2026-07-24).
 */
import { useEffect, useRef, useState } from "react";
import { m } from "motion/react";
import { type Reaction } from "@/lib/mascotReaction";
import { GameGlyph } from "@/components/GameGlyph";
import { PORTRAIT_FIT_CLASS } from "@/lib/portraitAspect";

interface MascotReactionProps {
  reaction: Reaction;
  /** 동반자 마스코트 초상 — 없으면 파티클만 */
  imageUrl?: string;
}

export const MascotReaction = ({ reaction, imageUrl }: MascotReactionProps) => {
  const sec = reaction.durationMs / 1000;

  /**
   * 🔴 **초상은 «실제로 그려진 뒤에만» 보인다** — `AvatarPortrait`와 같은 계약이다.
   *
   * 종전엔 `imageUrl`이 있기만 하면 원을 그렸다. 그런데 초상은 백그라운드 생성이라 URL이
   * 먼저 붙고 파일은 나중에 올라온다 — 그 구간에는 `bg-card`만 남아 **하얀 동그라미**가
   * 튀었다(편집장 2026-08-31). 여기엔 폴백 마스코트를 깔지 않는다: 리액션은 0.9~1.1초짜리
   * 장식이라 «없으면 파티클만»이 옳고, 그 자리에 다른 얼굴을 넣으면 다음 박자의 진짜
   * 초상 공개와 부딪힌다.
   *
   * 캐시된 이미지는 마운트 시점에 이미 complete라 onLoad가 영영 안 뜰 수 있어 직접 확인한다.
   */
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  useEffect(() => {
    setLoaded(false);
    const el = imgRef.current;
    if (el?.complete && el.naturalWidth > 0) setLoaded(true);
  }, [imageUrl]);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-36 z-40 flex justify-center" aria-hidden>
      <div className="relative">
        {imageUrl && (
          <m.img
            ref={imgRef}
            src={imageUrl}
            alt=""
            onLoad={() => setLoaded(true)}
            onError={() => setLoaded(false)}
            animate={reaction.anim}
            transition={{ duration: sec, ease: "easeInOut" }}
            /* contain + bg-card = 어떤 비율의 초상이 와도 전신이 다 보인다(원 안 빈틈은 카드색).
               크기 104px. 비율 상수는 `portraitAspect.ts` — 여기선 칸이 정사각이라 fit만 공유한다.
               로드 전 `opacity-0`: 자리는 잡아 두되 빈 원은 안 보인다(레이아웃은 안 흔들린다). */
            className={`h-[104px] w-[104px] rounded-full border-2 border-card bg-card ${PORTRAIT_FIT_CLASS} shadow-lg transition-opacity duration-150 ${
              loaded ? "opacity-100" : "opacity-0"
            }`}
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
