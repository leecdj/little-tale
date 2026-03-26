/**
 * Storyboard Thumbnail Component
 * Individual chapter thumbnail in the storyboard
 * Shows completion status with animations
 * Use this as WeWeb custom component for chapter display
 */

import { cn } from "@/lib/utils";
import { BookOpen, Lock, Star } from "lucide-react";

interface StoryboardThumbnailProps {
  chapterNumber: number;
  title?: string;
  imageUrl?: string;
  isCompleted?: boolean;
  isCurrent?: boolean;
  onClick?: () => void;
  showSparkle?: boolean;
}

export const StoryboardThumbnail = ({
  chapterNumber,
  title,
  imageUrl,
  isCompleted = false,
  isCurrent = false,
  onClick,
  showSparkle = false,
}: StoryboardThumbnailProps) => {
  return (
    <div
      onClick={onClick}
      className={cn(
        "relative aspect-[3/4] rounded-xl overflow-hidden cursor-pointer transition-all duration-300 border border-border/60",
        isCurrent && "ring-4 ring-peach/50 shadow-2xl animate-scale-in border-peach scale-105",
        isCompleted && !isCurrent && "shadow-lg hover:shadow-xl hover:scale-[1.03] border-mint/40",
        !isCompleted && !isCurrent && "opacity-50 shadow-sm border-border/60",
        onClick && "cursor-pointer"
      )}
    >
      {/* Sparkle effect for newly completed chapters */}
      {showSparkle && (
        <div className="absolute top-3 left-3 z-10 animate-bounce-gentle">
          <Star className="w-6 h-6 text-yellow-300 fill-yellow-300 drop-shadow-[0_0_8px_rgba(253,224,71,0.8)]" />
        </div>
      )}
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={`Chapter ${chapterNumber}`}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
      ) : (
        <div className={cn(
          "w-full h-full flex items-center justify-center",
          isCompleted ? "bg-gradient-to-br from-lilac via-sky to-mint" : "bg-muted"
        )}>
          {isCompleted ? (
            <BookOpen className="w-10 h-10 text-white drop-shadow-lg" />
          ) : (
            <Lock className="w-7 h-7 text-muted-foreground" />
          )}
        </div>
      )}
      
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 via-black/40 to-transparent p-3">
        {title && (
          <div className="text-white/95 text-[11px] line-clamp-2 font-medium drop-shadow">
            {title}
          </div>
        )}
      </div>
      
      <div className={cn(
        "absolute top-3 right-3 w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold shadow-lg border-2 border-white/30",
        isCurrent
          ? "bg-peach text-white animate-bounce-gentle"
          : isCompleted
          ? "bg-mint text-white"
          : "bg-muted text-muted-foreground"
      )}>
        {chapterNumber}
      </div>
    </div>
  );
};
