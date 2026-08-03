import { Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { signOut } from '@/lib/auth';
/**
 * 브랜드 마크 = 힌트 카드 823장의 주인공 얼굴(2026-08-03 확정). 구 로고(주황 새)는 폐기 —
 * 앱 안에서는 얼굴, 상단바에서는 새라 브랜드 얼굴이 둘이었다.
 *
 * `public/`에 두는 이유: 같은 크롭을 파비콘·apple-touch-icon이 함께 쓴다(index.html).
 * `src/assets`로 옮기면 번들 해시가 붙어 head의 정적 경로와 소스가 갈린다.
 * 크롭 폭(1024 → 760)은 임의값이 아니라 16px 파비콘 가독 실측에서 고른 값이다.
 */
const BRAND_MARK = '/brand/face-mark.webp';

interface TopNavProps {
  onNavigate: (section: string) => void;
  hideNavButtons?: boolean;
}

export const TopNav = ({ onNavigate, hideNavButtons = false }: TopNavProps) => {
  const navigate = useNavigate();
  const { isLoggedIn, loading } = useAuth();

  const handleSignOut = async () => {
    await signOut();
    // 🔴 전체 리로드를 유지한다 — 이유만 바뀌었다(③-A 2026-08-03).
    // 옛 이유: `useAnonAuth`가 새 익명 세션 + child_profile을 재생성해야 했다(익명은 이제 없다).
    // 지금 이유: client-nav로 나가면 로그아웃 전 계정의 React 상태(책장 목록·프로필 키·
    // per-story 세션)가 그대로 남아 다음 사용자에게 보인다. 리로드가 그걸 한 번에 지운다.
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
              src={BRAND_MARK}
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
                  // returnTo를 **반드시** 붙인다. 없으면 로그인 화면이 소셜에 redirectTo를
                  // 못 주고, GoTrue가 Site URL(=랜딩)로 되돌린다 — 성공해도 로그아웃 화면처럼
                  // 보이는 그 사고다(2026-08-01). 착지는 로그인 후 가장 자연스러운 책장.
                  onClick={() => navigate(`/login?returnTo=${encodeURIComponent('/my-library')}`)}
                  className="h-9 px-2.5 rounded-xl text-sm text-muted-foreground hover:text-foreground"
                >
                  로그인
                </Button>
                {!hideNavButtons && (
                  <Button
                    size="sm"
                    onClick={() => {
                      // "동화책 만들기"는 맨 위가 아니라 생성 폼(#create)으로 —
                      // 구 동작은 scrollTo(0,0)이라 이미 홈이면 사실상 "맨 위로" 버튼이었다
                      // (2026-07-29 마케팅 감사 F13). 홈 밖이면 hash로 이동, HomePage가 스크롤한다.
                      if (window.location.pathname === '/') {
                        document.getElementById('create')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      } else {
                        navigate('/#create');
                      }
                    }}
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