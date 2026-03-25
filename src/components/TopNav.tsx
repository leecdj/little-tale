import { BookOpen, Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';

interface TopNavProps {
  onNavigate: (section: string) => void;
  hideNavButtons?: boolean;
}

export const TopNav = ({ onNavigate, hideNavButtons = false }: TopNavProps) => {
  const navigate = useNavigate();

  return (
    <nav className="sticky top-0 z-50 bg-card/80 backdrop-blur-xl border-b border-border/50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex justify-between items-center h-14 sm:h-16">
          {/* Logo */}
          <button
            onClick={() => { navigate('/'); window.scrollTo(0, 0); }}
            className="flex items-center gap-2 group touch-target"
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-peach flex items-center justify-center shadow-sm group-hover:shadow-md transition-shadow">
              <BookOpen className="w-4.5 h-4.5 text-primary-foreground" />
            </div>
            <span className="text-lg sm:text-xl font-bold text-foreground tracking-tight">
              Little Tale
            </span>
          </button>

          {/* CTA */}
          {!hideNavButtons && (
            <Button
              size="sm"
              onClick={() => { navigate('/'); window.scrollTo(0, 0); }}
              className="gap-1.5 h-9 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm"
            >
              <span className="text-sm font-semibold">동화책 만들기</span>
            </Button>
          )}
        </div>
      </div>
    </nav>
  );
};