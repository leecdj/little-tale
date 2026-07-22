/**
 * [게임 프로토타입] 무대 전환 셸 — 스펙 §4의 8단계
 * 스펙: docs/superpowers/specs/2026-07-18-story-game-prototype.md
 *
 * 데모 단계에서는 챗 연결(①②⑦⑧)을 정적으로 모사한다 — 정성 판정에 필요한 건
 * "게임이 이야기 사이에 끼었을 때의 체감"이고, 실제 챗 배선은 판정 통과 후로 미룬다(§2).
 */
import { Suspense, useCallback, useEffect, useState } from "react";
import { m, useReducedMotion } from "motion/react";
import confetti from "canvas-confetti";
import { sfxClear } from "./gameAudio";
import { ChatBubble } from "@/components/ChatBubble";
import { confettiColors } from "@/lib/confettiColors";
import { glyphConfettiShapes } from "@/lib/confettiShapes";
import type { ObstacleArt, LureArt, SparkleArt, RhythmArt, EchoArt, CatchArt, LeafArt, GameVariantParams } from "./gameAssets";


export type GameStagePhase = "intro" | "play" | "clear" | "outro";

/**
 * 게임 컴포넌트가 지켜야 할 계약. 어떤 게임이든 이것만 지키면 무대에 올라간다.
 * ⚠️ 최소로 유지한다 — 2종째를 만들 때 실제로 필요한 것만 넓힌다(프레임 감사 권고).
 */
export type GameComponentProps = {
  onClear: () => void;
  onSkip: () => void;
  characterSrc?: string;
  /** 조합별 장애물 아트 오버라이드(선택). dodge만 소비 — 없으면 게임 기본 스프라이트 */
  obstacleArt?: ObstacleArt;
  /** 유인 게임의 대상·먹이 아트(선택). lure만 소비 */
  lureArt?: LureArt;
  /** 반짝이 팡의 스킨(선택, ST-B). sparkle만 소비 */
  sparkleArt?: SparkleArt;
  /** 리듬/스텝의 발판·배경 스킨(선택, ST-C). rhythm만 소비 */
  rhythmArt?: RhythmArt;
  /** 메아리 길찾기의 배경·발광석·바위 스킨(선택, ST-D). echo만 소비 */
  echoArt?: EchoArt;
  /** 소풍 잡기의 배경·물건 스킨(선택, ST-D). catch만 소비 */
  catchArt?: CatchArt;
  /** 낙엽 모으기의 배경·낙엽 스킨(선택, ST-E). leaf만 소비 */
  leafArt?: LeafArt;
  /** 카드 변형의 연출 파라미터(§11.2, 선택). 렌더 층 전용 — 소비하는 게임만 읽는다 */
  variantParams?: GameVariantParams;
};

