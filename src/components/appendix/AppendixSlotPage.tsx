import { forwardRef, type ReactNode } from "react";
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
  ({ slot, authorName, children, className }, ref) => (
    <div ref={ref} className={cn("book-page h-full font-sans", className)}>
      <div className="flex h-full flex-col gap-4 px-6 py-8">
        <header className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {slot.index} / 5 · {slot.layer}
          </span>
          <h2 className="text-xl font-bold tracking-tight">{slot.title}</h2>
          <p className="text-sm text-muted-foreground">{narrationFor(slot, authorName)}</p>
        </header>
        <div className="flex-1" data-testid="slot-activity">{children}</div>
      </div>
    </div>
  ),
);
AppendixSlotPage.displayName = "AppendixSlotPage";
