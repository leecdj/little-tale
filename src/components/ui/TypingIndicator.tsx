import { AvatarPortrait } from "@/components/ui/AvatarPortrait";
import { cn } from "@/lib/utils";

interface TypingIndicatorProps {
  className?: string;
  /** 캐릭터 초상 생성 완료 시 — 있으면 초록 마스코트 대신 이 초상(원형+줌)을 보여줌 */
  avatarUrl?: string;
}

/**
 * AI 응답 대기 — 캐릭터 초상 있으면 그걸(ChatBubble과 동일 크롬), 없으면 Mascot bob + 말풍선 점 3개
 *
 * ⚠️ 탭-공개 어포던스(revealable)는 **의도적으로 없다**. 이 아바타는 다음 AI 버블이 들어설
 * 자리에 같은 크롬으로 떴다 사라지므로, 링을 걸면 "첫 버블에서 켜졌다 꺼지는" 깜빡임이 된다
 * (2026-08-01 제거). 링은 턴이 끝난 마지막 버블 아바타 하나만 — StudioChatLog가 소유.
 */
export const TypingIndicator = ({ className, avatarUrl }: TypingIndicatorProps) => (
  <div className={cn("flex items-center justify-start py-4 gap-2.5", className)}>
    {/* [S10] breathe: 대기 인디케이터는 항상 "지금 살아있는" 활성 아바타 — 숨쉬기 대상 */}
    <AvatarPortrait imageUrl={avatarUrl} fallbackTone="warm" breathe />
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
