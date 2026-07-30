import { supabase } from '@/integrations/supabase/client';

/**
 * 결제 퍼널 3단계 보고 — 프런트에서만 관측 가능한 단계를 서버 카운터에 올린다.
 *
 * 왜 필요한가: 결제 앞 가입 벽이 전환을 얼마나 깎는지 측정할 데이터가 0건이었다.
 * 페이월 노출·계정 생성·결제 시작은 Edge를 거치지 않아 서버가 스스로 셀 수 없다.
 * 서버 계약·PII 0 근거는 `supabase/functions/track-funnel/index.ts` 상단 주석.
 *
 * 계약 2개:
 * 1. **본 흐름 불가침** — await 금지·실패 무시. 계측이 죽어도 결제는 모른다
 *    (서버 `funnelCounter.ts`와 같은 규율). 호출측은 `void trackFunnel(...)`로 쓴다.
 * 2. **세션당 1회** — 같은 유저가 모달을 여닫아도 한 번만 센다. 완벽한 유니크 집계는
 *    아니고(새 탭·새 세션은 다시 셈) 노이즈를 줄이는 수준이다.
 */

/** 프런트가 보고하는 단계 — 서버 화이트리스트(`_shared/clientFunnelStages.ts`)와 같아야 한다. */
export type ClientFunnelStage = 'paywall_shown' | 'account_created' | 'payment_started';

const SENT_KEY_PREFIX = 'funnel_sent_';

export function trackFunnel(stage: ClientFunnelStage): void {
  try {
    // 세션 1회 가드 — sessionStorage에 단계 이름 플래그만 남는다(PII 아님).
    const key = SENT_KEY_PREFIX + stage;
    if (sessionStorage.getItem(key) === '1') return;
    sessionStorage.setItem(key, '1');

    void supabase.functions
      .invoke('track-funnel', { body: { stage } })
      .then(() => undefined, () => undefined);
  } catch {
    /* 계측은 절대 본 흐름을 죽이지 않는다 */
  }
}
