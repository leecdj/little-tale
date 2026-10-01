import { useEffect } from "react";
import { createPortal } from "react-dom";
import { CornerDownRight, X } from "lucide-react";
import { fillHero } from "@/lib/talk/fillHero";
import type { TalkFollow } from "@/lib/talk/talkTypes";
import { cn } from "@/lib/utils";

export interface ParentHelpSheetProps {
  open: boolean;
  onClose: () => void;
  learn: string;
  why: string;
  follow: readonly [TalkFollow, TalkFollow, TalkFollow];
  picked: number | null;
  onPick: (i: number) => void;
  heroName: string;
}

/**
 * 부모님을 위한 도움말 — **바텀시트** (편집장 결정 2026-10-01 「결정1=B」, 컨트롤러 R15).
 *
 * roomy(≥480px, 데스크탑·노트북)는 `TalkPage` 안 인라인을 그대로 쓴다 — 이 컴포넌트는
 * 그 미만(폰·아이패드 세로)에서만 뜬다. `open`·`picked`는 **여기서 들지 않는다** —
 * `TalkPage`가 들고 있어야 질문 말풍선(`talk-ask`)이 이 상태 변화에 영향받지 않는다
 * (브리프 불변식 — "질문 말풍선은 어떤 상태 변화에도 같은 DOM 노드").
 *
 * ## 사내 선례 — `WordArtZoom.tsx`를 그대로 베꼈다
 * - `createPortal`로 `document.body` 끝에 띄운다 — 리프 안에 두면 종이가 자른다(react-pageflip이
 *   리프에 `transform`을 걸어 `position:fixed`가 그 조상 기준으로 붙는 CSS containing-block 문제).
 * - `onPointerDown={(e) => e.stopPropagation()}` — **스크림·시트 루트 둘 다에** 건다. 없으면
 *   시트를 만지는 순간 react-pageflip이 포인터를 먹어 책장이 넘어간다(실사고 전례).
 * - 배경 탭으로 닫기 + 명시적 닫기 버튼 둘 다 — 아이는 아무 데나 탭한다.
 */
export function ParentHelpSheet({ open, onClose, learn, why, follow, picked, onPick, heroName }: ParentHelpSheetProps) {
  // 뒤로가기·ESC로도 닫힌다(어른이 닫는 길) — WordArtZoom과 같은 이유.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <>
      <div
        data-testid="talk-help-sheet-scrim"
        role="presentation"
        onClick={onClose}
        onPointerDown={(e) => e.stopPropagation()}
        className="fixed inset-0 z-40 bg-foreground/45 animate-fade-in motion-reduce:animate-none"
      />
      <div
        data-testid="talk-help-sheet"
        role="dialog"
        aria-label="부모님을 위한 도움말"
        onPointerDown={(e) => e.stopPropagation()}
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 flex max-h-[55vh] flex-col rounded-t-[18px] bg-card",
          "shadow-[0_-8px_20px_rgba(0,0,0,0.08)] animate-pop motion-reduce:animate-none",
        )}
      >
        {/* 잡이(grip) — 꾸밈만, 바텀시트 어포던스. 드래그로 닫지는 않는다(탭·버튼 둘로 충분). */}
        <div className="flex shrink-0 items-center justify-center pt-2.5 pb-1">
          <span aria-hidden className="h-1.5 w-10 rounded-full bg-border" />
        </div>
        <div className="flex shrink-0 items-center justify-between px-4 pb-2">
          <span className="text-sm font-semibold text-muted-foreground">부모님을 위한 도움말</span>
          <button
            type="button"
            aria-label="닫기"
            onClick={onClose}
            className="grid h-11 w-11 place-items-center rounded-full text-muted-foreground active:scale-95"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        {/* 🔴 testid는 `talk-help-body`가 **아니다** — 인라인(roomy)과 시트(!roomy)는 서로 배타적
            경로라 `TalkPage.test.tsx`가 "roomy:false면 talk-help-body는 없다"로 둘을 가른다. */}
        <div className="flex min-h-0 flex-col gap-2 overflow-y-auto overscroll-contain px-4 pb-4">
          <div className="animate-pop motion-reduce:animate-none flex flex-col px-1">
            {([["알 수 있는 것", learn], ["묻는 이유", why]] as const).map(([lbl, text], i) => (
              <div key={lbl} className={cn("grid grid-cols-[5.4em_1fr] items-start gap-x-3.5 py-[5px]", i > 0 && "border-t border-border/70")}>
                <span className="pt-[3px] text-xs font-semibold tracking-wide text-muted-foreground">{lbl}</span>
                <p className="m-0 break-keep leading-normal text-foreground text-[13px]">{text}</p>
              </div>
            ))}
          </div>
          <div className="animate-pop motion-reduce:animate-none flex flex-wrap gap-1.5 [animation-delay:60ms]">
            {follow.map((f, i) => (
              <button
                key={f.when}
                type="button"
                aria-pressed={picked === i}
                onClick={() => onPick(i)}
                className={cn(
                  "min-h-[44px] rounded-full border border-border/60 bg-card px-2.5 text-[13px] font-semibold text-foreground transition-transform active:scale-[0.96]",
                  picked === i && "ring-2 ring-primary",
                )}
              >
                {f.when}
              </button>
            ))}
          </div>
          {picked !== null && (
            <div data-testid="talk-follow" aria-live="polite" className="flex items-start gap-2 px-1 break-keep text-sm text-foreground">
              <CornerDownRight aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <span>{fillHero(follow[picked].say, heroName)}</span>
            </div>
          )}
        </div>
      </div>
    </>,
    document.body,
  );
}
