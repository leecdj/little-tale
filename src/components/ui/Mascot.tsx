import { cn } from "@/lib/utils";

interface MascotProps {
  size?: number;
  animate?: boolean;
  className?: string;
}

/**
 * 자리표 마스코트 — **"여기 곧 네 캐릭터가 온다"**는 신호. 코랄 단색.
 *
 * ⚠️ BrandFace(빨간머리 아이)와 역할이 갈린다. 기준은 색이 아니라 **지속성**이다:
 *    이 마스코트는 곧 다른 그림으로 교체될 자리에만 쓴다(초상 로드 대기 · 주인공 미선택).
 *    영구 자리에 쓰면 브랜드가 자리표로 읽힌다 — 근거는 BrandFace.tsx 헤더 주석.
 *
 * ⚠️ 민트(`tone="companion"`) 폐기 — 2026-08-03. 구 규칙은 "민트=AI / 코랄=아이"로 **색이 화자**를
 *    나눴는데, 챗의 왼쪽 아바타가 실은 아이가 만든 캐릭터 초상이라(StudioChatLog.tsx `aiAvatarUrl`)
 *    그 이분법이 애초에 성립하지 않았다. 규칙을 "얼굴=사람 / 마스코트=자리"로 바꾸면서
 *    톤 분기 자체가 필요 없어졌다. 색을 다시 늘리기 전에 이 문단을 먼저 읽을 것.
 */
export const Mascot = ({ size = 40, animate = true, className }: MascotProps) => (
  <div
    className={cn(
      "flex-shrink-0 rounded-full flex items-center justify-center",
      "bg-gradient-to-br from-primary/35 to-peach/35",
      animate && "animate-bob",
      className,
    )}
    style={{ width: size, height: size }}
    aria-hidden
  >
    <svg viewBox="0 0 40 40" width={size * 0.7} height={size * 0.7} fill="none">
      <circle cx="14" cy="18" r="2.4" fill="hsl(var(--foreground))" />
      <circle cx="26" cy="18" r="2.4" fill="hsl(var(--foreground))" />
      <circle cx="11" cy="24" r="2.6" fill="hsl(var(--primary))" opacity="0.5" />
      <circle cx="29" cy="24" r="2.6" fill="hsl(var(--primary))" opacity="0.5" />
      <path
        d="M15 25 Q20 29 25 25"
        stroke="hsl(var(--foreground))"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  </div>
);
