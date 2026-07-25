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
 * 세계가 "교체"가 아니라 "변신"으로 들리고, lazy 청크 로드도 이 2초가 흡수한다.
 * 복귀는 역방향 소리(sfxPortalClose)가 닫는 괄호를 친다. 연출은 게임/테마와 무관하게
 * 항상 동일하다 — 반복이 "이 소리 나오면 놀이다"라는 기대를 만든다.
 *
 * ## 빛의 파문 — 카드에서 세계가 피어난다 (2026-07-25 재설계)
 * 아이가 탭한 카드 자리를 원점으로 **세 층의 원형 클립이 함께 커진다**:
 * 세계(라이브 게임) < 밝은 빛 띠 < 옅은 번짐. 세 반지름의 차가 곧 띠의 두께라
 * 확산 내내 두께가 유지되고, 밝은 띠는 세계와 번짐 사이의 **고리로만** 보인다.
 * 화면이 하얘지는 순간이 한 번도 없다 — 두 화풍(카드=플랫 스티커 / 게임 배경=페인팅)이
 * 맞닿는 경계는 언제나 띠 아래에 있고, 띠가 그 자리를 태우며 지나간다.
 * 카드는 **확대하지 않는다**(현행 다이브는 768px 카드를 데스크탑에서 2227px로 늘려
 * 2.9배 업스케일이었다). 뜸(1박) 동안 카드 자리에서 빛을 머금고 숨을 들이켠 뒤 파문이 나간다.
 * 드러나는 것은 정지 이미지가 아니라 **이미 마운트되어 돌아가는 게임 캔버스**라
 * 풀배경이 없는 게임(dodge의 패럴랙스 밴드)에도 그대로 적용된다.
 * 로딩을 가릴 커튼이 없으므로 프리페치는 StoryStudio가 탭 전에 끝낸다.
 *
 * ## 피날레는 가리지 않는다
 * 보상의 본체는 "해냈다!" 문구가 아니라 **아이가 바꾼 세상**(밝아진 아침, 완성된 길)이다.
 * 클리어 스크림은 옅게 유지하고, 클리어 차임은 게임 내부가 이미 울리므로 셸은 울리지
 * 않는다(중복 차임 제거). 홀드 뒤 자동 복귀 — "계속" 버튼을 읽고 눌러야 하는 건
 * 프리리더에게 문턱이고, 갇힘(D7) 자체가 구조적으로 사라진다.
 */
import { Suspense, useCallback, useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { m, useReducedMotion } from "motion/react";
import confetti from "canvas-confetti";
import { sfxPortalOpen, sfxPortalClose, unlockGameAudio } from "./gameAudio";
import { confettiColors } from "@/lib/confettiColors";
import { glyphConfettiShapes } from "@/lib/confettiShapes";
import type { ObstacleArt, LureArt, SparkleArt, RhythmArt, EchoArt, CatchArt, LeafArt, SlideArt, GameVariantParams } from "./gameAssets";
import { PORTAL_MS, PORTAL_REDUCED_MS, PORTAL_POOL_MS, poolFraction, RIPPLE_RADII } from "./portalTiming";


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
  /** 미끄럼길 밝히기의 배경 스킨(선택, ST-F). slide만 소비 */
  slideArt?: SlideArt;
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
  /** 미끄럼길 밝히기의 스킨(선택, ST-F) — 게임 컴포넌트로 전달된다 */
  slideArt?: SlideArt;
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
  /**
   * [Phase 2] 탭한 카드의 그림과 시작 좌표(뷰포트 기준 — 셸이 fixed inset-0이라 그대로 씀).
   * 없으면(폴백 카드·데모) 빛 블룸만으로 강하. from이 없으면 중앙에서 작게 시작해 커진다.
   */
  portalCard?: { src: string; from?: { x: number; y: number; w: number; h: number } } | null;
};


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

/**
 * 파문의 원점(뷰포트 % — clip-path circle()의 `at`에 그대로 들어간다).
 * 탭한 카드 중심이 원점이다. 좌표가 없으면(폴백 카드·데모) 화면 중앙보다 살짝 아래 —
 * 카드가 원래 있던 자리에 가깝다.
 */
function portalOrigin(from?: { x: number; y: number; w: number; h: number }): { x: number; y: number } {
  if (!from || from.w <= 0 || typeof window === "undefined") return { x: 50, y: 68 };
  return {
    x: Math.round(((from.x + from.w / 2) / window.innerWidth) * 100),
    y: Math.round(((from.y + from.h / 2) / window.innerHeight) * 100),
  };
}

