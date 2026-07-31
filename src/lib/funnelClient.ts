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
export type ClientFunnelStage =
  | 'landing_view'
  | 'story_start_clicked'
  | 'chat_gate_blocked'
  | 'chat_gate_returned'
  /**
   * [계측 2026-07-31] 미리보기 **도달**. 기존 `preview_cover_requested`는 *요청*이라
   * 생성 실패·중도 이탈까지 성공으로 집계됐다(analytics 감사). 이건 표지가 실제로 화면에
   * 뜬 시점에만 발화한다 — 페이월 앞의 진짜 분모다.
   */
  | 'preview_reached'
  /**
   * [계측 AIQ-P0-003] 사용자가 **직접 누른** 재시도. `refs §A2`가 재생성률을
   * "가장 강력한 암묵적 품질 신호"로 지목한다 — 결과물이 마음에 안 들었다는 뜻이니까.
   * ⚠️ 자동 self-heal(`retryPassRef`)과 반드시 구분한다. 섞으면 지표가 죽는다.
   */
  | 'image_retry_clicked'
  | 'paywall_shown'
  | 'account_created'
  | 'payment_started';

const SENT_KEY_PREFIX = 'funnel_sent_';

/** 익명 로그인이 설 때까지 기다리는 상한. 넘으면 그 발화는 버린다(본 흐름 불가침). */
const AUTH_WAIT_MS = 5000;

/**
 * 세션이 설 때까지 기다린다. `track-funnel`은 `verify_jwt = true`라 세션 없이 부르면 401이다.
 *
 * 왜 필요한가 — `landing_view`를 붙이며 드러난 레이스:
 * 익명 로그인은 `useAnonAuth`(App 루트)가 하는데, **React는 자식 effect를 부모보다 먼저 돌린다.**
 * 즉 랜딩이 마운트되는 시점에 신규 방문자는 **항상 세션이 없다.** 그냥 쏘면 401이 되고
 * `trackFunnel`은 실패를 삼키므로, `landing_view`는 **정확히 세고 싶은 신규 방문자에게서만
 * 조용히 0**이 된다 — 분모를 만들려다 분모만 없는 상태가 된다.
 */
async function waitForSession(): Promise<boolean> {
  const { data: { session } } = await supabase.auth.getSession();
  if (session) return true;

  return new Promise<boolean>((resolve) => {
    let settled = false;
    let unsubscribe: (() => void) | null = null;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      unsubscribe?.();
      resolve(ok);
    };
    const timer = setTimeout(() => finish(false), AUTH_WAIT_MS);
    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      if (s) finish(true);
    });
    unsubscribe = () => data.subscription.unsubscribe();
  });
}

export function trackFunnel(stage: ClientFunnelStage): void {
  try {
    // 세션 1회 가드 — sessionStorage에 단계 이름 플래그만 남는다(PII 아님).
    const key = SENT_KEY_PREFIX + stage;
    if (sessionStorage.getItem(key) === '1') return;
    sessionStorage.setItem(key, '1');

    void (async () => {
      // 세션이 끝내 안 서면 플래그를 **되돌린다** — 안 그러면 이 세션에서 영영 재시도가 없다.
      if (!(await waitForSession())) {
        sessionStorage.removeItem(key);
        return;
      }
      await supabase.functions.invoke('track-funnel', { body: { stage } });
    })().then(() => undefined, () => undefined);
  } catch {
    /* 계측은 절대 본 흐름을 죽이지 않는다 */
  }
}
