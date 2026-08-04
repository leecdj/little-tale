/**
 * childProfile.ts — `childProfileCore`의 판정 규칙에 **실제 배선**을 물린다.
 * 규칙·근거·실측 수치는 전부 `childProfileCore.ts` 주석에 있다(한 사실 = 한 곳).
 *
 * 이 파일이 따로 있는 이유: 로직 테스트는 `node --test`가 alias(`@/`) 없이 돌리므로,
 * supabase를 import하는 순간 그 규칙을 테스트로 잠글 수 없게 된다.
 */
import { supabase } from '@/integrations/supabase/client';
import { CHILD_PROFILE_KEY, ensureChildProfileForCurrentUser } from '@/lib/auth';
import { resolveChildProfile } from '@/lib/childProfileCore';

/**
 * 지금 조회에 쓸 child_profile id. `null`은 "없다"가 아니라 **"모르겠다"**다 —
 * 이걸로 "책 없음"을 확정하면 감사 §B P0-5가 재발한다.
 *
 * ⚠️ 캐시 우선이라 계정 전환 직후 **옛 프로필 id**를 한 번 읽을 수 있다. 새 위험은 아니다 —
 *    옛 코드도 localStorage 값을 그대로 썼고, `signOut()`이 키를 지운다(`auth.ts:115`).
 *    계정 전환 시 최신화는 여전히 `useAuth`의 SIGNED_IN 덮어쓰기가 담당한다.
 */
export function resolveChildProfileId(): Promise<string | null> {
  return resolveChildProfile({
    readCached: () =>
      (typeof localStorage !== 'undefined' ? localStorage.getItem(CHILD_PROFILE_KEY) : null),
    hasLoginSession: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      // 익명 제외 조건은 `useAuth`와 같아야 한다 — 한쪽만 바뀌면 적재 주체와 소비자가 갈린다.
      return !!session?.user && !session.user.is_anonymous;
    },
    ensure: ensureChildProfileForCurrentUser,
  });
}
