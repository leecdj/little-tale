import { supabase } from '@/integrations/supabase/client';
import { CHILD_PROFILE_KEY, signInWithEmail } from '@/lib/auth';
import type { ClaimOutcome } from '@/lib/claimOutcome';

export type { ClaimOutcome } from '@/lib/claimOutcome';
export { isSignedInButUnclaimed } from '@/lib/claimOutcome';

/**
 * 인라인 승계 — 결제 화면에서 나가지 않고 "이미 가입된 이메일"을 해결한다 (감사 §B P0-1).
 *
 * 순서가 계약이다. 각 단계는 앞 단계가 성립해야만 의미가 있다:
 *
 *   1. issue   익명 세션이 **살아 있을 때** 서버에서 인수 티켓을 받는다.
 *              로그인 뒤에는 원 소유를 증명할 수단이 없어져 이 순서를 뒤집을 수 없다.
 *   2. 로그인   브라우저가 GoTrue에 **직접** 한다(서버가 비밀번호를 만지면 레이트리밋
 *              축이 붕괴한다 — 설계검토 위험 5).
 *   3. redeem  타깃 세션 + 티켓으로 이전. 서버가 단일 UPDATE로 처리하고 멱등이다.
 *   4. 프로필   서버가 고른 프로필 id로 localStorage를 덮는다. 이게 없으면
 *              `ensureChildProfileForCurrentUser`가 다른 프로필을 적재해
 *              **결제는 되는데 책장에서 안 보인다**(설계검토 위험 7).
 *
 * 실패는 결제로 넘기지 않는다 — 잘못된 소유로 결제되면 되돌리기가 더 어렵다.
 */

export async function claimStoryIntoAccount(input: {
  storyId: string;
  email: string;
  password: string;
}): Promise<ClaimOutcome> {
  // 1. 인수 티켓 — 아직 익명 세션이다.
  const issued = await supabase.functions.invoke('claim-story', {
    body: { action: 'issue', storyId: input.storyId },
  });
  const token = (issued.data as { token?: string } | null)?.token;
  if (issued.error || typeof token !== 'string' || !token) {
    console.error('claim issue failed', issued.error);
    return { ok: false, stage: 'issue', error: '이 이야기를 옮길 수 없어요.' };
  }

  // 2. 로그인 — 여기서 auth.uid()가 바뀐다. 이 시점부터 story는 "남의 것"이고
  //    티켓만이 원 소유의 증거다.
  const signedIn = await signInWithEmail(input.email, input.password);
  if (!signedIn.ok) {
    return { ok: false, stage: 'signin', error: signedIn.error ?? '비밀번호가 맞지 않아요.' };
  }

  // 3. 이전 — 서버가 unpaid + in-progress 조건을 WHERE에 실어 단일 UPDATE로 처리한다.
  const redeemed = await supabase.functions.invoke('claim-story', {
    body: { action: 'redeem', token },
  });
  const d = redeemed.data as { storyId?: string; profileId?: string } | null;
  if (redeemed.error || !d?.storyId || !d?.profileId) {
    console.error('claim redeem failed', redeemed.error);
    // 이미 로그인은 됐다 — 화면은 "다시 시도"를 줄 수 있고, 재시도는 멱등이라 안전하다.
    return { ok: false, stage: 'redeem', error: '이야기를 옮기지 못했어요. 다시 시도해주세요.' };
  }

  // 4. 책장이 이 프로필을 보도록 고정. 서버가 고른 것을 그대로 쓴다(추측 금지).
  localStorage.setItem(CHILD_PROFILE_KEY, d.profileId);
  return { ok: true, storyId: d.storyId, profileId: d.profileId };
}
