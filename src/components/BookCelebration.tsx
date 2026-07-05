import { cn } from "@/lib/utils";

const CONFETTI_COLORS = ["bg-primary", "bg-peach", "bg-lilac", "bg-mint", "bg-sky"] as const;

/** 완성 순간 짧은 confetti — CSS only, pointer-events none */
export function BookCelebration({ active, className }: { active: boolean; className?: string }) {
  if (!active) return null;
  return (
    <div className={cn("pointer-events-none absolute inset-0 overflow-hidden z-30", className)} aria-hidden>
      {Array.from({ length: 28 }).map((_, i) => (
        <span
          key={i}
          className={cn(
            "absolute h-2 w-2 rounded-sm opacity-90 animate-confetti-fall",
            CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          )}
          style={{
            left: `${(i * 13 + 5) % 96}%`,
            top: "-4%",
            animationDelay: `${(i % 10) * 0.07}s`,
            animationDuration: `${2 + (i % 4) * 0.35}s`,
          }}
        />
      ))}
    </div>
  );
}
