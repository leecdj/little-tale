import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

const Dialog = DialogPrimitive.Root;

const DialogTrigger = DialogPrimitive.Trigger;

const DialogPortal = DialogPrimitive.Portal;

const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className,
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>
>(({ className, children, ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        // w-[calc(100%-2rem)] = 모바일 좌우 16px gutter를 베이스가 보장 (2026-07-22 오버플로 스윕).
        // ⚠️ 소비처에서 margin 유틸로 여백을 만들지 말 것 — fixed+translate 중심 배치에서 margin은
        //    폭을 줄이지 않고 중심을 밀어 우측이 뷰포트를 뚫는다(구 StoryStudio w-full+가로 margin 사고).
        // 🔴 grid-cols-[minmax(0,1fr)] — 이게 없으면 암묵 트랙이 `auto`라 **자식의 min-content가
        //    트랙 폭이 된다.** 안에 `truncate`(=white-space:nowrap) 텍스트가 하나만 있어도 그
        //    문장의 통짜 폭이 하한이 되어 트랙이 p-6 안쪽 상자보다 커지고, 넘친 만큼이 전부
        //    **오른쪽으로만** 쏟아진다(좌 24px / 우 5px 비대칭 + 잘린 것처럼 보임 — 390px 실측).
        //    minmax(0,·)로 하한을 0으로 내려야 자식이 상자 안에서 줄어들고 truncate도 비로소 작동한다.
        //    ⚠️ min-width:0을 자식에 주는 것으로는 못 고친다 — min-width는 하한을 **올릴** 뿐이라
        //    컨테이너의 intrinsic min-content를 낮추지 못한다(2026-07-31 실측으로 확인).
        // 🔴 max-h + overflow-y-auto — 없으면 **내용이 뷰포트보다 길 때 위아래로 잘려 나가고
        //    되찾을 방법이 없다.** top-50%+translate-y--50% 중심 배치라 넘친 만큼이 위/아래로
        //    똑같이 흘러나가는데, Radix가 열려 있는 동안 body는 overflow:hidden이라 페이지도
        //    안 움직이고 이 상자에도 스크롤러가 없었다 → 제출 버튼도 닫기(X)도 못 누른다.
        //    실측(mobile-flow 감사 2026-08-13): 375×340(iPhone SE + 키보드)에서 결제 계정
        //    다이얼로그 550px가 위 105px·아래 105px 잘림, "다음"(bottom 376) 도달 불가 = 결제 막힘.
        //    dvh를 쓰는 이유 = iOS 주소창이 접혔다 펴져도 상한이 실제 가시 높이를 따라간다.
        "fixed left-[50%] top-[50%] z-50 grid grid-cols-[minmax(0,1fr)] w-[calc(100%-2rem)] max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain translate-x-[-50%] translate-y-[-50%] gap-4 rounded-lg border bg-background p-6 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]",
        className,
      )}
      {...props}
    >
      {children}
      {/* 🔴 `p-3.5 -mr-3.5 -mt-3.5` — 히트 영역만 16×16 → 44×44로 넓힌다.
          아이콘(w-4)도 **아이콘이 놓이는 자리도** 안 움직인다: 패딩 14px만큼 상자를 키우고
          같은 14px을 음수 마진으로 되돌리므로 X는 여전히 right-4/top-4 자리에 그려진다
          (렌더 불변, 커진 건 손가락이 닿는 넓이뿐). 실측 근거 = mobile-flow 감사 부록 C.
          ⚠️ 이 상자는 다이얼로그 우상단 44px을 먹는다 — 제목이 그 아래로 파고들 만큼
             길면 제목 탭이 닫기로 먹힌다. 제목은 `p-6` 안쪽이라 현재는 안 겹친다(375px 실측). */}
      <DialogPrimitive.Close className="absolute right-4 top-4 p-3.5 -mr-3.5 -mt-3.5 rounded-sm opacity-70 ring-offset-background transition-opacity data-[state=open]:bg-accent data-[state=open]:text-muted-foreground hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none">
        <X className="h-4 w-4" />
        <span className="sr-only">Close</span>
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPortal>
));
DialogContent.displayName = DialogPrimitive.Content.displayName;

/**
 * ⚠️ `pr-6` — 닫기(X)의 히트 영역이 44px로 넓어지면서 **제목이 그 밑으로 들어갈 수 있게 됐다.**
 * 실측(375px, 결제 계정 다이얼로그): 제목 잉크 오른쪽 끝 9px이 닫기 상자와 겹쳐,
 * 제목 끝을 누르면 `elementFromPoint`가 닫기 버튼을 돌려줬다 — 결제 화면에서 오탭 닫힘은
 * 되찾기 어려운 이탈이다. 이 여백이 제목을 닫기 구역 **앞에서 끊는다**(줄바꿈이 대신 일어난다).
 */
const DialogHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex flex-col space-y-1.5 pr-6 text-center sm:text-left", className)} {...props} />
);
DialogHeader.displayName = "DialogHeader";

const DialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2", className)} {...props} />
);
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn("text-lg font-semibold leading-none tracking-tight", className)}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description ref={ref} className={cn("text-sm text-muted-foreground", className)} {...props} />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
