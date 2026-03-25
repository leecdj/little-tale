import { BookOpen, Sparkles, Book, ShoppingBag, Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

interface TopNavProps {
  onNavigate: (section: string) => void;
  hideNavButtons?: boolean;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const TopNav = ({ onNavigate, hideNavButtons = false }: TopNavProps) => {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: NavItem[] = [
    { id: 'create', label: '동화책 쓰기', icon: Sparkles },
    { id: 'book-shop', label: '책 만들기', icon: Book },
    { id: 'goods-shop', label: '굿즈 만들기', icon: ShoppingBag },
  ];

  const handleNavClick = (itemId: string) => {
    setMobileMenuOpen(false);
    if (itemId === 'create') {
      navigate('/');
    } else if (itemId === 'book-shop') {
      navigate('/book-shop');
    } else if (itemId === 'goods-shop') {
      navigate('/goods-shop');
    } else {
      onNavigate(itemId);
    }
  };

  return (
    <nav className="sticky top-0 z-50 bg-card/95 backdrop-blur-md border-b border-border shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <button
            onClick={() => {
              navigate('/');
              window.scrollTo(0, 0);
            }}
            className="flex items-center gap-2 group"
          >
            <BookOpen className="w-8 h-8 text-primary group-hover:scale-110 transition-transform" />
            <span className="text-2xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
              Little Tale
            </span>
          </button>

          {/* Navigation Buttons */}
          {!hideNavButtons && (
            <div className="hidden md:flex items-center gap-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Button
                    key={item.id}
                    variant="ghost"
                    size="sm"
                    onClick={() => handleNavClick(item.id)}
                    className="gap-2 rounded-full hover:bg-primary/10 transition-all"
                  >
                    <Icon className="w-4 h-4" />
                    <span className="hidden lg:inline break-keep whitespace-nowrap">{item.label}</span>
                  </Button>
                );
              })}
            </div>
          )}

          {/* Mobile Menu Button */}
          {!hideNavButtons && (
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="md:hidden"
                >
                  <Menu className="w-4 h-4" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-64">
                <SheetHeader>
                  <SheetTitle>메뉴</SheetTitle>
                </SheetHeader>
                <div className="mt-6 space-y-1">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Button
                        key={item.id}
                        variant="ghost"
                        size="sm"
                        onClick={() => handleNavClick(item.id)}
                        className="w-full justify-start gap-2 text-sm"
                      >
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </Button>
                    );
                  })}
                </div>
              </SheetContent>
            </Sheet>
          )}
        </div>
      </div>
    </nav>
  );
};
