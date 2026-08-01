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
   * [계측 2026-07-31] 게임. 24슬롯이 몰입 장치인지 이탈 지점인지 판정할 유일한 수단.
   * `game_skipped`가 `game_started`에 육박하면 게임이 방해물이라는 뜻이다.
   */
  | 'game_started'
  | 'game_skipped'
  /**
   * [게임 감사 2026-08-02 · GAM-P0-001] 게임 완주. **`started - skipped`로 대체할 수 없다** —
   * 도중 이탈(앱 종료·새로고침)이 둘 다에 안 잡혀 조용히 완주로 계산된다.
   * 24슬롯 에코 재저작(팔레트, 편집장 저작)을 시작하기 전에 이 분자를 먼저 본다.
   */
  | 'game_cleared'
  /**
   * [계측 2026-07-31] 결제 후 **가치 실현**. 산 사람이 실제로 값어치를 느꼈는지의 대리 지표다.
   * 둘 다 0이면 "결제는 했는데 아무도 쓰지 않는" 상태 — 환불·불만의 선행 신호.
   * `share_created`는 유일한 무료 유입 채널의 분자이기도 하다.
   */
  | 'share_created'
  | 'pdf_downloaded'
  /**
   * [계측 2026-07-31] 사용자에게 실패가 **보인** 순간. 서버 로그와 달리 "사람이 겪었나"를 센다.
   * 3rd-party 에러 트래킹이 0건이라(CONTEXT §5) 이게 유일한 사용자 체감 실패 신호다.
   */
  | 'error_shown'
  /**
   * [계측 AIQ-P0-003] 사용자가 **직접 누른** 재시도. `refs §A2`가 재생성률을
   * "가장 강력한 암묵적 품질 신호"로 지목한다 — 결과물이 마음에 안 들었다는 뜻이니까.
   * ⚠️ 자동 self-heal(`retryPassRef`)과 반드시 구분한다. 섞으면 지표가 죽는다.
   */
  | 'image_retry_clicked'
  /**
   * [2026-08-01] 힌트 카드가 **그림 없이**(글리프 폴백) 렌더된 세션.
   * optionId가 있으면 카드 그림은 언제나 나오므로, 이게 오른다는 건 그 턴이 팔레트 저작본이
   * 아니라 폴백(`companionFallbackChoices`·`DEFAULT_CHOICE_OPTIONS`)이었다는 뜻이다 —
   * 그림 결손이 아니라 **챗 턴 폴백률**을 센다.
   */
  | 'hint_card_art_missing'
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

/** 유입 출처를 담아 두는 세션 키. 값은 `^[a-z0-9]{1,12}$`로 정제된 짧은 라벨뿐이다. */
const SRC_KEY = 'funnel_src';

/**
 * 유입 출처 라벨을 세션에 기억한다. **랜딩에서 한 번만** 부른다.
 *
 * ## 왜 이게 개인정보가 아닌가 (이 설계의 존립 근거)
 * 개인을 추적하는 게 아니라 **카운터를 광고별로 쪼개는 것**이다.
 * `landing_view` 하나를 세던 것을 `landing_view__insta` / `landing_view__kakao`로 나눠 셀 뿐,
 * "누가 어디서 왔다"는 어디에도 저장되지 않는다. 저장되는 행은 여전히 `(날짜, 단계, 숫자)`다.
 * 그래서 처리방침의 "추적 도구 미사용"(PrivacyPolicy.tsx:92)과 충돌하지 않는다 —
 * 쿠키도 기기 식별자도 심지 않는다.
 *
 * ## 왜 이렇게까지 좁게 정제하나
 * 이 값이 **DB 컬럼이 아니라 단계 이름의 일부**가 되기 때문이다. 임의 문자열을 허용하면
 * ①카디널리티가 폭발해 대시보드가 못 읽게 되고 ②URL로 아무 문자열이나 DB에 밀어넣는
 * 경로가 열린다. 서버 RPC도 `^[a-z0-9_]{1,40}$`로 이중 검증하지만, 여기서 먼저 막는다.
 *
 * 사용법 — 광고 링크를 `littletale.co.kr/?src=insta`로 만들면 된다.
 */
export function captureFunnelSource(search: string): void {
  try {
    const raw = new URLSearchParams(search).get('src') ?? new URLSearchParams(search).get('utm_source');
    if (!raw) return;
    const clean = raw.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
    if (!clean) return;
    // 먼저 기록된 출처를 이긴다 — 세션 중 링크를 다시 타도 최초 유입이 진실이다.
    if (sessionStorage.getItem(SRC_KEY)) return;
    sessionStorage.setItem(SRC_KEY, clean);
  } catch {
    /* 계측은 절대 본 흐름을 죽이지 않는다 */
  }
}

function sourceSuffix(): string {
  try {
    const s = sessionStorage.getItem(SRC_KEY);
    return s ? `__${s}` : '';
  } catch {
    return '';
  }
}

export function trackFunnel(stage: ClientFunnelStage): void {
  try {
    // 출처가 있으면 단계를 광고별로 쪼갠다. 없으면(직접 유입) 기존 이름 그대로 —
    // 즉 **기존 대시보드 쿼리는 그대로 동작한다**(광고 트래픽만 별도 행으로 늘어난다).
    const suffixed = `${stage}${sourceSuffix()}`;
    // 세션 1회 가드 — sessionStorage에 단계 이름 플래그만 남는다(PII 아님).
    const key = SENT_KEY_PREFIX + suffixed;
    if (sessionStorage.getItem(key) === '1') return;
    sessionStorage.setItem(key, '1');

    void (async () => {
      // 세션이 끝내 안 서면 플래그를 **되돌린다** — 안 그러면 이 세션에서 영영 재시도가 없다.
      if (!(await waitForSession())) {
        sessionStorage.removeItem(key);
        return;
      }
      // ⚠️ `stage`가 아니라 `suffixed`를 보낸다 — 아니면 세션 가드만 광고별로 갈리고
      //    DB엔 합쳐진 값이 들어가 광고 분해가 통째로 안 된다(원래 이 줄이 그랬다).
      await supabase.functions.invoke('track-funnel', { body: { stage: suffixed } });
    })().then(() => undefined, () => undefined);
  } catch {
    /* 계측은 절대 본 흐름을 죽이지 않는다 */
  }
}
