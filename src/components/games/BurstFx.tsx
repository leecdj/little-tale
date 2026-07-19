/**
 * [게임필 공용] 터짐 연출 — 파티클 + 확산 링.
 *
 * 계획: docs/superpowers/plans/2026-07-20-game-feel-layer-plan.md (P3)
 * 루브릭 C: 성공한 순간 최소 3가지가 동시에 일어나야 한다.
 *
 * ## 왜 공용인가
 * 터뜨리기는 이 연출을 컴포넌트 안에 손으로 박아 뒀고, 피하기엔 아예 없다.
 * "성공했을 때 무언가 터진다"는 어느 게임이든 같은 요구라 여기로 뺀다.
 * (P6에서 터뜨리기도 이걸 쓰도록 이관한다)
 *
 * ## 하네스 계약
 * 각 터짐은 `data-fx`를 단다. `scripts/game_feel_capture.mjs`가 이 개수를 세어
 * "통과 직후 연출이 몇 개 터졌나"(S2)를 판정한다. 이 속성을 지우면 계측이 0으로 보인다.
 *
 * ## 렌더링
 * CSS 애니메이션만 쓴다(외부 라이브러리 무추가 — 계획서 가정 1).
 * 파티클 수·링 크기는 combo에 비례해 커진다 — 잘할수록 화면이 화려해진다.
 */
import { memo } from "react";

export type Burst = {
  /** 고유 id — key용. 호출부가 증가시킨다 */
  id: number;
  /** 터진 위치. 화면 좌하단 기준 %(left, bottom) */
  xPct: number;
  yPct: number;
  /** 이 순간의 콤보(0~). 클수록 파티클이 많고 링이 크다 */
  combo: number;
};

/** 파티클이 흩어지는 8방향 */
const ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

type BurstFxProps = {
  bursts: Burst[];
  /** reduced-motion이면 호출부가 빈 배열을 넘긴다 — 여기선 그리기만 한다 */
};

export const BurstFx = memo(({ bursts }: BurstFxProps) => {
  return (
    <>
      {bursts.map((b) => {
        // 콤보가 높을수록 화려하게 — 4개 기본 + 콤보당 1개(최대 8개)
        const particleCount = 4 + Math.min(4, b.combo);
        const ringSize = 40 + b.combo * 6;
        return (
          <div
            key={b.id}
            data-fx="burst"
            className="pointer-events-none absolute z-30"
            style={{ left: `${b.xPct}%`, bottom: `${b.yPct}%` }}
          >
            {/* 확산 링 — 한 번 커지며 사라진다 */}
            <span
              data-fx="ring"
              className="absolute animate-[ping_0.55s_ease-out_forwards] rounded-full border-4 border-[hsl(var(--paper))]"
              style={{
                width: `${ringSize}px`,
                height: `${ringSize}px`,
                transform: "translate(-50%, 50%)",
              }}
            />
            {/* 파티클 — 사방으로 튄다 */}
            {ANGLES.slice(0, particleCount).map((deg, i) => (
              <span
                key={i}
                data-fx="particle"
                className="absolute block h-2.5 w-2.5 rounded-full bg-[hsl(var(--peach))] animate-[ping_0.6s_ease-out_forwards]"
                style={{
                  transform: `translate(-50%, 50%) rotate(${deg}deg) translateY(${-22 - b.combo * 3}px)`,
                }}
              />
            ))}
          </div>
        );
      })}
    </>
  );
});

BurstFx.displayName = "BurstFx";
