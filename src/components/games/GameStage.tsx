/**
 * [게임 여정] 무대 전환 셸 — 포털 → 플레이 → 피날레 → 자동 복귀 (ADR-0016)
 *
 * ## 왜 intro/outro 화면이 없는가 (2026-07-23 구조 개편)
 * 초기 셸은 데모 시절 "챗 연결을 정적으로 모사"하려고 intro/outro 말풍선 화면을 가졌다.
 * 실제 챗(companion)이 배선된 지금, 그 대역이 남아 **같은 사건을 두 화자가 두 번** 말했다:
 * 위기는 챗 위기 버블이 이미 말했고(음성 포함), 해결은 복귀 직후 챗 result가 말한다.
 * 그래서 셸은 서사를 말하지 않는다 — **말은 챗이, 행동은 게임이** (ADR-0016).
 * 카드 문구가 "~하자!" 청유형이라 카드 탭 = 놀이 승낙이며, 별도 시작 버튼도 없다.
 *
 * ## 문턱 의식 (portal) — 매번 같은 문법
 * 카드 탭 → 빛이 차오르며 라이저(sfxPortalOpen) → 빛이 걷히면 게임 세계.
 * 게임은 포털 **아래에 먼저 마운트**된다 — 게임 음악이 화면보다 먼저 도착해
 * 세계가 "교체"가 아니라 "변신"으로 들리고, lazy 청크 로드도 이 1.3초가 흡수한다.
 * 복귀는 역방향 소리(sfxPortalClose)가 닫는 괄호를 친다. 연출은 게임/테마와 무관하게
 * 항상 동일하다 — 반복이 "이 소리 나오면 놀이다"라는 기대를 만든다.
 *
 * ## 피날레는 가리지 않는다
 * 보상의 본체는 "해냈다!" 문구가 아니라 **아이가 바꾼 세상**(밝아진 아침, 완성된 길)이다.
 * 클리어 스크림은 옅게 유지하고, 클리어 차임은 게임 내부가 이미 울리므로 셸은 울리지
 * 않는다(중복 차임 제거). 홀드 뒤 자동 복귀 — "계속" 버튼을 읽고 눌러야 하는 건
 * 프리리더에게 문턱이고, 갇힘(D7) 자체가 구조적으로 사라진다.
 */
import { Suspense, useCallback, useEffect, useState } from "react";
import { m, useReducedMotion } from "motion/react";
import confetti from "canvas-confetti";
import { sfxPortalOpen, sfxPortalClose, unlockGameAudio } from "./gameAudio";
import { confettiColors } from "@/lib/confettiColors";
import { glyphConfettiShapes } from "@/lib/confettiShapes";
import type { ObstacleArt, LureArt, SparkleArt, RhythmArt, EchoArt, CatchArt, LeafArt, GameVariantParams } from "./gameAssets";


export type GameStagePhase = "portal" | "play" | "clear";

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
  /** 아이 캐릭터 스티커(선택지 카드 아트) — 주인공 스프라이트 */
  characterSrc?: string;
  /** 올릴 게임 — registry가 슬롯의 GameId로 고른다 */
  game: React.ComponentType<GameComponentProps>;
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
   * 피날레 홀드가 끝나 이야기로 돌아가는 시점에 호출된다(자동 — 버튼 없음).
   * 스킵 시에도 호출된다. StoryStudio의 finishGame은 1회성 가드(D8)로 재발화에 안전하다.
   */
  onContinue?: () => void;
};

/** 문턱 의식 길이 — sfxPortalOpen 라이저(~1.1s)와 동기. lazy 청크 로드도 흡수한다 */
const PORTAL_MS = 1300;
/** reduced-motion 사용자의 문턱 — 연출 없이 입력만 잠시 막는다 */
const PORTAL_REDUCED_MS = 450;
/**
 * 피날레 홀드 — 세상 변화 연출을 **끝까지 본 뒤** 자동 복귀(셀프플레이 축 1).
 * 게임 내부 피날레(각 게임 ~2s)와 이 홀드는 겹쳐 흐른다 — 게임이 onClear를
 * 피날레 종료 시점에 부르므로, 여기서는 환호를 얹고 여운만 준다.
 */
const CLEAR_HOLD_MS = 2400;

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

