import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { overlayHost } from "@/lib/overlayHost";
import { CornerDownRight, X } from "lucide-react";
import { fillHero } from "@/lib/talk/fillHero";
import type { TalkFollow } from "@/lib/talk/talkTypes";
import { cn } from "@/lib/utils";
import { koOf, FOLLOW_WHEN_KO } from "@/content/talk/en/ko";

export interface ParentHelpSheetProps {
  open: boolean;
  onClose: () => void;
  learn: string;
  why: string;
  /** 책 언어 — 영어면 칩 라벨 한국어 · 다음 질문 아래 한국어 뜻(`TalkPage`와 같은 규칙). */
  lang?: string;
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
 * - 배경 탭으로 닫기 + 명시적 닫기 버튼 둘 다 — 아이는 아무 데나 탭한다.
 *
 * ## 🔴 책장 넘김을 막는 것은 **포털**이다 — stopPropagation이 아니다 (검수 2026-10-01)
 * `page-flip` 소스를 읽으면 넘김을 시작하는 리스너는 `distElement`의 **`mousedown`/`touchstart`**
 * 이고 이어지는 move/up은 **`window`**에 붙는다 — **포인터 이벤트는 한 번도 듣지 않는다.**
 * 즉 종전의 `onPointerDown` stopPropagation만으로는 «실제로 책장을 넘기는 이벤트»에 대해
 * 아무 일도 하지 않았다(오늘 안전한 이유는 시트가 `document.body` 끝에 포털돼 `distElement`
 * 바깥에 살기 때문이다 — 그 DOM 위치가 유일한 방어선이다).
 * 그래서 둘을 한다: ① `WordArtZoom` 선례대로 `onMouseDown`·`onTouchStart`까지 **스크림·시트
 * 루트 둘 다에** 막아 포털이 아닌 경로(래퍼 안에 직접 그리는 미래의 변형)에서도 계약이 서게
 * 하고, ② 테스트는 **포털 위치**(부모가 `document.body`)를 단언한다 — 포털이 사라지면 빨개지는
 * 자리로 자[尺]를 옮긴 것이다(`ParentHelpSheet.test.tsx`).
 */
export function ParentHelpSheet({ open, onClose, learn, why, follow, picked, onPick, heroName, lang }: ParentHelpSheetProps) {
  const en = lang === "en";
  // 뒤로가기·ESC로도 닫힌다(어른이 닫는 길) — WordArtZoom과 같은 이유.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  /**
   * 초점 이동 — 열면 **닫기 버튼**으로, 닫으면 **열었던 손잡이**로 되돌린다.
   *
   * 손잡이는 이 컴포넌트 밖(`TalkPage`의 도움말 토글)에 있어 ref로 받지 않는다 — 열리는 순간의
   * `document.activeElement`가 곧 그 손잡이다(어른이 눌러서 열었으므로). 그 노드를 들고 있다가
   * 되돌리면 키보드·스크린리더 사용자가 **읽던 자리**로 돌아온다.
   *
   * ⚠️ 본문 스크롤 잠금은 **하지 않는다**(검수 판정) — 뒤의 책 화면은 스크롤되지 않으므로
   *    잠글 것이 없다. 없는 문제를 막는 코드는 두지 않는다.
   */
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<Element | null>(null);
  useEffect(() => {
    if (!open) return;
    openerRef.current = document.activeElement;
    closeRef.current?.focus();
    return () => {
      const back = openerRef.current;
      // 떠난 노드에 focus()를 부르면 아무 일도 안 나지만, 초점이 body로 떨어진 채 남는다 — 확인 후에만.
      if (back instanceof HTMLElement && document.contains(back)) back.focus();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <>
      <div
        data-testid="talk-help-sheet-scrim"
        role="presentation"
        onClick={onClose}
        /* 세 쌍 다 막는다 — page-flip이 듣는 것은 mousedown/touchstart다(머리말 🔴). */
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        /* 스크림은 늘 어둡게 — `foreground`는 밤 테마에서 밝은 색이라 화면이 «하얗게 뿌옇게» 덮였다(2026-10-09 실측). */
        className="fixed inset-0 z-40 bg-black/55 animate-fade-in motion-reduce:animate-none"
      />
      <div
        data-testid="talk-help-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="부모님을 위한 도움말"
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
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
            ref={closeRef}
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
                {en ? FOLLOW_WHEN_KO[f.when] ?? f.when : f.when}
              </button>
            ))}
          </div>
          {picked !== null && (
            <div data-testid="talk-follow" aria-live="polite" className="flex items-start gap-2 px-1 break-keep text-sm text-foreground">
              <CornerDownRight aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <span>{fillHero(follow[picked].say, heroName)}
                {en && koOf(follow[picked].say) && <span className="block text-[0.85em] text-muted-foreground">{koOf(follow[picked].say)}</span>}
              </span>
            </div>
          )}
        </div>
      </div>
    </>,
    /* 열린 모달(랜딩 샘플북 팝업)이 있으면 그 안 — 없으면 body(`overlayHost` 머리말). */
    overlayHost(),
  );
}
