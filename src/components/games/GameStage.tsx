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
 * ## Phase 2·다이브 — 카드가 세계로 변한다 (portalCard)
 * 아이가 탭한 카드 그림이 챗 자리에서 **화면을 꽉 채우도록** 커지고(캡 없음), 다 찬 뒤
 * scale로 살짝 더 밀고 들어가며 블러(그림 속으로 빨려듦), **핸드오프 플래시** 아래에서
 * 게임 세계로 넘어간다 — "장면 크로스페이드"가 아니라 "한 그림의 변신".
 * 이음매를 가리는 3중 장치(재그리기 0장): ①팔레트 정합(카드=게임=같은 슬롯 세계) ②다이브
 * (통과하므로 옆비교 불가) ③플래시(영화 플래시 컷 — 앞뒤 두 그림을 눈이 비교 못 함).
 * 배경막은 성장하는 카드 **뒤**에서 게임을 가릴 뿐 화면을 지배하지 않는다(옛 불투명 덮개 제거).
 * 가장자리→중앙으로 빨려드는 반짝 파티클이 "빨려듦"의 시각 증거. 시작 좌표는 챗 카드 DOM에서
 * 캡처(StoryStudio), 폴백 카드·reduced-motion은 배경막 페이드만으로 강하. 라이저 정점=플래시 정렬.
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
import type { ObstacleArt, LureArt, SparkleArt, RhythmArt, EchoArt, CatchArt, LeafArt, SlideArt, GameVariantParams } from "./gameAssets";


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

/** 문턱 의식 길이 — sfxPortalOpen 라이저(~1.1s)와 동기. lazy 청크 로드도 흡수한다 */
const PORTAL_MS = 1300;
/** reduced-motion 사용자의 문턱 — 연출 없이 입력만 잠시 막는다 */
const PORTAL_REDUCED_MS = 450;

/**
 * 빨려드는 반짝 파티클의 **시작 위치**(뷰포트 % — 가장자리 12점, 결정적).
 * 중앙(50,52)으로 수렴하며 플래시로 빨려든다. Math.random 없이 원 둘레에 고르게 배치.
 */
const PORTAL_SPARKS: Array<{ x: number; y: number }> = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2;
  return { x: Math.round(50 + Math.cos(a) * 46), y: Math.round(52 + Math.sin(a) * 46) };
});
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
 * 다이브 기하 — 카드는 화면을 덮는 **고정 정사각(cover)** 요소로 두고, 커지는 건 **transform만**
 * (scale+translate) 쓴다. width/height(레이아웃) 애니는 scale과 desync돼 카드가 비대칭으로
 * 커지는 문제가 있었다(2026-07-24 계측) — transform 전용이면 GPU·동기·항상 정사각·중앙.
 *
 * base = cover×cover 정사각을 화면 중앙에 둔 것(scale 1 = 화면 꽉 참).
 * from(챗 카드) → scale s0(작게) + translate(dx,dy)로 챗 자리에 올려놓고, scale 1(화면 참)로
 * 커지며 중앙(translate 0)으로 모인다.
 */
