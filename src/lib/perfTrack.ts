/**
 * perfTrack.ts — `perfTrackCore`의 판정 규칙에 **실제 배선**을 물린다.
 * 임계·버킷·중복제거의 근거는 전부 `perfTrackCore.ts` 주석에 있다(한 사실 = 한 곳).
 *
 * 이 파일이 따로 있는 이유: 로직 테스트는 `node --test`가 alias(`@/`) 없이 돌리므로,
 * funnelClient(→supabase)를 import하는 순간 규칙을 테스트로 잠글 수 없게 된다.
 * (`childProfile.ts` / `childProfileCore.ts`와 같은 분리.)
 */
import { trackFunnel, type ClientFunnelStage } from '@/lib/funnelClient';
import { latencyStage, latencyDedupKey, type PerfLeg } from '@/lib/perfTrackCore';

/**
 * 이 구간이 얼마나 걸렸는지 기록한다. **본 흐름을 절대 죽이지 않는다**(funnelClient와 같은 규율).
 *
 * @param leg 측정 구간
 * @param startedAt `performance.now()`로 찍은 시작 시각. 없으면(측정 실패) 조용히 빠진다.
 *
 * ⚠️ `Date.now()`가 아니라 `performance.now()`를 쓴다 — 벽시계는 사용자 기기의 시각 동기화·
 *    절전 복귀로 뒤로 갈 수 있고, 그러면 음수가 나와 측정이 통째로 버려진다(core가 null 처리).
 */
export function trackLatency(leg: PerfLeg, startedAt: number | null | undefined): void {
  try {
    if (typeof startedAt !== 'number') return;
    const stage = latencyStage(leg, now() - startedAt);
    if (!stage) return;
    // core가 만든 문자열은 화이트리스트와 한 벌로 잠겨 있다(perfTrackCore.test.ts ·
    // latencyWiring.test.ts). 타입만 좁혀 넘긴다.
    trackFunnel(stage as ClientFunnelStage, latencyDedupKey(leg));
  } catch {
    /* 계측은 절대 본 흐름을 죽이지 않는다 */
  }
}

/** 측정 시작점. 고해상도 시계가 없는 환경(구형 웹뷰·테스트)에서는 벽시계로 떨어진다. */
export function perfNow(): number {
  return now();
}

function now(): number {
  try {
    return typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now();
  } catch {
    return Date.now();
  }
}
