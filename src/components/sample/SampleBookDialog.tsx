/**
 * SampleBookDialog — 랜딩 표지를 누르면 **그 자리에서 커지는** 전체화면 팝업.
 *
 * spec: docs/superpowers/specs/2026-09-04-landing-sample-book-popup.md (Phase 3)
 *
 * ## 라우트가 아니라 팝업이다 (편집장 요청)
 * URL이 바뀌지 않는다. 닫으면 방문자는 스크롤 위치 그대로 랜딩에 남는다 — 「샘플을 봤더니
 * 다른 페이지에 와 있더라」가 되면 표지를 누르는 값이 사라진다.
 *
 * ## 전이 — 「그 권수가 클릭되어」
 * 누른 표지의 화면 중심을 재서 패널의 `transform-origin`으로 넘긴다. 패널은 그 점에서
 * 0.36배로 시작해 제 크기로 자란다(260ms) — 눈에는 **그 책이 커진 것**으로 읽힌다.
 * 새 keyframe을 만들지 않았다: DESIGN.md §6의 «등장 = scale, 0.15~0.3s» 대역 안에 있다.
 * `prefers-reduced-motion`이면 크기 전이 없이 페이드만 한다(§6 · 접근성).
 *
 * ## 안 하는 것
 * 후기·별점·공유·결제 CTA 0개. 편집장 요청 그대로 «딱 동화책만» 뜬다.
 */
import { useEffect, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { SampleBookViewer } from "./SampleBookViewer";
import type { SampleBook } from "@/lib/sampleBooks";

export interface CoverOrigin {
  /** 누른 표지의 화면상 중심 (px) */
  x: number;
  y: number;
}

interface Props {
  /** 열었던 책 — **닫는 동안에도 남아 있어야 한다**(아래 주석). */
  book: SampleBook | null;
  open: boolean;
  origin: CoverOrigin | null;
  onClose: () => void;
}

/**
 * 🔴 `open`과 `book`이 **따로**인 이유 (2026-09-04 브라우저 실측으로 잡았다).
 *    처음엔 `open = !!book`이었고 닫을 때 부모가 `book`을 null로 만들었다 — 그러면 이 컴포넌트가
 *    **그 프레임에 통째로 언마운트**되어 둘이 같이 죽는다:
 *      ① 퇴장 애니메이션(`data-state="closed"`)이 한 프레임도 안 돈다
 *      ② Radix의 **포커스 복귀**가 안 일어난다 — 닫고 나면 포커스가 `body`로 떨어져,
 *         키보드 사용자는 방금 누른 표지가 아니라 문서 맨 위로 되돌아간다(실측: 복귀 실패).
 *    그래서 `open`만 false로 내리고 `book`은 남긴다. 내용은 Radix가 퇴장 후 언마운트하므로
 *    닫힌 동안 이미지가 DOM에 남지도 않는다.
 */
export function SampleBookDialog({ book, open, origin, onClose }: Props) {
  /**
   * 팝업이 실제로 차지한 세로. 책 치수를 뷰포트가 아니라 **이 값**으로 잡으면
   * iOS 주소창이 접혔다 펴져도 책이 크롬을 밀어내지 않는다(dvh를 재는 것과 같은 뜻).
   */
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [panelH, setPanelH] = useState<number | undefined>(undefined);
  /**
   * 눌렀던 표지로 **포커스를 직접 되돌린다.**
   *
   * 🔴 Radix의 자동 복귀에 기대지 않는다 — 이 다이얼로그는 `DialogTrigger`를 쓰지 않고
   *    (표지 버튼이 다른 컴포넌트에 산다) 상태로만 열리는데, 그 구성에서는 복귀가 실제로
   *    **안 일어났다**(2026-09-04 실측: 닫은 뒤 `document.activeElement`가 `body`).
   *    키보드 사용자에게는 «샘플을 보고 나오니 문서 맨 위» 가 된다.
   */
  const triggerRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (open) {
      triggerRef.current = document.activeElement as HTMLElement | null;
      return;
    }
    const el = triggerRef.current;
    if (!el || !document.contains(el)) return;
    /* 퇴장 애니메이션(0.18s)이 끝난 뒤에 옮긴다 — 도중에 옮기면 Radix가 다시 가져간다. */
    const t = window.setTimeout(() => el.focus({ preventScroll: true }), 220);
    return () => window.clearTimeout(t);
  }, [open]);
  useEffect(() => {
    if (!open) { setPanelH(undefined); return; }
    const measure = () => setPanelH(panelRef.current?.clientHeight);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [open]);

  if (!book) return null;

  /* 원점이 없으면(키보드 진입 등) 화면 중앙에서 자란다 — 전이가 없어지지 않게. */
  const originX = origin ? `${origin.x}px` : "50%";
  const originY = origin ? `${origin.y}px` : "50%";

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className={cn(
            "fixed inset-0 z-50 bg-foreground/70 backdrop-blur-sm",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0",
            "data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
          )}
        />
        <DialogPrimitive.Content
          /* 포커스는 Radix가 가둔다(열면 안으로, 닫으면 눌렀던 표지로 되돌린다). */
          className={cn(
            "fixed inset-0 z-50 flex flex-col overflow-hidden bg-background outline-none",
            "sample-book-pop",
          )}
          style={{ transformOrigin: `${originX} ${originY}` }}
          aria-describedby={undefined}
        >
          {/* 무대 — 미리보기와 같은 밝은 코랄·피치 톤(DESIGN.md §8.3) */}
          <div className="pointer-events-none absolute inset-0 storybook-pattern" aria-hidden />

          <header className="relative z-10 flex h-14 shrink-0 items-center gap-3 border-b border-border/50 bg-card/80 px-3 backdrop-blur-sm">
            <div className="min-w-0 flex-1 text-center">
              <DialogPrimitive.Title className="truncate text-base font-bold text-foreground">
                {book.title}
              </DialogPrimitive.Title>
            </div>
            {/* 44×44 — 아이 손가락 하한(UX 우선순위 2). 아이콘 자리는 그대로 두고 히트만 넓힌다. */}
            <DialogPrimitive.Close
              className="absolute right-2 top-1/2 -translate-y-1/2 grid h-11 w-11 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={book.language === "en" ? "Close" : "닫기"}
            >
              <X className="h-5 w-5" />
            </DialogPrimitive.Close>
          </header>

          <div ref={panelRef} className="relative z-10 flex-1 overflow-y-auto overscroll-contain px-3 py-4">
            <div className="flex min-h-full flex-col items-center justify-center">
              <SampleBookViewer book={book} panelH={panelH} />
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
