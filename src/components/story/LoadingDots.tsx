/**
 * Loading Dots Animation
 * Cute bouncing dots for AI thinking state
 */

import { cn } from '@/lib/utils';

interface LoadingDotsProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const LoadingDots = ({ className, size = 'md' }: LoadingDotsProps) => {
  const sizeClasses = {
    sm: 'w-2 h-2',
    md: 'w-3 h-3',
    lg: 'w-4 h-4',
  };

  return (
    <div className={cn('flex items-center gap-1', className)}>
      <div
        className={cn(
          'rounded-full bg-primary animate-bounce',
          sizeClasses[size]
        )}
        style={{ animationDelay: '0ms', animationDuration: '600ms' }}
      />
      <div
        className={cn(
          'rounded-full bg-primary animate-bounce',
          sizeClasses[size]
        )}
        style={{ animationDelay: '150ms', animationDuration: '600ms' }}
      />
      <div
        className={cn(
          'rounded-full bg-primary animate-bounce',
          sizeClasses[size]
        )}
        style={{ animationDelay: '300ms', animationDuration: '600ms' }}
      />
    </div>
  );
};
