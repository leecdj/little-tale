import { Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { signOut } from '@/lib/auth';
import logo from '@/assets/logo.png';

interface TopNavProps {
  onNavigate: (section: string) => void;
  hideNavButtons?: boolean;
}

export const TopNav = ({ onNavigate, hideNavButtons = false }: TopNavProps) => {
  const navigate = useNavigate();
  const { isLoggedIn, loading } = useAuth();

  const handleSignOut = async () => {
    await signOut();
    // 전체 리로드 → useAnonAuth가 새 익명 세션 + child_profile 재생성 (client-nav면 재실행 안 됨)
    window.location.href = '/';
  };

  return (
    <nav className="sticky top-0 z-50 bg-card/80 backdrop-blur-xl border-b border-border/50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex justify-between items-center h-14 sm:h-16">
          {/* Logo */}
          <button
            onClick={() => { navigate('/'); window.scrollTo(0, 0); }}
            className="flex items-center gap-2 group touch-target transition-transform duration-200 hover:scale-105"
          >
            <img
              src={logo}
              alt="Little Tale"
              className="w-8 h-8 rounded-xl object-cover border-2 border-primary shadow-sm group-hover:shadow-md transition-shadow"
            />
            <span className="text-lg sm:text-xl font-bold text-foreground tracking-tight">
              Little Tale
            </span>
          </button>

          {/* 우측: 계정(보조) + 메인 CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {loading ? (
              <div className="h-9 w-[7.5rem] sm:w-[10.5rem]" aria-hidden />
            ) : isLoggedIn ? (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleSignOut}
                  className="h-9 px-2.5 rounded-xl text-sm text-muted-foreground hover:text-foreground"
                >
                  로그아웃
                </Button>
                {!hideNavButtons && (
                  <Button
                    size="sm"
                    onClick={() => navigate('/my-library')}
                    className="gap-1.5 h-9 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm"
                  >
                    <span className="text-sm font-semibold">내 책장</span>
                  </Button>
                )}
              </>
            ) : (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate('/login')}
                  className="h-9 px-2.5 rounded-xl text-sm text-muted-foreground hover:text-foreground"
                >
                  로그인
                </Button>
                {!hideNavButtons && (
                  <Button
                    size="sm"
                    onClick={() => { navigate('/'); window.scrollTo(0, 0); }}
                    className="gap-1.5 h-9 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm"
                  >
                    <span className="text-sm font-semibold">동화책 만들기</span>
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};