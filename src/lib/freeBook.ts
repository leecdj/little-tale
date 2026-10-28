import { supabase } from '@/integrations/supabase/client';
import { readInvokeError } from '@/lib/invokeError';

/**
 * freeBook.ts — 「계정당 한 권 무료」의 **클라이언트 쪽 문**. (ADR-0068)
 *
 * 🪦 [2026-10-26 · ADR-0072] **은퇴했다** — `FREE_BOOK_OFFERED === false`(`freeBookOffered.ts`). 아래 경로는
 *    스위치를 다시 켤 때를 위해 남긴다. 꺼져 있는 동안 화면은 무료를 말하지 않고 서버도 부르지 않는다.
 *
 * 서버 모양은 `supabase/functions/claim-free-book` 하나다 — `storyId` 를 보내면 **발급**,
 * 안 보내면 **조회**다. 그 비대칭이 호출부에 새지 않게 여기서 두 함수로 가른다.
 *
 * ## 🔴 「모른다」를 「없다」로 접지 않는다
 * `useCreditBalance` 가 같은 규율을 먼저 세웠다(그 파일 머리 주석). 조회 실패를 「자격 없음」으로
 * 접으면 **무료 권한이 있는 부모에게 결제 화면을 띄우게 된다** — 화면은 같지만 한쪽은 참이고
 * 한쪽은 거짓이다. 그래서 실패는 `'unavailable'`(영영 안 온다)로 따로 둔다.
 *
 * ## 🔴 자격을 여기서 세지 않는다
 * 「받을 수 있나」는 서버의 `free_book_blocker` 하나만 안다. 클라가 한 번 더 세면 그 식이
 * 둘로 갈리고, 「무료로 보기가 떴는데 눌러도 안 열리는」 상태가 결제 화면에서 난다.
 */

export interface FreeBookOffer {
  /** 서버 판정. 이 값만 화면 분기의 근거다. */
  eligible: boolean;
  /** 막힌 이유 — `already_granted` · `has_paid_book` · null. 사람 말로 바꾸는 건 호출부 몫. */
  reason: string | null;
  /** 이미 썼다면 **어느 책**이었나. 책장에서 그 책으로 보내는 데 쓴다. */
  storyId: string | null;
}

/**
 * 세 상태를 그대로 전달한다 — `CreditBalance` 와 같은 모양.
 *   `'loading'`     곧 안다
 *   `'unavailable'` 영영 안 온다(비로그인·익명·조회 실패). **「자격 없음」과 다르다.**
 *   `FreeBookOffer` 서버가 판정했다
 */
export type FreeBookState = 'loading' | 'unavailable' | FreeBookOffer;

/**
 * 랜딩 가격 절이 **어느 얼굴**을 쓸지. (2026-10-15 편집장 판정 ⑹-A)
 *
 * 🔴 **두 랜딩이 같은 식을 쓰게 하려고 여기 둔다.** T5 는 이 판정을 `QuestHome` 안에
 * 손으로 적었고, 그래서 **영어 랜딩(`EnglishLanding`)에 안 닿았다** — 검수가 그걸 잡았다.
 * 화면마다 각자 세면 한쪽만 고쳐지는 사고가 반복된다(커널 객관성 §영향도 분석).
 *
 *   `default` 처음 온 부모 — **계정이 없으면 「모른다」도 여기다.** 랜딩 방문의 대부분은
 *             비로그인이고, 그 상태를 「이미 썼다」로 접으면 낯선 부모에게 값부터 보이게 된다.
 *   `pending` **계정은 있는데 아직 모른다** — 아래 설명. 자리를 비우고 기다린다.
 *   `used`    무료 한 권을 **이미 쓴** 부모 — 「한 권은 끝까지 무료」가 거짓이다.
 *   `paid`    처음부터 **돈을 낸** 부모 — 그에게도 거짓이고, 「받으셨어요」는 **더** 거짓이다.
 *
 * 🔴 **네 번째 얼굴 `pending` — 「첫 페인트 깜박임」을 막는다** (편집장 2026-10-15).
 *
 *   `loading` + **계정이 있을 수 있음** = 곧 답이 온다. 그 사이에 「한 권은 끝까지 무료」를 띄우면,
 *   이미 썼거나 돈을 낸 부모가 **잠깐 거짓을 읽고** 글자가 바뀐다. 약속은 **되물릴 수 없는
 *   종류**라(그 자리가 ADR-0068 이 「유일하게 약속하고 못 지킬 수 있는 자리」라 부른 곳이다)
 *   잠깐이라도 띄우지 않는다 — 화면은 자리를 **비워 두고 기다린다**.
 *
 *   ⚠️ **`mayHaveAccount` 는 「모른다」를 포함한다.** 세션을 읽는 동안(`authLoading`)은
 *      계정이 있는지 모르므로 **기다린다** — 「없다」로 접었더니 로그인한 부모가 첫 332ms 를
 *      거짓으로 읽었다(실측).
 *   🔴 [2026-10-16 갱신] 단, **저장된 세션이 아예 없으면 기다리지 않는다**
 *      (`useFreeBookOffer` 의 `storedAccountHint`). 비로그인까지 기다리게 했더니
 *      **CTA 라벨이 첫 페인트마다 갈아 끼워졌다** — 가격 절은 자리를 비워 가려졌지만
 *      화면 맨 위 버튼은 그대로 보였다. 힌트는 `authLoading` 동안에만 쓰므로, 틀려도
 *      세션이 풀리는 즉시 위 규율로 돌아온다.
 *   ⚠️ **조회 실패(`unavailable`)는 기다리지 않는다** — 답이 영영 안 온다. 그 경우는
 *      낙관적으로 `default` 다(결제 시트가 402 로 되돌린다. 로그인 버튼이 쓰는 것과 같은 규율).
 */
