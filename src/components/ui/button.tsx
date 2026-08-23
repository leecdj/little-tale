import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * 1계층(주액션) 면 — `default`·`hero`가 공유하는 **단일 원본**.
 * 코랄→피치 그라데이션 + 글로우. 여기를 고치면 제품의 모든 주액션이 함께 움직인다.
 */
/**
 * ⚠️ **컴포넌트 밖에서도 이 상수를 쓴다.** 부록 게임처럼 `<Button>` 대신 raw `<button>`을
 * 쓰는 자리가 있는데(레이아웃 계약이 달라서), 거기서 코랄 면을 **손으로 칠하면** 다음 통일에서
 * 또 빠진다 — 실제로 A4 직후 그런 자리가 13곳 남아 있었다. 면이 필요하면 이걸 import 한다.
 */
export const PRIMARY =
  "bg-gradient-to-r from-hero-from to-hero-to text-hero-ink font-extrabold shadow-[0_6px_16px_hsl(12_80%_60%/.4)] hover:shadow-[0_8px_22px_hsl(12_80%_60%/.5)] hover:brightness-105";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.97]",
  {
    variants: {
      variant: {
        /* 🔴 **1계층 = 하나뿐이다** [미감 헌장 배치3-A4, 2026-08-23]
           `default`와 `hero`가 **같은 문자열**을 가리킨다 — 이름이 둘인 것은 호출부
           `variant="hero"` 20곳을 무의미하게 흔들지 않기 위해서고, 상수 하나를 공유하므로
           **드리프트가 구조적으로 불가능**하다.
           왜 단색 코랄을 없앴나: 편집장이 2026-08-14에 상단바 CTA를 단색에서 이 그라데이션으로
           바꾸며 **"브랜드 전환 색은 하나여야 한다"**를 근거로 남겼다(`docs/DESIGN.md` §7.1).
           그런데 그 규칙이 상단바에만 닿아 있어서, 단색 `bg-primary` 버튼 **17곳**(암묵 16 +
           명시 1)이 여전히 같은 "진행"을 다른 색으로 말하고 있었다(실측). 그 결정의 완주다.
           ⚠️ 그 17곳은 **랜딩에 없다.** 열둘은 상점·장바구니·결제 결과·오류·관리자 화면이지만
           **아이가 보는 화면에도 넷이 남아 있었다** — 챗 재시도(`StudioChatLog`)와 책 리더
           다음 장(`PreviewStory` 반응형 2곳 · `SharedStory`). "부모 지면만 뒤처져 있었다"는
           서술은 과장이라 정정했다(reviewer가 AST로 전수 분류해 반례를 냈다).
           🔴 뒤 셋은 `size="icon"`이다 — 원본 문법은 **아이콘 버튼을 2계층**에 두므로
           그라데이션+글로우가 붙는 것이 옳은지 편집장 육안 판정이 필요하다. 결정("전부 hero로")을
           내가 되돌리지 않고, 검수판에 그 자리를 따로 찍어 올린다.
           ⚠️ 글로우가 부담스러운 자리는 **variant를 바꾸지 말고** `className`으로 `shadow-sm`을
           덮는다 — 상단바가 이미 그렇게 한다. 크롬만 낮추고 색은 하나로 유지한다는 뜻이다. */
        default: PRIMARY,
        hero: PRIMARY,
        outline: "border border-border bg-card shadow-sm hover:bg-muted/50",
        ghost: "hover:bg-muted/50 hover:text-foreground",
      },
      size: {
        default: "h-11 px-5 py-2.5",
        sm: "h-9 rounded-lg px-3.5 text-xs",
        lg: "h-12 rounded-xl px-6 text-base",
        xl: "h-14 rounded-2xl px-8 text-lg",
        icon: "h-10 w-10 rounded-xl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
