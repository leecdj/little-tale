import { forwardRef } from "react";
import { cn } from "@/lib/utils";
import { PAGE_SHELL } from "@/components/book/BookPages";
import type { WordEntry } from "@/lib/appendix/appendixTypes";
import { pieceColor } from "@/lib/rewardPieces";
import { activeWordIn, solvedWordsIn, useAppendixProgress } from "@/lib/appendix/appendixBus";
import { isSlotUnlocked, stageGrowth } from "@/lib/appendix/appendixAccess";
import { APPENDIX_SLOTS, appendixSlotsFor } from "@/lib/appendix/appendixJourney";
import { journeyArtSrc } from "@/lib/appendix/wordArt";
import { useFlipIsolation } from "@/hooks/useFlipIsolation";

export interface AppendixStageProps {
  words: WordEntry[];
  /**
   * 레일에 적히는 장 이름의 언어 — **낱말과 같아야 한다.**
   * 영어 낱말 옆에서 레일만 "글자 쌓기"라고 적혀 있으면, 그 장이 실제로 하는 일
   * (운 모으기)과 이름이 어긋난다. 없으면 "ko"(기존 호출부 불변).
   */
  wordLanguage?: "ko" | "en";
  /**
   * 이 책에 실제로 선 장 수 — 레일 칸 수의 분모(`appendixSlotsFor`가 앞에서 자른다).
   * 없으면 종전(4) — 기존 호출부는 한 글자도 안 바뀐다.
   */
  slotCount?: number;
  /** 지금 펼친 장(1~5). 레일과 삽화가 이 값을 따른다. */
  slot: number;
  /** 낱말이 자란 단계 1~5(스펙 §4.1). 슬롯을 지날 때마다 오른다. */
  grownUpTo: number;
  /** 활동↔무대 연결을 켤지. 슬롯 1만 true(다른 슬롯엔 활동이 없다). */
  linked?: boolean;
  /**
   * **레일만 남기고 접는다** — 폰 전용(편집장 판정 2026-08-04).
   * 폰은 한 리프에 무대와 활동을 같이 담는데, 삽화까지 넣으면 활동이 페이지 밖으로 나간다
   * (실측: 아이폰 390에서 +216~432px). 삽화·낱말 무대는 데스크탑의 강점으로 두고,
   * §4.3 "장 사이에 끊김이 없다"는 여정 레일이 이어받는다.
   */
  compact?: boolean;
  /**
   * 🔴 레일 칸을 누르면 **그 놀이로 간다**(편집장 결정 2026-08-05).
   *
   * 종전엔 다섯 칸이 진행 표시만 하고 눌러도 아무 일이 없었다(실측: `<li>`·onClick 없음·
   * `cursor:auto`). 그런데 책 전체에서 탭 넘김을 없앤 뒤로는 **부록 안에서 앞뒤로 갈 길이
   * 화면에 하나도 없었다** — 부록 지도의 열린 문은 `disabled`이고(`AppendixMap`), 남은 건
   * 책 바깥의 하단 화살표뿐이었다. 이미 그려져 있는 이 다섯 칸이 그 길이다.
   */
  /**
   * 🔴 **잠긴 칸도 이 손잡이를 쓴다**(편집장 지시 2026-08-14). 종전엔 잠긴 칸만 따로
   *    `onLockedSelect`로 갈라져 안내 팝업을 열었는데, 그 팝업이 폐지되면서 갈 곳이 생겼다 —
   *    잠긴 장은 그 자체가 CTA 화면(`AppendixLockedCard`)이다. 읽기 위치 바의 잠긴 칸과
   *    **같은 규칙**이다(`pageStrip.ts` — 칸 하나 = 목적지 하나).
   */
  onSlotSelect?: (slot: number) => void;
  /** 잠금 판정용 — 없으면 전 칸이 열린 것으로 본다(공유 뷰어 등 잠금 개념이 없는 곳). */
  hasPaid?: boolean;
  className?: string;
}

