import { useCallback, useEffect, useMemo, useRef, type KeyboardEvent } from "react";
import { Lock } from "lucide-react";
import { GameGlyph } from "@/components/GameGlyph";
import { cn } from "@/lib/utils";
import { activeCellIndex, buildStrip, resolveJumpTarget, type StripCell } from "@/lib/pageStrip";

export interface PageStripPage {
  number: number;
  imageUrl?: string;
}

export interface PageStripProps {
  /** 스토리 페이지(표지=0, 본문 1..N, 부록 N+1..N+A). flip 인덱스가 아니다. */
  currentPage: number;
  storyPageCount: number;
  freePreviewPages: number;
  hasPaid: boolean;
  /** 본문 쪽들 — `imageUrl`이 없는 쪽은 "아직 그리는 중" 칸이 된다. */
  pages: readonly PageStripPage[];
  coverImageUrl?: string;
  appendixCount?: number;
  appendixEntry?: number;
  freeAppendixSlots?: number;
  appendixLabel?: string;
  onJump: (storyPage: number) => void;
  /** 접힌 잠긴 낱말놀이 칸을 눌렀을 때. 없으면 그 칸을 렌더하되 아무 일도 하지 않는다. */
  onLockedAppendix?: () => void;
  /** 삽화를 아직 굽는 중인가 — 낱말놀이 칸을 은은히 펄스시켜 "지금 놀 수 있다"를 알린다. */
  drawing?: boolean;
  className?: string;
}

const CELL = "h-11 w-11 shrink-0 rounded-lg overflow-hidden relative";

/**
 * 페이지 스트립 — 책의 쪽들을 칸으로 늘어놓고 **탭하면 그 쪽으로 보낸다.**
 *
 * ## 왜 이게 바를 대체하나 (2026-08-04 재설계)
 * 앞 구조는 12px 알약 바 셋(삽화 진행 · 읽기 위치 · 부록 위치)이었다. 얇은 선은 "여기 눌러라"를
 * 아이에게 말하지 못하고, 목적지가 숫자라 **어디로 가는지도 모른 채** 눌러야 했다. 칸이 그림이면
 * 둘 다 사라진다 — 아이는 "7쪽"이 아니라 "공룡 나오는 데"로 기억하고, 그 그림을 누른다.
 *
 * 그리고 이 한 줄이 넷을 동시에 말한다:
 *   진행(지나온 칸) · 생성(빈 칸이 채워짐) · 잠금(접힌 칸) · 부록(다른 색 칸).
 * 그래서 삽화 진행 리본·읽기 위치 바·`무료 N장 · 🔒 M장 더` 안내줄이 **전부 사라졌다.**
 *
 * ## 스크롤과 탭이 안 싸우는 이유
 * 칸이 `<button>`이라 브라우저가 드래그(스크롤) 뒤의 click을 알아서 억제한다. 포인터 좌표를
 * 직접 재던 옛 바가 `clientX` 유실·NaN 방어를 필요로 했던 것과 대조 — 좌표 계산 자체가 없다.
 *
 * ## 탭 이동은 칸 하나만 받는다 (roving tabindex)
 * 26칸이 전부 탭 정지점이면 키보드 사용자가 "읽어줄게"에 닿기까지 26번을 눌러야 한다.
 * 현재 칸만 `tabIndex=0`이고 좌우 화살표가 칸을 옮긴다 — tablist의 표준 패턴.
 */
