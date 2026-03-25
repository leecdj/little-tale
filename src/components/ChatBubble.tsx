import { cn } from "@/lib/utils";
import { Sparkles, MessageCircle, Star } from "lucide-react";

interface ChatBubbleProps {
  message: string;
  isAI?: boolean;
  className?: string;
  characterName?: string;
  showPraise?: boolean;
}

export const ChatBubble = ({ 
  message, 
  isAI = false, 
  className,
  characterName,
  showPraise = false
}: ChatBubbleProps) => {
  const displayName = isAI ? "Little Tale" : characterName;
  
  return (
    <div
      className={cn(
        "flex gap-3 animate-fade-in",
        isAI ? "justify-start" : "justify-end",
        className
      )}
    >
      {/* AI 아바타 */}
      {isAI && (
        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-gradient-to-br from-primary/20 to-lilac/20 flex items-center justify-center shadow-md">
          <MessageCircle className="w-5 h-5 text-primary" />
        </div>
      )}
      
      <div className="flex flex-col gap-1.5 max-w-[80%] sm:max-w-[75%]">
        {displayName && (
          <span className={cn(
            "text-xs font-bold px-2",
            isAI ? "text-primary" : "text-peach text-right"
          )}>
            {isAI ? "🌟 " : ""}{displayName}
          </span>
        )}
        
        <div
          className={cn(
            "px-5 py-4 rounded-3xl shadow-lg transition-all duration-300",
            isAI
              ? "bg-gradient-to-br from-card to-muted/60 text-card-foreground rounded-tl-lg border-2 border-primary/20"
              : "bg-gradient-to-br from-peach via-primary to-lilac text-white rounded-tr-lg shadow-xl"
          )}
        >
          <p className="text-base leading-relaxed font-medium break-keep">{message}</p>
        </div>

        {showPraise && !isAI && (
          <div className="flex items-center gap-2 px-2 animate-scale-in justify-end">
            <Star className="w-4 h-4 text-amber-400 fill-amber-400 animate-pulse" />
            <span className="text-sm font-bold text-primary">멋진 답변이야! 🎉</span>
          </div>
        )}
      </div>

      {/* 사용자 아바타 */}
      {!isAI && (
        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-gradient-to-br from-peach/30 to-lilac/30 flex items-center justify-center shadow-md">
          <span className="text-lg">✨</span>
        </div>
      )}
    </div>
  );
};
