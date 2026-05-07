import { cn } from "@/lib/utils";
import { MessageCircle } from "lucide-react";

interface ChatBubbleProps {
  message: string;
  isAI?: boolean;
  className?: string;
  characterName?: string;
  characterImageUrl?: string;
  showPraise?: boolean;
}

export const ChatBubble = ({
  message,
  isAI = false,
  className,
  characterName,
  characterImageUrl,
  showPraise = false,
}: ChatBubbleProps) => {
  const displayName = isAI ? "Little Tale" : characterName;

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
        <div className="flex-shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-primary/15 to-lilac/15 flex items-center justify-center">
          <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
        </div>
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
              ? "bg-card text-card-foreground rounded-xl rounded-tl-md border border-border/60"
              : "bg-primary text-primary-foreground rounded-xl rounded-tr-md"
          )}
        >
          <p className="text-[15px] sm:text-base leading-relaxed break-keep">
            {message}
          </p>
        </div>

        {showPraise && !isAI && (
          <div className="flex items-center gap-1.5 px-1 animate-scale-in justify-end">
            <span className="text-xs font-medium text-primary">멋진 답변이야! 🎉</span>
          </div>
        )}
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
