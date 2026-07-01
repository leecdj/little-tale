import { cn } from "@/lib/utils";
import { starStates } from "@/lib/progressStars";

interface ProgressStarsProps {
  total: number;
  current: number;
  className?: string;
}

const STAR_CLIP =
  "polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)";

export const ProgressStars = ({ total, current, className }: ProgressStarsProps) => {
  const states = starStates(total, current);
  return (
    <div
      className={cn("flex items-center gap-1.5", className)}
      role="progressbar"
      aria-valuenow={current}
      aria-valuemin={1}
      aria-valuemax={total}
    >
      {states.map((state, i) => (
        <span
          key={i}
          className={cn(
            "inline-block h-4 w-4 transition-colors",
            state === "done" && "bg-primary",
            state === "current" &&
              "bg-primary [filter:drop-shadow(0_0_5px_hsl(12_80%_60%/0.8))] animate-twinkle",
            state === "upcoming" && "bg-primary/25",
          )}
          style={{ clipPath: STAR_CLIP, WebkitClipPath: STAR_CLIP }}
          aria-hidden
        />
      ))}
    </div>
  );
};
