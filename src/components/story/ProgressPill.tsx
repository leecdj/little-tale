/**
 * Progress Pill Component
 * 어린이 친화적 진행률 표시
 * 시각적 피드백 강화
 */

import { cn } from '@/lib/utils';
import { Star, Sparkles } from 'lucide-react';

interface ProgressPillProps {
  current: number;
  total: number;
  variant?: 'default' | 'compact' | 'large' | 'visual';
  className?: string;
  showStars?: boolean;
}

export const ProgressPill = ({
  current,
  total,
  variant = 'default',
  className,
  showStars = false,
}: ProgressPillProps) => {
  const percentage = Math.round((current / total) * 100);
  const isComplete = current >= total;

  const variantClasses = {
    compact: 'text-xs px-3 py-1.5 gap-2',
    default: 'text-sm px-4 py-2.5 gap-2',
    large: 'text-base px-6 py-3 gap-3',
    visual: 'text-sm px-4 py-3 gap-3 flex-col',
  };

  // 시각적 진행 바 (visual variant)
  if (variant === 'visual') {
    return (
      <div
        className={cn(
          'inline-flex items-center bg-gradient-to-r from-primary/10 via-peach/10 to-lilac/10 rounded-2xl font-bold shadow-md border-2 border-primary/20 backdrop-blur-sm',
          variantClasses[variant],
          className
        )}
      >
        {/* 상단 텍스트 */}
        <div className="flex items-center gap-2 w-full">
          <span className="text-2xl">{isComplete ? '🎉' : '📖'}</span>
          <span className="text-foreground font-bold">
            {current} / {total} 챕터
          </span>
          {isComplete && <Sparkles className="w-4 h-4 text-primary animate-pulse ml-auto" />}
        </div>

        {/* 프로그레스 바 */}
        <div className="w-full h-3 bg-muted/50 rounded-full overflow-hidden">
          <div
            className={cn(
              'h-full rounded-full transition-all duration-500 ease-out',
              isComplete
                ? 'bg-gradient-to-r from-mint to-sky'
                : 'bg-gradient-to-r from-primary to-peach'
            )}
            style={{ width: `${percentage}%` }}
          />
        </div>

        {/* 별 표시 */}
        {showStars && (
          <div className="flex gap-1 w-full justify-center">
            {Array.from({ length: 5 }).map((_, i) => {
              const threshold = (i + 1) * 20;
              const isFilled = percentage >= threshold;
              return (
                <Star
                  key={i}
                  className={cn(
                    'w-4 h-4 transition-all duration-300',
                    isFilled
                      ? 'text-amber-400 fill-amber-400 scale-110'
                      : 'text-muted/50'
                  )}
                />
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'inline-flex items-center bg-gradient-to-r from-peach/20 via-lilac/20 to-mint/20 rounded-full font-bold text-foreground shadow-md border-2 border-border/30 backdrop-blur-sm',
        variantClasses[variant],
        className
      )}
    >
      {/* 이모지 */}
      <span className="text-lg">{isComplete ? '🎉' : current > total / 2 ? '🌟' : '📖'}</span>
      
      {/* 숫자 */}
      <span className="text-primary font-extrabold">{current}</span>
      <span className="text-muted-foreground font-medium">/</span>
      <span className="font-bold">{total}</span>
      
      {/* 퍼센트 */}
      <span className={cn(
        "ml-1 text-xs font-semibold px-2 py-0.5 rounded-full",
        isComplete
          ? "bg-mint/30 text-mint-foreground"
          : percentage > 50
            ? "bg-primary/20 text-primary"
            : "bg-muted/50 text-muted-foreground"
      )}>
        {percentage}%
      </span>

      {/* 완료 시 스파클 */}
      {isComplete && (
        <Sparkles className="w-4 h-4 text-primary animate-pulse" />
      )}
    </div>
  );
};