/**
 * 부록의 왼쪽 면 — **여정 레일 + 지금 장의 삽화 + 무대**.
 *
 * 이전에는 테마 배경 한 장을 흰 막 50% 아래 깔았다. 그러면 장을 넘겨도 그림이 안 바뀌고,
 * 막에 눌려 거의 안 보였다(편집장 반려 2026-08-04 — "그냥 교육 그 자체 같다").
 * 지금은 셋을 쌓는다:
 *
 *  ① **가로 여정 레일** — 네 칸이 지나온 곳·지금·남은 곳을 말한다. 세로로 쌓으면 칸마다
 *     썸네일이 들어가 그림이 작아진다. 눕히면 세로가 통째로 삽화에 간다.
 *  ② **지금 장의 삽화** — 남은 세로를 전부 먹는다. 장을 넘길 때마다 바뀐다(테마 무관 4장).
 *  ③ **무대** — 낱말 다섯. 여전히 여기가 진행 표시다(§4.1): 풀 때마다 색이 차고,
 *     지금 카드로 나와 있는 낱말은 **자리가 빈다**. 세로를 아끼려고 가로로 흘린다.
 */
export const AppendixStage = forwardRef<HTMLDivElement, AppendixStageProps>(
  ({ words, slot, grownUpTo, linked, compact, onSlotSelect, hasPaid = true, wordLanguage = "ko", slotCount = 4, className }, ref) => {
    /* 레일 이름은 낱말과 같은 언어를 쓴다 — 이름과 하는 일이 어긋나면 여정이 끊긴다.
       칸 수는 이 책에 실제로 선 장 수를 따른다(「낱말놀이 2 → 토론 2」가 접으면 2칸). */
    const slots = appendixSlotsFor(wordLanguage, slotCount);
    // ⚠️ 성장도 **버스에서 직접 읽는다.** 인자로 받으면 `buildAppendixLeaves` 호출 시점에
    //    한 번 계산돼 정적 값이 되고, 아이가 풀어도 무대가 안 자란다(실측 2026-08-04).
    const progress = useAppendixProgress();
    /**
     * ⚠️ **무대 면도 격리한다.** 이 면은 볼 것만 있고 누를 것이 없어 넘김을 남겨 둘 뻔했는데,
     *    그러면 한 펼침의 왼쪽 절반이 "누르면 판이 사라지는 곳"으로 남는다 — 아이에게 그
     *    경계는 보이지 않는다. 부록 네 장은 통째로 놀이판이다(`useFlipIsolation` 주석).
     */
    const leafRef = useFlipIsolation<HTMLDivElement>();
    const grown = linked
      ? stageGrowth(progress.solvedSlots)
      : Math.min(5, Math.max(1, Math.round(grownUpTo)));
    const activeWordId = linked ? activeWordIn(progress, 1) : null;
    /* 무대에 색이 차는 것은 **슬롯 1에서 모은 낱말**이다(`linked`는 슬롯 1에서만 true).
       진행 버스가 슬롯별로 갈린 뒤로 이 값도 그 장을 명시해야 한다(`solvedWordsIn`). */
    const solved = new Set(linked ? solvedWordsIn(progress, 1) : []);
    const here = Math.min(slots.length, Math.max(1, Math.round(slot)));
    /* 삽화는 **자리가 아니라 그 장의 정체**를 따른다 — 슬롯 4(질문하기)의 그림은 journey-5다
       (`appendixJourney.ts`의 `art` 주석). 자리로 고르면 낱말 쓰기용 그림이 붙는다. */
    const hereArt = slots.find((s) => s.index === here)?.art ?? here;
    if (words.length === 0) return null;

    /**
     * ① 여정 레일 — 다섯 칸. 폰에서는 **이것만** 남는다(`compact`).
     *
     * 🔴 **테두리 없는 알약 + 색 배지**(부록 재마감 2026-08-06 — 랜딩 시연 `AppendixDemo`가
     *    마감 표준. "두꺼운 색 테두리 + 옅은 채움 = 촌스러움" 판정, 베벨 그림자도 함께 폐지).
     *    상태는 칸을 움직이지 않고 **채움 강도**로만 말한다: 끝낸 칸 = 옅은 색 채움 ·
     *    지금 칸 = 더 옅은 채움 · 남은 칸 = 회색. 배지 숫자는 어떤 상태에서도 유지된다.
     * 🔴 **배지는 처음부터 제 조각색이다**(결정 1-A · 2026-08-06). 종전 판정 "색이 곧
     *    메뉴판"(다섯 칸 사전 채색)을 시연이 허용한 유일한 무지개 자리(점·배지)로 옮긴 것 —
     *    회색 넷은 "여기 놀이 다섯이 있다"를 말하지 못한다는 그 이유는 그대로 산다.
     *    높이 불변 규율(-translate-y·opacity-55 금지)은 종전 그대로다.
     */
    const rail = (
        /* ⚠️ 칸 수를 **클래스에 박지 않는다** — 장수가 5에서 4로 줄었을 때 `grid-cols-5`가 남아
           빈 칸 하나가 따라다녔다. Tailwind는 동적 클래스를 못 만드므로 style로 준다. */
        <ol
          data-testid="journey-rail"
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${slots.length}, minmax(0, 1fr))` }}
        >
          {slots.map((s, i) => {
            /** 가득 켜졌는가 = **실제로 끝냈는가.** 페이지만 넘긴 것은 안 켜진다(§4.1과 같은 규율). */
            const lit = progress.solvedSlots.includes(s.index);
            const state = lit ? "done" : s.index === here ? "now" : "todo";
            const unlocked = isSlotUnlocked(s.index, hasPaid);
            /* 지금 보고 있는 칸은 갈 곳이 없다 — 누르면 아무 일이 없는 버튼을 만들지 않는다.
               잠금 여부는 **가는 것**을 막지 않는다(위 `onSlotSelect` 주석) — 도착한 화면이 판다. */
            const acts = !!onSlotSelect && s.index !== here;
            return (
              <li key={s.index}>
              <button
                type="button"
                data-testid="rail-step"
                data-state={state}
                data-acts={String(acts)}
                disabled={!acts}
                aria-current={s.index === here ? "step" : undefined}
                aria-label={`${s.index}번째 놀이 ${s.title}${unlocked ? "" : " (잠김)"}`}
                onClick={acts ? () => onSlotSelect!(s.index) : undefined}
                className={cn(
                  /* 배지는 왼쪽 고정, 이름은 남는 칸의 가운데(편집장 지시 2026-08-06 3차 —
                     `justify-center`는 이름 길이에 따라 배지가 좌우로 밀린다). 남은 칸 글자는
                     `foreground/80`까지만 — 대비 실측 근거는 시연 레일 주석. */
                  "relative flex w-full items-center gap-1 rounded-full px-1.5 py-1.5",
                  "transition-colors duration-500 ease-out",
                  lit || state === "now" ? "text-foreground" : "text-foreground/80",
                  /* ⚠️ 손가락 자리는 **레이아웃 밖에서** 넓힌다. 칸은 40px인데(실측) 44px 최소치를
                     `min-h`로 맞추면 세로가 4px 자라고, 폰에서는 그 4px이 활동을 페이지 밖으로
                     민 전례가 두 번 있다. `::after`는 자리를 안 먹으면서 누를 곳만 넓힌다.
                     (이 돌출은 overflow-visible 위에 그려질 뿐 페이지 넘침이 아니다 — fit-badge가
                      흡수 상자만 재도록 정련된 근거 사례 · 2026-08-07) */
                  acts && "after:absolute after:inset-x-0 after:-inset-y-1 after:content-['']",
                  acts && "cursor-pointer active:scale-[.97]",
                )}
                style={{
                  backgroundColor: lit
                    ? `color-mix(in srgb, ${pieceColor(i)} 16%, hsl(var(--card)))`
                    : state === "now"
                      ? `color-mix(in srgb, ${pieceColor(i)} 9%, hsl(var(--card)))`
                      : "hsl(var(--muted) / .45)",
                }}
              >
                {/* 배지 — 무지개가 남는 유일한 자리(결정 1-A: 남은 칸도 제 조각색).
                    🔴 체크 없음, **숫자 유지**(편집장 지시 2026-08-06 3차 — "체크표시 필요없고
                    1234 유지". 진행은 채움 강도가 이미 말한다).
                    🔴 **숫자는 먹색이다 — 흰색이 아니다** (2026-08-23 실측). 조각색 다섯은
                    빨·주·노·초·파 무지개라 gold·mint·sky 쪽이 밝고, 그 위 흰 9px은
                    1.86~3.00:1로 전부 AA 미달이었다. "done 배지가 이미 쓰던 조합이라 대비
                    조건도 같다"는 종전 주석의 전제가 반증된 것이다 — done은 채워진 진한 면이고
                    남은 칸은 밝은 면이라 조건이 같지 않았다.
                    🔴 **잉크는 `--ink`가 아니라 `--hero-ink`다** (배치2). `--ink`로 넷은
                    통과했지만 **코랄(1번)만 3.77:1**로 남았다. 거기만 잉크를 또 바꾸면
                    "배지 잉크는 하나"라는 규칙이 깨지므로, 다섯 전부를 한 단계 더 어두운
                    `--hero-ink`로 옮겼다 — 실측 코랄 4.86 · 피치 7.00 · 골드 7.72 ·
                    민트 7.84 · 스카이 8.65로 **다섯 전부 통과**한다. 예외 0개. */}
                <span
                  className="grid h-4 w-4 shrink-0 place-items-center rounded-full text-[9px] font-bold tabular-nums text-hero-ink"
                  style={{ backgroundColor: pieceColor(i) }}
                  aria-hidden
                >
                  {s.index}
                </span>
                {/* ⚠️ 한 줄 강제(truncate) — 제목이 두 줄로 접히는 칸만 키가 자라 줄이 어긋난다.
                    leading은 none이 아니라 tight — 한글 글리프가 1em 라인박스를 1px 넘겨
                    하네스 넘침 검사(scrollHeight)에 걸린다(실측 2026-08-06). */}
                <span className="min-w-0 flex-1 truncate text-center text-[10.5px] font-bold leading-tight">
                  {s.title}
                </span>
              </button>
              </li>
            );
          })}
        </ol>
    );

    /*
      폰 — **레일만 남기고 접는다**(편집장 판정 2026-08-04).
      한 리프에 무대와 활동을 같이 담는데 삽화까지 넣으면 활동이 페이지 밖으로 나간다
      (실측 아이폰 390: +216~432px). 여기선 리프 루트가 아니라 셸 안쪽이라 `absolute`가 없다.
    */
    if (compact) {
      return (
        <div ref={ref} data-testid="appendix-stage" data-compact="true" className={cn("w-full", className)}>
          <div ref={leafRef}>{rail}</div>
        </div>
      );
    }

    return (
      <div ref={ref} data-testid="appendix-stage" className={cn("book-page relative h-full w-full font-sans", className)}>
      {/*
        ⚠️ **레이아웃은 루트가 아니라 이 안쪽 div가 진다.**
           react-pageflip은 리프 루트의 style 속성을 통째로 덮어쓴다(`position:absolute;
           display:block; height:576px; …`). 루트에 flex를 걸면 `display:block`에 지워져
           레일·삽화·무대가 세로로 흘러내린다. 배경을 안쪽 div에 두었던 것과 같은 이유다.

        🔴 데스크탑에서는 이 무대가 **펼침의 왼쪽 종이**다 — 본문과 같은 셸을 두른다(2026-08-05).
           오른쪽(슬롯 페이지)만 종이고 왼쪽은 맨 배경이면 한 펼침이 두 재질로 갈린다.
      */}
      <div ref={leafRef} className={cn(PAGE_SHELL, "absolute inset-0 flex min-h-0 flex-col gap-2.5 p-4")}>
        {/* 🔴 **펼침 왼쪽 면에서는 여정 레일을 걷었다**(편집장 2026-10-07 — 「부록에서 낱말카드
               왼쪽 상단에 『1 듣고 찾기』 『2 뜻 알기』 이거 없애, 어차피 속마음 질문에서도
               그림만 있으니」).

            근거는 편집장이 댄 그대로 **일관성**이다: 같은 뒤장인데 속마음 질문의 리프는 그림만
            세우고, 낱말놀이의 리프만 그 위에 이름표 넉 장을 이고 있었다.

            정보는 안 잃는다 — 「지금 몇 번째 장인가」는 오른쪽 면 상단 왼쪽의 `BackMatterMark`가
            **같은 조각색·같은 숫자**로 이미 말한다(그 부품 머리말의 「세 곳이 같은 색·같은 숫자를
            말하면 아이가 배울 기호가 하나로 준다」). 레일은 그 세 곳 중 하나가 **네 번 반복된**
            형태였다.

            ⚠️ **잃는 것 하나: 장 사이를 건너뛰는 손잡이.** 레일 칸은 `onSlotSelect`로 다른 장으로
               점프했다(`appendixPages.tsx`의 `slotNav`). 남는 이동 수단은 ⑴책장 넘김 ⑵그 장을
               **끝낸 뒤** 뜨는 `AppendixMap`뿐이다 — 즉 «아직 안 끝낸 장으로 건너뛰기»가 펼침에서
               사라진다. 되돌리려면 이 자리에 `{rail}` 한 줄을 되살리면 된다(변수는 그대로 산다).
            🔴 **폰(`compact`)은 그대로 둔다** — 거기서는 무대가 레일 **하나뿐**이라(위 compact
               분기) 걷으면 빈 div가 남는다. 편집장 지시도 「오른쪽 장」, 즉 펼침 이야기였다. */}

        {/* ② 지금 장의 삽화 — 없으면 조용히 빠지고 무대는 그대로 선다.
            틀은 중립 헤어라인(시연과 동일) — 색 테두리를 두르지 않는다(부록 재마감 2026-08-06:
            진행은 레일이 말하고, 그림은 그림이 말한다). */}
        <div
          data-testid="journey-art"
          className="relative min-h-0 flex-1 overflow-hidden rounded-2xl border border-black/[0.06] bg-card shadow-sm"
        >
          <img
            src={journeyArtSrc(hereArt)}
            alt=""
            aria-hidden
            onError={(e) => { e.currentTarget.style.display = "none"; }}
            className="h-full w-full object-cover"
          />
          {/*
            ⚠️ 제목·서사 오버레이를 **뺐다**(편집장 판정 2026-08-04).
               오른쪽 면 머리글이 같은 두 줄을 이미 쓰고 있어 한 펼침에 똑같은 문장이 두 번 나왔다.
               지금 어디인지는 위 여정 레일이 말한다 — 정보 손실 없이 그림만 커진다.
          */}
        </div>

        {/*
          ③ 무대 — 낱말 다섯.

          🔴 **`shrink-0`이 없어 이 줄이 잘렸다**(편집장 지시 2026-08-15 · APX-03 · 대조 시트에서
             데스크탑 전 슬롯 하단의 칩 다섯이 반쯤 깎여 있었다).

             위 삽화 칸이 `flex-1`이라 남는 세로를 다 가져가는데, 이 줄은 `shrink` 기본값(1)이라
             모자랄 때 **자기가 먼저 줄어든다.** 그런데 안에 든 것은 글자라 안 줄어들고 그대로
             넘쳐서, 종이(`overflow-hidden`)가 아래를 잘랐다. 자리를 요구하지 않는 층은 쪼그라든다 —
             오늘 선반에서 겪은 것과 **같은 종류의 사고**다(`ActivityBoard`의 선반 주석).
          ⚠️ 줄어들 몫은 위 삽화가 진다(거기는 `object-cover`라 줄어도 그림이 안 깨진다).
        */}
        <ul className="flex shrink-0 flex-wrap justify-center gap-1.5">
          {words.map((w, i) => {
            const isActive = w.id === activeWordId;
            const isSolved = solved.has(w.id);
            /**
             * **아직 만나지 않은 낱말은 읽히면 안 된다** — 스펙 §4.1 슬롯 1이
             * "작고 흐린 **실루엣** → 또렷해짐"이다.
             *
             * 이전 구현은 `opacity-60 + saturate(.5)`였는데 그건 흐린 게 아니라 **연한** 것이라
             * 글자가 그대로 읽혔다(편집장 QA 2026-08-04: "왜 왼쪽에 미리 단어가 있는거야").
             * 두 가지가 깨진다:
             *   ① 낱말을 만나는 사건이 사라진다 — 이미 거기 있으면 "걸어 나왔다"가 거짓말이 된다.
             *   ② §9 전환 레버가 죽는다 — "슬롯 1은 낱말이 아직 흐린 실루엣이라 무대가
             *      비어 있는 걸 보고 끝내기 어렵다"가 무료 이탈을 막는 장치인데, 다 보이면 무력하다.
             *
             * 슬롯 2부터는 `grown >= 2`라 전부 또렷하다 — 그때는 이미 만난 낱말이다.
             */
            const revealed = grown >= 2 || isSolved;
            return (
              <li
                key={w.id}
                data-testid="stage-word"
                data-grown={String(grown)}
                data-active={String(isActive)}
                data-solved={String(isSolved)}
                data-revealed={String(revealed)}
                className={cn(
                  /* 테두리 없는 알약, **글자만**(부록 재마감 2026-08-06 — 시연 무대와 같은 언어.
                     조각색 점은 3차 지시로 뺐다: "동그라미 있는데 없애고 글자만"). 맞힌 낱말만
                     옅은 색 채움 + 또렷한 글자. 글자색 대비 실측 근거는 시연 `StageWords` 주석. */
                  /* leading-tight(none 아님) — 한글 글리프가 1em 라인박스를 2px 넘겨 하네스
                     넘침 검사에 걸린다(레일 제목과 같은 실측). */
                  "rounded-full px-2.5 py-1 text-center text-sm font-bold leading-tight",
                  "transition-[opacity,background-color,color] duration-300 ease-out",
                  revealed ? "opacity-100" : "opacity-70",
                  isSolved ? "text-foreground" : "text-foreground/70",
                  /* 자리 비움 = 글자만 투명(알약 자리는 남는다) — 빈칸을 점선으로 파던 언어는 폐지. */
                  isActive && "text-transparent",
                )}
                style={{
                  backgroundColor: isActive
                    ? "hsl(var(--muted) / .3)"
                    : isSolved
                      ? `color-mix(in srgb, ${pieceColor(i)} 16%, hsl(var(--card)))`
                      : "hsl(var(--muted) / .5)",
                }}
              >
                {/*
                  흐림은 **글자에만** 건다. `<li>`에 filter를 걸면 알약 채움까지 뭉개져
                  자리 자체가 흐려지는데, 자리는 또렷해야 "여기 뭔가 올 것"이 읽힌다.
                */}
                <span
                  data-testid="stage-word-text"
                  className={cn(
                    "block transition-[filter,transform] duration-500 ease-out",
                    !revealed && "scale-90 blur-[4px]",
                  )}
                >
                  {w.word}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      </div>
    );
  },
);
AppendixStage.displayName = "AppendixStage";
