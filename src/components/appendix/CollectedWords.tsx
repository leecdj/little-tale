import { cn } from "@/lib/utils";
import type { WordEntry } from "@/lib/appendix/appendixTypes";
import { wordArtSrc } from "@/lib/appendix/wordArt";
import { pieceColor } from "@/lib/rewardPieces";

export interface CollectedWordsProps {
  /** 이 책의 낱말 다섯 — 자리 개수가 곧 다섯이다. */
  words: readonly WordEntry[];
  /** 이미 맞힌 낱말 id. */
  solvedIds: readonly string[];
  /** 지금 찾고 있는 낱말 id — 그 자리가 숨을 쉰다(개선안 ④). */
  activeId?: string | null;
  /**
   * **납작 모드** — 정사각(≈57px) 대신 고정 32px 줄. 좁은 페이지(304px)에서 세로가 활동
   * 자체를 짓누를 때 쓴다(실측 2026-08-06: 낱말 쓰기 캔버스가 11px로 눌려 판이 안 섰다).
   * `ParentTalkCard`의 compact(h-7)와 같은 종류의 선택이다.
   */
  dense?: boolean;
  className?: string;
}

/**
 * **모은 낱말 자리** — 숫자 카운터("낱말 1 / 5")를 대신하는 그림 줄(개선안 ③·④).
 *
 * ## 왜 숫자를 그림으로 바꾸나
 * "1 / 5"는 **글자와 숫자를 읽을 수 있는 사람**의 진행 표시다. 이 활동의 주 사용자는 통글자도
 * 아직인 4~8세이고, 그 아이도 **내 것이 몇 개인지는 센다.** 자리 다섯이 보이고 그중 몇 칸이
 * 채워졌는지가 보이면 설명이 필요 없다.
 *
 * ## 왜 세로가 안 밀리나 (폰에서 이게 제일 위험한 부분)
 * 이 줄은 **추가되는 게 아니라 카운터 줄을 대체한다.** 폰(371px)에서 활동이 페이지 밖으로
 * 밀려 `다음` 버튼이 사라졌던 사고가 두 번 있었으므로(2026-08-04), 새 층을 쌓지 않는 것이
 * 이 컴포넌트의 설계 제약이다. 칸 크기도 좁은 페이지에서 한 치수 접는다.
 *
 * ## ④ 찾는 낱말의 자리가 표시된다
 * 아직 안 채워진 **지금 목표 자리**만 제 색 테두리를 단다. 움직이지 않는다 —
 * 맥동은 2026-08-06에 부록 전체에서 걷어냈다(결정 1-B).
 */
export function CollectedWords({ words, solvedIds, activeId, dense = false, className }: CollectedWordsProps) {
  const solved = new Set(solvedIds);
  const five = words.slice(0, 5);
  if (five.length === 0) return null;

  return (
    <ol
      data-testid="collected-words"
      aria-label={`모은 낱말 ${five.filter((w) => solved.has(w.id)).length} / ${five.length}`}
      className={cn("grid shrink-0 grid-cols-5 items-center gap-1.5", className)}
    >
      {five.map((w, i) => {
        const isSolved = solved.has(w.id);
        const isTarget = !isSolved && w.id === activeId;
        return (
          <li
            key={w.id}
            data-testid="collected-slot"
            data-filled={String(isSolved)}
            data-target={String(isTarget)}
            className={cn(
              "relative overflow-hidden rounded-xl border-2 transition-all duration-300 ease-out",
              dense ? "h-8" : "aspect-square",
              /*
                🔴 **빈 홈을 점선에서 옅은 채움으로 바꿨다**(감사 AES-P2-012 · 2026-08-06).
                   글자 쌓기(슬롯 3)에서는 이 줄 바로 아래에 **또 하나의 점선 줄**(조각이 들어갈
                   빈칸)이 온다. 둘 다 점선이면 "모은 곳"과 "채울 곳"이 같은 것으로 읽힌다
                   (데스크탑 1440 실측 — 점선 5칸 + 점선 4칸이 세로로 인접).
                   모은 자리는 **채워질 곳이 아니라 쌓이는 곳**이므로 실선 + 옅은 바탕으로 가른다.
              */
              isSolved ? "border-solid bg-card" : "border-solid border-border/50 bg-muted/40",
              /* 🔴 **숨쉬기(맥동)를 뺐다**(결정 1-B · 2026-08-06 — 부록에서 저 혼자 움직이는 것
                 전부 제거). 지금 찾는 자리는 **정지한 색 테두리**로만 말한다(아래 style). */
            )}
            style={{ borderColor: isSolved || isTarget ? pieceColor(i) : undefined }}
          >
            {isSolved && (
              <img
                src={wordArtSrc(w.id)}
                alt=""
                aria-hidden
                loading="lazy"
                onError={(e) => { e.currentTarget.style.display = "none"; }}
                className="h-full w-full animate-pop object-cover motion-reduce:animate-none"
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
