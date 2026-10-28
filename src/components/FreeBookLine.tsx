import { BOOK_PREVIEW_PRICE_LINE } from '@/lib/checkoutProduct';
import { cn } from '@/lib/utils';

/**
 * 책 버튼 밑 한 줄 — 무엇이 무료이고 한 권이 얼마인가.
 *
 * 🪦 [2026-10-26 · ADR-0072] 종전 «첫 권은 끝까지 무료 · 카드 등록 없이»(ADR-0068)는 **은퇴했다** — 무료 한 권이 없다.
 *    그래서 계정 자격을 묻던 훅(`useFreeBookOffer`)도 더 부르지 않는다. 누구에게나 참인 한 줄 하나다.
 *    이름(`FreeBookLine`)은 소비처 둘(`TonightChainCard`·`ChildReport`)의 import 를 흔들지 않으려고 그대로 둔다.
 * 🔴 «미리보기 무료»는 사실이다 — 1분 만들기는 앞 `FREE_PREVIEW_PAGES` 장까지, 아이가 직접 만들기는 대화 앞부분까지 값 없이 열린다.
 * 🔴 금액은 `DIGITAL_PRICE_LABEL` 에서 온다(문구에 숫자를 적지 않는다).
 */
export const FreeBookLine = ({ className }: { className?: string }) => (
  <p className={cn('text-center text-sm text-muted-foreground break-keep', className)}>
    {BOOK_PREVIEW_PRICE_LINE}
  </p>
);
