/**
 * SampleBookDialog — 랜딩 표지를 누르면 **그 자리에서 커지는** 전체화면 팝업.
 *
 * spec: docs/superpowers/specs/2026-09-04-landing-sample-book-popup.md (Phase 3)
 *
 * ## 라우트가 아니라 팝업이다 (편집장 요청)
 * URL이 바뀌지 않는다. 닫으면 방문자는 스크롤 위치 그대로 랜딩에 남는다 — 「샘플을 봤더니
 * 다른 페이지에 와 있더라」가 되면 표지를 누르는 값이 사라진다.
 *
 * ## 🔴 화면을 꽉 채우지 않는다 (편집장 정정 2026-09-04)
 * 초판은 `inset-0` 전체화면이었고, 「팝업처럼」의 뜻이 그게 아니었다 — **뒤에 랜딩이 보여야**
 * 「잠깐 열어 본 것」으로 읽히고, 그래야 닫는 것이 자연스럽다. 전체화면은 화면 전환과 구분되지
 * 않는다(그러면 라우트를 안 바꾼 의미도 절반이 사라진다).
 * ⇒ 가운데 패널 `min(1200px, 92vw) × min(880px, 88dvh)`. 바깥 여백이 남아 오버레이 너머로
 *   랜딩이 비친다.
 * ⚠️ **책 치수는 뷰포트가 아니라 이 패널을 봐야 한다.** 폭을 뷰포트로 재면 1440 화면에서
 *    펼침이 패널보다 넓어져 좌우가 잘린다(전체화면일 때는 우연히 같았다).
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
import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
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
  const [panel, setPanel] = useState<{ w: number; h: number } | undefined>(undefined);
  /**
   * 패널 크기 측정 — **콜백 ref + ResizeObserver**로 한다.
   *
   * 🔴 `useEffect([open])` + `ref.current`로는 놓친다(2026-09-04 실측). Radix는 내용을
   *    Portal·Presence를 거쳐 마운트하므로 `open`이 true가 되는 커밋에 ref가 아직 안 붙어 있을
   *    수 있고, 그러면 측정이 통째로 건너뛰어져 **뷰포트 폴백**으로 떨어진다. 폰에서 그 결과가
   *    「패널 359px 안에 책 371px」이었다 — 책이 팝업보다 넓다.
   *    콜백 ref는 «붙는 순간»에 불리므로 타이밍을 못 놓치고, ResizeObserver가 창 크기 변화까지
   *    같은 경로로 받는다(별도 resize 리스너가 필요 없다).
   */
  const observerRef = useRef<ResizeObserver | null>(null);
  /**
   * 🔴 **`useCallback`이 필수다.** 콜백 ref가 매 렌더 새 함수면 React가 렌더마다 떼었다 붙이고,
   *    붙을 때마다 측정 → `setState` → 렌더 → 다시 붙음이 되어 **무한 루프**가 난다
   *    (2026-09-04 실측: "Maximum update depth exceeded"로 팝업이 통째로 죽었다).
   * 🔴 그리고 같은 값이면 **state를 갱신하지 않는다** — ResizeObserver는 레이아웃이 안 바뀌어도
   *    부를 수 있고, 그때 새 객체를 넣으면 위와 같은 루프가 다시 열린다.
   */
  const panelRef = useCallback((el: HTMLDivElement | null) => {
    observerRef.current?.disconnect();
    if (!el) { observerRef.current = null; return; }
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setPanel((prev) => (prev && prev.w === w && prev.h === h ? prev : { w, h }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    observerRef.current = ro;
  }, []);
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
  /* 닫히면 측정값을 버린다 — 다음에 열 때 옛 크기로 한 프레임 그리지 않게. */
  useEffect(() => {
    if (!open) setPanel(undefined);
  }, [open]);
  useEffect(() => () => observerRef.current?.disconnect(), []);

  if (!book) return null;

  /**
   * 이동량 = 누른 표지의 중심 − 화면 중심. 패널이 그 자리에서 날아와 커진다.
   * 원점이 없으면(키보드 진입 등) 0 — 제자리에서 자란다. 전이가 사라지지는 않는다.
   */
  const fromX = origin && typeof window !== "undefined" ? origin.x - window.innerWidth / 2 : 0;
  const fromY = origin && typeof window !== "undefined" ? origin.y - window.innerHeight / 2 : 0;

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
          /* 🔴 정렬은 `inset-0 m-auto` — **transform을 쓰지 않는다.** 등장 애니메이션이
             `transform`을 소유하므로 `-translate-1/2`로 가운데를 잡으면 애니메이션이 그것을
             덮어써 패널이 화면 밖으로 나간다(위 keyframes 주석에 실측). */
          className={cn(
            "fixed inset-0 z-50 m-auto",
            "flex w-[min(1200px,92vw)] h-[min(1100px,88dvh)] flex-col overflow-hidden",
            /* [2026-10-08 편집장 «폰 샘플 책 글이 안 보인다»] 폰은 화면 전체를 쓴다 — 그림은 1:1 그대로(2026-09-04 판정)
               두고, 팝업 바깥 여백을 책에 돌려 본문 칸을 늘린다. ⚠️ `max-sm:`은 이 설정(raw screen `short`)에선 안 생긴다. */
            "[@media(max-width:639px)]:h-[100dvh] [@media(max-width:639px)]:w-full [@media(max-width:639px)]:rounded-none [@media(max-width:639px)]:border-0",
            /* [2026-10-09 편집장 «데모도 바꾼 색 톤으로»] 틀은 밤(DESIGN.md §3-N) — 남색 그라데이션. 책 종이는 `--book-*`라 낮 그대로다.
               ⚠️ `.theme-night`을 달지 않는다 — 그 클래스는 `.bg-card`를 유리로 덮어 책 안 카드까지 어두워진다. 틀의 두 면만 직접 칠한다. */
            "rounded-3xl border border-white/10 bg-[hsl(232_44%_13%)] shadow-[0_32px_80px_-20px_rgba(0,0,0,0.6)] outline-none",
            "sample-book-pop",
            /* [2026-10-09] 실제 책 보기(`PreviewStory`)와 같은 `theme-night` — 흰 ‹ 버튼·«엄마» 목소리 알약이 밤 유리로 간다.
               책 종이는 안쪽 `.book-night`가 다시 잡으므로 데모 == 실제 책이다. */
            "theme-night",
          )}
          style={{ "--pop-from-x": `${fromX}px`, "--pop-from-y": `${fromY}px` } as React.CSSProperties}
          aria-describedby={undefined}
        >
          {/* [2026-10-11 편집장 «폰 데모도 실제 책처럼 상단 제목 없이»] 폰(<640px)에서는 제목 줄을 걷고(높이 0 · 제목은 화면 읽기용으로만)
              X만 오른쪽 위에 띄운다 — 실제 책(`PreviewStory` 크게 보기)과 같은 모양. 걷힌 56px는 책이 가져간다. 데스크탑은 그대로. */}
          <header className="relative z-10 flex h-14 shrink-0 items-center gap-3 border-b border-white/10 bg-[hsl(232_44%_10%/0.7)] px-3 backdrop-blur-sm [@media(max-width:639px)]:absolute [@media(max-width:639px)]:z-30 [@media(max-width:639px)]:inset-x-0 [@media(max-width:639px)]:top-0 [@media(max-width:639px)]:h-0 [@media(max-width:639px)]:border-0 [@media(max-width:639px)]:bg-transparent [@media(max-width:639px)]:backdrop-blur-none [@media(max-width:639px)]:px-0">
            <div className="min-w-0 flex-1 text-center [@media(max-width:639px)]:sr-only">
              <DialogPrimitive.Title className="truncate text-base font-bold text-[hsl(40_45%_94%)]">
                {book.title}
              </DialogPrimitive.Title>
            </div>
            {/* 44×44 — 아이 손가락 하한(UX 우선순위 2). 아이콘 자리는 그대로 두고 히트만 넓힌다. */}
            <DialogPrimitive.Close
              className="absolute right-2 top-1/2 -translate-y-1/2 grid h-11 w-11 place-items-center rounded-full text-[hsl(40_45%_94%/0.75)] transition-colors hover:bg-white/10 hover:text-[hsl(40_45%_94%)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(max-width:639px)]:top-[calc(env(safe-area-inset-top,0px)+8px)] [@media(max-width:639px)]:translate-y-0 [@media(max-width:639px)]:h-9 [@media(max-width:639px)]:w-9 [@media(max-width:639px)]:bg-black/45 [@media(max-width:639px)]:text-white [@media(max-width:639px)]:shadow-md [@media(max-width:639px)]:backdrop-blur-sm"
              aria-label={book.language === "en" ? "Close" : "닫기"}
            >
              <X className="h-5 w-5" />
            </DialogPrimitive.Close>
          </header>

          <div ref={panelRef} className="relative z-10 flex-1 overflow-y-auto overscroll-contain px-3 py-4 [@media(max-width:639px)]:px-2 [@media(max-width:639px)]:py-2">
            <div className="flex min-h-full flex-col items-center justify-center">
              <SampleBookViewer book={book} panelW={panel?.w} panelH={panel?.h} />
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
