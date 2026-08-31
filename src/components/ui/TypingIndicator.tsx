import { AvatarPortrait } from "@/components/ui/AvatarPortrait";
import { cn } from "@/lib/utils";

interface TypingIndicatorProps {
  className?: string;
  /** [ADR-0048] 화자(밀리) 얼굴. 이미 얼굴 컷이라 **줌 없이** 쓴다 — ChatBubble의 AI 분기와 같은 규칙. */
  avatarUrl?: string;
  /**
   * 무대 모드(장면 배경 있음) — 말풍선을 AI 버블과 **같은 유리**로. ChatBubble의 onStage와 같은 의미.
   * ⚠️ 넘겨주지 않으면 불투명 카드로 떨어져 장면 위에서 혼자 튄다(2026-08-01 CEO: "…만 배경이 다르다").
   */
  onStage?: boolean;
}

/**
 * AI 응답 대기 — 캐릭터 초상 있으면 그걸(ChatBubble과 동일 크롬), 없으면 Mascot bob + 말풍선 점 3개
 *
 * ⚠️ 탭-공개 어포던스(revealable)는 **의도적으로 없다**. 이 아바타는 다음 AI 버블이 들어설
 * 자리에 같은 크롬으로 떴다 사라지므로, 링을 걸면 "첫 버블에서 켜졌다 꺼지는" 깜빡임이 된다
 * (2026-08-01 제거). 링은 턴이 끝난 마지막 버블 아바타 하나만 — StudioChatLog가 소유.
 */
export const TypingIndicator = ({ className, avatarUrl, onStage = false }: TypingIndicatorProps) => (
  <div className={cn("flex items-center justify-start py-4 gap-2.5", className)}>
    {/* [S10] breathe: 대기 인디케이터는 항상 "지금 살아있는" 활성 아바타 — 숨쉬기 대상 */}
    <AvatarPortrait imageUrl={avatarUrl} zoom={false} breathe />
    {/* [2026-08-01] 말풍선 면을 ChatBubble(AI)와 **한 규칙으로** 맞춘다 — 재질·테두리·라운드 3개 전부.
        종전엔 무대에서 AI 버블만 유리(material-thick)고 이 "…"은 불투명 bg-card라, 같은 화자의
        같은 면이 "…"→첫 버블로 넘어가는 순간 배경이 바뀌었다. 라운드도 12/6이라 버블(18/5)과 달랐다.
        ⚠️ 값을 바꾸려면 ChatBubble.tsx의 AI 분기와 **함께** 바꿀 것 — 두 곳이 같아야 하는 게 요점이다.
        [편집장 2026-08-31] 밀리 말풍선이 크림이 되면서 이 "…"만 흰 유리로 남아 있었다 —
        같은 화자의 같은 면이 "…"→첫 버블에서 **색이 바뀌는** 그 결함이 다시 난 것이다.
        그래서 `material-thick-milli`로 함께 옮긴다. */}
    <div
      className={cn(
        "px-4 py-3 shadow-sm border rounded-[18px_18px_18px_5px]",
        onStage
          ? "material-thick-milli border-white/60 shadow-[inset_0_1px_0_hsl(var(--card)/.7)]"
          : "bg-card border-border/60",
      )}
    >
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
