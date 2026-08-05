import { forwardRef } from "react";
import { cn } from "@/lib/utils";
import { PAGE_SHELL } from "@/components/book/BookPages";
import type { WordEntry } from "@/lib/appendix/appendixTypes";
import { pieceColor } from "@/lib/rewardPieces";
import { activeWordIn, solvedWordsIn, useAppendixProgress } from "@/lib/appendix/appendixBus";
import { isSlotUnlocked, stageGrowth } from "@/lib/appendix/appendixAccess";
import { APPENDIX_SLOTS } from "@/lib/appendix/appendixJourney";
import { journeyArtSrc } from "@/lib/appendix/wordArt";
import { useFlipIsolation } from "@/hooks/useFlipIsolation";

export interface AppendixStageProps {
  words: WordEntry[];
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
  onSlotSelect?: (slot: number) => void;
  /** 잠긴 칸을 눌렀을 때. `AppendixMap`의 잠긴 문과 **같은 동작**(첫 탭에 결제 안내). */
  onLockedSelect?: () => void;
  /** 잠금 판정용 — 없으면 전 칸이 열린 것으로 본다(공유 뷰어 등 잠금 개념이 없는 곳). */
  hasPaid?: boolean;
  className?: string;
}

/**
 * 부록의 왼쪽 면 — **여정 레일 + 지금 장의 삽화 + 무대**.
 *
 * 이전에는 테마 배경 한 장을 흰 막 50% 아래 깔았다. 그러면 다섯 장을 넘겨도 그림이 안 바뀌고,
 * 막에 눌려 거의 안 보였다(편집장 반려 2026-08-04 — "그냥 교육 그 자체 같다").
 * 지금은 셋을 쌓는다:
 *
 *  ① **가로 여정 레일** — 다섯 칸이 지나온 곳·지금·남은 곳을 말한다. 세로로 쌓으면 칸마다
 *     썸네일이 들어가 그림이 작아진다. 눕히면 세로가 통째로 삽화에 간다.
 *  ② **지금 장의 삽화** — 남은 세로를 전부 먹는다. 장을 넘길 때마다 바뀐다(테마 무관 5장).
 *  ③ **무대** — 낱말 다섯. 여전히 여기가 진행 표시다(§4.1): 풀 때마다 색이 차고,
 *     지금 카드로 나와 있는 낱말은 **자리가 빈다**. 세로를 아끼려고 가로로 흘린다.
 */
