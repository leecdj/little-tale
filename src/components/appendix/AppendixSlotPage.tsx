import { forwardRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { PAGE_SHELL } from "@/components/book/BookPages";
import { APPENDIX_SLOTS, narrationFor, type AppendixSlot } from "@/lib/appendix/appendixJourney";
import { useFlipIsolation } from "@/hooks/useFlipIsolation";

export interface AppendixSlotPageProps {
  slot: AppendixSlot;
  authorName: string;
  /**
   * 페이지가 넉넉한가(`isRoomyPage`). **뷰포트가 아니라 페이지 한 변**이 기준이다 —
   * 가로 폰은 뷰포트 932인데 페이지가 264px라, `sm:` 같은 뷰포트 분기를 쓰면
   * 264px 페이지에 데스크탑 여백이 붙는다(실측 2026-08-04).
   */
  roomy: boolean;
  /**
   * 흰 종이 셸(`PAGE_SHELL`)을 **자기가 두르는가**.
   *
   * 데스크탑은 이 컴포넌트가 곧 리프라 스스로 두른다(기본값). 폰은 한 리프에 레일과 활동이
   * 같이 들어가므로 **바깥 래퍼가 종이 한 장**을 두르고 여기는 그 안에 얹힌다 — 안 그러면
   * 종이 위에 종이가 겹쳐 테두리가 두 겹으로 보인다.
   */
  withShell?: boolean;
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
  ({ slot, authorName, roomy, withShell = true, children, className }, ref) => {
  /**
   * ⚠️ **이 면의 포인터를 플립북에서 격리한다** — 활동 상자가 아니라 **면 전체**다.
   *
   * 2026-08-04에는 활동 상자(`slot-activity`)만 격리했다. 그때 근거는 "카드는 페이지
   * 중앙이라 안 걸린다"였는데, 상자 **밖**(머리글·여백)은 그대로 넘김 영역이었다 —
   * 브라우저 실측 2026-08-05: 상자 25px 아래를 누르니 낱말놀이 2 → 3으로 넘어갔다.
   * 부록은 읽는 장이 아니라 노는 장이라, 놀이판 위 어디를 눌러도 판이 사라지면 안 된다.
   * 사고 경위·대안은 `useFlipIsolation` 주석.
   */
  const leafRef = useFlipIsolation<HTMLDivElement>();

  return (
    <div ref={ref} className={cn("book-page h-full font-sans", className)}>
      {/*
        🔴 **부록도 본문과 같은 종이 위에 선다**(2026-08-05 · 편집장 지적 "부록만 안 예쁘다").
           본문 페이지는 전부 `PAGE_SHELL`(흰 종이 그라데이션 + 페이지 그림자 + 모서리)을 쓰는데
           부록만 스타일이 없는 `book-page`(CSS 정의가 없는 죽은 클래스)뿐이었다 —
           DOM 실측: `from-paper` 요소가 본문 15개 / 부록 **0개**. 그래서 같은 책을 넘기는데
           부록에서만 종이가 사라지고 배경색 판이 나왔다. 셸을 공유하면 그 이질감이 사라진다.

        여백이 **페이지 크기**를 따라간다 — 264px 페이지에 `py-8`(32×2)이면 24%가 여백이다.
        576px에서는 같은 값이 11%라 넉넉하다. 한 값으로 고정하면 좁은 페이지가 진다.
      */}
      <div ref={leafRef} className={cn(withShell && PAGE_SHELL, "flex h-full flex-col", roomy ? "gap-4 px-6 py-8" : "gap-3 px-4 py-5")}>
        <header className={cn("flex flex-col", roomy ? "gap-1.5" : "gap-1")}>
          {/*
            좁은 페이지에서는 뺀다 — 그때는 리프가 하나라 여정 레일이 "{index} {layer}"를 이미 칸으로 말한다.
            넓은 페이지는 무대가 **다른 리프**라 이 줄이 오른쪽 면의 유일한 위치 표시다(그래서 남긴다).
          */}
          {/*
            🔴 **이름은 아래 제목 한 번뿐이다**(2026-08-05). 종전엔 여기 "1 / 5 · 만나기"가 있고
               바로 아래 "듣고 찾기"가 또 있어, 한 장에 그 장을 가리키는 말이 **두 개** 떴다
               (게다가 왼쪽 레일이 같은 이름을 세 번째로 말하고 있었다). 쪽수만 남긴다.
          */}
          {roomy && (
            /* 쪽수 색 = 시연 머리글과 동일(`foreground/70`) — 11px에서 `muted-foreground`는
               대비 실측 미달이었다(시연 `PageHeader` 주석의 그 측정). */
            <span className="text-[11px] font-semibold tabular-nums tracking-[0.14em] text-foreground/70">
              {/* ⚠️ 장수를 숫자로 박지 않는다 — 5장에서 4장으로 줄었을 때 여기만 낡았다(2026-08-06). */}
              {slot.index} / {APPENDIX_SLOTS.length}
            </span>
          )}
          <h2 className={cn("font-bold tracking-tight", roomy ? "text-xl" : "text-lg")}>{slot.title}</h2>
          {/*
            🔴 서사가 **한 단계 내려간다**(감사 2026-08-14 · 편집장 채택, 발견 3-2).
               이 줄은 부모에게 그 장을 소개하는 말이고, 아이가 지금 무엇을 해야 하는지는
               활동의 지시 한 줄이 말한다(`ListenAndFind`). 그런데 종전엔 서사가 14px,
               지시가 11px이라 **서열이 뒤집혀** 있었다. 둘의 크기를 맞바꿔 세로 예산을
               늘리지 않고 순서만 바로잡는다(새 층 금지 — 이 페이지의 규율).
          */}
          <p className="text-xs text-muted-foreground">{narrationFor(slot, authorName)}</p>
        </header>
        {/*
          ⚠️ `min-h-0`이 없으면 **활동이 조용히 잘린다.** flex 아이템의 기본값은
             `min-height:auto`라 내용보다 작아지지 못한다 → 자식(`SlotActivity`)의
             `overflow-y-auto`가 영영 발동하지 못하고, 대신 이 칸이 자라 페이지 밖으로 넘친다.
             책 페이지는 고정 정사각이라(`flipbookDims.ts`) 넘친 만큼 **잘려서 안 보인다**.
             브라우저 실측(2026-08-04 · 480×480): 넘침 33px → `min-h-0` 넣으니 0, 자식이 스크롤로 흡수.
        */}
        <div className="min-h-0 flex-1" data-testid="slot-activity">{children}</div>
      </div>
    </div>
  );
  },
);
AppendixSlotPage.displayName = "AppendixSlotPage";
