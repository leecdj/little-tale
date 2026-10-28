/**
 * 랜딩 가격·CTA 얼굴 — **순수 모듈**(import 는 같은 순수 모듈 `freeBookOffered.ts` 하나뿐).
 *
 * `freeBook.ts` 는 supabase 클라이언트를 들고 있어 `node --test` 로 못 읽는다. 판정은
 * 브라우저 없이 재야 하므로 여기 둔다. `freeBook.ts` 가 재수출하니 호출부는 종전 그대로다.
 */

import { FREE_BOOK_OFFERED } from './freeBookOffered.ts';

export type LandingPriceFace = 'default' | 'pending' | 'used' | 'paid';

/**
 * CTA 버튼이 **「첫 권 무료」를 말해도 되나** — 랜딩의 큰 버튼 전부가 이걸 쓴다.
 *
 * 🔴 [2026-10-16 편집장 발견] 여섯 자리가 전부 `priceFace === 'default' ? 무료 : 중립` 이라는
 *    **두 갈래 삼항**이었다. `priceFace` 는 값이 **넷**(`default`·`pending`·`used`·`paid`)인데
 *    `pending`(= 아직 모른다)이 `else` 로 떨어져 중립 얼굴이 먼저 그려졌고, 답이 오면
 *    「첫 권 무료로 만들기」로 **갈아 끼워졌다.** 그게 편집장이 본 깜빡임이다.
 *    가격 절은 `pending` 일 때 자리를 비워 올바르게 처리돼 있었는데(`invisible`),
 *    정작 **화면에서 제일 큰 버튼**만 그 분기를 안 탔다.
 *
 * 중립 얼굴(`ctaUsed`·`ctaSubUsed`)은 **누구에게나 참**이라 `pending` 에 쓰기 안전하다 —
 * 거짓이었던 적은 없고, 문제는 «틀림»이 아니라 «바뀜»이었다. 바뀌는 횟수 자체를 줄이는 일은
 * `storedAccountHint` 가 맡는다(비로그인은 `pending` 을 아예 안 거친다).
 *
 * ⚠️ 얼굴이 하나 더 생기면 **여기만** 고친다. 호출부에 삼항을 다시 적지 않는다 —
 *    그렇게 흩어 놓은 결과가 이 버그다.
 */
export function landingCtaFace(face: LandingPriceFace): 'free' | 'neutral' {
  /* 🪦 [ADR-0072] 무료 한 권 은퇴 — 어떤 얼굴이 와도 무료를 말하지 않는다(`freeBookOffered.ts`). */
  if (!FREE_BOOK_OFFERED) return 'neutral';
  return face === 'default' ? 'free' : 'neutral';
}
