/**
 * [게임 G6-rhythm] 리듬/스텝 — 렌더 + 입력. 로직은 `rhythmEngine.ts`(순수, **이번 변경에서 불변**).
 * 스킬: .claude/skills/game-design · 배정표 A.1 #5·9·10·19·21이 스킨으로 소비.
 *
 * ## 왜 다시 그렸나 — "점프게임으로 오독" (사용자 실플레이 판정 2026-07-23)
 * v2 렌더는 **주인공 좌측 고정 + 발판이 우측에서 날아옴 + 성공=위로 폴짝**이었다. 이건 dodge와
 * 같은 시각 문법이라 뇌가 "날아오는 걸 점프해서 피해"로 읽는다 — 실제 동사는 "발판에 발 맞춰
 * 딛기"인데. 게다가 성공하면 발판에서 **위로 떠나서** "겹쳐 딛었다"가 안 보였고, 밟은 발판이
 * 사라져 "내가 길을 놓았다" 증거가 0이었다. 오독은 취향이 아니라 **구조**였다.
 *
 * ## 새 시각 문법 — 빛 따라 징검다리 (감정 5줄)
 * ① 박자 타는 신남 + "길이 켜진다" 마법 ② 빛이 다음 돌에 앉는 순간 톡(조준 없음)
 * ③ 돌에 불 켜짐(그대로 유지) + 음계 상승 ④ 어두운 길 → 빛나는 징검다리 완성
 * ⑤ 캄캄한 길에 내가 돌다리를 놓았다
 *
 * **이전 게임과 무엇이 다른가**: 날아오는 것 0(정지된 길 — dodge 문법 제거) · 위로 점프가 아니라
 * **앞으로 콩콩**(hopscotch) · 밟은 돌이 켜진 채 남아 진행 UI가 곧 세상 · **카메라 정지**(어지러움 0).
 *
 * ## 진행 UI = 길 그 자체
 * 상단 추상 칸(●●○○)을 없앴다. 켜진 돌 수 = 진행, 꺼지는 돌 = 스테이크(미스 -1). 세상 안에서
 * 읽히는 게 아이에게 더 빠르고, 같은 정보를 두 곳에 그리지 않는다.
 *
 * ## AI 자동 시연 제거
 * v2는 첫 발판을 **AI가 대신 성공**시켰다(아이 탭 무시). 스킬 2026-07-23 판정 "AI 자동 시연 금지"
 * 위반이고, 아이의 첫인상이 "캐릭터가 혼자 폴짝"이라 점프 오독을 미리 심었다. 이제 무언 온보딩은
 * **리드 비트 동안 빛이 다음 돌로 튀는 걸 눈으로 보는 것** + 첫 목표 돌만 은은히 맥동(스킬 최대치).
 *
 * ## 첫 5초 멘탈모델 (2026-07-24 — "점프 게임" 오독의 잔여 2처방)
 * ① **판정 비트 가청화** — 빛이 돌에 앉는 순간 "톡"(sfxBeatTick). 배경 음악(120BPM)과 판정
 *   주기(800→560ms)는 서로 다른 박자라, 소리 없인 아이가 눈으로만 타이밍을 잡아야 했다.
 *   발화 시각은 판정과 같은 식(nextBeatAt) — 들리는 것 = 눌러야 하는 순간.
 * ② **시작 돌 관대 판정** — 엔진(tapAt)이 steps 0의 창 밖 탭을 성공으로 받는다(그리드 재앵커).
 *   리드 2.4s 동안의 신난 연타가 미스음 연발이 되는 걸 막는다. 둘째 돌부터는 판정 불변.
 * + **연타 삼킴** — 애니메이션 중의 **창 밖 스트레이 탭만** 판정에 안 태운다(isTapSwallowed —
 *   성공할 탭은 절대 삼키지 않는다. 후반 주기−2×창=302ms < 콩 340ms라 예외 없인 정상 탭 증발).
 *
 * ## 프로브 계약 (scripts/game_feel_capture.mjs가 소비)
 * `data-game-probe="rhythm"`(steps·combo·phase·window·beats) · `data-hero`(hop|stumble|stand) 유지.
 */
