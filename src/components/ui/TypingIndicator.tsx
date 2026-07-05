import { Mascot } from "@/components/ui/Mascot";
import { cn } from "@/lib/utils";

interface TypingIndicatorProps {
  className?: string;
  mascotSize?: number;
}

/** AI 응답 대기 — Mascot bob + 말풍선 점 3개 */
export const TypingIndicator = ({ className, mascotSize = 36 }: TypingIndicatorProps) => (
  <div className={cn("flex items-center justify-start py-4 gap-2.5", className)}>
    <Mascot size={mascotSize} tone="companion" />
    <div className="bg-card rounded-xl rounded-tl-md border border-border/60 px-4 py-3 shadow-sm">
      <div className="flex gap-1.5" aria-label="입력 중">
        <div
          className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce"
          style={{ animationDelay: "0ms" }}
        />
        <div
          className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce"
          style={{ animationDelay: "150ms" }}
        />
        <div
          className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce"
          style={{ animationDelay: "300ms" }}
        />
      </div>
    </div>
  </div>
);
