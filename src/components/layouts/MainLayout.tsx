/**
 * Main Layout Component
 * Provides consistent header and content wrapper for all pages
 * Use this as WeWeb custom component for page layouts
 */

import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface MainLayoutProps {
  children: ReactNode;
  className?: string;
  showHeader?: boolean;
  headerContent?: ReactNode;
}

export const MainLayout = ({
  children,
  className,
  showHeader = true,
  headerContent,
}: MainLayoutProps) => {
  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-lilac/10 via-background to-mint/10">
      {showHeader && headerContent && (
        <header className="bg-card/80 backdrop-blur-sm border-b border-border sticky top-0 z-20 shadow-sm">
          {headerContent}
        </header>
      )}
      
      <main className={cn('flex-1', className)}>
        {children}
      </main>
    </div>
  );
};