import { GameGlyph } from "@/components/GameGlyph";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import {
  createRhythmState,
  tick,
  tapAt,
  beatPhase,
  inHitWindow,
  isTapSwallowed,
  isCleared,
  progress01,
  nextBeatAt,
  RHYTHM_TARGET,
  COMBO_MAX,
  type RhythmState,
} from "./rhythmEngine";
import { ComboBadge } from "./ComboBadge";
import { targetRim } from "./spriteLegibility";
import { SkipButton } from "./SkipButton";
import { clamp01, idleBob } from "./juiceMath";
import { useGameSprites, GAME_FULLBG_SRC, type GameSpriteKey, type RhythmArt, type LoadedSprite } from "./gameAssets";
import { cutoutPortraitSprite } from "./spriteCutout";
import { unlockGameAudio, sfxStar, sfxHit, sfxClear, sfxBeatTick } from "./gameAudio";
import { startGameMusic, stopGameMusic, setMusicIntensity, setMusicTempo } from "./gameMusic";

type RhythmGameProps = {
  /** 아이의 화면이 되었는가(포털이 걷혔나). false면 시뮬레이션을 멈춘다 —
   *  근거·실측은 `GameStage`의 `GameComponentProps.active` 주석. 기본 true(데모·테스트 호환) */
  active?: boolean;
  onClear: () => void;
  onSkip: () => void;
  /** 화면 글자의 언어 — 셸이 서버 판정값(`chatLanguage`)을 내려 준다. 없으면 한국어. */
  language?: string;
  characterSrc?: string;
  /** 슬롯별 발판·배경 스킨(A.5 축 0 — 대사 명사와 일치). 없으면 버섯·마법 숲 */
  rhythmArt?: RhythmArt;
};

/** 징검다리 경로 — 가까운 왼쪽 아래에서 먼 오른쪽 위로. **정지**한 길이라 카메라 이동이 없다 */
const PATH_X0 = 13;
const PATH_X1 = 88;
const PATH_Y0 = 15;
const PATH_Y1 = 36;
/**
 * 원근 — 멀수록 작아진다(정적 레이아웃일 뿐, 스크롤 없음).
 * 0.68 → 0.82 (사용자 판정 2026-07-26 "모바일에서 에셋이 크기가 커지고").
 * 390px 폰에서 먼 발판이 32px까지 줄어 뭉개졌다 — 원근은 남기되 바닥을 올린다.
 */
const FAR_SCALE = 0.82;
/**
 * 가장 가까운 돌의 너비(%) · 주인공 높이(%).
 * 12 → 18: 390px 폰에서 47px → 70px. game-design 수치 기준(탭 타깃 ≥18mm≈68px)을 **그림**도 넘긴다
 * (판정은 위치 무관한 박자 탭이라 원래 문제없었지만, 밟을 곳이 작으면 아이가 못 읽는다).
 */
const STONE_W = 18;
const HERO_H = 19;
/** 앞으로 콩(성공) · 미끄덩(미스) 길이 */
const HOP_MS = 340;
const SLIP_MS = 300;

/**
 * 경로 위 위치 — **소수 index 허용**. 주인공 이동을 이 함수로 보간하면 이동이 곧 길을 따라간다
 * (별도 경로 계산이 없다 = 돌과 주인공이 어긋날 수 없다).
 */
function pathAt(fi: number): { x: number; y: number; scale: number } {
  const f = clamp01(fi / RHYTHM_TARGET);
  return {
    x: PATH_X0 + (PATH_X1 - PATH_X0) * f,
    y: PATH_Y0 + (PATH_Y1 - PATH_Y0) * f + Math.sin(fi * 1.05) * 1.8,
    scale: 1 - (1 - FAR_SCALE) * f,
  };
}

