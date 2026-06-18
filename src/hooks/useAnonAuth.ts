import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { ensureChildProfileForCurrentUser } from '@/lib/auth';

export function useAnonAuth() {
  useEffect(() => {
    const ensureSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        const { error } = await supabase.auth.signInAnonymously();
        if (error) {
          console.error('Anonymous sign-in failed:', error);
          return;
        }
      }

      // 익명이든 정식이든 현재 user의 child_profile을 조회→없으면 생성, localStorage 적재.
      // (로그인 유저가 새 브라우저에서 child_profile을 잘못 새로 만드는 것 방지 — Phase 3B-1)
      await ensureChildProfileForCurrentUser();
    };

    ensureSession();
  }, []);
}
