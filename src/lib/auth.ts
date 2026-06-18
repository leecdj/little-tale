import { supabase } from '@/integrations/supabase/client';

/** 익명/정식 공통 — 현재 활성 child_profile id를 담는 localStorage 키 (useAnonAuth와 공유). */
export const CHILD_PROFILE_KEY = 'anon_child_profile_id';

/** 현재 user의 child_profile id를 조회→없으면 생성. localStorage에도 적재. */
export async function ensureChildProfileForCurrentUser(): Promise<string | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: existing } = await supabase
    .from('child_profiles')
    .select('id')
    .eq('parent_id', user.id)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  let id = existing?.id ?? null;
  if (!id) {
    const { data: created, error } = await supabase
      .from('child_profiles')
      .insert({ parent_id: user.id, name: '내 아이' })
      .select('id')
      .single();
    if (error) {
      console.error('ensureChildProfileForCurrentUser failed', error);
      return null;
    }
    id = created.id;
  }
  if (id) localStorage.setItem(CHILD_PROFILE_KEY, id);
  return id;
}

/** 익명→정식: 이메일+비번 추가 (user.id 불변 → 익명 때 만든 책 유지). 이메일 중복 등은 error로 반환. */
export async function upgradeToEmailAccount(
  email: string,
  password: string,
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.auth.updateUser({ email: email.trim(), password });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** 기존 회원 로그인. */
export async function signInWithEmail(
  email: string,
  password: string,
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** 로그아웃 — 세션 종료 + 익명 child_profile 키 제거. */
export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
  localStorage.removeItem(CHILD_PROFILE_KEY);
}

/** 비밀번호 재설정 메일 발송 (착지: /reset-password). */
export async function requestPasswordReset(
  email: string,
): Promise<{ ok: boolean; error?: string }> {
  const redirectTo = `${window.location.origin}/reset-password`;
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

// ── 승계(anon→기존 계정 로그인 시 진행중 책 이관)에 대한 메모 ─────────────────
// 클라이언트만으로는 불가능: 익명으로 만든 story는 익명 user 소유라, 다른 계정으로 로그인하면
// auth.uid()가 바뀌어 stories RLS(child_profile_id IN (… parent_id = auth.uid() …))가 그 UPDATE를
// 막는다(에러 없이 0행 = silent no-op). 진짜 승계는 SECURITY DEFINER RPC(서버측, 양쪽 소유 검증)가
// 필요하다. rare 케이스(대부분 신규=업그레이드라 id 보존이라 승계 불필요, 또는 시작 전 로그인)라
// MVP에선 보류한다. 필요해지면 `claim_anon_stories(anon_profile, target_profile)` RPC로 구현.