export function PageStrip({
  currentPage,
  storyPageCount,
  freePreviewPages,
  hasPaid,
  pages,
  coverImageUrl,
  appendixCount = 0,
  appendixEntry,
  freeAppendixSlots = 0,
  appendixLabel = "낱말놀이",
  onJump,
  onLockedAppendix,
  drawing = false,
  className,
}: PageStripProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);

  const cells = useMemo(
    () => buildStrip({ storyPageCount, freePreviewPages, hasPaid, appendixCount, appendixEntry, freeAppendixSlots }),
    [storyPageCount, freePreviewPages, hasPaid, appendixCount, appendixEntry, freeAppendixSlots],
  );
  const active = activeCellIndex(cells, currentPage);

  const imageByPage = useMemo(() => {
    const map = new Map<number, string>();
    for (const p of pages) if (p.imageUrl) map.set(p.number, p.imageUrl);
    return map;
  }, [pages]);

  /** 읽던 자리가 화면 밖이면 가운데로 데려온다 — 미결제(8칸)는 스크롤이 없어 아무 일도 안 일어난다. */
  useEffect(() => {
    const el = activeRef.current;
    if (!el || !scrollerRef.current) return;
    const reduced =
      typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    // block: "nearest" — 세로로는 절대 안 움직인다. 하단 고정 바에서 페이지 전체가 튀는 것 방지.
    el.scrollIntoView({ inline: "center", block: "nearest", behavior: reduced ? "auto" : "smooth" });
  }, [active]);

  const go = useCallback(
    (cell: StripCell) => {
      if (cell.kind === "locked-appendix") return onLockedAppendix?.();
      // 🔴 부록은 `resolveJumpTarget`을 지나지 않는다. 저 함수는 **본문** 무료 경계로 자르는데,
      //    부록 첫 쪽(21)은 본문 무료 경계(4)보다 크면서도 무료다(FREE_APPENDIX_SLOT). 통과시키면
      //    무료 낱말놀이가 결제 게이트로 튕긴다 — 지난 배치가 없앤 "무료 슬롯이 잠겨 보이던"
      //    결함의 재발이다. 부록 칸의 잠금은 `buildStrip`이 이미 칸 단위로 갈라놨다.
      if (cell.kind === "appendix") return onJump(cell.page);
      onJump(resolveJumpTarget(cell.page, freePreviewPages, hasPaid));
    },
    [onJump, onLockedAppendix, freePreviewPages, hasPaid],
  );

  const onKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const next = active + (e.key === "ArrowRight" ? 1 : -1);
      if (next < 0 || next >= cells.length) return;
      go(cells[next]);
    },
    [active, cells, go],
  );

  return (
    <div
      ref={scrollerRef}
      role="tablist"
      aria-label="쪽 고르기"
      onKeyDown={onKeyDown}
      className={cn(
        "w-full overflow-x-auto overscroll-x-contain",
        // 스크롤바는 44px 칸 아래에서 자리만 먹고 의미가 없다 — 잘린 칸 자체가 스크롤 어포던스다.
        "[-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className,
      )}
    >
      {/* `w-max mx-auto` — 칸이 적으면(미결제 8칸) 가운데로 모여 아래 컨트롤 행과 축이 맞고,
          넘치면 w-max가 컨테이너보다 커져 mx-auto가 무효화되며 왼쪽부터 스크롤된다.
          ⚠️ 바깥에 `justify-center`를 쓰면 안 된다 — flex 중앙정렬 + overflow는 넘칠 때
             **왼쪽이 잘려 스크롤로 못 되돌아가는** 고전 결함이다. */}
      <div className="mx-auto flex w-max items-center gap-1.5 px-1 py-1">
      {cells.map((cell, i) => {
        const isActive = i === active;
        return (
          <button
            key={cellKey(cell)}
            ref={isActive ? activeRef : undefined}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-label={cellLabel(cell, appendixLabel)}
            tabIndex={isActive ? 0 : -1}
            onClick={() => go(cell)}
            className={cn(
              CELL,
              "border transition-[transform,box-shadow] duration-200 active:scale-95 touch-target",
              isActive
                ? "border-primary shadow-[0_0_0_2px_hsl(var(--primary)),0_4px_10px_hsl(var(--primary)/.3)] scale-105"
                : "border-border/50",
            )}
          >
            <CellFace
              cell={cell}
              imageUrl={cell.kind === "cover" ? coverImageUrl : cell.kind === "page" ? imageByPage.get(cell.page) : undefined}
              drawing={drawing}
            />
          </button>
        );
      })}
      </div>
    </div>
  );
}

function cellKey(cell: StripCell): string {
  switch (cell.kind) {
    case "locked-appendix":
      return "locked-appendix";
    case "appendix":
      return `apx-${cell.slot}`;
    default:
      return `${cell.kind}-${cell.page}`;
  }
}

function cellLabel(cell: StripCell, appendixLabel: string): string {
  switch (cell.kind) {
    case "cover":
      return "표지";
    case "page":
      return `${cell.page}쪽`;
    case "locked-pages":
      return `잠긴 ${cell.count}장 — 열어보기`;
    case "appendix":
      return `${appendixLabel} ${cell.slot}번째`;
    case "locked-appendix":
      return `잠긴 ${appendixLabel} ${cell.count}개`;
  }
}

/**
 * 칸의 얼굴. 그림이 있으면 그림, 없으면 상태를 말하는 면.
 *
 * ⚠️ 잠금 칸은 `--lilac`, 부록 칸은 `--sky` — 둘 다 토큰이다(새 hex 금지, DESIGN §2).
 *    이모지는 §9로 전면 금지라 자물쇠는 lucide, 낱말놀이는 GameGlyph를 쓴다.
 */
function CellFace({ cell, imageUrl, drawing }: { cell: StripCell; imageUrl?: string; drawing: boolean }) {
  if ((cell.kind === "cover" || cell.kind === "page") && imageUrl) {
    return <img src={imageUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />;
  }

  // 아직 안 그려진 열린 쪽 — 비어 있다가 채워진다. 이게 옛 "삽화 진행 바"의 대체물이다.
  if (cell.kind === "cover" || cell.kind === "page") {
    return <span className="block h-full w-full animate-pulse bg-primary/15" aria-hidden />;
  }

  if (cell.kind === "appendix") {
    return (
      <span
        aria-hidden
        className={cn(
          "grid h-full w-full place-items-center bg-sky/25",
          // 그리는 동안은 아이가 할 일이 없다 — 그 시간을 낱말놀이로 채우는 유인(결정 C-1).
          drawing && "animate-pulse",
        )}
      >
        <GameGlyph name="sparkle" className="h-5 w-5" />
      </span>
    );
  }

  // 접힌 잠금 칸 — 숫자가 "몇 장이 더 있는지"를 말한다. 안내 텍스트 줄을 대체하는 자리.
  const tint = cell.kind === "locked-appendix" ? "bg-sky/15" : "bg-lilac/25";
  return (
    <span aria-hidden className={cn("grid h-full w-full place-content-center justify-items-center gap-0.5", tint)}>
      <Lock className="h-3 w-3 text-muted-foreground" />
      <span className="font-mono text-[9.5px] font-bold leading-none tabular-nums text-muted-foreground">
        {cell.count}
      </span>
    </span>
  );
}
