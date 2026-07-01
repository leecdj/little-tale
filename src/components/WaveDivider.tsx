import { cn } from "@/lib/utils";

interface WaveDividerProps {
  /** 물결 채움 = 인접 섹션 배경 토큰의 fill. 예: "fill-secondary/15" */
  fillClass: string;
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
export const WaveDivider = ({ fillClass, flip, className }: WaveDividerProps) => (
  <div
    className={cn("w-full overflow-hidden leading-[0]", flip && "rotate-180", className)}
    aria-hidden
  >
    <svg viewBox="0 0 1440 60" preserveAspectRatio="none" className="block w-full h-[28px] sm:h-[44px]">
      <path
        className={fillClass}
        d="M0,30 C240,60 480,4 720,24 C960,44 1200,6 1440,30 L1440,60 L0,60 Z"
      />
    </svg>
  </div>
);