export const GameStage = ({ characterSrc, game: Game, obstacleArt, lureArt, sparkleArt, rhythmArt,
  echoArt, catchArt, leafArt, slideArt, variantParams, clearTone = "celebrate", onContinue, portalCard }: GameStageProps) => {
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
          <Game onClear={handleClear} onSkip={handleSkip} characterSrc={characterSrc} obstacleArt={obstacleArt} lureArt={lureArt} sparkleArt={sparkleArt} rhythmArt={rhythmArt} echoArt={echoArt} catchArt={catchArt} leafArt={leafArt} slideArt={slideArt} variantParams={variantParams} />
        </Suspense>

        {/* ── [빛의 파문] 세 층이 카드 자리에서 함께 커진다. 반지름 차 = 띠 두께.
             reduced-motion은 이 층들을 쓰지 않고 아래 하드컷 배경막만 쓴다. ── */}
        {phase === "portal" && !reduced && (() => {
          const o = portalOrigin(portalCard?.from);
          const at = `${o.x}% ${o.y}%`;
          const pool = poolFraction();
          const ease: [number, number, number, number] = [0.42, 0.04, 0.26, 1];
          const layer = (
            name: string,
            [r0, r1]: [number, number],
            z: string,
            style: CSSProperties,
          ) => (
            <m.div
              key={name}
              data-fx={name}
              aria-hidden
              className={`absolute inset-0 ${z}`}
              style={style}
              initial={{ clipPath: `circle(${r0}% at ${at})` }}
              animate={{ clipPath: [`circle(${r0}% at ${at})`, `circle(${r0}% at ${at})`, `circle(${r1}% at ${at})`] }}
              transition={{ duration: PORTAL_MS / 1000, times: [0, pool, 1], ease }}
            />
          );
          return (
            <>
              {layer("ripple-glow", RIPPLE_RADII.glow, "z-40", {
                background: `radial-gradient(circle at ${at}, hsl(var(--paper)) 0%, hsl(var(--peach) / 0.5) 100%)`,
                opacity: 0.42,
              })}
              {layer("ripple-light", RIPPLE_RADII.light, "z-[45]", {
                background: `radial-gradient(circle at ${at}, #fff 0%, hsl(var(--paper)) 60%, hsl(var(--peach) / 0.6) 100%)`,
              })}
              {/* 세계 층은 배경을 그리지 않는다 — 아래 마운트된 라이브 게임이 그대로 비친다 */}
              {layer("ripple-world", RIPPLE_RADII.world, "z-[46]", { background: "transparent" })}
            </>
          );
        })()}

        {/* ── [뜸] 탭한 카드 자리에서 빛이 고이고 숨을 들이켠다. **확대하지 않는다** —
             원래 크기를 살짝 넘겼다 다시 움츠러드는 예비동작만. ── */}
        {phase === "portal" && !reduced && portalCard?.from && (
          <m.img
            data-fx="portal-pool"
            src={portalCard.src}
            alt=""
            aria-hidden
            draggable={false}
            className="absolute z-[47] rounded-xl object-cover"
            style={{
              left: portalCard.from.x,
              top: portalCard.from.y,
              width: portalCard.from.w,
              height: portalCard.from.h,
              transformOrigin: "center center",
            }}
            initial={{ scale: 1, opacity: 1, boxShadow: "0 4px 14px hsl(var(--ink) / 0.28)" }}
            animate={{
              scale: [1, 1.05, 0.97, 0.97],
              opacity: [1, 1, 1, 0],
              boxShadow: [
                "0 4px 14px hsl(var(--ink) / 0.28)",
                "0 0 22px 8px hsl(var(--paper))",
                "0 0 34px 14px hsl(var(--paper))",
                "0 0 34px 14px hsl(var(--paper) / 0)",
              ],
            }}
            transition={{
              duration: PORTAL_MS / 1000,
              times: [0, poolFraction() * 0.7, poolFraction(), poolFraction() + 0.28],
              ease: "easeOut",
            }}
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
          />
        )}

        {/* ── reduced-motion — 연출 없이 게임을 가리다 phase 전환에 즉시 걷힌다 ── */}
        {phase === "portal" && reduced && (
          <div
            data-fx="portal-reduced"
            aria-hidden
            className="absolute inset-0 z-40"
            style={{ background: "hsl(var(--paper))" }}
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