/* 얼굴 판정과 타입의 **원본은 `landingCtaFace.ts`** 다(import 없는 순수 모듈이라 node 로 잰다).
   여기서는 재수출만 한다 — 호출부가 종전처럼 `@/lib/freeBook` 에서 가져다 쓴다. */
import type { LandingPriceFace } from './landingCtaFace';
import { FREE_BOOK_OFFERED, FREE_BOOK_RETIRED_OFFER } from './freeBookOffered';
export type { LandingPriceFace } from './landingCtaFace';
export { landingCtaFace } from './landingCtaFace';
export { FREE_BOOK_OFFERED, FREE_BOOK_RETIRED_OFFER, FREE_BOOK_RETIRED_REASON } from './freeBookOffered';

export function landingPriceFace(offer: FreeBookState, mayHaveAccount: boolean): LandingPriceFace {
  /* 🪦 [ADR-0072] 무료 한 권 은퇴 — 누구에게나 참인 얼굴은 «돈을 낸 부모»의 것(「필요할 때 한 권씩 · 한 권에 ₩…」)이다.
     `default`(첫 권 무료)·`used`(받으셨어요)·`pending`(기다림) 어느 것도 이제 맞지 않는다. */
  if (!FREE_BOOK_OFFERED) return 'paid';
  if (offer === 'loading') return mayHaveAccount ? 'pending' : 'default';
  if (typeof offer !== 'object') return 'default';
  if (offer.reason === 'already_granted') return 'used';
  if (offer.reason === 'has_paid_book') return 'paid';
  return 'default';
}

/** 자격 조회 — 발급하지 않는다(`storyId` 를 보내지 않는 것이 그 계약이다). */
export async function fetchFreeBookOffer(): Promise<FreeBookOffer | 'unavailable'> {
  /* 🪦 [ADR-0072] 묻지 않는다 — 서버도 «retired» 로만 답한다(`claim-free-book`). */
  if (!FREE_BOOK_OFFERED) return FREE_BOOK_RETIRED_OFFER;
  const { data, error } = await supabase.functions.invoke('claim-free-book', { body: {} });
  if (error) {
    console.error('fetchFreeBookOffer failed', error);
    return 'unavailable';
  }
  const d = data as Partial<FreeBookOffer> | null;
  // 🔴 `eligible` 이 참이라고 **명시**될 때만 무료로 읽는다. 응답이 뭉개지면 결제 화면이 뜬다 —
  //    그쪽이 안전한 방향이다(공짜로 여는 것보다 한 번 더 묻는 쪽).
  if (!d || typeof d.eligible !== 'boolean') return 'unavailable';
  return { eligible: d.eligible, reason: d.reason ?? null, storyId: d.storyId ?? null };
}

/**
 * 발급 — 이 책을 무료 권한으로 연다.
 *
 * `spendStoryCredit` 와 같은 결과 어휘를 쓴다(호출부가 두 경로를 같은 모양으로 다룬다):
 *   `opened`  방금 열었다 · `already` 이미 열려 있었다(권한 소모 0)
 *   `used`    자격 없음(402) — 이 계정은 이미 썼거나 결제한 책이 있다
 *   `error`   그 밖
 */
export async function claimFreeBook(
  storyId: string,
): Promise<{ result: 'opened' | 'already' | 'used' | 'error' }> {
  const { data, error } = await supabase.functions.invoke('claim-free-book', {
    body: { storyId },
  });
  if (error) {
    /* ⚠️ `error.context` 는 **소비되지 않은 Response** 라 body 가 ReadableStream 이다 —
       clone().text() 로 읽지 않으면 402 인지 500 인지가 통째로 뭉개진다(F9 교훈 · spendStoryCredit 과 같다). */
    const { status } = await readInvokeError(error);
    if (status === 402) return { result: 'used' };
    console.error('claimFreeBook failed', error);
    return { result: 'error' };
  }
  const d = data as { ok?: boolean; already?: boolean } | null;
  if (!d?.ok) return { result: 'error' };
  return { result: d.already === true ? 'already' : 'opened' };
}