export const GameStage = ({ characterSrc, game: Game, obstacleArt, lureArt, sparkleArt, rhythmArt,
  echoArt, catchArt, leafArt, variantParams, clearTone = "celebrate", onContinue }: GameStageProps) => {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<GameStagePhase>("portal");
  const gentle = clearTone === "gentle";
  const handleClear = useCallback(() => setPhase("clear"), []);
  // 스킵 = 조용히 이야기로 — 닫는 괄호 소리만 치고 즉시 복귀(게임은 장식, 답변은 그대로 확정)
  const handleSkip = useCallback(() => {
    sfxPortalClose();
    onContinue?.();
  }, [onContinue]);

  // ── 문턱: 여는 괄호 소리 + 빛 → 걷히면 플레이 ──
  useEffect(() => {
    unlockGameAudio();
    sfxPortalOpen();
    const t = window.setTimeout(() => setPhase("play"), reduced ? PORTAL_REDUCED_MS : PORTAL_MS);
    return () => window.clearTimeout(t);
    // 마운트 1회 의식 — reduced는 마운트 시점 값이면 충분
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── 피날레: 환호(톤별) → 홀드 → 닫는 괄호 소리 + 자동 복귀 ──
  // ⚠️ 클리어 차임은 게임 내부가 이미 울린다(7게임 전부) — 셸이 또 울리면 중복.
  useEffect(() => {
    if (phase !== "clear") return;
    if (!gentle) burst();
    const t = window.setTimeout(() => {
      sfxPortalClose();
      onContinue?.();
    }, CLEAR_HOLD_MS);
    return () => window.clearTimeout(t);
  }, [phase, gentle, onContinue]);

  return (
    <div className="flex h-full w-full flex-col bg-[hsl(var(--background))]">
      <div className="relative flex-1">
        {/* 게임은 포털 아래에 먼저 마운트 — 음악이 화면보다 먼저 도착한다(소리 선행).
            로드 중 빈 화면이 아니라 대기 문구를 주고, 실패는 GameErrorBoundary가 받는다. */}
        <Suspense
          fallback={
            <div className="flex h-full items-center justify-center">
              <p className="text-lg font-bold text-[hsl(var(--ink-soft))]">준비 중…</p>
            </div>
          }
        >
          <Game onClear={handleClear} onSkip={handleSkip} characterSrc={characterSrc} obstacleArt={obstacleArt} lureArt={lureArt} sparkleArt={sparkleArt} rhythmArt={rhythmArt} echoArt={echoArt} catchArt={catchArt} leafArt={leafArt} variantParams={variantParams} />
        </Suspense>

        {/* ── 문턱의 빛 — 차 있다가 걷히며 게임 세계가 드러난다. 입력도 이 막이 잠근다 ── */}
        {phase === "portal" && (
          <m.div
            data-fx="portal"
            initial={{ opacity: 1 }}
            animate={reduced ? { opacity: 1 } : { opacity: [1, 1, 0] }}
            transition={reduced ? undefined : { duration: PORTAL_MS / 1000, times: [0, 0.6, 1], ease: "easeInOut" }}
            className="absolute inset-0 z-40"
            style={{
              background:
                "radial-gradient(circle at 50% 58%, hsl(var(--paper)) 0%, hsl(var(--peach) / 0.92) 46%, hsl(var(--primary) / 0.85) 100%)",
            }}
            aria-hidden
          />
        )}

        {/* ── 피날레 환호 — 세상 변화가 계속 비치도록 스크림은 옅게 ── */}
        {phase === "clear" && (
          <m.div
            data-fx="stage-clear"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 z-40 flex items-center justify-center"
            // ⚠️ Tailwind 임의값은 공백을 못 넣는다 — `bg-[hsl(var(--paper) / 0.28)]`는 클래스가
            //    아예 생성되지 않아 구 셸의 0.75 스크림도 사실 죽어 있었다(2026-07-24 계측 발견).
            //    인라인 스타일이 확실하다. 옅게 유지 — 세상 변화 피날레가 비쳐야 한다(ADR-0016).
            style={{ backgroundColor: gentle ? "hsl(var(--paper) / 0.30)" : "hsl(var(--paper) / 0.28)" }}
          >
            <m.p
              initial={reduced ? false : gentle ? { opacity: 0, scale: 0.94 } : { scale: 0.6 }}
              animate={gentle ? { opacity: 1, scale: 1 } : { scale: 1 }}
              transition={gentle ? { duration: 0.5, ease: "easeOut" } : { type: "spring", stiffness: 220, damping: 14 }}
              className="text-4xl font-extrabold text-[hsl(var(--ink))]"
              style={{ textShadow: "0 2px 14px hsl(var(--paper)), 0 0 34px hsl(var(--paper))" }}
            >
              {/* gentle: 게임 내부 문구를 없앴으므로(R4 중복 해소) 여기가 유일한 성공 문구 —
                  "모였다"+"해냈다"를 한 번에 */}
              {gentle ? "다 모여서 친구가 됐어! 해냈어! 💛" : "해냈다!"}
            </m.p>
          </m.div>
        )}
      </div>
    </div>
  );
};
