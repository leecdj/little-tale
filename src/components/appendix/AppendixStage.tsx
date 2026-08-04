import { forwardRef } from "react";
import { cn } from "@/lib/utils";
import type { WordEntry } from "@/lib/appendix/appendixTypes";
import { pieceColor } from "@/lib/rewardPieces";
import { useAppendixProgress } from "@/lib/appendix/appendixBus";
import { stageGrowth } from "@/lib/appendix/appendixAccess";
import { APPENDIX_SLOTS, narrationFor } from "@/lib/appendix/appendixJourney";
import { journeyArtSrc } from "@/lib/appendix/wordArt";

export interface AppendixStageProps {
  words: WordEntry[];
  /** 지금 펼친 장(1~5). 레일과 삽화가 이 값을 따른다. */
  slot: number;
  authorName?: string;
  /** 낱말이 자란 단계 1~5(스펙 §4.1). 슬롯을 지날 때마다 오른다. */
  grownUpTo: number;
  /** 활동↔무대 연결을 켤지. 슬롯 1만 true(다른 슬롯엔 활동이 없다). */
  linked?: boolean;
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
  ({ words, slot, authorName = "", grownUpTo, linked, className }, ref) => {
    // ⚠️ 성장도 **버스에서 직접 읽는다.** 인자로 받으면 `buildAppendixLeaves` 호출 시점에
    //    한 번 계산돼 정적 값이 되고, 아이가 풀어도 무대가 안 자란다(실측 2026-08-04).
    const progress = useAppendixProgress();
    const grown = linked
      ? stageGrowth(progress.solvedSlots)
      : Math.min(5, Math.max(1, Math.round(grownUpTo)));
    const activeWordId = linked ? progress.activeWordId : null;
    const solved = new Set(linked ? progress.solvedWordIds : []);
    const here = Math.min(5, Math.max(1, Math.round(slot)));
    const current = APPENDIX_SLOTS[here - 1];
    if (words.length === 0) return null;

    return (
      <div ref={ref} data-testid="appendix-stage" className={cn("relative h-full w-full", className)}>
      {/*
        ⚠️ **레이아웃은 루트가 아니라 이 안쪽 div가 진다.**
           react-pageflip은 리프 루트의 style 속성을 통째로 덮어쓴다(`position:absolute;
           display:block; height:576px; …`). 루트에 flex를 걸면 `display:block`에 지워져
           레일·삽화·무대가 세로로 흘러내린다. 배경을 안쪽 div에 두었던 것과 같은 이유다.
      */}
      <div className="absolute inset-0 flex min-h-0 flex-col gap-2.5">
        {/* ① 여정 레일 — 다섯 칸 */}
        <ol data-testid="journey-rail" className="grid grid-cols-5 gap-1">
          {APPENDIX_SLOTS.map((s, i) => {
            const state = s.index === here ? "now" : s.index < here || progress.solvedSlots.includes(s.index) ? "done" : "todo";
            return (
              <li
                key={s.index}
                data-testid="rail-step"
                data-state={state}
                className={cn(
                  "flex flex-col items-center gap-0 rounded-[10px] border-2 px-0.5 py-1 text-center",
                  "shadow-[inset_0_2px_0_hsl(var(--card)/.7),0_2px_0_hsl(var(--foreground)/.10)]",
                  "transition-[background-color,transform] duration-300 ease-out",
                  state === "todo" && "bg-card opacity-50",
                  state === "done" && "bg-card",
                  state === "now" && "-translate-y-0.5",
                )}
                style={{
                  borderColor: pieceColor(i),
                  // 지금 칸만 색이 꽉 찬다 — 지나온 칸은 옅게. 새 hex 없이 조각 토큰만 쓴다.
                  backgroundColor:
                    state === "now" ? pieceColor(i)
                    : state === "done" ? `color-mix(in srgb, ${pieceColor(i)} 22%, hsl(var(--card)))`
                    : undefined,
                }}
              >
                <span className={cn("text-[10px] font-bold tabular-nums", state === "now" ? "text-white" : "text-muted-foreground")}>
                  {s.index}
                </span>
                <span className={cn("text-[10px] font-bold leading-tight", state === "now" && "text-white")}>
                  {s.layer}
                </span>
              </li>
            );
          })}
        </ol>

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
            src={journeyArtSrc(here)}
            alt=""
            aria-hidden
            onError={(e) => { e.currentTarget.style.display = "none"; }}
            className="h-full w-full object-cover"
          />
          {/* 제목·서사를 그림 위에 얹는다 — 오른쪽 면 머리글과 겹치지만, 왼쪽만 봐도 지금 어디인지 안다 */}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-card via-card/85 to-transparent px-3 pb-2 pt-6">
            <p className="text-sm font-extrabold leading-tight">{current.title}</p>
            <p className="text-[11px] text-muted-foreground">{narrationFor(current, authorName)}</p>
          </div>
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
