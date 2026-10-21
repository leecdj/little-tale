/**
 * 주문 발급 결과의 **순수 타입·판정**. supabase를 임포트하지 않는다 —
 * 그래야 node --test 그물 안에 들어온다(storyPersistence는 클라이언트를 물고 있어 못 들어온다).
 */

export type CreateOrderResult =
  /** `storyId` 는 책 결제에서만 온다 — 책 없는 상품(`report`, ADR-0070)은 서버가 `null` 을 돌려준다. */
  | { ok: true; orderId: string; storyId: string | null; amount: number }
  | { ok: false; alreadyPaid?: true; paidStoryId?: string };

/**
 * "이미 결제된 책이라 서버가 주문을 안 만들었다"인가.
 *
 * ⚠️ 타입 가드로 따로 빼는 이유: 이 프로젝트는 `strict: false`(=strictNullChecks 꺼짐)라
 * `if (!order.ok)` 안에서 **실패 멤버로의 narrowing이 동작하지 않는다**(성공 멤버 쪽만 된다).
 * 호출부에서 `order.alreadyPaid`를 그냥 읽으면 TS2339로 막힌다 — 캐스트를 여기 한 곳에 가둔다.
 *
 * 🔴 판정을 느슨하게 하면(예: `!r.ok`만 보고 true) **일반 실패까지 "이미 샀다"로 읽혀**
 * 결제창이 영영 안 열린다. 반드시 서버가 보낸 플래그가 정확히 true일 때만 참이다.
 */
export function isAlreadyPaidOrder(
  r: CreateOrderResult,
): r is { ok: false; alreadyPaid: true; paidStoryId?: string } {
  return !r.ok && (r as { alreadyPaid?: boolean }).alreadyPaid === true;
}
