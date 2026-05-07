import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

const CHILD_PROFILE_KEY = 'anon_child_profile_id';

export function useAnonAuth() {
  useEffect(() => {
    const ensureSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();

      let userId: string;
      if (session) {
        userId = session.user.id;
      } else {
        const { data, error } = await supabase.auth.signInAnonymously();
        if (error || !data.user) {
          console.error('Anonymous sign-in failed:', error);
          return;
        }
        userId = data.user.id;
      }

      // 이미 child_profile이 있으면 스킵
      if (localStorage.getItem(CHILD_PROFILE_KEY)) return;

      // 익명 사용자용 기본 child_profile 생성
      const { data: profile, error } = await supabase
        .from('child_profiles')
        .insert({ parent_id: userId, name: '내 아이' })
        .select('id')
        .single();

      if (error) {
        console.error('Failed to create child profile:', error);
        return;
      }

      localStorage.setItem(CHILD_PROFILE_KEY, profile.id);
    };

    ensureSession();
  }, []);
}
