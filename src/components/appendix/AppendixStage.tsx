import { forwardRef } from "react";
import { cn } from "@/lib/utils";
import type { WordEntry } from "@/lib/appendix/appendixTypes";
import { pieceColor } from "@/lib/rewardPieces";
import { sceneBgSrc } from "@/lib/sceneProgress";
import { useAppendixProgress } from "@/lib/appendix/appendixBus";
import { stageGrowth } from "@/lib/appendix/appendixAccess";

export interface AppendixStageProps {
  words: WordEntry[];
  theme: string;
  /** 낱말이 자란 단계 1~5(스펙 §4.1). 슬롯을 지날 때마다 오른다. */
  grownUpTo: number;
  /** 활동↔무대 연결을 켤지. 슬롯 1만 true(다른 슬롯엔 활동이 없다). */
  linked?: boolean;
  className?: string;
}

/**
 * 부록의 무대 — **별도 진행바가 없다. 이 화면이 곧 진행 표시다**(스펙 §4.1).
 *
 * 같은 낱말 다섯 개가 슬롯을 지날 때마다 한 단계씩 자란다:
 * 심긴다 → 색이 든다 → 빛난다 → 움직인다 → 내 것이 된다.
 *
 * 배경은 이미 배포된 테마 배경을 쓴다 — **신규 이미지 0장**(스펙 S9 · F17).
 */
export const AppendixStage = forwardRef<HTMLDivElement, AppendixStageProps>(
  ({ words, theme, grownUpTo, linked, className }, ref) => {
    // ⚠️ 성장도 **버스에서 직접 읽는다.** 인자로 받으면 `buildAppendixLeaves` 호출 시점에
    //    한 번 계산돼 정적 값이 되고, 아이가 풀어도 무대가 안 자란다(실측 2026-08-04).
    // ⚠️ props가 아니라 **외부 스토어**를 구독한다 — 상위 상태로 올리면 플립북 자식 배열이
    //    재생성돼 react-pageflip이 DOM을 뒤엎는다(`appendixBus.ts` 주석 참조).
    const progress = useAppendixProgress();
    const grown = linked
      ? stageGrowth(progress.solvedSlots)
      : Math.min(5, Math.max(1, Math.round(grownUpTo)));
    const activeWordId = linked ? progress.activeWordId : null;
    const solved = new Set(linked ? progress.solvedWordIds : []);
    // 낱말이 없으면 그리지 않는다 — 빈 무대는 무엇이 잘못됐는지 안 보여준다.
    // (훅 호출 뒤에 반환한다 — 훅은 조건부로 부를 수 없다.)
    if (words.length === 0) return null;
    return (
      <div
        ref={ref}
        data-testid="appendix-stage"
        className={cn("relative w-full h-full", className)}
      >
        {/*
          ⚠️ **리프 루트에 인라인 style을 두면 안 된다.** react-pageflip이 리프의 style 속성을
             통째로 덮어쓴다(실측: `position:absolute; display:block; height:576px; …`).
             배경을 루트에 두었더니 조용히 사라졌다 — 테스트는 통과하는데 화면엔 없었다.
             그래서 배경은 **안쪽 div**가 진다.

          경로를 직접 조립하지 않는다 — `sceneBgSrc`가 이미 있고 **테마 누락 방어까지** 한다
            (`sceneProgress.test.ts:48` — 빈 테마면 adventure로 떨어진다).
        */}
        <div
          data-testid="appendix-stage-bg"
          aria-hidden
          className="absolute inset-0 rounded-2xl overflow-hidden bg-cover bg-center"
          style={{ backgroundImage: `url(${sceneBgSrc(theme)})` }}
        />
        {/* 낱말이 읽히도록 배경을 눌러 둔다 — 무대는 배경이지 주인공이 아니다 */}
        <div className="absolute inset-0 rounded-2xl bg-card/50" aria-hidden />
        <ul className="relative flex h-full flex-col justify-center gap-3 px-6 py-8">
          {words.map((w, i) => {
            const isActive = w.id === activeWordId;
            const isSolved = solved.has(w.id);
            return (
            <li
              key={w.id}
              data-testid="stage-word"
              data-grown={String(grown)}
              data-active={String(isActive)}
              data-solved={String(isSolved)}
              className={cn(
                "rounded-2xl border-[3px] px-4 py-2.5 text-center font-bold",
                // 클레이 언어(스펙 §6.1) — 두께 + 이중 그림자
                "shadow-[inset_0_2px_0_hsl(var(--card)/.7),0_3px_0_hsl(var(--foreground)/.10)]",
                "transition-[opacity,filter] duration-300 ease-out",
                grown >= 2 ? "bg-card" : "bg-card/70",
                grown >= 2 ? "opacity-100" : "opacity-60",
                // 지금 카드로 나와 있는 낱말 — **자리가 빈다.** "저게 지금 저기 있다"를
                // 소리 없이 말하는 유일한 장치다(무언 어포던스).
                isActive && "border-dashed bg-transparent text-transparent",
                // 맞힌 낱말 — 색이 차고 또렷해진다. 진행이 눈에 보인다.
                isSolved && "opacity-100 shadow-[0_0_0_3px_hsl(var(--primary)/.14)]",
              )}
              style={{
                // pieceColor는 토큰 이름이 아니라 **완성된 색 문자열**(`hsl(var(--sky))`)을 준다.
                // 한 번 더 감싸면 깨진다 — 실측 확인함(`rewardPieces.ts:18-21`).
                borderColor: pieceColor(i),
                // 맞힌 낱말은 그 조각 색으로 채워진다 — 무대가 곧 진행 표시(§4.1)
                backgroundColor: isSolved ? `color-mix(in srgb, ${pieceColor(i)} 18%, hsl(var(--card)))` : undefined,
                // 1단계는 아직 흐린 실루엣, 2단계부터 또렷해진다
                filter: grown >= 2 || isSolved ? undefined : "saturate(.5)",
              }}
            >
              {w.word}
            </li>
            );
          })}
        </ul>
      </div>
    );
  },
);
AppendixStage.displayName = "AppendixStage";
