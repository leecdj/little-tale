import { cn } from "@/lib/utils";
import { Mascot } from "@/components/ui/Mascot";

interface ChatBubbleProps {
  message: string;
  isAI?: boolean;
  className?: string;
  characterName?: string;
  characterImageUrl?: string;
  aiName?: string;       // 신규: companion 모드에서 AI 화자 이름 (예: 루비)
  aiImageUrl?: string;   // 신규: companion 모드에서 AI 화자 초상
}

export const ChatBubble = ({
  message,
  isAI = false,
  className,
  characterName,
  characterImageUrl,
  aiName,
  aiImageUrl,
}: ChatBubbleProps) => {
  const displayName = isAI ? (aiName ?? "이야기 친구") : characterName;

  return (
    <div
      className={cn(
        "flex gap-2.5 sm:gap-3 animate-fade-in",
        isAI ? "justify-start" : "justify-end",
        className
      )}
    >
      {/* AI avatar */}
      {isAI && (
        aiImageUrl ? (
          <div className="flex-shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-xl overflow-hidden border border-border/50 bg-white shadow-sm">
            <img
              src={aiImageUrl}
              alt={aiName || "이야기 친구"}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          </div>
        ) : (
          <Mascot size={40} />
        )
      )}

      <div className="flex flex-col gap-1 max-w-[85%] sm:max-w-[75%]">
        {displayName && (
          <span
            className={cn(
              "text-xs font-medium px-1",
              isAI ? "text-muted-foreground" : "text-muted-foreground text-right"
            )}
          >
            {displayName}
          </span>
        )}

        <div
          className={cn(
            "px-4 py-3 sm:px-5 sm:py-3.5 shadow-sm transition-all",
            isAI
              ? "bg-card text-card-foreground rounded-[18px_18px_18px_5px] border border-border/60"
              : "bg-primary text-primary-foreground rounded-[20px_20px_6px_20px] shadow-[0_4px_12px_hsl(12_80%_60%/.25)]"
          )}
        >
          <p className="text-[15px] sm:text-base leading-relaxed break-keep">
            {message}
          </p>
        </div>
      </div>

      {/* User avatar */}
      {!isAI && (
        characterImageUrl ? (
          <div className="flex-shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-xl overflow-hidden border border-border/50 bg-white shadow-sm">
            <img
              src={characterImageUrl}
              alt={characterName || "캐릭터"}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          </div>
        ) : (
          <div className="flex-shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-peach/20 to-lilac/20 flex items-center justify-center">
            <span className="text-base">✨</span>
          </div>
        )
      )}
    </div>
  );
};
