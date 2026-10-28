import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { fetchFreeBookOffer, type FreeBookState } from '@/lib/freeBook';
import { FREE_BOOK_OFFERED, FREE_BOOK_RETIRED_OFFER } from '@/lib/freeBookOffered';
import { storedAccountHint } from '@/lib/storedAccountHint';

/**
 * 「이 계정이 무료 한 권을 받을 수 있나」 — 화면이 결제와 무료 중 무엇을 그릴지의 근거. (ADR-0068)
 *
 * 🔴 **`useCreditBalance` 와 같은 규율**: 세 상태를 뭉개지 않는다. 그 훅의 머리 주석이 이유를
 *    적어 뒀다 — 「조회 중」과 「영영 안 옴」을 호출부가 둘 다 `null` 로 받으면 타입은 통과하는데
 *    사람이 막힌 화면에 갇힌다. 여기서는 그 사고가 **반대 방향**으로도 아프다: 조회 실패를
 *    「자격 없음」으로 접으면 무료 권한이 있는 부모에게 결제 화면을 띄운다.
 *
 * 🔴 **비로그인은 `'unavailable'` 이다. 「자격 없음」이 아니다.**
 *    자격의 축이 계정이라 로그인 전에는 서버가 답할 수 없다. 화면은 그 상태에서
 *    「로그인하고 끝까지 무료로 보기」를 **낙관적으로** 보여 주고, 로그인 뒤 실제 판정을 받는다
 *    (받을 수 없는 계정이면 발급이 402 로 떨어지고 호출부가 결제 화면으로 되돌린다).
 *    이것이 이 기능의 유일한 「약속하고 못 지킬 수 있는」 자리라, 호출부가 그 분기를 반드시 가진다.
 */
/**
 * 🔴 **기다림의 상한** (2026-10-15 검수 [경고 · 머지 전]).
 *
 * 랜딩은 `mayHaveAccount` 동안 가격 절의 약속을 **감춘다**. 그래서 답이 영영 안 오면
 * **가격 절이 영구히 빈 칸**이다 — 이 수정이 만들 수 있는 최악이고, 비로그인 방문자까지
 * 덮친다(`useAuth` 의 `loading` 이 안 끝나는 교착이 그 파일 주석에 실제 이력으로 적혀 있다).
 *
 * 상한을 넘기면 **낙관적으로 연다**(= 처음 온 부모와 같게). 그쪽이 틀릴 때의 값은
 * 「잠깐 거짓을 읽는다」이고, 상한이 없을 때의 값은 「값이 영영 안 보인다」다 — 후자가 비싸다.
 */
export const FREE_BOOK_PENDING_CAP_MS = 4000;

