import { cn } from "@/lib/utils";

interface MascotProps {
  size?: number;
  animate?: boolean;
  className?: string;
}

/** "이야기 친구" 마스코트 — 둥근 얼굴 + 볼터치 + 웃는 눈. */
export const Mascot = ({ size = 40, animate = true, className }: MascotProps) => {
  return (
    <div
      className={cn(
        "flex-shrink-0 rounded-full bg-gradient-to-br from-primary/25 to-lilac/25 flex items-center justify-center",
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
};
