/**
 * 결제 시트 가치 스택 (F8 — 2026-07-29 마케팅 감사) — "9,900원이 무엇을 여는가"만.
 *
 * 배치 계약(결제 시트 안): 상품 카드 → 가치 스택 → RefundNotice(보증 선행) → 계정 주소 순.
 * 보증·환불 문구는 여기 넣지 않는다 — RefundNotice가 전액 환불 보증을 선행으로
 * 담당한다(중복 금지).
 *
 * [2026-08-05 편집장 결정] `CheckoutParentNote`(발달심리 대화식 책읽기 한 문단) 삭제.
 * 결제 시트는 **결정한 뒤 확인하는 화면**이지 설득 화면이 아니다 — 설득은 직전 페이월
 * 게이트에서 끝난다. 118자가 결제 버튼을 화면 밖으로 밀어내는 값을 하지 못했다.
 * 발달 근거를 말할 자리는 랜딩·상세 페이지다. 되살리려면 그쪽에 두고, 여기로는 되돌리지 말 것.
 */
import { Check } from "lucide-react";
import { CHECKOUT_VALUE_STACK } from "@/lib/checkoutProduct";

/** 가치 스택 — "9,900원이 여는 것"을 수량으로. 항목 문구는 checkoutProduct가 단일 소스. */
export const CheckoutValueStack = () => (
  <ul className="grid gap-1.5 text-xs text-foreground/90">
    {CHECKOUT_VALUE_STACK.map((item) => (
      <li key={item} className="flex items-start gap-1.5">
        <Check className="w-3.5 h-3.5 text-primary shrink-0 mt-px" aria-hidden />
        <span className="break-keep leading-relaxed">{item}</span>
      </li>
    ))}
  </ul>
);
