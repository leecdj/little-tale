import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { pieceColor } from "@/lib/rewardPieces";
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
  /** 토론 칸 수(「속마음 질문 2 + 낱말놀이 2」면 2) — 뒤장 **맨 앞**에 선다(§13.1). 0이면 종전과 같다. */
  talkCount?: number;
  /** 토론 칸의 이름. 소비자 문구와 **한 낱말**이어야 한다(R13 — 한 물건에 이름 둘 금지). */
  talkLabel?: string;
  onJump: (storyPage: number) => void;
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
  talkCount = 0,
  talkLabel = "속마음 질문",
  onJump,
  drawing = false,
  className,
}: PageStripProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);

  const cells = useMemo(
    () => buildStrip({ storyPageCount, freePreviewPages, hasPaid, appendixCount, appendixEntry, freeAppendixSlots, talkCount }),
    [storyPageCount, freePreviewPages, hasPaid, appendixCount, appendixEntry, freeAppendixSlots, talkCount],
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
      // 🔴 부록은 `resolveJumpTarget`을 지나지 않는다. 저 함수는 **본문** 무료 경계로 자르는데,
      //    부록 첫 쪽(16)은 본문 무료 경계(3)보다 크면서도 무료다(FREE_APPENDIX_SLOT). 통과시키면
      //    무료 낱말놀이가 결제 게이트로 튕긴다 — 지난 배치가 없앤 "무료 슬롯이 잠겨 보이던"
      //    결함의 재발이다. 부록 칸의 잠금은 `buildStrip`이 이미 칸 단위로 갈라놨다.
      //    잠긴 부록 칸도 같다 — 그 쪽 자체가 CTA 화면이라 게이트로 되돌리면 갈 곳이 없어진다.
      //    🔴 **토론 칸도 같은 쪽에 선다.** 토론 쪽 번호(13·14)는 본문 무료 경계(3)보다 크므로
      //       통과시키면 CTA 게이트로 튕긴다. 토론이 붙는 책은 결제본뿐이라 지금은 `hasPaid`
      //       덕에 지나가지만, 그 전제를 저 함수에 맡기면 결제 상태가 렌더 사이에 뒤집히는 창에서
      //       아이가 누른 칸이 아닌 곳으로 날아간다(부록이 겪은 그 결함).
      if (cell.kind === "appendix" || cell.kind === "locked-appendix" || cell.kind === "talk") return onJump(cell.page);
      onJump(resolveJumpTarget(cell.page, freePreviewPages, hasPaid));
    },
    [onJump, freePreviewPages, hasPaid],
  );

  /**
   * 뒤장 첫 칸이 스크롤 밖에 있는가 — 오른쪽 끝 고정 칸(핀)을 띄울지의 판정.
   * (`data-appendix-first`는 부록이 뒤장의 전부였던 시절 이름이다 — 뜻은 「뒤장 첫 칸」이고 토론 칸도 그 자리에 온다.
   *  셀렉터를 바꾸면 이 파일 안에서만 쓰는 이름 하나가 또 갈라지므로 뜻만 여기 적어 둔다.)
   *
   * ## 왜 필요한가 (mobile-flow 감사 MOB-P1-008)
   * **결제한** 스트립은 20칸(1002px)이라 393px 화면에서 낱말놀이가 오른쪽 **633px 밖**에 산다.
   * 잘린 칸이 "더 있다"는 말은 하지만 "저 끝에 **놀 것**이 있다"는 말은 못 한다 — 부록은
   * 유료로 산 가치인데 본문을 읽는 내내 존재 자체가 안 보인다.
   *
   * ⚠️ **미결제는 이 문제가 없다**(실측 2026-08-13): 잠긴 구간이 한 칸으로 접혀 7칸·369px =
   *    스크롤 0이라 낱말놀이 칸이 처음부터 화면에 있다. 즉 이건 전환 후크가 아니라
   *    **산 사람에게 배달이 안 되는** 문제다 — 감사 리포트의 "무료 전환 후크" 서술을 정정한다.
   */
  const [appendixOffscreen, setAppendixOffscreen] = useState(false);
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const update = () => {
      // ⚠️ 이 값이 아래 `reservePin`(오른쪽 여백)을 켜고, 여백은 scrollWidth를 **늘리기만** 한다.
      //    넘침 → 여백 → 더 넘침 = 한 번에 수렴한다(진동 없음). 반대 방향 되먹임은 없다.
      setOverflows(el.scrollWidth - el.clientWidth > 1);
      const first = el.querySelector<HTMLElement>("[data-appendix-first]");
      if (!first) return setAppendixOffscreen(false);
      const f = first.getBoundingClientRect();
      const s = el.getBoundingClientRect();
      // 절반 넘게 보이면 "도달했다"로 친다 — 경계에서 핀이 깜빡이는 것을 막는 히스테리시스.
      setAppendixOffscreen(f.left + f.width / 2 > s.right);
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [cells]);

  /**
   * 핀이 보낼 곳 — **뒤장의 첫 칸.** 전부 잠겼으면 첫 잠긴 칸(= 그 장의 CTA 화면)이다.
   *
   * 🔴 **토론 칸도 후보다**(fix round 1 — 지우지 말 것). 종전 조건은 `appendix` 칸만 후보로
   *    보면서 「토론은 항상 낱말놀이 뒤라 뒤장의 첫 칸은 어느 구성에서도 낱말놀이 칸」이고
   *    낱말놀이 0장은 「가상의 구성」이라고 적어 뒀는데, §11(뒤 4장 전부 토론)이 그 가상을
   *    하루 동안 **라이브로** 만들었고 그때 후보가 0개가 되어 **핀이 통째로 사라졌다**
   *    (스트립이 넘칠 때 뒤장으로 가는 단축 경로 상실). 조건을 되돌리지 않는 것이 **두 번째로
   *    값을 했다**: §13.1(순서 역전)로 `buildStrip`이 이제 **토론 칸을 먼저** 쌓으므로 라이브
   *    2+2의 첫 칸이 토론 칸이다 — 「뒤장 칸 아무것이나」가 세 구성(OFF 4칸 · 토론만 · 2+2)에서
   *    **모두** 참인 유일한 식이고, 핀 문구를 **그 칸의 종류**에서 읽으므로(아래 `aria-label`
   *    삼항) 가리키는 곳과 말이 어긋나지 않는다. 라이브 ON에서 핀은 「속마음 질문으로 가기」,
   *    플래그 OFF에서는 종전 그대로 「낱말놀이로 가기」다.
   *    새 낱말은 만들지 않는다(R13 — 이름은 「속마음 질문」 하나).
   */
  const firstBackMatterIndex = useMemo(
    () => cells.findIndex((c) => c.kind === "appendix" || c.kind === "locked-appendix" || c.kind === "talk"),
    [cells],
  );
  const hasBackMatterCells = firstBackMatterIndex >= 0;
  const pinCell = hasBackMatterCells ? cells[firstBackMatterIndex] : undefined;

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

  /**
   * 핀의 **자리**는 스크롤과 무관하게 잡아 둔다(보이고 안 보이고만 스크롤을 따른다).
   *
   * 🔴 처음엔 핀을 스크롤러 위에 겹쳐 띄우고 콘텐츠 끝에 여백을 뒀는데, 여백은 **끝 위치만**
   *    보호한다 — 중간 스크롤에서는 칸이 핀 밑으로 흘러 들어왔다(실측: 핀이 "13쪽"을 덮음).
   *    아이가 13쪽을 노리고 눌렀는데 낱말놀이로 날아가는, 고치려던 것보다 나쁜 결함이다.
   *    그래서 겹침이 **불가능한** 배치로 바꿨다 — 핀은 스크롤러 밖 형제이고, 스크롤러는
   *    그만큼 좁아진다. 자리 예약을 `overflows`(스크롤과 무관)에만 걸어야 폭 변화가
   *    다시 판정을 흔드는 되먹임이 안 생긴다.
   */
  const showPinSlot = hasBackMatterCells && overflows;

  return (
    <div className={cn("flex items-center gap-1.5", className)}>
    <div
      ref={scrollerRef}
      role="tablist"
      aria-label="쪽 고르기"
      onKeyDown={onKeyDown}
      className={cn(
        "flex-1 min-w-0 overflow-x-auto overscroll-x-contain",
        // 스크롤바는 44px 칸 아래에서 자리만 먹고 의미가 없다 — 잘린 칸 자체가 스크롤 어포던스다.
        "[-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
      )}
    >
      {/* `w-max mx-auto` — 칸이 적으면(미결제 8칸) 가운데로 모여 아래 컨트롤 행과 축이 맞고,
          넘치면 w-max가 컨테이너보다 커져 mx-auto가 무효화되며 왼쪽부터 스크롤된다.
          ⚠️ 바깥에 `justify-center`를 쓰면 안 된다 — flex 중앙정렬 + overflow는 넘칠 때
             **왼쪽이 잘려 스크롤로 못 되돌아가는** 고전 결함이다. */}
      <div className="mx-auto flex w-max items-center gap-1.5 px-1 py-1">
      {cells.map((cell, i) => {
        const isActive = i === active;
        const isFirstBackMatter = i === firstBackMatterIndex;
        return (
          <button
            key={cellKey(cell)}
            ref={isActive ? activeRef : undefined}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-label={cellLabel(cell, appendixLabel, talkLabel)}
            data-appendix-first={isFirstBackMatter ? "" : undefined}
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

      {/* 오른쪽 끝 뒤장 칸 — **칸 하나 = 목적지**라는 이 컴포넌트의 문법 그대로다.
          "저쪽 끝에 이게 있다"를 설명 없이 말하고, 누르면 거기로 간다.
          도달하면(칸이 화면에 들어오면) 조용히 사라진다 — 같은 것이 두 개 보이지 않게. */}
      {showPinSlot && pinCell && (
        <button
          type="button"
          onClick={() => onJump(pinCell.page)}
          /* 🔴 문구는 **가리키는 칸의 종류**에서 읽는다 — 토론 칸이면 「속마음 질문으로 가기」.
             ⚠️ 삼항을 상수로 빼지 말 것. 이 문자열이 `aria-label=` **그 줄에** 있어야
                `check_child_korean.ts`가 a11y 전용으로 알아본다(`A11Y` 정규식은 줄 단위다) —
                상수로 빼면 「아이가 읽는 새 문구」로 잡혀 래칫이 붉어진다(실측 2026-10-01).
             ⚠️ **조사가 두 이름에서 다르다.** 「낱말놀이」는 받침이 없어 「로」, 「속마음 질문」은
                받침(ㄴ)이 있어 **「으로」**다 — 하나로 쓰면 한쪽이 「질문로 가기」 비문이 된다
                (§12 이름 교체가 실제로 만든 결함). FE에 쓸 수 있는 조사 유틸이 없어
                (`koreanJosa.ts`는 Edge `_shared`, `fillHero`의 `batchim`은 비공개) 두 이름이
                고정 문자열인 이 자리에서는 **갈라 적는 쪽**을 고른다. 라벨을 바꾸는 사람은
                조사도 같이 본다 — `PageStrip.test.tsx`의 핀 두 테스트가 전문을 박아 둔다. */
          aria-label={`${pinCell.kind === "talk" ? `${talkLabel}으로` : `${appendixLabel}로`} 가기`}
          aria-hidden={!appendixOffscreen}
          tabIndex={appendixOffscreen ? 0 : -1}
          className={cn(
            CELL,
            "touch-target bg-card border border-border/50 active:scale-95",
            "shadow-[0_2px_10px_hsl(var(--foreground)/.18)] transition-opacity duration-200",
            // 🔴 사라질 때 **자리는 남긴다** — display로 지우면 스크롤러 폭이 44px 늘었다
            //    줄었다 하면서 "부록이 보이나"의 판정 자체가 흔들린다(무한 토글).
            appendixOffscreen ? "opacity-100" : "opacity-0 pointer-events-none",
          )}
        >
          <CellFace cell={pinCell} drawing={drawing} />
        </button>
      )}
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

function cellLabel(cell: StripCell, appendixLabel: string, talkLabel: string): string {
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
      return `잠긴 ${appendixLabel} ${cell.count}개 — 열어보기`;
    /* 낱말놀이와 **같은 문법**(`<뒤장 이름> N번째`)이다 — 뒤장 4장은 한 여정이고 번호는
       그 안의 자리다. 그래서 §13.1 라이브 2+2면 「속마음 질문 1·2번째 → 낱말놀이 3·4번째」로
       이어지고, 배지 숫자·두 절의 쪽 마크와도 같은 숫자를 말한다.
       🔴 **자[尺]가 하나로 줄었다**(스펙 §13.3 · 편집장 2026-10-02). 종전엔 뒤장 쪽 자신의 마크가
          «제 절 안의 번호»라 3·4번째 칸이 「1 / 2」라고 쓰고 있었다. 지금은 두 절 모두
          `BackMatterMark`로 **뒤장 통산**(1/4…4/4)을 말하므로 스트립 칸과 쪽이 한 숫자다. */
    case "talk":
      return `${talkLabel} ${cell.slot}번째`;
  }
}

/**
 * 칸의 얼굴. 그림이 있으면 그림, 없으면 상태를 말하는 면.
 *
 * ⚠️ 본문 잠금 칸은 `--lilac`, 부록 칸(열림·잠김)은 `--peach` — 전부 토큰이다(새 hex 금지, DESIGN §2).
 *    이모지는 §9로 전면 금지라 자물쇠는 lucide를 쓴다. 낱말놀이 칸은 **아이콘이 아니라
 *    조각색 숫자 배지**다(sparkle 폐기 경위 = 아래 `CellFace` 주석).
 */
function CellFace({ cell, imageUrl, drawing }: { cell: StripCell; imageUrl?: string; drawing: boolean }) {
  if ((cell.kind === "cover" || cell.kind === "page") && imageUrl) {
    return <img src={imageUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />;
  }

  // 아직 안 그려진 열린 쪽 — 비어 있다가 채워진다. 이게 옛 "삽화 진행 바"의 대체물이다.
  if (cell.kind === "cover" || cell.kind === "page") {
    return <span className="block h-full w-full animate-pulse bg-primary/15" aria-hidden />;
  }

  /* 🔴 **토론 칸이 낱말놀이 칸과 같은 얼굴이다**(「속마음 질문 2 + 낱말놀이 2」). 뒤장 4장은 한
     여정이고 `slot`은 그 안의 통산 번호라, 배지 색(`pieceColor(slot-1)`)이 **자리를 따라간다** —
     §13.1로 순서가 뒤집혀도 스트립의 뒤장 네 칸은 오늘과 같은 색·같은 숫자(1,2,3,4)를 왼쪽부터
     유지하고, 바뀌는 것은 그 칸이 어느 절로 데려가는지(aria 라벨·목적지)뿐이다.
     ⚠️ `drawing` 펄스는 낱말놀이에만 둔다. 그 유인(결정 C-1)은 «그림 굽는 동안 할 일»인데
        토론 쪽은 **그 쪽 삽화 위에** 서므로, 아직 안 그려진 동안 부르면 빈 띠로 데려간다. */
  if (cell.kind === "appendix" || cell.kind === "talk") {
    return (
      <span
        aria-hidden
        data-strip-tile
        className={cn(
          "grid h-full w-full place-items-center bg-peach/30",
          // 그리는 동안은 아이가 할 일이 없다 — 그 시간을 낱말놀이로 채우는 유인(결정 C-1).
          drawing && cell.kind === "appendix" && "animate-pulse",
        )}
      >
        {/*
          🔴 **sparkle을 버리고 조각색 숫자 배지로 간다**(편집장 판정 2026-08-14 — "sparkle은
             부록 뜻이 아니잖아"). 기호가 아니라 **의미**가 없어서 이상했던 것이고, 근거가 셋이다:
             ① sparkle은 이 앱의 **폴백 기호**다(`gameGlyphs.ts`: `THEME_GLYPH[theme] ?? "sparkle"`,
                폴백 풀 기본값 `["sparkle","star"]`) — "모르겠음"의 자리표시다.
             ② 404 · 결제실패 · 앱 에러 · 요정 대기가 전부 같은 sparkle을 쓴다. 부록 칸이
                **에러 화면과 같은 아이콘**을 달고 있었다.
             ③ 정의상 **리액션 파티클**이지 목적지 아이콘이 아니다(`gameGlyphs.ts` 분류).
             그리고 넷이 전부 같은 그림이라 "3번 글자 쌓기로 가자"를 아이가 고를 수 없었다 —
             이 컴포넌트가 스스로 세운 규칙("칸 하나 = 목적지 하나")을 부록만 깨고 있었다.

          왜 숫자 배지인가: 부록 안 **여정 레일이 이미 이 배지를 쓴다**(`AppendixStage`의
          `pieceColor(i)` + 흰 숫자). 스트립과 레일이 같은 색·같은 숫자를 말하면 두 화면이
          서로를 가르친다. 여정 삽화(journey-N) 썸네일도 후보였지만 **44px에서 넷이 구분되지
          않아 기각**했다(실측 — 같은 아이가 넷 다 노란 옷으로 나온다).
          바탕은 `--sky` → `--peach`(편집장 지시 "주황톤"). 덤으로 sky가 **잠김 전용**이 되어
          열림/잠김이 같은 색의 농도 차(25% vs 15%)로만 갈리던 것도 사라진다.
          ⚠️ 새 hex 0 — peach·SCENE_TOKENS 전부 기존 토큰(DESIGN §2).
        */}
        <span
          /* `data-strip-badge` — 밤 화면에선 무지개 대신 금빛 네 농도(index.css). 낮은 종전 그대로. */
          data-strip-badge={cell.slot}
          className="grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold tabular-nums text-white"
          style={{ backgroundColor: pieceColor(cell.slot - 1) }}
        >
          {cell.slot}
        </span>
      </span>
    );
  }

  // 접힌 잠금 칸 — 숫자가 "몇 장이 더 있는지"를 말한다. 안내 텍스트 줄을 대체하는 자리.
  /* 잠긴 낱말놀이도 낱말놀이다 — 열린 칸과 **같은 색 가족**(peach)에 농도만 낮춘다.
     본문 잠금(lilac)과는 색으로, 열린 부록과는 자물쇠로 갈린다. */
  const tint = cell.kind === "locked-appendix" ? "bg-peach/15" : "bg-lilac/25";
  return (
    <span aria-hidden className={cn("grid h-full w-full place-content-center justify-items-center gap-0.5", tint)}>
      <Lock className="h-3 w-3 text-muted-foreground" />
      <span className="font-mono text-[9.5px] font-bold leading-none tabular-nums text-muted-foreground">
        {cell.count}
      </span>
    </span>
  );
}
