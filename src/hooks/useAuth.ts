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
      if (session?.user && !session.user.is_anonymous) {
        void ensureChildProfileForCurrentUser();
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const isAnonymous = !!user?.is_anonymous;
  const isLoggedIn = !!user && !user.is_anonymous;
  return { user, isAnonymous, isLoggedIn, loading };
}
