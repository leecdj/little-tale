/**
 * 연속 성공 배지(R3, 사용자 판정 2026-07-22 — "연속 성공이 떠야 더 잘하고 싶다").
 * 콤보 ≥ 2부터 상단에 뿅 — 쌓일수록 커진다. key={combo}로 매 증가마다 팝 애니메이션 재발화.
 * dodge·sparkle이 공유(lure는 하트 연쇄가 이미 담당). 게임 세계 위 오버레이라 조작을 안 가린다.
 */
import { memo } from "react";

export const ComboBadge = memo(({ combo }: { combo: number }) => {
  if (combo < 2) return null;
  const k = Math.min(combo, 8);
  return (
    <div data-fx="combo" className="pointer-events-none absolute inset-x-0 top-12 z-30 flex justify-center">
      <span
        key={combo}
        className="rounded-full px-4 py-1.5 font-extrabold text-[hsl(var(--primary-foreground))] shadow-lg"
        style={{
          background: "hsl(var(--primary))",
          fontSize: `${15 + k * 1.5}px`,
          animation: "comboPop 420ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        🔥 {combo}연속!
      </span>
      <style>{`@keyframes comboPop { 0% { scale: 0.4; opacity: 0; } 60% { scale: 1.12; opacity: 1; } 100% { scale: 1; } }`}</style>
    </div>
  );
});
ComboBadge.displayName = "ComboBadge";
