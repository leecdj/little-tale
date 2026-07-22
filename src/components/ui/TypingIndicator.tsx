import { AvatarPortrait } from "@/components/ui/AvatarPortrait";
import { cn } from "@/lib/utils";

interface TypingIndicatorProps {
  className?: string;
  /** 캐릭터 초상 생성 완료 시 — 있으면 초록 마스코트 대신 이 초상(원형+줌)을 보여줌 */
  avatarUrl?: string;
}

/** AI 응답 대기 — 캐릭터 초상 있으면 그걸(ChatBubble과 동일 크롬), 없으면 Mascot bob + 말풍선 점 3개 */
export const TypingIndicator = ({ className, avatarUrl }: TypingIndicatorProps) => (
  <div className={cn("flex items-center justify-start py-4 gap-2.5", className)}>
    <AvatarPortrait imageUrl={avatarUrl} fallbackTone="companion" />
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
