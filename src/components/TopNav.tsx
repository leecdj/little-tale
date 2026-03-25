import { BookOpen, Sparkles, Heart, Book, ShoppingBag, Library, User, LogOut, Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import { ProfileSelector } from '@/components/ProfileSelector';
import { useState } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface TopNavProps {
  onNavigate: (section: string) => void;
  hideNavButtons?: boolean;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }> | string;
}

export const TopNav = ({ onNavigate, hideNavButtons = false }: TopNavProps) => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  const navItems: NavItem[] = [
    { id: 'create', label: '동화책 쓰기', icon: Sparkles },
    { id: 'emotion', label: '그림일기 쓰기', icon: Heart },
    { id: 'book-shop', label: '책 만들기', icon: Book },
    { id: 'goods-shop', label: '굿즈 만들기', icon: ShoppingBag },
    { id: 'dashboard', label: '대시보드', icon: Library },
  ];

  const handleLogout = async () => {
    await signOut();
    setLogoutDialogOpen(false);
    onNavigate('home');
  };

  const handleNavClick = (itemId: string) => {
    setMobileMenuOpen(false);
    if (itemId === 'create') {
      navigate('/');
    } else if (itemId === 'book-shop') {
      navigate('/book-shop');
    } else if (itemId === 'goods-shop') {
      navigate('/goods-shop');
    } else if (itemId === 'emotion') {
      navigate('/emotion');
    } else if (itemId === 'dashboard') {
      navigate('/dashboard');
    } else {
      onNavigate(itemId);
    }
  };

  return (
    <>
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
                const Icon = typeof item.icon === 'string' ? null : item.icon;
                const iconEmoji = typeof item.icon === 'string' ? item.icon : null;
                return (
                  <Button
                    key={item.id}
                    variant="ghost"
                    size="sm"
                    onClick={() => handleNavClick(item.id)}
                    className="gap-2 rounded-full hover:bg-primary/10 transition-all"
                  >
                    {Icon && <Icon className="w-4 h-4" />}
                    {iconEmoji && <span className="text-lg">{iconEmoji}</span>}
                    <span className="hidden lg:inline break-keep whitespace-nowrap">{item.label}</span>
                  </Button>
                );
              })}
              
              {/* Auth Buttons */}
              {user ? (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setLogoutDialogOpen(true)}
                    className="rounded-full hover:bg-primary/10 transition-all"
                  >
                    <LogOut className="w-4 h-4" />
                  </Button>
                </>
              ) : (
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => navigate('/login')}
                  className="gap-2 rounded-full"
                >
                  <User className="w-4 h-4" />
                  <span className="hidden lg:inline">로그인</span>
                </Button>
              )}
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
                    const Icon = typeof item.icon === 'string' ? null : item.icon;
                    const iconEmoji = typeof item.icon === 'string' ? item.icon : null;
                    return (
                      <Button
                        key={item.id}
                        variant="ghost"
                        size="sm"
                        onClick={() => handleNavClick(item.id)}
                        className="w-full justify-start gap-2 text-sm"
                      >
                        {Icon && <Icon className="w-4 h-4" />}
                        {iconEmoji && <span className="text-base">{iconEmoji}</span>}
                        <span>{item.label}</span>
                      </Button>
                    );
                  })}
                  
                  <div className="pt-3 mt-3 border-t border-border">
                    {user ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          setLogoutDialogOpen(true);
                        }}
                        className="w-full justify-start gap-2 text-sm"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>로그아웃</span>
                      </Button>
                    ) : (
                      <Button
                        variant="default"
                        size="sm"
                        onClick={() => {
                          navigate('/login');
                          setMobileMenuOpen(false);
                        }}
                        className="w-full justify-start gap-2 text-sm"
                      >
                        <User className="w-4 h-4" />
                        <span>로그인</span>
                      </Button>
                    )}
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          )}
        </div>
      </div>
    </nav>
    
      {/* Logout Confirmation Dialog */}
      <AlertDialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">로그아웃 하시겠어요?</AlertDialogTitle>
            <AlertDialogDescription className="text-sm">
              정말 로그아웃 하시겠습니까? 저장하지 않은 내용이 있다면 먼저 저장해주세요.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-lg h-8 text-sm">취소</AlertDialogCancel>
            <AlertDialogAction onClick={handleLogout} className="rounded-lg h-8 text-sm bg-peach hover:bg-peach/90">로그아웃</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
  </>
  );
};
