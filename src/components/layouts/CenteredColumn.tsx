/**
 * Centered Column Layout
 * Used for forms, login, signup, and single-focus pages
 * Use this as WeWeb custom component for form pages
 */

import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface CenteredColumnProps {
  children: ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
  showBackground?: boolean;
}

const maxWidthClasses = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
};

export const CenteredColumn = ({
  children,
  maxWidth = 'md',
  className,
  showBackground = true,
}: CenteredColumnProps) => {
  return (
    <div
      className={cn(
        'min-h-screen flex items-center justify-center px-4 py-8',
        showBackground && 'bg-gradient-to-br from-lilac/20 via-sky/20 to-mint/20',
        className
      )}
    >
      <div className={cn('w-full', maxWidthClasses[maxWidth])}>
        {children}
      </div>
    </div>
  );
};
