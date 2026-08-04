import { useCallback, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/lib/utils";
import { FREE_APPENDIX_SLOT } from "@/lib/appendix/appendixAccess";
import {
  appendixLockStartPercent,
  appendixSlotToPercent,
  barPercentToPage,
  lockZoneStartPercent,
  pageToBarPercent,
  percentToAppendixSlot,
  resolveJumpTarget,
} from "@/lib/readingPosition";

export interface ReadingPositionBarProps {
  /** 스토리 페이지(표지=0, 본문 1..N, 부록 N+1..N+A). flip 인덱스가 아니다. */
  currentPage: number;
  storyPageCount: number;
  /** 부록 장수. 0이면 부록 트랙 자체가 없다. */
  appendixCount?: number;
  freePreviewPages: number;
  hasPaid: boolean;
  /** 부록이 시작되는 스토리 페이지(= storyPageCount + 1). 없으면 부록 트랙 없음. */
  appendixEntry?: number;
  /** 무료로 열려 있는 부록 슬롯 수. 기본 = 스펙 D8의 1개. */
  freeAppendixSlots?: number;
  storyLabel?: string;
  appendixLabel?: string;
  onJump: (storyPage: number) => void;
  /**
   * 잠긴 부록 슬롯을 탭했을 때. 있으면 **이동하지 않고** 이걸 부른다 —
   * "결제하면 책이랑 같이 열린다"를 그 자리에서 말하기 위한 훅(결정 A-1).
   * 없으면 무료 슬롯으로 모아 보낸다(예전 동작).
   */
  onLockedAppendix?: () => void;
  className?: string;
}

/**
 * 읽는 위치를 보여주고 **탭 한 번으로 그 페이지로 보낸다.**
 *
 * 왜 탭이 1급인가 — 대상이 4~8세다. 드래그는 유아에게 어렵고, 탭은 4세도 한다.
 * (포인터를 누른 즉시 이동하므로 드래그해도 결과는 같다.)
 *
 * ## 트랙이 둘인 이유 (2026-08-04)
 * 본문("우리 책")과 부록("낱말놀이")은 **다른 것**이라 각자의 트랙과 이름표를 갖는다.
 * 한 바에 담던 옛 구조에서는 잠금이 본문 기준으로 계산돼 오른쪽 끝까지 덮었고, 그래서
 * **무료로 갈 수 있는 부록 슬롯 1이 잠금색 아래** 있었다. 트랙을 가르면 잠금이 트랙마다
 * 따로 계산돼 그 거짓말이 구조적으로 사라진다(`readingPosition.ts` 참조).
 *
 * ⚠️ 이 바는 삽화 완성 진행바(`IllustrationRibbon`)와 **다른 물건**이다.
 *    저건 "그림이 몇 장 그려졌나", 이건 "지금 어디를 읽고 있나". 합치지 말 것.
 *    그래서 이 바는 **책 아래**, 저 리본은 **책 위**에 있다.
 *
 * ⚠️ 탭 타깃은 바 12px이 아니라 **트랙 칸 전체**(이름표 + 바 + py-2 ≈ 48px)다.
 *    이름표가 곧 문이라는 요구(라벨을 누르면 그 페이지로)를 중첩 버튼 없이 만족시키는
 *    유일한 방법 — 이름표를 별도 <button>으로 만들면 슬라이더 안에 버튼이 겹친다.
 */
export function ReadingPositionBar({
  currentPage,
  storyPageCount,
  appendixCount = 0,
  freePreviewPages,
  hasPaid,
  appendixEntry,
  freeAppendixSlots = FREE_APPENDIX_SLOT,
  storyLabel = "우리 책",
  appendixLabel = "낱말놀이",
  onJump,
  onLockedAppendix,
  className,
}: ReadingPositionBarProps) {
  const storyTrackRef = useRef<HTMLDivElement>(null);
  const apxTrackRef = useRef<HTMLDivElement>(null);

  const hasAppendix = appendixCount > 0 && appendixEntry !== undefined;
  const inAppendix = hasAppendix && currentPage >= appendixEntry!;
  /** 부록에 들어가 있으면 본문 핸들은 마지막 장에 머문다 — 사라지면 "어디까지 읽었나"가 지워진다. */
  const storyPage = inAppendix ? storyPageCount : Math.min(currentPage, storyPageCount);
  const apxSlot = inAppendix ? currentPage - appendixEntry! + 1 : null;

  /** clientX → 트랙 안 백분율. 진짜 포인터가 아닌 이벤트(clientX 없음)와 레이아웃 전(폭 0)을 막는다. */
  const percentIn = useCallback((el: HTMLElement | null, clientX: number): number | null => {
    if (!Number.isFinite(clientX)) return null;
    const rect = el?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return null;
    return ((clientX - rect.left) / rect.width) * 100;
  }, []);

  const jumpStory = useCallback(
    (page: number) => onJump(resolveJumpTarget(page, freePreviewPages, hasPaid)),
    [onJump, freePreviewPages, hasPaid],
  );

  /** 부록 슬롯으로. 잠긴 슬롯이면 이동 대신 CTA(있을 때) — 잠긴 곳으로 밀어넣지 않는다. */
  const jumpAppendix = useCallback(
    (slot: number) => {
      if (appendixEntry === undefined) return;
      const unlocked = hasPaid || slot <= freeAppendixSlots;
      if (!unlocked) {
        if (onLockedAppendix) return onLockedAppendix();
        return onJump(appendixEntry + Math.max(0, freeAppendixSlots - 1));
      }
      onJump(appendixEntry + slot - 1);
    },
    [appendixEntry, hasPaid, freeAppendixSlots, onLockedAppendix, onJump],
  );

  const onStoryPointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      const pct = percentIn(storyTrackRef.current, e.clientX);
      if (pct === null) return;
      jumpStory(barPercentToPage(pct, storyPageCount));
    },
    [percentIn, jumpStory, storyPageCount],
  );

  const onApxPointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      const pct = percentIn(apxTrackRef.current, e.clientX);
      if (pct === null) return;
      jumpAppendix(percentToAppendixSlot(pct, appendixCount));
    },
    [percentIn, jumpAppendix, appendixCount],
  );

  const onStoryKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const next = storyPage + (e.key === "ArrowRight" ? 1 : -1);
      jumpStory(Math.min(storyPageCount, Math.max(0, next)));
    },
    [storyPage, storyPageCount, jumpStory],
  );

  const onApxKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const next = (apxSlot ?? 0) + (e.key === "ArrowRight" ? 1 : -1);
      jumpAppendix(Math.min(appendixCount, Math.max(1, next)));
    },
    [apxSlot, appendixCount, jumpAppendix],
  );

  const storyPct = pageToBarPercent(storyPage, storyPageCount);
  const storyLockPct = lockZoneStartPercent(freePreviewPages, storyPageCount, hasPaid);
  const apxLockPct = appendixLockStartPercent(freeAppendixSlots, appendixCount, hasPaid);

  return (
    <div className={cn("flex w-full items-end gap-3", className)}>
      {/* ── 우리 책 ── */}
      <div
        role="slider"
        tabIndex={0}
        aria-label="읽는 위치"
        aria-valuemin={0}
        aria-valuemax={storyPageCount}
        aria-valuenow={storyPage}
        aria-valuetext={storyPage === 0 ? "표지" : `${storyPage}쪽`}
        onKeyDown={onStoryKeyDown}
        onPointerDown={onStoryPointerDown}
        style={{ flex: `${storyPageCount} 1 0%` }}
        className="group min-w-0 cursor-pointer select-none rounded-lg py-2 outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <div className="mb-1.5 flex items-baseline justify-between gap-1.5 leading-none">
          <span className="truncate text-[10.5px] font-bold text-primary">{storyLabel}</span>
          <span className="shrink-0 font-mono text-[9.5px] tabular-nums text-muted-foreground">
            {storyPage} / {storyPageCount}
          </span>
        </div>
        <div
          ref={storyTrackRef}
          data-testid="reading-bar-track"
          className="relative h-3 w-full rounded-full bg-primary/10 shadow-[inset_0_1px_2px_hsl(var(--primary)/.08)]"
        >
          <div className="absolute inset-0 overflow-hidden rounded-full">
            {/* 읽은 만큼 채워지는 구간 — 조용한 단색. 시선은 핸들이 가져간다. */}
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-primary/40 transition-[width] duration-300 ease-out"
              style={{ width: `${storyPct}%` }}
            />
            {storyLockPct !== null && (
              <div
                data-testid="story-lock-zone"
                aria-hidden
                className="absolute inset-y-0 right-0 rounded-r-full border-l border-dashed border-primary/50 bg-lilac/25"
                style={{ left: `${storyLockPct}%` }}
              />
            )}
          </div>
          {!inAppendix && (
            <span
              aria-hidden
              className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary bg-card shadow-md transition-[left] duration-300 ease-out"
              style={{ left: `${storyPct}%` }}
            />
          )}
        </div>
      </div>

      {/* ── 낱말놀이 — 이름표가 곧 문이다(칸 전체가 탭 타깃) ── */}
      {hasAppendix && (
        <div
          role="slider"
          tabIndex={0}
          aria-label={`${appendixLabel} 위치`}
          aria-valuemin={1}
          aria-valuemax={appendixCount}
          aria-valuenow={apxSlot ?? 1}
          aria-valuetext={apxSlot === null ? `${appendixLabel} — 아직 안 열어봤어요` : `${appendixLabel} ${apxSlot}번째`}
          onKeyDown={onApxKeyDown}
          onPointerDown={onApxPointerDown}
          style={{ flex: `${appendixCount} 1 0%` }}
          className="min-w-0 cursor-pointer select-none rounded-lg py-2 outline-none focus-visible:ring-2 focus-visible:ring-sky/50"
        >
          <div className="mb-1.5 flex items-baseline justify-between gap-1.5 leading-none">
            {/* --sky(205 65% 78%)는 흰 바탕 글자로 쓰기엔 너무 밝다 — 짝 토큰인
                --sky-foreground(205 70% 18%)가 이 색의 글자용이다(대비 확보). */}
            <span className="truncate text-[10.5px] font-bold text-sky-foreground underline decoration-dotted underline-offset-[3px]">
              {appendixLabel}
            </span>
            <span className="shrink-0 font-mono text-[9.5px] tabular-nums text-muted-foreground">
              {apxSlot ?? appendixCount}
            </span>
          </div>
          <div
            ref={apxTrackRef}
            data-testid="appendix-bar-track"
            className="relative h-3 w-full rounded-full bg-sky/15 shadow-[inset_0_1px_2px_hsl(var(--sky)/.12)]"
          >
            <div className="absolute inset-0 overflow-hidden rounded-full">
              {/* 열려 있는 구간 — 무료 슬롯은 **잠금 밖**이다. 이게 이번 재설계의 요점. */}
              <div
                data-testid="appendix-open-zone"
                className="absolute inset-y-0 left-0 rounded-full bg-sky/55"
                style={{ width: `${apxLockPct ?? 100}%` }}
              />
              {apxLockPct !== null && (
                <div
                  data-testid="appendix-lock-zone"
                  aria-hidden
                  className="absolute inset-y-0 right-0 rounded-r-full border-l border-dashed border-sky/70 bg-lilac/25"
                  style={{ left: `${apxLockPct}%` }}
                />
              )}
            </div>
            {apxSlot !== null && (
              <span
                aria-hidden
                className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-sky bg-card shadow-md transition-[left] duration-300 ease-out"
                style={{ left: `${appendixSlotToPercent(apxSlot, appendixCount)}%` }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
