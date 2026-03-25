/**
 * ProgressSteps Component
 * 어린이 친화적 진행 단계 표시
 * 시각적으로 현재 위치를 명확하게 보여줌
 */

import { cn } from '@/lib/utils';
import { Check, Star } from 'lucide-react';

interface Step {
  label: string;
  emoji?: string;
}

interface ProgressStepsProps {
  steps: Step[];
  currentStep: number;
  variant?: 'horizontal' | 'vertical';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const ProgressSteps = ({
  steps,
  currentStep,
  variant = 'horizontal',
  size = 'md',
  className,
}: ProgressStepsProps) => {
  const sizes = {
    sm: { circle: 'w-8 h-8', text: 'text-xs', emoji: 'text-lg' },
    md: { circle: 'w-12 h-12', text: 'text-sm', emoji: 'text-2xl' },
    lg: { circle: 'w-16 h-16', text: 'text-base', emoji: 'text-3xl' },
  };

  const s = sizes[size];

  return (
    <div
      className={cn(
        'flex items-center',
        variant === 'vertical' && 'flex-col',
        className
      )}
    >
      {steps.map((step, index) => {
        const isCompleted = index < currentStep;
        const isCurrent = index === currentStep;
        const isPending = index > currentStep;

        return (
          <div
            key={index}
            className={cn(
              'flex items-center',
              variant === 'vertical' && 'flex-col'
            )}
          >
            {/* 스텝 원 */}
            <div className="relative flex flex-col items-center">
              <div
                className={cn(
                  s.circle,
                  'rounded-full flex items-center justify-center font-bold transition-all duration-300 shadow-md',
                  isCompleted && 'bg-gradient-to-br from-mint to-sky text-white',
                  isCurrent && 'bg-gradient-to-br from-primary to-peach text-white scale-110 shadow-lg shadow-primary/30 ring-4 ring-primary/20',
                  isPending && 'bg-muted/50 text-muted-foreground border-2 border-dashed border-border'
                )}
              >
                {isCompleted ? (
                  <Check className={cn('stroke-[3]', size === 'sm' ? 'w-4 h-4' : size === 'md' ? 'w-6 h-6' : 'w-8 h-8')} />
                ) : step.emoji ? (
                  <span className={s.emoji}>{step.emoji}</span>
                ) : (
                  <span className={s.text}>{index + 1}</span>
                )}

                {/* 현재 스텝 강조 */}
                {isCurrent && (
                  <Star className="absolute -top-1 -right-1 w-5 h-5 text-amber-400 fill-amber-400 animate-pulse" />
                )}
              </div>

              {/* 레이블 */}
              <span
                className={cn(
                  'mt-2 font-semibold text-center whitespace-nowrap',
                  s.text,
                  isCompleted && 'text-mint',
                  isCurrent && 'text-primary font-bold',
                  isPending && 'text-muted-foreground'
                )}
              >
                {step.label}
              </span>
            </div>

            {/* 연결선 */}
            {index < steps.length - 1 && (
              <div
                className={cn(
                  'transition-all duration-300',
                  variant === 'horizontal' 
                    ? 'w-8 sm:w-12 h-1 mx-1 sm:mx-2 rounded-full' 
                    : 'w-1 h-8 my-2 rounded-full',
                  isCompleted 
                    ? 'bg-gradient-to-r from-mint to-sky' 
                    : 'bg-muted/50'
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};