type GameStageProps = {
  /** 2층 — 진입 서사 이유 (§5) */
  intro: string;
  /** 3층 — 복귀 결과 접합 (§5) */
  outro: string;
  /** 아이 캐릭터 스티커(선택지 카드 아트) — 주인공 스프라이트 */
  characterSrc?: string;
  /**
   * 올릴 게임. 초안은 PopGame을 하드코딩해 게임을 바꾸려면 셸을 수정해야 했다
   * (프레임 감사 2026-07-19) → 주입으로 일반화.
   */
  game: React.ComponentType<GameComponentProps>;
  /**
   * 진입 화면의 시작 버튼 문구.
   * ⚠️ 초안은 **"터뜨리러 가자!"로 하드코딩**돼 있었다 — 셸에 특정 게임의 동사가 새어
   *    있었다는 뜻이고, 2종째에서 "터뜨리러"가 뜬금없이 나온다(프레임 과적합).
   *    기본값은 게임 무관하게 두고, 특정 게임·조합에서만 덮어쓴다.
   */
  playLabel?: string;
  /** 조합별 장애물 아트 오버라이드(선택) — 게임 컴포넌트로 전달된다 */
  obstacleArt?: ObstacleArt;
  /** 유인 게임의 대상·먹이 아트(선택) — 게임 컴포넌트로 전달된다 */
  lureArt?: LureArt;
  /** 반짝이 팡의 스킨(선택, ST-B) — 게임 컴포넌트로 전달된다 */
  sparkleArt?: SparkleArt;
  /** 리듬/스텝의 발판·배경 스킨(선택, ST-C) — 게임 컴포넌트로 전달된다 */
  rhythmArt?: RhythmArt;
  /** 메아리 길찾기의 스킨(선택, ST-D) — 게임 컴포넌트로 전달된다 */
  echoArt?: EchoArt;
  /** 소풍 잡기의 스킨(선택, ST-D) — 게임 컴포넌트로 전달된다 */
  catchArt?: CatchArt;
  /** 낙엽 모으기의 스킨(선택, ST-E) — 게임 컴포넌트로 전달된다 */
  leafArt?: LeafArt;
  /** 카드 변형의 연출 파라미터(§11.2, 선택) — 게임 컴포넌트로 전달된다 */
  variantParams?: GameVariantParams;
  /**
   * 클리어 톤(로스터 §9.6 결정 ②). 기본 `celebrate`(confetti 폭발).
   * `gentle`이면 confetti를 생략하고 잔잔하게 — 유대·달래기 게임(lure·G4)의 톤을 지킨다.
   * 값은 `registry.ts`의 `GAME_CLEAR_TONE`이 게임별로 정한다.
   */
  clearTone?: "celebrate" | "gentle";
  /**
   * 아이가 결과(outro)를 읽고 **"계속"을 탭한** 시점에 호출된다.
   * ⚠️ outro **진입** 시점이 아니다 — outro는 종료 신호가 아니라 3층 복귀 서사를 말하는
   *    실제 화면이고, 진입 즉시 닫으면 아이가 그걸 못 본다(타이밍 계약 D7).
   */
  onContinue?: () => void;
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

export const GameStage = ({ intro, outro, characterSrc, game: Game,
  playLabel, obstacleArt, lureArt, sparkleArt, rhythmArt, echoArt, catchArt, leafArt, variantParams, clearTone = "celebrate", onContinue }: GameStageProps) => {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<GameStagePhase>("intro");
  const [runKey, setRunKey] = useState(0);
  const gentle = clearTone === "gentle";
  const handleClear = useCallback(() => setPhase("clear"), []);
  const handleSkip = useCallback(() => setPhase("outro"), []);

  useEffect(() => {
    if (phase !== "clear") return;
    // 잔잔한 게임(유대·달래기)은 confetti를 생략 — 톤을 지킨다(§9.6 ②). sfxClear는 부드러운 차임이라 유지.
    if (!gentle) burst();
    sfxClear();
    const t = window.setTimeout(() => setPhase("outro"), CLEAR_HOLD_MS);
    return () => window.clearTimeout(t);
  }, [phase, gentle]);

  const replay = () => {
    setRunKey((k) => k + 1);
    setPhase("intro");
  };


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
            {playLabel ?? "좋아, 해보자!"}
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
          {/* 게임은 lazy 청크다(registry.ts) — 로드 중 빈 화면이 아니라 대기 문구를 준다.
              로드 실패는 GameErrorBoundary가 받아 이야기를 계속시킨다. */}
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center">
                <p className="text-lg font-bold text-[hsl(var(--ink-soft))]">준비 중…</p>
              </div>
            }
          >
            <Game onClear={handleClear} onSkip={handleSkip} characterSrc={characterSrc} obstacleArt={obstacleArt} lureArt={lureArt} sparkleArt={sparkleArt} rhythmArt={rhythmArt} echoArt={echoArt} catchArt={catchArt} leafArt={leafArt} variantParams={variantParams} />
          </Suspense>

          {/* ⑥ 클리어 — 오버레이. gentle이면 게임의 잔잔한 피날레가 비치도록 옅게·부드럽게 */}
          {phase === "clear" && (
            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className={`absolute inset-0 z-40 flex items-center justify-center ${
                gentle ? "bg-[hsl(var(--paper) / 0.35)]" : "bg-[hsl(var(--paper) / 0.75)]"
              }`}
            >
              <m.p
                initial={reduced ? false : gentle ? { opacity: 0, scale: 0.94 } : { scale: 0.6 }}
                animate={gentle ? { opacity: 1, scale: 1 } : { scale: 1 }}
                transition={gentle ? { duration: 0.5, ease: "easeOut" } : { type: "spring", stiffness: 220, damping: 14 }}
                className="text-4xl font-extrabold text-[hsl(var(--ink))]"
              >
                {/* gentle: 게임 내부 문구를 없앴으므로(R4 중복 해소) 여기가 유일한 성공 문구 —
                    "모였다"+"해냈다"를 한 번에 */}
                {gentle ? "다 모여서 친구가 됐어! 해냈어! 💛" : "해냈다!"}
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
          <ChatBubble message={outro} isAI aiName="이야기 친구" />
          <div className="flex flex-col items-center gap-3">
            {/* 계속 — 아이가 이야기로 돌아가는 유일한 경로. 없으면 갇힌다(D7) */}
            {onContinue && (
              <button
                type="button"
                onClick={onContinue}
                className="min-h-[56px] rounded-full bg-[hsl(var(--primary))] px-10 py-4 text-xl font-bold text-[hsl(var(--primary-foreground))] shadow-lg"
              >
                이야기 계속하기
              </button>
            )}
            <button
              type="button"
              onClick={replay}
              className="min-h-[52px] rounded-full bg-[hsl(var(--secondary))] px-8 py-3 text-lg font-bold text-[hsl(var(--secondary-foreground))] shadow"
            >
              다시 하기
            </button>
          </div>
        </m.div>
      )}
    </div>
  );
};
