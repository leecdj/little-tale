/**
 * FriendlyModal Component
 * 어린이 친화적 모달
 * 큰 버튼, 밝은 색상, 친근한 메시지
 */

import { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { X, Sparkles } from 'lucide-react';
import { BigButton } from './BigButton';

interface FriendlyModalProps {
  open: boolean;
  onClose?: () => void;
  title: string;
  titleEmoji?: string;
  description?: string;
  children?: ReactNode;
  primaryAction?: {
    label: string;
    emoji?: string;
    onClick: () => void;
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
  hideCloseButton?: boolean;
  variant?: 'default' | 'success' | 'warning' | 'magic';
}

export const FriendlyModal = ({
  open,
  onClose,
  title,
  titleEmoji,
  description,
  children,
  primaryAction,
  secondaryAction,
  hideCloseButton = false,
  variant = 'default',
}: FriendlyModalProps) => {
  if (!open) return null;

  const variantStyles = {
    default: 'from-card via-card to-muted/20',
    success: 'from-mint/10 via-card to-sky/10',
    warning: 'from-amber-50 via-card to-orange-50',
    magic: 'from-lilac/10 via-card to-peach/10',
  };

  const headerGradients = {
    default: 'from-primary via-peach to-lilac',
    success: 'from-mint via-sky to-primary',
    warning: 'from-amber-400 via-orange-400 to-red-400',
    magic: 'from-lilac via-primary to-peach',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
      {/* 백드롭 */}
      <div
        className="absolute inset-0 bg-foreground/30 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* 모달 */}
      <div
        className={cn(
          'relative w-full max-w-md bg-gradient-to-b rounded-3xl shadow-2xl animate-scale-in overflow-hidden',
          variantStyles[variant]
        )}
      >
        {/* 닫기 버튼 */}
        {!hideCloseButton && onClose && (
          <button
            onClick={onClose}
            className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-muted/50 hover:bg-muted flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        )}

        {/* 스파클 장식 */}
        {variant === 'magic' && (
          <>
            <Sparkles className="absolute top-4 left-4 w-6 h-6 text-lilac animate-pulse" />
            <Sparkles className="absolute bottom-20 right-4 w-5 h-5 text-peach animate-pulse delay-150" />
          </>
        )}

        {/* 헤더 */}
        <div className="px-6 pt-8 pb-4 text-center">
          {titleEmoji && (
            <span className="text-5xl block mb-3 animate-bounce">{titleEmoji}</span>
          )}
          <h2
            className={cn(
              'text-2xl sm:text-3xl font-black bg-gradient-to-r bg-clip-text text-transparent',
              headerGradients[variant]
            )}
          >
            {title}
          </h2>
          {description && (
            <p className="mt-2 text-base text-muted-foreground">
              {description}
            </p>
          )}
        </div>

        {/* 컨텐츠 */}
        {children && (
          <div className="px-6 py-4">
            {children}
          </div>
        )}

        {/* 액션 버튼 */}
        {(primaryAction || secondaryAction) && (
          <div className="px-6 pb-6 pt-2 space-y-3">
            {primaryAction && (
              <BigButton
                variant={variant === 'magic' ? 'magic' : 'primary'}
                className="w-full"
                emoji={primaryAction.emoji}
                onClick={primaryAction.onClick}
                showSparkle={variant === 'magic'}
              >
                {primaryAction.label}
              </BigButton>
            )}
            {secondaryAction && (
              <BigButton
                variant="outline"
                className="w-full"
                onClick={secondaryAction.onClick}
              >
                {secondaryAction.label}
              </BigButton>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
