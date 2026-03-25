/**
 * LoadingCharacter Component
 * 어린이 친화적 로딩 애니메이션
 * 지루하지 않은 대기 경험 제공
 */

import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { Sparkles, Star, Wand2, Book, Palette } from 'lucide-react';

interface LoadingCharacterProps {
  variant?: 'default' | 'drawing' | 'writing' | 'magic';
  message?: string;
  tips?: string[];
  showProgress?: boolean;
  progress?: number;
  className?: string;
}

export const LoadingCharacter = ({
  variant = 'default',
  message,
  tips = [],
  showProgress = false,
  progress = 0,
  className,
}: LoadingCharacterProps) => {
  const [currentTipIndex, setCurrentTipIndex] = useState(0);
  const [dots, setDots] = useState('');

  // 팁 로테이션
  useEffect(() => {
    if (tips.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentTipIndex((prev) => (prev + 1) % tips.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [tips.length]);

  // 로딩 점 애니메이션
  useEffect(() => {
    const interval = setInterval(() => {
      setDots((prev) => (prev.length >= 3 ? '' : prev + '.'));
    }, 500);
    return () => clearInterval(interval);
  }, []);

  const variants = {
    default: {
      icon: Wand2,
      emoji: '✨',
      defaultMessage: '마법을 만드는 중',
      color: 'from-primary to-peach',
    },
    drawing: {
      icon: Palette,
      emoji: '🎨',
      defaultMessage: '그림을 그리는 중',
      color: 'from-sky to-mint',
    },
    writing: {
      icon: Book,
      emoji: '📖',
      defaultMessage: '이야기를 쓰는 중',
      color: 'from-lilac to-primary',
    },
    magic: {
      icon: Star,
      emoji: '🪄',
      defaultMessage: '마법 가루를 뿌리는 중',
      color: 'from-amber-400 to-orange-400',
    },
  };

  const v = variants[variant];
  const Icon = v.icon;
  const displayMessage = message || v.defaultMessage;

  return (
    <div className={cn('flex flex-col items-center justify-center py-12 px-6', className)}>
      {/* 메인 애니메이션 영역 */}
      <div className="relative mb-8">
        {/* 배경 원들 */}
        <div className="absolute inset-0 -m-8">
          <div className="w-40 h-40 rounded-full bg-primary/5 animate-ping" style={{ animationDuration: '2s' }} />
        </div>
        <div className="absolute inset-0 -m-4">
          <div className="w-32 h-32 rounded-full bg-primary/10 animate-pulse" />
        </div>

        {/* 중앙 원 */}
        <div
          className={cn(
            'relative w-24 h-24 rounded-full bg-gradient-to-br flex items-center justify-center shadow-xl',
            v.color
          )}
        >
          <Icon className="w-10 h-10 text-white animate-bounce" />
        </div>

        {/* 주변 파티클 */}
        <span className="absolute -top-2 left-0 text-2xl animate-bounce" style={{ animationDelay: '0ms' }}>
          {v.emoji}
        </span>
        <span className="absolute -top-1 right-0 text-xl animate-bounce" style={{ animationDelay: '150ms' }}>
          ⭐
        </span>
        <span className="absolute bottom-0 -left-2 text-xl animate-bounce" style={{ animationDelay: '300ms' }}>
          💫
        </span>
        <span className="absolute bottom-2 -right-1 text-lg animate-bounce" style={{ animationDelay: '450ms' }}>
          ✨
        </span>
      </div>

      {/* 메시지 */}
      <div className="text-center space-y-3 max-w-xs">
        <p className={cn(
          'text-xl sm:text-2xl font-bold bg-gradient-to-r bg-clip-text text-transparent',
          v.color
        )}>
          {displayMessage}{dots}
        </p>

        {/* 프로그레스 바 */}
        {showProgress && (
          <div className="w-full h-3 bg-muted/50 rounded-full overflow-hidden">
            <div
              className={cn('h-full rounded-full bg-gradient-to-r transition-all duration-500', v.color)}
              style={{ width: `${progress}%` }}
            />
          </div>
        )}

        {/* 팁 */}
        {tips.length > 0 && (
          <div className="pt-4 animate-fade-in" key={currentTipIndex}>
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-muted/30 rounded-full">
              <Sparkles className="w-4 h-4 text-primary" />
              <span className="text-sm text-muted-foreground font-medium">
                {tips[currentTipIndex]}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* 하단 점 애니메이션 */}
      <div className="flex gap-2 mt-8">
        <div className="w-3 h-3 rounded-full bg-primary animate-bounce" style={{ animationDelay: '0ms' }} />
        <div className="w-3 h-3 rounded-full bg-peach animate-bounce" style={{ animationDelay: '150ms' }} />
        <div className="w-3 h-3 rounded-full bg-lilac animate-bounce" style={{ animationDelay: '300ms' }} />
      </div>
    </div>
  );
};