function portalDiveGeom(from: { x: number; y: number; w: number; h: number }) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cover = Math.max(vw, vh);
  const left = (vw - cover) / 2; // base 요소 좌상단(중앙 정렬용)
  const top = (vh - cover) / 2;
  // 챗 카드 중심 → base 중심(=화면 중심)으로의 translate + 초기 축소율
  const fromCx = from.x + from.w / 2;
  const fromCy = from.y + from.h / 2;
  return {
    cover,
    left,
    top,
    s0: from.w / cover,
    dx: fromCx - vw / 2,
    dy: fromCy - vh / 2,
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

        {/* ── 문턱 배경막 — 성장하는 카드 **뒤**에서 게임을 가린다(카드가 다 커질 때까지 게임 노출 0).
             불투명 덮개로 화면을 지배하지 않는다 — 카드가 이 막을 삼키며 커지고, 플래시 아래서 걷힌다.
             reduced-motion은 이 막이 상수 opacity로 게임을 가리다 phase 전환 시 즉시 걷힌다
             (짧은 정지→하드컷, 카드·플래시·스파크 없음 — 기존 Phase 1과 동일 강하). ── */}
        {phase === "portal" && (
          <m.div
            data-fx="portal"
            initial={{ opacity: 1 }}
            animate={reduced ? { opacity: 1 } : { opacity: [1, 1, 0] }}
            transition={reduced ? undefined : { duration: PORTAL_MS / 1000, times: [0, 0.58, 0.82], ease: "easeOut" }}
            className="absolute inset-0 z-40"
            style={{
              background:
                "radial-gradient(circle at 50% 55%, hsl(var(--paper)) 0%, hsl(var(--peach) / 0.94) 52%, hsl(var(--primary) / 0.9) 100%)",
            }}
            aria-hidden
          />
        )}

        {/* ── [Phase 2·다이브] 아이가 고른 카드가 세계로 변한다 — 챗 자리에서 **화면을 꽉 채우도록**
             커지고(캡 없음), 다 찬 뒤 살짝 더 밀고 들어가며 블러(그림 속으로 빨려듦), 플래시 아래서
             게임으로 핸드오프. reduced-motion은 배경막만. ── */}
        {phase === "portal" && portalCard && !reduced && (() => {
          const cover = Math.max(window.innerWidth, window.innerHeight);
          const from = portalCard.from ?? {
            x: window.innerWidth / 2 - cover * 0.08, y: window.innerHeight / 2 - cover * 0.08,
            w: cover * 0.16, h: cover * 0.16,
          };
          const g = portalDiveGeom(from);
          return (
            <m.img
              data-fx="portal-card"
              src={portalCard.src}
              alt=""
              aria-hidden
              draggable={false}
              // ⚠️ max-w-none — Tailwind preflight의 `img{max-width:100%}`가 width를 부모폭으로
              //   캡핑해 카드가 비대칭·왜곡됐다(2026-07-24 계측). cover 정사각을 지키려면 필수.
              className="absolute z-50 max-w-none object-cover"
              // 화면 덮는 정사각 요소 — 커지는 건 transform만(scale+x/y). scale 1 = 화면 꽉 참.
              //   opacity는 화면을 다 채운 뒤(0.64~) 플래시 아래서만 사라진다 — 그 전엔 카드가 곧 세계다.
              style={{ left: g.left, top: g.top, width: g.cover, height: g.cover, transformOrigin: "center center" }}
              initial={{ scale: g.s0, x: g.dx, y: g.dy, opacity: 1, filter: "blur(0px)" }}
              animate={{
                scale: [g.s0, 1, 1.1, 1.16],
                x: [g.dx, 0, 0, 0],
                y: [g.dy, 0, 0, 0],
                filter: ["blur(0px)", "blur(0px)", "blur(3px)", "blur(10px)"],
                opacity: [1, 1, 1, 0],
              }}
              transition={{ duration: PORTAL_MS / 1000, times: [0, 0.46, 0.64, 0.74], ease: [0.4, 0, 0.2, 1] }}
              // 이미지는 챗 카드에서 이미 로드된 동일 URL(캐시 히트). 로드 실패 시 조용히 숨김 — 배경막·플래시가 의식을 지킨다.
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
            />
          );
        })()}

        {/* ── [다이브] 빨려드는 반짝 파티클 — 화면 가장자리에서 중앙으로 수렴하며 플래시로 빨려든다.
             카드가 화면을 채우는 구간(0.42~0.7)에 발화 = "그림 속으로 빨려든다"의 시각 증거.
             ⚠️ 이동은 **transform x/y(px)**로만 — left/top(레이아웃) 애니는 매 프레임 reflow라 합성 못 함.
                시작 위치는 고정 left/top(%), 중앙까지의 px 오프셋을 x/y로 애니(GPU 합성). ── */}
        {phase === "portal" && !reduced && PORTAL_SPARKS.map((s, i) => {
          const dx = (50 - s.x) / 100 * window.innerWidth;
          const dy = (52 - s.y) / 100 * window.innerHeight;
          return (
            <m.span
              key={i}
              data-fx="portal-spark"
              aria-hidden
              className="pointer-events-none absolute z-[55] rounded-full bg-white"
              style={{ left: `${s.x}%`, top: `${s.y}%`, width: 10, height: 10, boxShadow: "0 0 12px 4px hsl(var(--paper))" }}
              initial={{ opacity: 0, scale: 1, x: 0, y: 0 }}
              animate={{
                opacity: [0, 0.9, 0.9, 0],
                scale: [1, 1, 0.4, 0.1],
                x: [0, 0, dx, dx],
                y: [0, 0, dy, dy],
              }}
              transition={{ duration: PORTAL_MS / 1000, times: [0, 0.44, 0.68, 0.74], ease: "easeIn", delay: (i % 4) * 0.03 }}
            />
          );
        })}

        {/* ── [다이브] 핸드오프 플래시 — 카드가 화면을 다 채운 순간(0.7) 하얗게 번쩍여 카드→게임
             이음매를 가린다(영화 플래시 컷). 라이저 정점(sfxPortalOpen 880ms≈0.68)과 정렬. ── */}
        {phase === "portal" && !reduced && (
          <m.div
            data-fx="portal-flash"
            aria-hidden
            className="pointer-events-none absolute inset-0 z-[58]"
            style={{ background: "radial-gradient(circle at 50% 52%, #fff 0%, hsl(var(--paper)) 70%, transparent 100%)" }}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0, 0.94, 0] }}
            transition={{ duration: PORTAL_MS / 1000, times: [0, 0.56, 0.7, 0.95], ease: "easeInOut" }}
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
