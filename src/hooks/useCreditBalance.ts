import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import {
  creditBalanceFromLots,
  type CreditBalance,
  type CreditLotRow,
} from '@/lib/creditBalance';

/**
 * 이용권 잔량을 읽는다 — **세 상태를 그대로 전달한다**(묶음 Task 9 · ADR-0064).
 *
 * 🔴 이 훅의 유일한 책임은 **`null` 로 뭉개지 않는 것**이다. 순수 로직(`creditBalance.ts`)이
 *    「조회 중」과 「영영 안 옴」을 아무리 잘 갈라도, 호출부가 둘 다 `null` 로 넘기면 같은
 *    사고가 난다 — 타입은 통과하는데 비로그인 아이가 막힌 화면에 갇힌다(설계검토 [심각]).
 *    `useCreditBalance.test.tsx` 가 그 배선을 잠근다.
 *
 * ## 상태가 어떻게 정해지는가
 *
 *   세션 해석 중            → `"loading"`  (곧 안다)
 *   세션 없음·익명          → `"unavailable"` (영영 안 온다 — 읽을 주체가 없다)
 *   조회 중                 → `"loading"`
 *   조회 성공               → `number`
 *   조회 실패(네트워크·RLS) → `"unavailable"` (0 이 **아니다**. 0 은 「확인했는데 없다」다)
 *
 * ⚠️ 실패를 `0` 으로 접지 않는 이유: 0 은 「없다」를 **확인한** 값이라 책장이 「남은 이야기
 *    0권」을 안 그리는 근거가 되고, 벽도 정당하게 뜬다. 그런데 네트워크가 한 번 끊긴 것을
 *    0 으로 읽으면 **이용권을 산 부모에게 벽을 띄우게 된다** — 같은 화면이지만 한쪽은 참이고
 *    한쪽은 거짓이다. 둘 다 벽을 띄우더라도 **이유를 섞지 않는다**(계측이 구분을 잃는다).
 *
 * ## 🔴 묶음 플래그로 끄지 않는다
 *
 * 묶음이 꺼져 있어도 **이미 적립된 이용권은 유효하다**(환불·증정 경로로 생긴다).
 * 플래그는 «파는 것»을 감추지 «가진 것»을 지우지 않는다.
 */
export function useCreditBalance(): { balance: CreditBalance; refresh: () => void } {
  const { user, isAnonymous, loading: authLoading } = useAuth();
  const [balance, setBalance] = useState<CreditBalance>('loading');
  const [nonce, setNonce] = useState(0);

  const refresh = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    /* dev 전용 `?_credits=N` — 결제 없이 이용권 표시(책장 카드·상단 뱃지)를 검수한다. 프로덕션 번들에선 DEV 가드로 죽은 가지. */
    const devCredits = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('_credits') : null;
    if (devCredits !== null) {
      setBalance(Number(devCredits));
      return;
    }
    if (authLoading) {
      setBalance('loading');
      return;
    }
    // 익명 세션은 적립 주체가 못 된다(결제는 정식 계정에만 붙는다) — 영영 안 온다.
    if (!user || isAnonymous) {
      setBalance('unavailable');
      return;
    }

    let alive = true;
    setBalance('loading');

    // 🔴 만료 필터를 **쿼리에 넣지 않는다.** 서버 시계와 브라우저 시계가 다를 수 있고,
    //    무엇보다 경계 판정이 두 곳(SQL · TS)으로 갈린다. 행을 받아 와서 `creditBalanceFromLots`
    //    **하나**로 센다 — 그 함수가 SQL 의 `spend_story_credit` 과 같은 규칙을 적은 자리다.
    //    `remaining > 0` 만 서버에서 거른다(부분 인덱스가 그 모양이라 공짜다).
    // 타입 생성기가 아직 모르는 새 표라 `from` 이름 유니온을 우회한다
    // (마이그레이션 적용 후 types.ts 를 재생성하면 이 캐스트는 사라진다 —
    //  `adminDashboard.ts` 의 rpc 캐스트와 같은 이유·같은 모양).
    // ⚠️ 지금 types.ts 는 표 다섯 개만 담고 있고 `payment_orders` 조차 없다 — 이 표만의 문제가 아니다.
    const client = supabase as unknown as {
      from: (table: string) => {
        select: (cols: string) => {
          gt: (col: string, v: number) => PromiseLike<{ data: CreditLotRow[] | null; error: { message: string } | null }>;
        };
      };
    };

    void client
      .from('story_credit_lots')
      .select('remaining, expires_at')
      .gt('remaining', 0)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) {
          console.error('useCreditBalance failed', error);
          setBalance('unavailable');
          return;
        }
        setBalance(creditBalanceFromLots(data ?? [], new Date()));
      });

    return () => {
      alive = false;
    };
  }, [authLoading, user, isAnonymous, nonce]);

  return { balance, refresh };
}