export const RhythmGame = memo(({ active = true, onClear, onSkip, characterSrc, rhythmArt, language }: RhythmGameProps) => {
  // 루프가 매 프레임 읽는 최신 active. **effect 의존성으로 넣지 않는다** —
  // 넣으면 포털이 걷힐 때 effect가 재생성돼 음악·rAF가 다시 시작된다.
  const activeRef = useRef(active);
  activeRef.current = active;
  const reduced = useReducedMotion();
  const stateRef = useRef<RhythmState>(createRhythmState());
  const rafRef = useRef<number | null>(null);
  // [GAM-P2-002] 피날레→onClear 지연 타이머 — 언마운트 시 거둔다(아래 cleanup).
  const clearTimerRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const clearedRef = useRef(false);
  const stepAtRef = useRef(-9999); // 성공 순간 — 앞으로 콩 + 음표
  const missAtRef = useRef(-9999); // 미스 순간 — 미끄덩
  const fromIdxRef = useRef(0); // 이동 시작 돌 index(성공=앞으로, 미스=뒤로 한 칸)
  const touchedRef = useRef(false); // 첫 탭 여부 — 온보딩 맥동 종료

  const [snapshot, setSnapshot] = useState<RhythmState>(stateRef.current);
  const [cleared, setCleared] = useState(false);
  const [hero, setHero] = useState<LoadedSprite | null>(null);
  // 판정 비트 가청화 — 마지막으로 "톡"을 울린 정점 시각(같은 정점에 1회만)과 착지 누계(프로브)
  const beatTickDueRef = useRef(-1);
  const beatCountRef = useRef(0);

  const padKey = rhythmArt?.pad ?? "mushroomPad";
  const padKeys = useMemo<GameSpriteKey[]>(() => [padKey], [padKey]);
  const art = useGameSprites(padKeys);
  const padSprite = art[padKey];
  const bgSrc = GAME_FULLBG_SRC[rhythmArt?.bg ?? "magicForest"];

  useEffect(() => {
    unlockGameAudio();
    startGameMusic();
    return stopGameMusic;
  }, []);

  // 주인공 스티커 — 컷아웃 경로(가산점: 실패해도 게임은 계속)
  useEffect(() => {
    if (!characterSrc) return;
    let alive = true;
    void cutoutPortraitSprite(characterSrc).then((r) => {
      if (alive) setHero({ src: r.src, aspect: r.aspect });
    });
    return () => {
      alive = false;
    };
  }, [characterSrc]);

  const handleTap = useCallback(() => {
    const before = stateRef.current;
    if (clearedRef.current) return;
    // 연타 삼킴 — 애니메이션 중의 **창 밖 스트레이 탭**만 판정에 안 태운다(성공도 벌도 아님).
    // 창 안·시작 돌 탭은 항상 통과 — "판정상 성공할 탭은 절대 삼키지 않는다"(isTapSwallowed docstring,
    // 후반 주기−2×창=302ms < HOP_MS 340이라 예외 없인 정상 탭이 증발한다 — reviewer 2026-07-24).
    if (isTapSwallowed(before, stepAtRef.current, missAtRef.current, HOP_MS, SLIP_MS)) return;
    touchedRef.current = true;
    const next = tapAt(before);
    fromIdxRef.current = before.steps; // 어디서 출발했는지 — 성공/미스 이동 보간의 시작점
    stateRef.current = next;
    if (next.justStepped.length > 0) {
      stepAtRef.current = next.t;
      // 음계 상승 — 콤보가 쌓일수록 피치가 올라간다(보상음)
      sfxStar(1 + Math.min(COMBO_MAX, next.combo) * 0.08);
      stateRef.current = { ...next, justStepped: [] };
    } else if (next.justMissed.length > 0) {
      missAtRef.current = next.t;
      // 벌이 아니라 "아직!" — 폭탄음(sfxBomb)은 징검다리 톤에 과하다
      sfxHit();
      stateRef.current = { ...next, justMissed: [] };
    }
    setSnapshot(stateRef.current);
  }, []);

  useEffect(() => {
    const loop = (ts: number) => {
      // ⏸ 아직 아이의 화면이 아니다(포털 연출 중) — 세계를 멈춰 둔다.
      //    루프는 계속 돌려 두고 **엔진만** 안 돌린다. 근거·실측은 GameStage의 `active` 주석.
      if (!activeRef.current) {
        lastTsRef.current = null; // 재개 시 dt 점프 방지(멈춘 동안의 시간이 한 프레임에 몰리면 순간이동)
        rafRef.current = requestAnimationFrame(loop);
        return;
      }
      const last = lastTsRef.current;
      lastTsRef.current = ts;
      const dt = last === null ? 16.67 : Math.min(48, ts - last);
      stateRef.current = tick(stateRef.current, dt);
      const next = stateRef.current;

      // 빛이 다음 돌에 앉는 순간 "톡" — 판정과 같은 스케줄(nextBeatAt), 정점당 1회.
      // 이른(창 안) 성공 탭은 정점 도달 전에 비트를 소비하므로 그 비트의 톡은 sfxStar가 대신한다.
      const due = nextBeatAt(next);
      if (!clearedRef.current && next.t >= due && beatTickDueRef.current !== due) {
        beatTickDueRef.current = due;
        beatCountRef.current += 1;
        sfxBeatTick();
      }

      setMusicIntensity(progress01(next));
      setMusicTempo(progress01(next));
      setSnapshot(next);

      if (!clearedRef.current && isCleared(next)) {
        clearedRef.current = true;
        sfxClear();
        setCleared(true);
        // 마지막 콩 + 길 완성 연출이 **끝까지 보인 뒤** 이야기로 (스킬 셀프플레이 축 1)
        clearTimerRef.current = window.setTimeout(() => onClear(), 2000);
      }
      // ⚠️ 클리어 후에도 rAF를 멈추지 않는다 — 멈추면 마지막 콩이 공중에서 얼어붙는다
      //    (lure에서 실제로 났던 사고). 탭은 clearedRef가 막으므로 상태는 더 안 변한다.
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      // [GAM-P2-002] 피날레 타이머도 거둔다 — 안 거두면 그 사이 "건너뛰기"를 누른 아이가
      //   언마운트된 뒤 onClear까지 맞는다(셸이 clear 단계로 되돌아가려 한다).
      if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current);
    };
  }, [onClear]);

  const { t, steps, combo } = snapshot;
  const phase = beatPhase(snapshot);
  const tappable = inHitWindow(snapshot) && !cleared;
  const sinceStep = t - stepAtRef.current;
  const sinceMiss = t - missAtRef.current;

  // ── 주인공 이동 — 성공=앞 돌로 콩, 미스=뒤 돌로 미끄덩(스테이크가 세상에서 보인다) ──
  const hopping = sinceStep < HOP_MS;
  const slipping = !hopping && sinceMiss < SLIP_MS;
  const moveK = hopping ? clamp01(sinceStep / HOP_MS) : slipping ? clamp01(sinceMiss / SLIP_MS) : 1;
  const eased = 1 - Math.pow(1 - moveK, 3); // easeOutCubic
  const fromI = hopping || slipping ? fromIdxRef.current : steps;
  const heroI = reduced ? steps : fromI + (steps - fromI) * eased;
  const heroPos = pathAt(heroI);
  const arcPx = hopping && !reduced ? Math.sin(moveK * Math.PI) * 40 : 0; // 앞으로 콩 — 포물선
  const slipPx = slipping && !reduced ? Math.sin(moveK * Math.PI) * 12 : 0;
  const shakeX = slipping && !reduced ? Math.sin(sinceMiss / 18) * (1 - moveK) * 4 : 0;
  const bob = reduced || hopping ? 0 : idleBob(t, 2.2, 900);

  // ── 통통 튀는 빛 — 지금 돌에서 다음 돌로, 박자에 맞춰 착지(= 탭 타이밍) ──
  const nextI = Math.min(steps + 1, RHYTHM_TARGET);
  const lightF = cleared ? 1 : phase;
  const lightPos = pathAt(steps + (nextI - steps) * lightF);
  const lightArc = reduced ? 0 : Math.sin(lightF * Math.PI) * 13; // %(bottom 단위와 동일)
  const showLight = !cleared && steps < RHYTHM_TARGET;
  // 온보딩 — 첫 탭 전까지만 목표 돌이 은은히 맥동(AI가 대신 하지 않는다)
  const onboarding = !touchedRef.current && steps === 0 && !reduced && !cleared;

  const stones = Array.from({ length: RHYTHM_TARGET + 1 }, (_, i) => ({ i, ...pathAt(i) }));

  return (
    <div
      onPointerDown={handleTap}
      role="button"
      tabIndex={0}
      aria-label="빛이 다음 돌에 앉는 순간 톡 눌러 징검다리 건너기"
      className="relative h-full w-full select-none overflow-hidden"
      style={{
        backgroundColor: "hsl(150 30% 24%)",
        // 리듬 = 빠른 연타 — 더블탭 줌·제스처가 탭을 삼키지 않게
        touchAction: "manipulation",
      }}
    >
      {/* 배경 — 슬롯 스킨(vivid, 축 0) */}
      <div className="pointer-events-none absolute inset-[-4%] z-0 bg-cover bg-center" style={{ backgroundImage: `url(${bgSrc})` }} aria-hidden />

      {/* 프로브 */}
      <span
        data-game-probe="rhythm"
        data-steps={steps}
        data-combo={combo}
        data-phase={phase.toFixed(2)}
        data-window={tappable ? "1" : "0"}
        data-beats={beatCountRef.current}
        className="hidden"
        aria-hidden
      />

      {/* 미스 — 어둑한 "앗"(짧게) */}
      {slipping && (
        <div data-fx="miss" className="pointer-events-none absolute inset-0 z-10 bg-[hsl(200_45%_10%)]" style={{ opacity: (1 - moveK) * 0.26 }} />
      )}

      {/* 연속 성공 배지 */}
      <ComboBadge combo={combo} />

      {/* ── 징검다리 — 켜진 돌 = 진행, 꺼진 돌 = 아직. 정지해 있다(날아오지 않는다) ── */}
      {stones.map(({ i, x, y, scale }) => {
        const lit = i <= steps;
        const isTarget = i === nextI && showLight;
        const glowing = isTarget && tappable;
        return (
          <span
            key={i}
            data-stone={i}
            data-lit={lit ? "1" : "0"}
            data-glow={glowing ? "1" : "0"}
            className="pointer-events-none absolute z-10"
            style={{
              left: `${x}%`,
              bottom: `${y}%`,
              width: `${STONE_W * scale}%`,
              aspectRatio: "1.6",
              transform: `translateX(-50%) scale(${glowing && !reduced ? 1.18 : 1})`,
              filter: glowing
                ? "drop-shadow(0 0 14px hsl(48 95% 62% / 0.95)) drop-shadow(0 0 32px hsl(48 95% 70% / 0.6)) brightness(1.22)"
                : lit
                  ? "drop-shadow(0 0 11px hsl(45 92% 66% / 0.75)) brightness(1.1)"
                  // [B3] 미래 발판의 가시성 바닥을 올린다. 옛 값(brightness .6/saturate .45/opacity .72)은
                  //   "미래는 흐리게"라는 의도였지만 어두운 세계에서 발판이 **아예 안 보였다** —
                  //   4슬롯 중 3개(magic.0 회색 버섯·family.0 갈색 방석·growth.2 회색 물감)가 묻혔고
                  //   nature.0(초록 연잎)만 읽혔다. 위계(빛남>밟음>미래)는 그대로, 테두리만 두른다.
                  : targetRim("drop-shadow(0 3px 6px hsl(200 40% 12% / 0.45)) brightness(0.82) saturate(0.7)"),
              opacity: lit || isTarget ? 1 : 0.88,
              transition: "filter 180ms, opacity 180ms, transform 120ms",
            }}
          >
            {padSprite ? (
              <img src={padSprite.src} alt="" draggable={false} className="h-full w-full object-contain" />
            ) : (
              <span className="block h-full w-full rounded-[50%] bg-[hsl(var(--peach))]" />
            )}
          </span>
        );
      })}

      {/* 첫 목표 돌만 은은히 맥동 — 무언 온보딩의 최대치(대신 눌러주지 않는다) */}
      {onboarding && (
        <span
          className="pointer-events-none absolute z-[9]"
          style={{
            left: `${pathAt(1).x}%`,
            bottom: `${pathAt(1).y + 1}%`,
            width: `${STONE_W * pathAt(1).scale * 1.7}%`,
            aspectRatio: "1",
            transform: "translate(-50%, 30%)",
            background: "radial-gradient(circle, hsl(48 100% 80% / 0.55) 0%, hsl(48 100% 72% / 0.14) 46%, transparent 70%)",
            borderRadius: "50%",
            animation: "ttGlow 1.5s ease-in-out infinite",
          }}
          aria-hidden
        />
      )}
      <style>{`@keyframes ttGlow { 0%,100% { transform: translate(-50%,30%) scale(0.8); opacity: 0.5 } 50% { transform: translate(-50%,30%) scale(1.12); opacity: 0.95 } }`}</style>

      {/* ── 통통 튀는 빛 — 다음 돌에 앉는 순간이 곧 "지금!" ── */}
      {showLight && (
        <span
          data-fx="beat-light"
          className="pointer-events-none absolute z-20"
          style={{
            left: `${lightPos.x}%`,
            bottom: `${lightPos.y + lightArc}%`,
            width: `${7 * lightPos.scale}%`,
            aspectRatio: "1",
            transform: "translate(-50%, 40%)",
          }}
          aria-hidden
        >
          <span
            className="block h-full w-full rounded-full"
            style={{
              background:
                "radial-gradient(circle, hsl(50 100% 95% / 0.98) 0%, hsl(46 100% 74% / 0.8) 36%, hsl(42 100% 62% / 0) 72%)",
              filter: "drop-shadow(0 0 12px hsl(48 100% 70% / 0.9))",
            }}
          />
        </span>
      )}

      {/* ── 주인공 — 성공마다 앞 돌로 콩(hopscotch), 평소엔 콩콩 숨쉼 ── */}
      <div
        data-hero={hopping ? "hop" : slipping ? "stumble" : "stand"}
        className="pointer-events-none absolute z-30"
        style={{
          left: `${heroPos.x}%`,
          bottom: `${heroPos.y + 4}%`,
          height: `${HERO_H * heroPos.scale}%`,
          transform: `translateX(-50%) translate(${shakeX}px, ${-(bob + arcPx + slipPx)}px) rotate(${hopping ? Math.sin(moveK * Math.PI) * 7 : 0}deg)`,
          transformOrigin: "bottom center",
        }}
      >
        {hero ? (
          /* [숨 쉬는 세계] 포털 중(active=false)엔 엔진이 멈춰 콩콩 숨쉼도 멎는다 —
             안쪽 img만 숨 쉬게 한다(래퍼 transform은 엔진 소유. index.css 주석 참조). */
          <img src={hero.src} alt="" draggable={false} className={`h-full w-auto${active ? "" : " ww-idle-breathe"}`} />
        ) : (
          <div className="aspect-[3/4] h-full rounded-2xl bg-[hsl(var(--peach))]" />
        )}
      </div>

      {/* 성공 음표 팡 — 콩 뛴 자리 위로 */}
      {hopping && (
        <span
          data-fx="note"
          className="pointer-events-none absolute z-30 text-3xl"
          style={{
            left: `${heroPos.x + 6}%`,
            bottom: `${heroPos.y + 20 + Math.sin(moveK * Math.PI) * 4}%`,
            opacity: 1 - moveK,
          }}
        >
          <GameGlyph name="note" className="h-full w-full" />
        </span>
      )}

      {/* 건너뛰기 — 갇히지 않을 출구(3초 뒤 조용히). 공통 컴포넌트 */}
      <SkipButton onSkip={onSkip} language={language} />

      {/* 길 완성 — 징검다리 전체가 환해진다(세상 변화는 셸 clear가 이어받는다) */}
      {cleared && <div data-fx="rhythm-clear" className="pointer-events-none absolute inset-0 z-30 bg-[hsl(48_95%_80%/0.25)]" />}
    </div>
  );
});

RhythmGame.displayName = "RhythmGame";
