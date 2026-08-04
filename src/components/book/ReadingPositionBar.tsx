import { useCallback, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/lib/utils";
import {
  appendixStartPercent,
  barPercentToPage,
  lockZoneStartPercent,
  pageToBarPercent,
  resolveJumpTarget,
} from "@/lib/readingPosition";

export interface ReadingPositionBarProps {
  /** 스토리 페이지(표지=0, 본문 1..N). flip 인덱스가 아니다. */
  currentPage: number;
  storyPageCount: number;
  /** 부록 장수. Phase 2에서 5가 들어온다. */
  appendixCount?: number;
  freePreviewPages: number;
  hasPaid: boolean;
  /** 부록 진입 페이지 — 무료 유저도 **슬롯 1에는** 갈 수 있게 한다(스펙 D8). */
  appendixEntry?: number;
  onJump: (storyPage: number) => void;
  className?: string;
}

/**
 * 읽는 위치를 보여주고 **탭 한 번으로 그 페이지로 보낸다.**
 *
 * 왜 탭이 1급인가 — 대상이 4~8세다. 드래그는 유아에게 어렵고, 탭은 4세도 한다.
 * (포인터를 누른 즉시 이동하므로 드래그해도 결과는 같다.)
 *
 * ⚠️ 이 바는 삽화 완성 진행바(`PreviewStory` `imageProgress`)와 **다른 물건**이다.
 *    저건 "그림이 몇 장 그려졌나", 이건 "지금 어디를 읽고 있나"다. 합치지 말 것.
 */
export function ReadingPositionBar({
  currentPage,
  storyPageCount,
  appendixCount = 0,
  freePreviewPages,
  hasPaid,
  appendixEntry,
  onJump,
  className,
}: ReadingPositionBarProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const lastPage = storyPageCount + appendixCount;

  const jumpFromClientX = useCallback(
    (clientX: number) => {
      // 진짜 포인터 이벤트는 NaN 좌표를 못 준다(MouseEvent가 webidl 단계에서 거부한다).
      // 위험한 건 **포인터 이벤트가 아닌 것**이 pointerdown으로 올라오는 경우다 — 그때
      // clientX가 undefined라 계산이 NaN이 되고 onJump(NaN)이 flipbook까지 나간다.
      if (!Number.isFinite(clientX)) return;
      const rect = trackRef.current?.getBoundingClientRect();
      // 레이아웃 전이면 폭이 0이다 — 계산이 성립하지 않으므로 아무 것도 하지 않는다.
      if (!rect || rect.width <= 0) return;
      const percent = ((clientX - rect.left) / rect.width) * 100;
      const requested = barPercentToPage(percent, storyPageCount, appendixCount);
      onJump(resolveJumpTarget(requested, freePreviewPages, hasPaid, { appendixEntry }));
    },
    [storyPageCount, appendixCount, freePreviewPages, hasPaid, appendixEntry, onJump],
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const next = currentPage + (e.key === "ArrowRight" ? 1 : -1);
      const clamped = Math.min(lastPage, Math.max(0, next));
      onJump(resolveJumpTarget(clamped, freePreviewPages, hasPaid, { appendixEntry }));
    },
    [currentPage, lastPage, freePreviewPages, hasPaid, appendixEntry, onJump],
  );

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => jumpFromClientX(e.clientX),
    [jumpFromClientX],
  );

  const handlePct = pageToBarPercent(currentPage, storyPageCount, appendixCount);
  const lockPct = lockZoneStartPercent(freePreviewPages, storyPageCount, appendixCount, hasPaid);
  const appendixPct = appendixStartPercent(storyPageCount, appendixCount);

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="읽는 위치"
      aria-valuemin={0}
      aria-valuemax={lastPage}
      aria-valuenow={currentPage}
      aria-valuetext={currentPage === 0 ? "표지" : `${currentPage}쪽`}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      // 트랙은 12px이지만 히트 영역은 py-4로 44px를 만든다(DESIGN.md 터치 타깃 ≥44px).
      className={cn(
        "relative w-full cursor-pointer select-none rounded-full py-4 outline-none",
        "focus-visible:ring-2 focus-visible:ring-primary/40",
        className,
      )}
    >
      <div
        ref={trackRef}
        data-testid="reading-bar-track"
        className="relative h-3 w-full rounded-full bg-primary/10 shadow-[inset_0_1px_2px_hsl(var(--primary)/.08)]"
      >
        <div className="absolute inset-0 overflow-hidden rounded-full">
          {/* 읽은 만큼 채워지는 구간.
              ⚠️ 데스크탑에서 이 바 **바로 위에 삽화 진행바가 있다.** 거기와 같은
              `from-primary to-peach` 그라데이션을 쓰면 둘이 쌍둥이로 보여 무엇이
              무엇인지 구분되지 않는다(브라우저 검증에서 실제로 그랬다).
              채움은 조용한 단색으로 낮추고, 시선은 핸들이 가져간다. */}
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-primary/30 transition-[width] duration-300 ease-out"
            style={{ width: `${handlePct}%` }}
          />
          {/* 부록 구간 — 본문과 간극을 두고 떨어져 붙는다 */}
          {appendixPct !== null && (
            <div
              data-testid="appendix-segment"
              aria-hidden
              className="absolute inset-y-0 right-0 rounded-full bg-sky/45"
              style={{ left: `${appendixPct}%` }}
            />
          )}
          {/* 미결제 잠금 구간 */}
          {lockPct !== null && (
            <div
              aria-hidden
              className="absolute inset-y-0 right-0 rounded-r-full border-l border-dashed border-primary/25 bg-lilac/15"
              style={{ left: `${lockPct}%` }}
            />
          )}
        </div>
        {/* 현재 위치 핸들 */}
        <span
          aria-hidden
          className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary bg-card shadow-md transition-[left] duration-300 ease-out"
          style={{ left: `${handlePct}%` }}
        />
      </div>
    </div>
  );
}
