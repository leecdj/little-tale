/**
 * Story Card Component
 * Displays story with cover, progress, and status badge
 * Use this as WeWeb custom component for story listings
 */

import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { BookOpen, Clock } from "lucide-react";
import { StoryBadge } from "./story/StoryBadge";

interface StoryCardProps {
  title: string;
  coverUrl?: string;
  progress: number;
  totalChapters: number;
  lastUpdated?: string;
  onClick?: () => void;
  onResume?: () => void;
  className?: string;
  status?: 'in_progress' | 'completed' | 'locked';
}

export const StoryCard = ({
  title,
  coverUrl,
  progress,
  totalChapters,
  lastUpdated,
  onClick,
  onResume,
  className,
  status = 'in_progress',
}: StoryCardProps) => {
  const isComplete = status === 'completed' || progress >= totalChapters;
  return (
    <div
      className={cn(
        "group relative bg-gradient-to-br from-card via-card to-card/90 rounded-[18px] overflow-hidden shadow-[var(--shadow-playful)] hover:shadow-[0_8px_28px_-4px_rgba(200,160,255,0.3),0_6px_20px_-3px_rgba(255,159,127,0.25)] transition-all duration-500 hover:scale-[1.05] hover:-translate-y-2 cursor-pointer border border-border/40 backdrop-blur-sm",
        className
      )}
      onClick={onClick}
    >
      <div className="aspect-[3/4] relative overflow-hidden">
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-lilac/15 via-sky/15 to-mint/15 flex items-center justify-center stars-pattern">
            <BookOpen className="w-10 h-10 text-muted-foreground/40 group-hover:opacity-60 group-hover:scale-105 transition-all duration-500" />
          </div>
        )}
        
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
        
        {/* Status Badge */}
        <div className="absolute top-2 right-2">
          <StoryBadge status={status} />
        </div>
        
        <div className="absolute bottom-0 left-0 right-0 p-3 text-white">
          <h3 className="text-sm font-bold mb-1.5 line-clamp-2 drop-shadow-lg">{title}</h3>
          
          <div className="flex items-center gap-1.5 text-xs mb-2 font-medium">
            <BookOpen className="w-3 h-3" />
            <span>{progress} / {totalChapters} 챕터</span>
          </div>
          
          {lastUpdated && (
            <div className="flex items-center gap-1.5 text-[10px] text-white/90 font-medium">
              <Clock className="w-2.5 h-2.5" />
              <span>{lastUpdated}</span>
            </div>
          )}
          
          <div className="w-full bg-white/20 backdrop-blur-sm rounded-full h-1.5 mt-2 overflow-hidden shadow-inner">
            <div
              className="h-full bg-gradient-to-r from-peach via-lilac to-mint transition-all duration-500 shadow-sm"
              style={{ width: `${(progress / totalChapters) * 100}%` }}
            />
          </div>
        </div>
      </div>
      
      <div className="p-3 flex justify-center items-center gap-2 bg-gradient-to-r from-muted/10 to-muted/20 backdrop-blur-sm border-t border-border/30">
        {!isComplete && onResume && (
          <Button
            variant="mint"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onResume();
            }}
            className="group-hover:scale-[1.02] transition-all rounded-[12px] shadow-md font-bold !text-xs !h-7 !px-4 !py-0 w-full"
          >
            이어쓰기 ✏️
          </Button>
        )}
        {isComplete && (
          <Button
            variant="mint"
            size="sm"
            className="group-hover:scale-[1.02] transition-all rounded-[12px] shadow-md font-bold !text-xs !h-7 !px-4 !py-0 w-full !bg-peach !text-white hover:!bg-peach/90"
          >
            읽기 📖
          </Button>
        )}
      </div>
    </div>
  );
};
