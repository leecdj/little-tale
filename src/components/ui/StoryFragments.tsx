/**
 * [게임화 1단계] 이야기 조각 진행 표시 — 스펙 §3.5
 * 조각 = GameGlyph piece(토큰 그라데이션 SVG — 이모지·clip-path 아님).
 * done 전환 시 스프링 오버슛(날아와 박히는 연출), current는 twinkle 글로우.
 */
import { m } from "motion/react";
import { cn } from "@/lib/utils";
import { fragmentStates, TOTAL_FRAGMENTS } from "@/lib/storyFragments";
import { GameGlyph } from "@/components/GameGlyph";

interface StoryFragmentsProps {
  currentQuestion: number;
  className?: string;
}

export const StoryFragments = ({ currentQuestion, className }: StoryFragmentsProps) => {
  const states = fragmentStates(currentQuestion);
  const done = states.filter((s) => s === "done").length;
  return (
    <div
      className={cn("flex items-center gap-1.5", className)}
      role="progressbar"
      aria-valuenow={done}
      aria-valuemin={0}
      aria-valuemax={TOTAL_FRAGMENTS}
      aria-label={`이야기 조각 ${done}/${TOTAL_FRAGMENTS}`}
    >
      {states.map((state, i) => (
        <m.span
          key={i}
          // MascotReaction fly-to가 이 슬롯의 실제 화면 좌표를 측정해 조각을 '박는' 대상 (data-story-fragment=0~4)
          data-story-fragment={i}
          initial={false}
          animate={state === "done" ? { scale: [1.6, 1], rotate: [8, 0] } : { scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 500, damping: 18 }}
          className={cn(
            "inline-block h-4 w-3.5",
            state === "current" &&
              "[filter:drop-shadow(0_0_5px_hsl(12_80%_60%/0.8))] animate-twinkle motion-reduce:animate-none",
            state === "upcoming" && "opacity-25 saturate-0",
          )}
          aria-hidden
        >
          <GameGlyph name="piece" className="h-full w-full" />
        </m.span>
      ))}
    </div>
  );
};