export function useFreeBookOffer(): { offer: FreeBookState; refresh: () => void; mayHaveAccount: boolean } {
  const { user, isAnonymous, loading: authLoading } = useAuth();
  /* 🪦 [ADR-0072] 스위치가 꺼져 있으면 **처음부터 답이 와 있다**(「자격 없음 · retired」) — 기다림도, 서버 호출도 없다. */
  const [offer, setOffer] = useState<FreeBookState>(() => (FREE_BOOK_OFFERED ? 'loading' : FREE_BOOK_RETIRED_OFFER));
  const [nonce, setNonce] = useState(0);
  const [capped, setCapped] = useState(false);

  const refresh = useCallback(() => setNonce((n) => n + 1), []);
  /**
   * 🔴 [2026-10-16 편집장 발견 — CTA 깜빡임] 저장된 세션을 **첫 페인트 전에 동기로** 본다.
   *
   * 종전엔 `authLoading` 동안 「계정이 있을 수도 있다」로 보고 기다렸고, 그래서 **비로그인
   * 방문자까지** `pending` 을 거쳐 CTA 라벨이 한 번 갈아 끼워졌다. 랜딩 방문의 대부분이
   * 비로그인이라 사실상 모두가 그 전환을 봤다.
   *
   * `localStorage` 에 세션이 없거나 익명이면 **기다릴 이유가 없다** — 그 사실은 비동기
   * `getSession()` 없이도 알 수 있다. 모르면(`null`) 종전대로 기다린다 — 더 나빠지지 않는다.
   * ⚠️ 한 번만 읽는다 — 매 렌더 읽으면 탭 복귀마다 또 흔들린다(이 버그가 그렇게 생겼다).
   * 🔴 그래서 이 값은 **`authLoading` 동안에만** 쓴다(아래). 마운트 뒤에 로그인이 들어오는 길이
   *    실제로 있고(메일 확인·재설정 링크가 Site URL = 랜딩으로 되돌아오는 경로, 다른 탭 로그인),
   *    그때 마운트 시점의 `false` 를 계속 믿으면 **조회가 끝날 때까지** 로그인한 부모에게
   *    「첫 권은 끝까지 무료」가 뜬다 — 10-15(T5)에 고친 바로 그 거짓이다(검수 1차 [심각]).
   */
  const [storedHint] = useState<boolean | null>(() => storedAccountHint());

  useEffect(() => {
    setCapped(false);
    const t = setTimeout(() => setCapped(true), FREE_BOOK_PENDING_CAP_MS);
    return () => clearTimeout(t);
  }, [nonce]);

  /* 🔴 **`user` 객체가 아니라 `user?.id` 에 건다** (2026-10-15 검수 [경고]).
     supabase-js 는 **탭이 다시 보일 때마다** `SIGNED_IN` 을 발행하고 새 `user` 객체를 준다.
     객체 동일성에 걸면 그때마다 이 effect 가 다시 돌아 **탭 복귀마다 가격 절이 빈다**. */
  const userId = user?.id ?? null;
  /** 지금 쥐고 있는 답이 **어느 계정의 것**인가. 계정이 바뀌면 쥐지 않는다. */
  const answeredFor = useRef<string | null>(null);

  useEffect(() => {
    if (!FREE_BOOK_OFFERED) {
      setOffer(FREE_BOOK_RETIRED_OFFER);
      return;
    }
    if (authLoading) {
      setOffer('loading');
      return;
    }
    /* 익명 세션은 자격의 주체가 못 된다 — Edge 도 `is_anonymous` 를 403 으로 거절한다.
       부르지 않는다(거절당할 요청을 보내면 콘솔이 빨개지고 원인 추적이 흐려진다). */
    if (!userId || isAnonymous) {
      setOffer('unavailable');
      return;
    }

    let alive = true;
    /* 🔴 **같은 계정의 재조회면 이전 답을 유지한다.** `'loading'` 으로 되돌리면 화면이 약속을
       감추므로, 탭 복귀 한 번에 가격 절이 다시 빈다. 답이 오면 그때 갈아 끼운다.
       ⚠️ **계정이 바뀌었으면 쥐고 있지 않는다** — 남의 자격을 잠깐이라도 보이면 안 된다. */
    const sameAccount = answeredFor.current === userId;
    answeredFor.current = userId;
    setOffer((prev) => (sameAccount && typeof prev === 'object' ? prev : 'loading'));
    void fetchFreeBookOffer().then((res) => {
      if (alive) setOffer(res);
    });
    return () => {
      alive = false;
    };
  }, [userId, isAnonymous, authLoading, nonce]);

  /* 🔴 **`mayHaveAccount` 지 `hasAccount` 가 아니다.** `authLoading` 동안은 계정이 있는지
     **모른다** — 초판은 그 구간을 「없다」로 접었고, 그래서 로그인한 돌아온 부모가 첫
     **332ms 동안 「한 권은 끝까지 무료」(거짓)** 를 읽었다(브라우저 실측 2026-10-15).
     모르는 동안은 **있을 수도 있다**로 본다 = 약속하지 않는다. 화면이 `useAuth` 를 또 부르지
     않게 여기서 돌려준다(판정 ⑹ 이 `landingPriceFace` 를 만든 것과 같은 이유). */
  /* `storedHint === false` = **저장된 진짜 계정이 없다**(익명이거나 아예 없다). 그때는
     세션을 읽는 동안에도 기다리지 않는다 — 기다림이 곧 깜빡임이었다.
     🔴 힌트는 **`authLoading` 가지에만** 먹인다. 세션이 풀린 뒤에는 `user` 가 진실이고,
        힌트가 틀렸더라도(마운트 뒤 로그인) 그 즉시 올바른 답으로 돌아온다. */
  const mayHaveAccount =
    FREE_BOOK_OFFERED && !capped && (authLoading ? storedHint !== false : (!!user && !isAnonymous));
  return { offer, refresh, mayHaveAccount };
}
