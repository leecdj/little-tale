import { BookOpen, Sparkles, ShoppingBag, Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { cn } from '@/lib/utils';

interface TopNavProps {
  onNavigate: (section: string) => void;
  hideNavButtons?: boolean;
}

export const TopNav = ({ onNavigate, hideNavButtons = false }: TopNavProps) => {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { id: 'book-shop', label: '책 만들기', icon: BookOpen },
    { id: 'goods-shop', label: '굿즈', icon: ShoppingBag },
  ];

  const handleNavClick = (itemId: string) => {
    setMobileMenuOpen(false);
    if (itemId === 'book-shop') navigate('/book-shop');
    else if (itemId === 'goods-shop') navigate('/goods-shop');
    else onNavigate(itemId);
  };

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

          {/* Desktop Nav */}
          {!hideNavButtons && (
            <div className="hidden md:flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Button
                    key={item.id}
                    variant="ghost"
                    size="sm"
                    onClick={() => handleNavClick(item.id)}
                    className="gap-1.5 h-9 px-3 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-sm font-medium">{item.label}</span>
                  </Button>
                );
              })}
              <Button
                size="sm"
                onClick={() => { navigate('/'); window.scrollTo(0, 0); }}
                className="ml-2 gap-1.5 h-9 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="text-sm font-semibold">시작하기</span>
              </Button>
            </div>
          )}

          {/* Mobile Menu Toggle */}
          {!hideNavButtons && (
            <Button
              variant="ghost"
              size="sm"
              className="md:hidden h-10 w-10 p-0 rounded-xl"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
          )}
        </div>

        {/* Mobile Dropdown */}
        {mobileMenuOpen && !hideNavButtons && (
          <div className="md:hidden pb-4 pt-1 animate-fade-in border-t border-border/30">
            <div className="flex flex-col gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Button
                    key={item.id}
                    variant="ghost"
                    size="lg"
                    onClick={() => handleNavClick(item.id)}
                    className="w-full justify-start gap-3 h-12 px-4 rounded-xl text-base"
                  >
                    <Icon className="w-5 h-5 text-primary" />
                    <span>{item.label}</span>
                  </Button>
                );
              })}
              <Button
                size="lg"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('/');
                  window.scrollTo(0, 0);
                }}
                className="w-full justify-center gap-2 h-12 mt-1 rounded-xl bg-primary text-primary-foreground"
              >
                <Sparkles className="w-4 h-4" />
                동화책 만들기
              </Button>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
};
