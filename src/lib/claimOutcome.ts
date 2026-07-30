/**
 * 승계 결과 타입·판정 — **의존성 0**.
 *
 * `claimStory.ts`에서 분리한 이유: 그 파일은 `@/integrations/supabase/client`를 import하는데
 * 이 리포의 유닛테스트 러너(`node --test`)는 `@/` alias를 모른다. 판정 로직이 실행 코드와
 * 같은 파일에 있으면 테스트가 불가능해진다(`_shared/storyOwnership.ts`가 URL import를
 * 피하는 것과 같은 이유).
 */

/**
 * ⚠️ 판별 유니온이 아니라 단일 타입이다 — 이 리포는 `strict: false`·`strictNullChecks: false`라
 * `if (!r.ok)`로 유니온이 좁혀지지 않는다(실측: TS2339). 옵셔널 필드로 두고 호출부가 방어한다.
 */
export interface ClaimOutcome {
  ok: boolean;
  /** 성공 시 */
  storyId?: string;
  profileId?: string;
  /** 실패 시 — 어느 단계에서 멈췄나 */
  stage?: 'issue' | 'signin' | 'redeem';
  error?: string;
}

/**
 * 2단계(로그인)까지 갔는데 3단계(이전)만 실패한 상태인가.
 *
 * 이 구분이 화면을 바꾼다: 이미 그 계정 세션이라 "다른 이메일로 만들기"는 더 이상
 * 유효하지 않고, 재시도만 남겨야 한다(승계는 멱등이라 다시 눌러도 안전).
 */
export function isSignedInButUnclaimed(o: ClaimOutcome): boolean {
  return !o.ok && o.stage === 'redeem';
}
