import { cn } from "@/lib/utils";

/** companion=민트(AI·이야기친구) | warm=코랄(캐릭터 생성·아이 말풍선 폴백) */
export type MascotTone = "companion" | "warm";

interface MascotProps {
  size?: number;
  animate?: boolean;
  tone?: MascotTone;
  className?: string;
}

const TONE_STYLES: Record<MascotTone, { shell: string; cheek: string }> = {
  companion: {
    shell: "bg-gradient-to-br from-mint/60 to-secondary/50 border border-mint/25",
    cheek: "hsl(var(--mint-foreground))",
  },
  warm: {
    shell: "bg-gradient-to-br from-primary/35 to-peach/35",
    cheek: "hsl(var(--primary))",
  },
};

/** "이야기 친구" / 아이 아바타 폴백 마스코트 */
export const Mascot = ({ size = 40, animate = true, tone = "warm", className }: MascotProps) => {
  const styles = TONE_STYLES[tone];
  return (
    <div
      className={cn(
        "flex-shrink-0 rounded-full flex items-center justify-center",
        styles.shell,
        animate && "animate-bob",
        className,
      )}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg viewBox="0 0 40 40" width={size * 0.7} height={size * 0.7} fill="none">
        <circle cx="14" cy="18" r="2.4" fill="hsl(var(--foreground))" />
        <circle cx="26" cy="18" r="2.4" fill="hsl(var(--foreground))" />
        <circle cx="11" cy="24" r="2.6" fill={styles.cheek} opacity="0.5" />
        <circle cx="29" cy="24" r="2.6" fill={styles.cheek} opacity="0.5" />
        <path
          d="M15 25 Q20 29 25 25"
          stroke="hsl(var(--foreground))"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};
