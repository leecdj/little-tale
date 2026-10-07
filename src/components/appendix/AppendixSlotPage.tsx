import { forwardRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BackMatterMark } from "@/components/book/BackMatterMark";
import { PAGE_SHELL } from "@/components/book/BookPages";
import { APPENDIX_SLOTS, narrationFor, type AppendixSlot } from "@/lib/appendix/appendixJourney";
import { useFlipIsolation } from "@/hooks/useFlipIsolation";

export interface AppendixSlotPageProps {
  /** 쪽 꼬리표의 언어 — 책 안에 인쇄되는 면이라 낱말과 같아야 한다. 없으면 "ko". */
  lang?: "ko" | "en";
  slot: AppendixSlot;
  /**
   * 이 책에 실제로 선 장 수 — 쪽 마크("낱말놀이 N / 분모")의 분모.
   * 없으면 종전(`APPENDIX_SLOTS.length` = 4) — 기존 호출부는 한 글자도 안 바뀐다.
   */
  slotCount?: number;
  /**
   * **앞에 선 뒤장 장수** — 쪽 마크의 번호를 «제 절 안의 번호»에서 «뒤장 통산»으로 옮기는 값
   * (스펙 §13.3 · 편집장 2026-10-02 「하나 시스템으로 보이게」). 속마음 질문 2장이 앞에 서면
   * 2이고, 낱말놀이는 **3/4·4/4**를 말한다 — 읽기 위치 바 칸 배지와 같은 숫자·같은 조각색이다.
   *
   * 🔴 기본값 0 = **플래그 OFF**. 그때는 낱말놀이가 뒤장 전부라 통산 번호가 제 절 안의 번호와
   *    같은 값이고, 렌더가 종전과 byte-identical이다(`appendixMarkParity.test.tsx`).
   */
  backOffset?: number;
  /**
   * 뒤장 전체 장수(= 쪽 마크의 분모). 없으면 `slotCount` — OFF는 낱말놀이 장수가 곧 뒤장
   * 장수라 두 값이 같다. 숫자를 이 파일에 박지 않는다(호출부가 구조를 안다).
   */
  backTotal?: number;
  authorName: string;
  /**
   * 페이지가 넉넉한가(`isRoomyPage`). **뷰포트가 아니라 페이지 한 변**이 기준이다 —
   * 가로 폰은 뷰포트 932인데 페이지가 264px라, `sm:` 같은 뷰포트 분기를 쓰면
   * 264px 페이지에 데스크탑 여백이 붙는다(실측 2026-08-04).
   */
  roomy: boolean;
  /**
   * 좁은 페이지(304px 이하 리프) — 머리글과 활동 사이를 한 치수 접는다.
   *
   * 🔴 축이 `roomy` 하나였다(편집장 지시 2026-08-16 · 컷 17·18·19 "좁은 폰 320에서만 스피커와
   *    부제목 사이 공백을 좀 더 줄이자"). 세로 폰(371)과 좁은 폰(304)이 같은 20px을 쓰고 있었는데,
   *    같은 여백도 페이지가 좁아지면 화면에서 차지하는 비중이 커진다 — 304px에서 20px은 371px에서의
   *    24px에 해당한다. 여백을 절대값 하나로 고정하면 좁은 쪽이 진다.
   */
  narrow?: boolean;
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
  ({ slot, authorName, roomy, narrow = false, withShell = true, lang = "ko", slotCount = APPENDIX_SLOTS.length,
     backOffset = 0, backTotal, children, className }, ref) => {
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
      {/* ⚠️ 아래 여백은 **쪽 마크가 대신 쓴다** — 마크 줄(≈22px)을 얹으면서 활동 칸이 그만큼
             줄어 스크롤 상자가 3px 켜졌다(실측 1440×900: scrollH 411 / 408). 종이 아래 여백에서
             되찾는다(py-8 → pt-8 pb-4). 마크 자체가 시각적 여백 노릇을 하므로 지면은 안 좁아 보인다. */}
      {/*
        🔴 **머리글과 활동 사이도 같은 리듬이다**(편집장 보고 2026-08-14 "여전히 5개 카드가
           부제목이랑 가까운데" · 실측 12px). 활동 **안**은 32px 균등으로 맞췄는데 이 바깥 틈만
           12px이라 부제만 카드에 달라붙어 보였다 — 리듬이 한 겹에서만 성립하면 화면은 여전히
           어긋난 것으로 읽힌다. 세로 폰에서 이 틈도 32px로 맞춘다.
        ⚠️ 세로 예산은 남는다 — 슬롯 1 기준 활동 칸 362px에 내용 317px(여유 45px)이라
           20px을 내줘도 25px이 남는다(적용 후 네 장 전부 넘침 0 실측).
        ⚠️ **제목·부제는 제자리에 그대로 있다**(편집장 지시) — 머리글의 치수·위치는 한 글자도
           안 건드리고, 늘어나는 것은 머리글 **아래 틈**뿐이라 카드 쪽이 내려간다.
        ⚠️ 넓은 페이지는 종전 그대로 — 거기는 활동 안 리듬도 다르고 세로 여유가 없다.
           가로 폰은 이 갈래에 들어오지만 애초에 활동이 칸을 꽉 채워(`items-stretch`) 틈이 접힌다.
      */}
      <div ref={leafRef} className={cn(withShell && PAGE_SHELL, "flex h-full flex-col",
        /* 🔴 좁은 페이지는 머리글↔활동 틈을 20 → **8px**로 접는다(위 `narrow` 주석).
              나머지(제목·부제 치수, 좌우·아래 여백)는 한 픽셀도 안 건드린다 — 편집장 지시가
              "여기서만 … 나머지는 다 그대로"였다. */
        roomy ? "gap-4 px-6 pb-4 pt-8"
          : narrow ? "gap-2 px-4 pb-2.5 pt-5"
          : "gap-5 px-4 pb-2.5 pt-5")}>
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
          {/*
            🔴 **여기 있던 `1 / 4`는 하단으로 내려갔다**(2026-08-14). 위치를 옮긴 것이지 지운 게
               아니다 — 본문 쪽수가 하단 가운데인데 부록만 상단 왼쪽이라 한 책에 두 문법이었다.
               같은 말을 위아래로 두 번 하지 않는다(이 파일이 이미 지키던 규율).
               덤: 좁은 페이지에서는 이 줄이 아예 없었는데, 이제 전 화면에 위치 표시가 선다.
          */}
          {/* 🔴 **진행 기호가 지면 맨 위 왼쪽에 선다**(편집장 2026-10-07 A안 — 「부록 데모처럼
              왼쪽에 상단」). 2026-08-14에 하단으로 내렸던 것을 되돌린 것이고, 그때의 근거
              (「본문은 하단 쪽수인데 부록만 상단이라 두 문법」)는 편집장이 알고 뒤집었다.
              자리만 옮겼다 — 부품·숫자·색은 그대로다(`BackMatterMark`). */}
          <BackMatterMark
            label={lang === "en" ? "Word play" : "낱말놀이"}
            position={slot.index + backOffset}
            total={backTotal ?? slotCount}
            roomy={roomy}
            testId="appendix-page-mark"
          />
          <h2 className={cn("font-bold tracking-tight", roomy ? "text-xl" : "text-lg")}>{slot.title}</h2>
          {/*
            🔴 서사가 **다시 올라온다**(편집장 지시 2026-08-14 오후 — 오전 감사 발견 3-2의 뒤집기).
               오전엔 이 줄(14px)과 활동 지시 줄(11px)의 서열이 뒤집혔다고 보고 둘을 맞바꿨는데,
               편집장 판정은 **지시 줄을 아예 없애는 것**이었다("쓸데없는 텍스트"). 경쟁하던
               줄이 사라졌으니 서열 문제 자체가 없고, 이 줄은 제목 바로 아래 서는 그 장의
               유일한 설명이라 제 크기로 돌아온다. 지시 줄이 비운 세로가 그대로 여기로 온다.
          */}
          <p className="text-sm text-muted-foreground">{narrationFor(slot, authorName)}</p>
        </header>
        {/*
          ⚠️ `min-h-0`이 없으면 **활동이 조용히 잘린다.** flex 아이템의 기본값은
             `min-height:auto`라 내용보다 작아지지 못한다 → 자식(`SlotActivity`)의
             `overflow-y-auto`가 영영 발동하지 못하고, 대신 이 칸이 자라 페이지 밖으로 넘친다.
             책 페이지는 고정 정사각이라(`flipbookDims.ts`) 넘친 만큼 **잘려서 안 보인다**.
             브라우저 실측(2026-08-04 · 480×480): 넘침 33px → `min-h-0` 넣으니 0, 자식이 스크롤로 흡수.
        */}
        <div className="min-h-0 flex-1" data-testid="slot-activity">{children}</div>
        {/*
          🔴 **부록에도 쪽 표시가 선다**(편집장 지적 2026-08-14 — "동화책엔 밑에 쪽수가 나오는데
             부록엔 없잖아"). 실측으로 확인한 비대칭: 본문은 **하단 가운데** `7 / 15`
             (`BookPages`의 세 렌더러 전부), 부록은 **상단 왼쪽** `1 / 4`가 전부였다.
             같은 책을 넘기는데 위치도 크기도 문법도 달랐다.

          왜 아이콘이 아닌가: `sparkle`은 이 앱의 폴백 기호라 부록을 뜻하지 않는다(편집장 판정
          2026-08-14 · 경위는 `PageStrip`의 `CellFace` 주석). 새 SVG도 그리지 않는다 —
          **읽기 위치 바의 부록 칸과 여정 레일이 이미 쓰는 조각색 점**이 그 자리를 대신한다.
          세 곳이 같은 색·같은 숫자를 말하면 아이가 배울 기호가 하나로 준다.
          ⚠️ 좁은 페이지에서도 남긴다 — 이 줄이 곧 "여기는 본문이 아니다"의 유일한 표시다.
             비용은 한 줄(≈18px)이고, 활동은 위 `flex-1`이 남는 세로를 그대로 가진다.

          🔴 **네 번째 자리가 합류했다**(스펙 §13.3 · 편집장 2026-10-02 「하나 시스템으로 보이게」).
             속마음 질문 지면이 쓰던 별 트레일이 은퇴하고 **같은 기호**를 쓴다 — 그래서 이 마크는
             이제 부품 하나(`BackMatterMark`)에서 오고, 번호는 **뒤장 통산**이다(앞에 선 장수만큼
             `backOffset`으로 밀린다 — 위 prop 주석). 플래그 OFF는 `backOffset` 0이라 종전과
             byte-identical이고, 그 자[尺]는 `appendixMarkParity.test.tsx`가 쥔다.
        */}
      </div>
    </div>
  );
  },
);
AppendixSlotPage.displayName = "AppendixSlotPage";
