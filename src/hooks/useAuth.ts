import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { ensureChildProfileForCurrentUser } from '@/lib/auth';
import type { User } from '@supabase/supabase-js';

/**
 * 현재 인증 상태. 익명(is_anonymous) vs 정식 로그인 구분.
 * SIGNED_IN(정식) 시 그 계정의 child_profile을 localStorage에 적재(옛 익명 id 잔존 방지).
 */
export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // getSession = local storage (즉시). getUser = 서버 검증(느림) → TopNav 로그인 깜빡임 원인.
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setLoading(false);
      /* 🔴 [2026-10-10 편집장 실기 «카카오 로그인 뒤 그림 없는 표지에서 멈추고 결제 창이 안 뜬다»] 이 콜백 **안에서** 다른
         supabase 호출을 바로 하면 인증 잠금을 서로 기다려 멈춘다(supabase-js 알려진 교착 — 공식 안내: 콜백 밖으로 미룰 것).
         그동안 `getSession()`이 끝나지 않아 화면마다 «로그인 확인 중»에 갇혔다. 한 박자 뒤로 미룬다. */
      if (session?.user && !session.user.is_anonymous) {
        setTimeout(() => { void ensureChildProfileForCurrentUser(); }, 0);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const isAnonymous = !!user?.is_anonymous;
  const isLoggedIn = !!user && !user.is_anonymous;
  return { user, isAnonymous, isLoggedIn, loading };
}
