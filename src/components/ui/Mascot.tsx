import { cn } from "@/lib/utils";

interface MascotProps {
  size?: number;
  animate?: boolean;
  className?: string;
}

/** "이야기 친구" 마스코트 — mint(secondary)로 아이 primary 버블과 구분. */
export const Mascot = ({ size = 40, animate = true, className }: MascotProps) => {
  return (
    <div
      className={cn(
        "flex-shrink-0 rounded-full bg-gradient-to-br from-mint/60 to-secondary/50 border border-mint/25 flex items-center justify-center",
        animate && "animate-bob",
        className,
      )}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg viewBox="0 0 40 40" width={size * 0.7} height={size * 0.7} fill="none">
        <circle cx="14" cy="18" r="2.4" fill="hsl(var(--foreground))" />
        <circle cx="26" cy="18" r="2.4" fill="hsl(var(--foreground))" />
        <circle cx="11" cy="24" r="2.6" fill="hsl(var(--mint-foreground))" opacity="0.35" />
        <circle cx="29" cy="24" r="2.6" fill="hsl(var(--mint-foreground))" opacity="0.35" />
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
