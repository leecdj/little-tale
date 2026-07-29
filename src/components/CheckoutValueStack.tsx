/**
 * 결제 시트 설득 블록 (F8 — 2026-07-29 마케팅 감사) — 가치 스택 + 부모 대상 한 문단.
 *
 * 배치 계약(결제 시트 안): 상품 카드 → 가치 스택 → 부모 문단 → RefundNotice(보증 선행) 순.
 * 보증·환불 문구는 여기 넣지 않는다 — 바로 아래 RefundNotice가 전액 환불 보증을
 * 선행으로 담당한다(중복 금지). 이 블록은 "무엇이 열리는가(수량)"와 "왜 가치 있는가
 * (발달 근거)"만 말한다.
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

/**
 * 부모 대상 설득 한 문단 — 발달 근거(대화식 책읽기)만.
 * 🔴 실구현 사실만 적는다: 질문 시스템이 Dialogic Reading 프레임 기반인 것(제품 차별점 4)과
 *    아이가 직접 답해 만든 책이라는 것은 사실. 효과 단정("반드시 ~해집니다")은 쓰지 않는다.
 */
export const CheckoutParentNote = () => (
  <p className="text-[11px] leading-relaxed text-muted-foreground break-keep">
    이 책의 질문들은 발달심리의 <strong className="text-foreground/80">대화식 책읽기(Dialogic
    Reading)</strong> 연구를 반영해 설계됐어요. 아이가 직접 답하며 만든 이야기는 언어 표현과
    읽기 흥미를 함께 키워요 — 표지에 아이 이름이 작가로 적힌 첫 책이에요.
  </p>
);
