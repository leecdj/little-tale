import { forwardRef, useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { narrationFor, type AppendixSlot } from "@/lib/appendix/appendixJourney";

export interface AppendixSlotPageProps {
  slot: AppendixSlot;
  authorName: string;
  /** 활동은 2c에서 들어온다. 지금은 비어 있다. */
  children?: ReactNode;
  className?: string;
}

/**
 * 부록 한 장의 셸 — 서사 한 줄 + 활동 자리.
 *
 * react-pageflip 계약: 페이지 컴포넌트는 **forwardRef 필수**(`BookPages.tsx:11`).
 */
export const AppendixSlotPage = forwardRef<HTMLDivElement, AppendixSlotPageProps>(
  ({ slot, authorName, children, className }, ref) => {
  const actRef = useRef<HTMLDivElement>(null);

  /**
   * ⚠️ **활동 영역의 포인터를 플립북에서 격리한다.**
   *
   * react-pageflip은 컨테이너에 **네이티브** 리스너를 달아 눌림을 페이지 넘김으로 해석한다.
   * React의 `onPointerDown={e => e.stopPropagation()}`으로는 못 막는다 — React 17+는
   * root에 위임하므로 **컨테이너의 네이티브 리스너가 먼저** 발화한다.
   *
   * 브라우저 실측(2026-08-04): 스피커 버튼을 탭하면 슬롯 1이 사라지고 **슬롯 2로 넘어갔다**
   * (스크린샷으로 확인 — 리프가 `display:none`이 됐다). 카드는 페이지 중앙이라 안 걸렸고
   * 상단의 스피커만 걸렸다. jsdom엔 그 리스너가 없어 **테스트는 내내 초록이었다.**
   */
  useEffect(() => {
    const el = actRef.current;
    if (!el) return;
    const stop = (e: Event) => e.stopPropagation();
    const types = ["pointerdown", "mousedown", "touchstart"] as const;
    for (const t of types) el.addEventListener(t, stop);
    return () => { for (const t of types) el.removeEventListener(t, stop); };
  }, []);

  return (
    <div ref={ref} className={cn("book-page h-full font-sans", className)}>
      {/*
        여백이 화면 크기를 따라간다 — 폰 페이지는 370px인데 `py-8`(32×2)만 **17%**를 먹었다.
        데스크탑 페이지(576px)에서는 같은 여백이 11%라 넉넉하다. 한 값으로 고정하면 폰이 진다.
      */}
      <div className="flex h-full flex-col gap-3 px-4 py-5 sm:gap-4 sm:px-6 sm:py-8">
        <header className="flex flex-col gap-1 sm:gap-1.5">
          {/*
            폰에서는 뺀다 — 같은 리프 위에 있는 여정 레일이 "{index} {layer}"를 이미 칸으로 말한다.
            데스크탑은 무대가 **다른 리프**라 이 줄이 오른쪽 면의 유일한 위치 표시다(그래서 남긴다).
          */}
          <span className="hidden text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:block">
            {slot.index} / 5 · {slot.layer}
          </span>
          <h2 className="text-lg font-bold tracking-tight sm:text-xl">{slot.title}</h2>
          <p className="text-sm text-muted-foreground">{narrationFor(slot, authorName)}</p>
        </header>
        {/*
          ⚠️ `min-h-0`이 없으면 **활동이 조용히 잘린다.** flex 아이템의 기본값은
             `min-height:auto`라 내용보다 작아지지 못한다 → 자식(`SlotActivity`)의
             `overflow-y-auto`가 영영 발동하지 못하고, 대신 이 칸이 자라 페이지 밖으로 넘친다.
             책 페이지는 고정 정사각이라(`flipbookDims.ts`) 넘친 만큼 **잘려서 안 보인다**.
             브라우저 실측(2026-08-04 · 480×480): 넘침 33px → `min-h-0` 넣으니 0, 자식이 스크롤로 흡수.
        */}
        <div ref={actRef} className="min-h-0 flex-1" data-testid="slot-activity">{children}</div>
      </div>
    </div>
  );
  },
);
AppendixSlotPage.displayName = "AppendixSlotPage";
