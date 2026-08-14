import { cn } from "@/lib/utils";

interface WaveDividerProps {
  /** 물결 채움 = 인접 섹션 배경 토큰의 fill. 예: "fill-secondary/15" */
  fillClass?: string;
  /**
   * 불투명 채움(CSS 색 문자열). **물결 뒤에 페이지 배경이 아닌 다른 색이 깔릴 때만** 쓴다.
   *
   * `fill-mint/20` 같은 반투명 채움은 "그 자리의 바탕색"과 섞인다. 물결 뒤가 페이지 배경
   * (크림)이면 인접 섹션(`bg-mint/20`, 역시 크림 위)과 결과가 같아 문제가 없지만, 이 블록에
   * 배경을 깔면(`className="bg-sky/20"`) 민트가 **하늘색과** 섞여 민트 섹션과 다른 색이 된다
   * (실측 2026-08-14: 물결 rgb(215,233,229) vs 섹션 rgb(229,240,231) — 눈에 띄는 띠).
   * 그래서 그런 자리에서는 합성 결과를 `color-mix`로 직접 계산해 **불투명하게** 칠한다.
   * 토큰만 쓴다 — hex 금지(DESIGN.md §0).
   */
  fillStyle?: string;
  /** true면 상하 반전 (섹션 아래쪽 경계용 = 초록이 위, 아래로 물결) */
  flip?: boolean;
  className?: string;
}

/**
 * 섹션 사이 물결 구분자. SVG path가 하단을 채움(기본).
 * - 초록 섹션 "위" 경계: flip 없이 → 초록이 아래(섹션과 연결), 위는 투명(흰 섹션)
 * - 초록 섹션 "아래" 경계: flip → 초록이 위(섹션과 연결), 아래로 물결
 * 높이는 모바일 낮게. leading-[0]로 인라인 svg 여백 제거.
 */
export const WaveDivider = ({ fillClass, fillStyle, flip, className }: WaveDividerProps) => (
  <div
    className={cn("w-full overflow-hidden leading-[0]", flip && "rotate-180", className)}
    aria-hidden
  >
    <svg viewBox="0 0 1440 60" preserveAspectRatio="none" className="block w-full h-[28px] sm:h-[44px]">
      <path
        className={fillClass}
        style={fillStyle ? { fill: fillStyle } : undefined}
        d="M0,30 C240,60 480,4 720,24 C960,44 1200,6 1440,30 L1440,60 L0,60 Z"
      />
    </svg>
  </div>
);