export const AppendixStage = forwardRef<HTMLDivElement, AppendixStageProps>(
  ({ words, slot, grownUpTo, linked, compact, onSlotSelect, onLockedSelect, hasPaid = true, className }, ref) => {
    // ⚠️ 성장도 **버스에서 직접 읽는다.** 인자로 받으면 `buildAppendixLeaves` 호출 시점에
    //    한 번 계산돼 정적 값이 되고, 아이가 풀어도 무대가 안 자란다(실측 2026-08-04).
    const progress = useAppendixProgress();
    /**
     * ⚠️ **무대 면도 격리한다.** 이 면은 볼 것만 있고 누를 것이 없어 넘김을 남겨 둘 뻔했는데,
     *    그러면 한 펼침의 왼쪽 절반이 "누르면 판이 사라지는 곳"으로 남는다 — 아이에게 그
     *    경계는 보이지 않는다. 부록 다섯 장은 통째로 놀이판이다(`useFlipIsolation` 주석).
     */
    const leafRef = useFlipIsolation<HTMLDivElement>();
    const grown = linked
      ? stageGrowth(progress.solvedSlots)
      : Math.min(5, Math.max(1, Math.round(grownUpTo)));
    const activeWordId = linked ? activeWordIn(progress, 1) : null;
    /* 무대에 색이 차는 것은 **슬롯 1에서 모은 낱말**이다(`linked`는 슬롯 1에서만 true).
       진행 버스가 슬롯별로 갈린 뒤로 이 값도 그 장을 명시해야 한다(`solvedWordsIn`). */
    const solved = new Set(linked ? solvedWordsIn(progress, 1) : []);
    const here = Math.min(APPENDIX_SLOTS.length, Math.max(1, Math.round(slot)));
    /* 삽화는 **자리가 아니라 그 장의 정체**를 따른다 — 슬롯 4(질문하기)의 그림은 journey-5다
       (`appendixJourney.ts`의 `art` 주석). 자리로 고르면 낱말 쓰기용 그림이 붙는다. */
    const hereArt = APPENDIX_SLOTS.find((s) => s.index === here)?.art ?? here;
    if (words.length === 0) return null;

    /**
     * ① 여정 레일 — 다섯 칸. 폰에서는 **이것만** 남는다(`compact`).
     *
     * 🔴 **색은 사전 배정, 높이는 전부 같다**(편집장 재판정 2026-08-06 — 2026-08-05
     *    "모으면 보상" 판정을 뒤집음). 켜진 칸만 색을 주던 동안 두 가지가 깨졌다:
     *    ① "선택됐을 때 어떤 건 더 높고 어떤 건 낮다" — `now`의 `-translate-y-0.5`와
     *       `todo`의 `opacity-55`가 겹쳐 다섯 칸이 줄이 안 맞아 보였다.
     *    ② 회색 넷은 "여기 다섯 놀이가 있다"를 말하지 못했다 — 색이 곧 메뉴판이다.
     *    지금은 다섯 칸이 **처음부터 제 무지개 색 테두리**를 달고(색 = 조각 토큰, 새 hex 0),
     *    상태는 높이가 아니라 **채움**으로 말한다: 끝낸 칸 = 색으로 가득 참 ·
     *    지금 칸 = 색이 옅게 참 · 남은 칸 = 윤곽만. 어떤 상태도 칸을 움직이지 않는다.
     */
    const rail = (
        /* ⚠️ 칸 수를 **클래스에 박지 않는다** — 장수가 5에서 4로 줄었을 때 `grid-cols-5`가 남아
           빈 칸 하나가 따라다녔다. Tailwind는 동적 클래스를 못 만드므로 style로 준다. */
        <ol
          data-testid="journey-rail"
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${APPENDIX_SLOTS.length}, minmax(0, 1fr))` }}
        >
          {APPENDIX_SLOTS.map((s, i) => {
            /** 가득 켜졌는가 = **실제로 끝냈는가.** 페이지만 넘긴 것은 안 켜진다(§4.1과 같은 규율). */
            const lit = progress.solvedSlots.includes(s.index);
            const state = lit ? "done" : s.index === here ? "now" : "todo";
            const unlocked = isSlotUnlocked(s.index, hasPaid);
            /* 지금 보고 있는 칸은 갈 곳이 없다 — 누르면 아무 일이 없는 버튼을 만들지 않는다. */
            const goes = !!onSlotSelect && unlocked && s.index !== here;
            const knocks = !unlocked && !!onLockedSelect;
            const acts = goes || knocks;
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
                onClick={acts ? () => (goes ? onSlotSelect!(s.index) : onLockedSelect!()) : undefined}
                className={cn(
                  "relative flex w-full flex-col items-center gap-0 rounded-[10px] border-2 px-0.5 py-1 text-center",
                  "shadow-[inset_0_2px_0_hsl(var(--card)/.7),0_2px_0_hsl(var(--foreground)/.10)]",
                  "transition-[background-color,border-color] duration-500 ease-out",
                  /* ⚠️ 손가락 자리는 **레이아웃 밖에서** 넓힌다. 칸은 40px인데(실측) 44px 최소치를
                     `min-h`로 맞추면 세로가 4px 자라고, 폰에서는 그 4px이 활동을 페이지 밖으로
                     민 전례가 두 번 있다. `::after`는 자리를 안 먹으면서 누를 곳만 넓힌다. */
                  acts && "after:absolute after:inset-x-0 after:-inset-y-1 after:content-['']",
                  acts && "cursor-pointer active:scale-[.97]",
                )}
                style={{
                  borderColor: pieceColor(i),
                  backgroundColor: lit
                    ? pieceColor(i)
                    : state === "now"
                      ? `color-mix(in srgb, ${pieceColor(i)} 22%, hsl(var(--card)))`
                      : undefined,
                }}
              >
                <span className={cn("text-[10px] font-bold tabular-nums", lit ? "text-white" : "text-muted-foreground")}>
                  {s.index}
                </span>
                {/* ⚠️ 줄바꿈 금지 — 제목이 두 줄로 접히는 칸만 키가 자라 줄이 다시 어긋난다. */}
                <span className={cn("whitespace-nowrap text-[10px] font-bold leading-tight", lit && "text-white")}>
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
        {rail}

        {/* ② 지금 장의 삽화 — 없으면 조용히 빠지고 레일·무대는 그대로 선다 */}
        <div
          data-testid="journey-art"
          className={cn(
            "relative min-h-0 flex-1 overflow-hidden rounded-2xl border-[3px] bg-card",
            "shadow-[inset_0_2px_0_hsl(var(--card)/.7),0_3px_0_hsl(var(--foreground)/.10)]",
          )}
          style={{ borderColor: pieceColor(here - 1) }}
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

        {/* ③ 무대 */}
        <ul className="flex flex-wrap justify-center gap-1.5">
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
                  "rounded-xl border-2 px-2.5 py-0.5 text-center text-sm font-bold",
                  "shadow-[inset_0_2px_0_hsl(var(--card)/.7),0_2px_0_hsl(var(--foreground)/.10)]",
                  "transition-[opacity,background-color] duration-300 ease-out",
                  revealed ? "bg-card opacity-100" : "bg-card/70 opacity-70",
                  isActive && "border-dashed bg-transparent text-transparent shadow-none",
                  isSolved && "shadow-[0_0_0_3px_hsl(var(--primary)/.14)]",
                )}
                style={{
                  borderColor: pieceColor(i),
                  backgroundColor: isSolved ? `color-mix(in srgb, ${pieceColor(i)} 18%, hsl(var(--card)))` : undefined,
                }}
              >
                {/*
                  흐림은 **글자에만** 건다. `<li>`에 filter를 걸면 테두리·그림자까지 뭉개져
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
