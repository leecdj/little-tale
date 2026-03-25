/**
 * BigButton Component
 * 어린이 친화적 대형 버튼 (터치 영역 80px 이상)
 * 4-10세 모두 쉽게 터치 가능
 */

import { forwardRef, useState, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { Sparkles } from 'lucide-react';

interface BigButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'magic';
  size?: 'default' | 'xl' | 'icon';
  emoji?: string;
  showSparkle?: boolean;
}

export const BigButton = forwardRef<HTMLButtonElement, BigButtonProps>(
  ({ className, variant = 'primary', size = 'default', emoji, showSparkle = false, children, disabled, ...props }, ref) => {
    const [isPressed, setIsPressed] = useState(false);
    const [showEffect, setShowEffect] = useState(false);

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (!disabled) {
        setShowEffect(true);
        setTimeout(() => setShowEffect(false), 400);
      }
      props.onClick?.(e);
    };

    const variants = {
      primary: 'bg-gradient-to-br from-primary via-primary to-peach text-white shadow-lg shadow-primary/30 hover:shadow-xl hover:shadow-primary/40',
      secondary: 'bg-gradient-to-br from-mint to-sky text-white shadow-lg shadow-mint/30 hover:shadow-xl hover:shadow-mint/40',
      outline: 'bg-white/80 border-3 border-primary/30 text-foreground shadow-md hover:border-primary/60 hover:bg-primary/5',
      magic: 'bg-gradient-to-br from-lilac via-primary to-peach text-white shadow-lg shadow-lilac/30 hover:shadow-xl hover:shadow-lilac/40',
    };

    const sizes = {
      default: 'h-16 px-8 text-lg gap-3',
      xl: 'h-20 px-10 text-xl gap-4',
      icon: 'h-20 w-20',
    };

    return (
      <button
        ref={ref}
        disabled={disabled}
        onClick={handleClick}
        onMouseDown={() => setIsPressed(true)}
        onMouseUp={() => setIsPressed(false)}
        onMouseLeave={() => setIsPressed(false)}
        onTouchStart={() => setIsPressed(true)}
        onTouchEnd={() => setIsPressed(false)}
        className={cn(
          'relative inline-flex items-center justify-center font-bold rounded-3xl transition-all duration-200',
          'focus:outline-none focus:ring-4 focus:ring-primary/30',
          'disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100',
          variants[variant],
          sizes[size],
          isPressed ? 'scale-95' : 'hover:scale-105 active:scale-95',
          className
        )}
        {...props}
      >
        {/* 클릭 효과 */}
        {showEffect && (
          <div className="absolute inset-0 rounded-3xl animate-ping bg-white/30" />
        )}

        {/* 스파클 효과 */}
        {showSparkle && !disabled && (
          <>
            <Sparkles className="absolute -top-1 -right-1 w-5 h-5 text-amber-300 animate-pulse" />
            <Sparkles className="absolute -bottom-1 -left-1 w-4 h-4 text-lilac animate-pulse delay-150" />
          </>
        )}

        {/* 이모지 */}
        {emoji && (
          <span className={cn("text-2xl", size === 'xl' && "text-3xl")}>
            {emoji}
          </span>
        )}

        {/* 텍스트 */}
        {children}
      </button>
    );
  }
);

BigButton.displayName = 'BigButton';
