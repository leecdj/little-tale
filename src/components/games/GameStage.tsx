/**
 * [게임 프로토타입] 무대 전환 셸 — 스펙 §4의 8단계
 * 스펙: docs/superpowers/specs/2026-07-18-story-game-prototype.md
 *
 * 데모 단계에서는 챗 연결(①②⑦⑧)을 정적으로 모사한다 — 정성 판정에 필요한 건
 * "게임이 이야기 사이에 끼었을 때의 체감"이고, 실제 챗 배선은 판정 통과 후로 미룬다(§2).
 */
import { useCallback, useEffect, useState } from "react";
import { m, useReducedMotion } from "motion/react";
import confetti from "canvas-confetti";
import { sfxClear } from "./gameAudio";
import { ChatBubble } from "@/components/ChatBubble";
import { confettiColors } from "@/lib/confettiColors";
import { glyphConfettiShapes } from "@/lib/confettiShapes";
import { RunnerGame, type ForkOption } from "./RunnerGame";

export type GameStagePhase = "intro" | "play" | "clear" | "outro";

type GameStageProps = {
  /** 2층 — 진입 서사 이유 (§5) */
  intro: string;
  /** 3층 — 복귀 결과 접합 (§5). 선택 id별로 다른 문장을 준다 */
  outro: Record<string, string> | string;
  /** 갈림길 선택지 — 아이가 몸으로 달려가 고르고, 그 선택이 이야기에 반영된다 */
  fork?: { upper: ForkOption; lower: ForkOption };
  /** 아이 캐릭터 스티커(선택지 카드 아트) — 주인공 스프라이트 */
  characterSrc?: string;
  onFinish?: () => void;
};

const CLEAR_HOLD_MS = 2000;

const burst = () => {
  try {
    confetti({
      particleCount: 110,
      spread: 80,
      startVelocity: 42,
      origin: { y: 0.6 },
      colors: confettiColors(),
      shapes: glyphConfettiShapes(),
      scalar: 1.4,
      disableForReducedMotion: true,
    });
  } catch {
    /* 파티클은 가산점 — 실패해도 흐름은 간다 */
  }
};

export const GameStage = ({ intro, outro, fork, characterSrc, onFinish }: GameStageProps) => {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<GameStagePhase>("intro");
  const [runKey, setRunKey] = useState(0);
  const [chosenId, setChosenId] = useState<string | null>(null);

  const handleClear = useCallback((chosen: string | null) => {
    setChosenId(chosen);
    setPhase("clear");
  }, []);
  const handleSkip = useCallback(() => setPhase("outro"), []);

  useEffect(() => {
    if (phase !== "clear") return;
    burst();
    sfxClear();
    const t = window.setTimeout(() => setPhase("outro"), CLEAR_HOLD_MS);
    return () => window.clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    if (phase === "outro") onFinish?.();
  }, [phase, onFinish]);

  const replay = () => {
    setRunKey((k) => k + 1);
    setChosenId(null);
    setPhase("intro");
  };

  // 아이가 고른 길에 맞는 결과 문장 — 선택이 이야기로 이어진다
  const outroText =
    typeof outro === "string" ? outro : (chosenId && outro[chosenId]) || Object.values(outro)[0] || "";

  return (
    <div className="flex h-full w-full flex-col bg-[hsl(var(--background))]">
      {/* ① 예고 — 마스코트가 왜 지금 이걸 하는지 말한다 (서사 2층) */}
      {phase === "intro" && (
        <m.div
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="flex flex-1 flex-col items-center justify-center gap-8 px-5"
        >
          <ChatBubble message={intro} isAI aiName="이야기 친구" />
          <button
            type="button"
            onClick={() => setPhase("play")}
            className="min-h-[56px] rounded-full bg-[hsl(var(--primary))] px-10 py-4 text-xl font-bold text-[hsl(var(--primary-foreground))] shadow-lg"
          >
            폴짝 뛰어넘기!
          </button>
        </m.div>
      )}

      {/* ③④⑤ 스테이지 인 → 튜토리얼 → 플레이 */}
      {(phase === "play" || phase === "clear") && (
        <m.div
          key={runKey}
          initial={reduced ? false : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="relative flex-1"
        >
          <RunnerGame onClear={handleClear} onSkip={handleSkip} characterSrc={characterSrc} fork={fork} />

          {/* ⑥ 클리어 — 슬로모션 오버레이 */}
          {phase === "clear" && (
            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="absolute inset-0 z-40 flex items-center justify-center bg-[hsl(var(--paper) / 0.75)]"
            >
              <m.p
                initial={reduced ? false : { scale: 0.6 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 220, damping: 14 }}
                className="text-4xl font-extrabold text-[hsl(var(--ink))]"
              >
                해냈다!
              </m.p>
            </m.div>
          )}
        </m.div>
      )}

      {/* ⑦⑧ 보상 + 복귀 — 결과가 이야기로 이어진다 (서사 3층) */}
      {phase === "outro" && (
        <m.div
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="flex flex-1 flex-col items-center justify-center gap-8 px-5"
        >
          <ChatBubble message={outroText} isAI aiName="이야기 친구" />
          <button
            type="button"
            onClick={replay}
            className="min-h-[56px] rounded-full bg-[hsl(var(--secondary))] px-10 py-4 text-xl font-bold text-[hsl(var(--secondary-foreground))] shadow-lg"
          >
            다시 하기
          </button>
        </m.div>
      )}
    </div>
  );
};
