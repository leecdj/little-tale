/**
 * [게임 G-lure] 유인(달래기) — 렌더 + 입력.
 * 로직은 `lureEngine.ts`(순수). 여기는 rAF 루프와 연출만.
 * 스킬: .claude/skills/game-design · 설계: 로스터 spec §9(감정-우선, 사용자 승인 2026-07-21)
 *
 * ## 이전 게임과 무엇이 다른가 (게임마다 달라야 함 — 스킬)
 * - 대상: 장애물/방울이 아니라 **살아있는 다람쥐**가 아이 행동에 반응한다.
 * - 조작: 톡 눌러 **도토리를 놓는다** → 수줍은 다람쥐가 조심조심 다가와 먹는다.
 * - 감정: 위기 대응(액션) 아님 → **돌봄·유대**. 위협·실패 없음(놀이터).
 * - 피날레: 다람쥐 가족이 다 모여 친구가 된다(잔잔 — 셸 clearTone=gentle, confetti 없음).
 *
 * ## 비액션 성공기준(축 — §9.3·§9.6-3, dodge의 M2·M3·M4 대체)
 * - **대상 반응성**: 도토리를 놓을 때마다 다람쥐가 실제로 다가와 반응하는가(justFed).
 * - **유대 진전**: 친구가 된 수(befriended).
 * - **살아있는 세상**: 무입력에도 다람쥐가 두리번(idleBob).
 * 프로브: `data-game-probe="lure"` (befriended·approaching·t).
 */
import { GameGlyph } from "@/components/GameGlyph";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import {
  createLureState,
  tick,
  dropAcorn,
  isCleared,
  allGathered,
  progress01,
  LURE_TARGET,
  SQUIRREL_R,
  SQUIRREL_W,
  type LureState,
} from "./lureEngine";
import { idleBob } from "./juiceMath";
import { useGameSprites, GAME_FULLBG_SRC, type GameSpriteKey, type LureArt } from "./gameAssets";
import { SkipButton } from "./SkipButton";
// 밝은 세계에서 목표물이 배경에 묻히는 걸 막는 공용 처방(다른 게임은 #469에서 이미 적용)
import { targetRim } from "./spriteLegibility";
import { unlockGameAudio, sfxStar, sfxClear } from "./gameAudio";
import { startGameMusic, stopGameMusic, setMusicIntensity } from "./gameMusic";

type LureGameProps = {
  /** 아이의 화면이 되었는가(포털이 걷혔나). false면 시뮬레이션을 멈춘다 —
   *  근거·실측은 `GameStage`의 `GameComponentProps.active` 주석. 기본 true(데모·테스트 호환) */
  active?: boolean;
  onClear: () => void;
  onSkip: () => void;
  /** 화면 글자의 언어 — 셸이 서버 판정값(`chatLanguage`)을 내려 준다. 없으면 한국어. */
  language?: string;
  characterSrc?: string;
  lureArt?: LureArt;
};

/** 배경에서 조용히 떠다니는 반딧불/빛가루(살아있는 세상) */
const MOTES = Array.from({ length: 10 }, (_, i) => ({
  x: (i * 41) % 100,
  y: 20 + ((i * 57) % 65),
  d: 2.2 + ((i * 7) % 5) * 0.5,
  s: 3 + ((i * 3) % 3),
}));

let heartSeq = 0;

export const LureGame = memo(({ active = true, onClear, onSkip, lureArt, language }: LureGameProps) => {
  // 루프가 매 프레임 읽는 최신 active. **effect 의존성으로 넣지 않는다** —
  // 넣으면 포털이 걷힐 때 effect가 재생성돼 음악·rAF가 다시 시작된다.
  const activeRef = useRef(active);
  activeRef.current = active;
  const reduced = useReducedMotion();
  const stateRef = useRef<LureState>(createLureState());
  const rafRef = useRef<number | null>(null);
  // [GAM-P2-002] 피날레→onClear 지연 타이머 — 언마운트 시 거둔다(아래 cleanup).
  const clearTimerRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const clearedRef = useRef(false);
  const gatheredRef = useRef(false); // 전원 모임 확인 후에만 종료(R3-1)
  const boxRef = useRef<HTMLDivElement | null>(null);

  const [snapshot, setSnapshot] = useState<LureState>(stateRef.current);
  const [hearts, setHearts] = useState<{ id: number; x: number; y: number; combo: number }[]>([]);
  const [cleared, setCleared] = useState(false);

  const targetKey = lureArt?.target ?? "squirrel";
  const foodKey = lureArt?.food ?? "acorn";
  const spriteKeys = useMemo<GameSpriteKey[]>(() => [targetKey, foodKey], [targetKey, foodKey]);
  const art = useGameSprites(spriteKeys);
  const targetSprite = art[targetKey];
  const foodSprite = art[foodKey];

  useEffect(() => {
    unlockGameAudio();
    startGameMusic();
    return stopGameMusic;
  }, []);

  const handleTap = useCallback((e: React.PointerEvent) => {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box) return;
    const px = ((e.clientX - box.left) / box.width) * 100;
    const py = ((box.bottom - e.clientY) / box.height) * 100;
    const before = stateRef.current.acorns.length;
    const next = dropAcorn(stateRef.current, px, py);
    stateRef.current = next;
    if (next.acorns.length > before) {
      sfxStar(0.9); // 도토리 놓는 부드러운 소리
      setSnapshot(next);
    }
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

      const prev = stateRef.current;
      let next = tick(prev, dt);
      stateRef.current = next;


      // 먹는 순간 하트 연출 + 부드러운 소리
      if (next.justFed.length > 0) {
        const born = next.justFed.map((f, i) => ({ id: heartSeq + i, x: f.x, y: f.y, combo: next.combo }));
        heartSeq += born.length;
        setHearts((h) => [...h.slice(-6), ...born]);
        sfxStar(1.05 + Math.min(6, next.combo) * 0.1); // 연쇄일수록 소리가 올라간다
      }

      setMusicIntensity(progress01(next));
      setSnapshot(next);

      if (!clearedRef.current && isCleared(next)) {
        clearedRef.current = true;
        sfxClear();
        setCleared(true);
        // ⚠️ 여기서 루프를 멈추지 않는다(R3-1) — 멈추면 마지막 다람쥐가 이동 중에 얼어붙는다.
        //    클리어 연출은 켜되, 종료는 아래 allGathered가 참이 된 뒤에만.
      }
      if (clearedRef.current && !gatheredRef.current && allGathered(next)) {
        gatheredRef.current = true;
        // 전원 모임 확인 — "다 모였네!"를 눈으로 확인할 홀드 후 이야기로(피날레 완결, R3-1)
        clearTimerRef.current = window.setTimeout(() => onClear(), 1400);
      }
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

  const { t, squirrels, acorns, befriended, combo } = snapshot;
  /**
   * 온보딩 큐 — **실제로 도토리를 놓을 자리**를 짚는다.
   *
   * ## 무엇이 틀렸었나 (2026-08-13)
   * 옛 큐는 고정 좌표(`DEMO_X`/`DEMO_Y`)에 `t < 3400` 동안 떴다. 결함이 둘이다:
   * 1. **아무것도 안 가리켰다** — 다람쥐 배치는 `makeSquirrel`이 계산하는데 큐는 상수라,
   *    큐가 짚는 자리와 "저 다람쥐를 부른다"는 인과가 화면에서 이어지지 않았다.
   * 2. **성공해도 3.4초까지 남았다** — 이미 규칙을 안 아이에게 계속 잔소리를 했다.
   *
   * 이제 **아직 수줍은 다람쥐 중 가장 아래(아이 쪽) 것**을 골라 그 앞을 짚는다.
   * 여정이 짧고 위쪽이라 "여기 놓으면 → 쟤가 온다"가 한 화면에서 읽힌다.
   * 첫 친구가 생기면(`befriended > 0`) 큐는 사라진다 — 시간이 아니라 이해가 기준이다.
   */
  const cueSquirrel =
    befriended === 0 ? squirrels.filter((s) => s.phase === "hidden").sort((a, b) => a.y - b.y)[0] : undefined;
  // 다람쥐보다 조금 아래(=y 작은 쪽)에 놓아야 다가오는 여정이 보인다. 모임 자리까지 내려가진 않는다.
  const cueY = cueSquirrel ? Math.max(24, cueSquirrel.y - 14) : 0;
  const approaching = squirrels.filter((s) => s.phase === "approaching").length;
  // ⚠️ 크기는 **엔진에서 온다**(lureEngine.SQUIRREL_W). 배치(makeSquirrel)가 이 값으로
  //    줄 수·간격을 계산하므로, 여기서 따로 정하면 둘이 어긋나 다시 겹친다.
  const sqSize = SQUIRREL_W;
  // 세상 변화 — 친구가 될수록 바닥에 따뜻한 우정 빛이 하나씩 켜진다(결정적 위치)
  const warmth = befriended / LURE_TARGET;

  return (
    <div
      ref={boxRef}
      onPointerDown={handleTap}
      role="button"
      tabIndex={0}
      aria-label="먹이를 놓아 다람쥐와 친해지기"
      className="relative h-full w-full select-none overflow-hidden"
      // [GAM-P1-006] touchAction: "none" — sparkle과 함께 로스터에서 유일하게 빠져 있었다(감사 2026-08-02).
      //   래퍼(GameStage)·전역 CSS 어디에도 없어 여기가 유일한 방어선이다.
      style={{ backgroundColor: "hsl(80 35% 60%)", touchAction: "none" }}
    >
      {/* 진짜 숲 빈터 일러스트 — Gemini 생성(나무·덤불·바닥·반딧불). inset -5%로 크레용 가장자리를 화면 밖으로(§10.2) */}
      <div
        className="pointer-events-none absolute inset-[-5%] z-0 bg-cover bg-center"
        style={{ backgroundImage: `url(${GAME_FULLBG_SRC.forest})` }}
        aria-hidden
      />
      {/* 세상 변화 — 친구가 될수록 숲이 따뜻하게 빛난다(바닥에서 번지는 금빛) */}
      <div
        className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-700"
        style={{ background: "radial-gradient(75% 45% at 50% 88%, hsl(45 90% 70% / 0.55), transparent 70%)", opacity: warmth }}
        aria-hidden
      />

      {/* 프로브 — 비액션 축(대상 반응성·유대 진전) */}
      <span data-game-probe="lure" data-befriended={befriended} data-approaching={approaching} data-t={Math.round(t)} data-combo={combo} className="hidden" aria-hidden />

      {/* 바닥 우정 빛 — 친구 수만큼 따뜻한 빛이 켜진다(결정적 위치) */}
      {!reduced &&
        Array.from({ length: befriended }, (_, i) => {
          const lx = 24 + (i * 52) / Math.max(1, LURE_TARGET - 1);
          const ly = 12 + ((i * 7) % 6);
          return (
            <span
              key={`fl-${i}`}
              data-fx="friend-light"
              className="pointer-events-none absolute z-10 rounded-full"
              style={{
                left: `${lx}%`,
                bottom: `${ly}%`,
                width: "14px",
                height: "14px",
                background: "radial-gradient(circle, hsl(48 95% 80%), hsl(42 90% 62% / 0.2) 70%, transparent)",
                transform: "translate(-50%, 50%)",
                opacity: 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(t / 500 + i)),
              }}
            />
          );
        })}

      {/* [B1] 상단 추상 칸 제거 — 진행은 **다람쥐들 자신**이 보여준다.
           5마리가 처음부터 전부 화면에 있고(수줍게 숨음 / 도토리로 다가옴 / 가운데 모여 친구됨),
           모인 수 = 진행이다. 같은 정보를 두 곳에 그리지 않는다(rhythm 선례).
           덤으로 이모지 아이콘(💛🐿️)이 사라진다 — DESIGN.md §9는 시스템 아이콘에 이모지를 금한다. */}

      {/* 살아있는 세상 — 빛가루가 조용히 떠다닌다 */}
      {!reduced &&
        MOTES.map((m, i) => (
          <span
            key={`m-${i}`}
            className="pointer-events-none absolute rounded-full bg-[hsl(48 80% 85%)]"
            style={{
              left: `${m.x}%`,
              bottom: `${m.y}%`,
              width: `${m.s}px`,
              height: `${m.s}px`,
              opacity: 0.25 + 0.4 * (0.5 + 0.5 * Math.sin(t / (m.d * 1000) * Math.PI * 2 + i)),
            }}
          />
        ))}

      {/* ── 고스트 힌트: 첫 놓기 전까지 "여기를 톡" 어포던스(§10 잔여 → P0 흡수) ──
          무언어 온보딩(스킬 v2 — Toca Boca·Pok Pok 검증): 글자 대신 반투명 먹이 + 퍼지는 링이
          "톡하면 먹이가 놓인다"를 보여준다. 첫 도토리를 놓는 순간 사라진다. */}
      {acorns.length === 0 && !cleared && (
        <span
          data-fx="ghost-hint"
          className="pointer-events-none absolute z-10"
          // 9% → 15%. 폰 실검수 판정 2026-07-26: "꽃이나 도토리가 작아서 잘 안 보였어".
          // 9%는 390px에서 35px = 5.8mm — 다람쥐(101px) 옆에서 먼지처럼 보였다.
          //
          // 🔴 [2026-08-04] 데스크탑 판정 "너무 크다"와 위 폰 판정이 정면으로 부딪혔다.
          // 원인은 크기가 아니라 **단위**다 — 폭의 %는 화면이 넓어질수록 물리 크기가 같이
          // 커진다(390px에서 59px이던 것이 1440px에서 216px). 그래서 짧은 변 기준(vh)으로
          // 천장을 씌운다: 폰은 %가 이겨 예전 그대로, 데스크탑은 vh가 이겨 40%가량 줄어든다.
          // 두 판정을 모두 만족하는 유일한 방법이고, 둘 중 하나를 버리지 않는다.
          style={{ left: "50%", bottom: "30%", width: "min(15%, 8.5vh)", aspectRatio: "1", transform: "translate(-50%, 50%)" }}
        >
          {/* 퍼지는 탭 링 — ⚠️ 옛 색(연노랑 hsl(45 90% 80%))은 **금빛 숲 배경과 사실상 같은 색**이라
              화면에서 안 보였다. 먹색으로 바꿔 밝은 세계에서 또렷하게 읽히게 한다. */}
          {!reduced && (
            <>
              <span className="absolute inset-[-52%] rounded-full border-[3px] border-[hsl(var(--ink)/0.45)]" style={{ animation: "lureHintRing 1.6s ease-out infinite" }} />
              <span className="absolute inset-[-52%] rounded-full border-[3px] border-[hsl(var(--ink)/0.3)]" style={{ animation: "lureHintRing 1.6s ease-out 0.8s infinite" }} />
            </>
          )}
          {/* 먹이 예고 — 불투명도 0.55 → 0.9. 반투명이 곧 "안 보임"이었다 */}
          {foodSprite ? (
            <img
              src={foodSprite.src}
              alt=""
              draggable={false}
              className="h-full w-full object-contain"
              style={{
                opacity: 0.9,
                // 밝은 금빛 숲에 금갈색 도토리 = 배경에 묻힌다. 다른 게임이 쓰는 그 처방을 여기도 쓴다
                filter: targetRim("drop-shadow(0 0 10px hsl(45 95% 70% / 0.9))"),
                animation: reduced ? undefined : "lureHintPulse 1.5s ease-in-out infinite",
              }}
            />
          ) : (
            <span className="block h-full w-full rounded-full bg-[hsl(35_70%_55%/0.5)]" />
          )}
          <style>{`
            @keyframes lureHintRing { 0% { opacity: 0.85; scale: 0.5; } 100% { opacity: 0; scale: 1.35; } }
            /* 맥동 1.14 → 1.22. "커졌다 작아졌다"가 눈에 들어와야 만져도 되는 것으로 읽힌다 */
            @keyframes lureHintPulse { 0%, 100% { scale: 1; } 50% { scale: 1.22; } }
          `}</style>
        </span>
      )}

      {/* ── 놓인 도토리 ── */}
      {acorns.map((a) =>
        a.taken ? null : (
          <span
            key={a.id}
            className="pointer-events-none absolute z-10"
            // 7% → 11% → 14%(≈55px·9.1mm). 두 번 올렸다 — 크기만으로는 안 보였기 때문이다.
            // 진짜 원인은 **대비**였다(아래 targetRim). 폰 실검수 2026-07-26.
            // vh 천장은 위 예고 도토리와 같은 이유 — 데스크탑에서만 줄어든다(2026-08-04).
            style={{ left: `${a.x}%`, bottom: `${a.y}%`, width: "min(14%, 8vh)", aspectRatio: "1", transform: "translate(-50%, 50%)" }}
          >
            {foodSprite ? (
              <img
                src={foodSprite.src}
                alt=""
                draggable={false}
                className="h-full w-full object-contain"
                // 금빛 숲에 금갈색 도토리/연분홍 꽃잎 = 배경과 같은 색이라 묻힌다.
                // `targetRim`은 정확히 이 실패(밝은 세계에서 흰 외곽선이 녹는다)를 위해 만든 것인데
                // lure만 안 쓰고 있었다(다른 게임은 #469에서 이미 적용됨).
                style={{ filter: targetRim("drop-shadow(0 0 8px hsl(45 95% 70% / 0.85))") }}
              />
            ) : (
              <span className="block h-full w-full rounded-full bg-[hsl(35 70% 55%)]" />
            )}
          </span>
        ),
      )}

      {/* ── 다람쥐들 ── */}
      {squirrels.map((sq) => {
        const bob = reduced ? 0 : idleBob(t, sq.phase === "hidden" ? 2.5 : 1.2, sq.phase === "hidden" ? 1400 : 700) + sq.bob * 0;
        const hop = sq.phase === "approaching" && !reduced ? Math.abs(Math.sin(t / 150)) * 4 : 0;
        const eat = sq.phase === "eating" ? 0.92 : 1;
        const dim = sq.phase === "hidden" ? 0.96 : 1;
        return (
          <span
            key={sq.id}
            data-squirrel={sq.id}
            data-phase={sq.phase}
            className="pointer-events-none absolute z-10"
            style={{
              left: `${sq.x}%`,
              bottom: `calc(${sq.y}% + ${bob + hop}px)`,
              // 🔴 [2026-08-04] 데스크탑 "너무 크다" — 폭의 %는 화면이 넓어질수록 물리 크기가
              //    같이 커진다(390px에서 101px이던 다람쥐가 1440px에서 374px). vh 천장을
              //    씌우면 폰은 %가 이겨 폰 판정(2026-07-26 "너무 작다")이 그대로 살아 있고
              //    데스크탑만 줄어든다. **엔진 배치값(SQUIRREL_W)은 건드리지 않는다** —
              //    줄 수·간격이 그 값으로 계산되므로, 렌더만 작아지면 간격이 넉넉해질 뿐이다.
              width: `min(${sqSize}%, 15vh)`,
              aspectRatio: "1",
              transform: `translate(-50%, 50%) scaleX(${sq.x > sq.targetX ? -eat : eat}) scaleY(${eat})`,
              opacity: dim,
              filter: "drop-shadow(0 4px 6px hsl(90 40% 20% / 0.35))",
              transition: "opacity 0.3s",
            }}
          >
            {targetSprite ? (
              <img src={targetSprite.src} alt="" draggable={false} className="h-full w-full object-contain" />
            ) : (
              <span className="block h-full w-full rounded-full bg-[hsl(20 55% 55%)]" />
            )}
          </span>
        );
      })}

      {/* ── 하트 연출 — 먹는 순간 뿅 ── */}
      {!reduced &&
        hearts.map((h) => (
          <span
            key={h.id}
            data-fx="heart"
            className="pointer-events-none absolute z-30"
            style={{
              left: `${h.x}%`,
              bottom: `${h.y}%`,
              fontSize: `${1.5 + Math.min(6, h.combo) * 0.18}rem`, // 연쇄일수록 하트가 커진다
              transform: "translate(-50%, 0)",
              animation: "lureHeart 1s ease-out forwards",
            }}
          >
            <GameGlyph name="heart" className="h-full w-full" />
          </span>
        ))}
      <style>{`@keyframes lureHeart { 0% { opacity: 0; transform: translate(-50%, 0) scale(0.5); } 25% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -40px) scale(1.1); } }`}</style>

      {/* 피날레 — 숲이 따뜻하게 빛나며 반딧불이 떠오른다(세상 변화). 셸 clearTone=gentle이라 confetti 없음 */}
      {cleared && (
        <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
          {/* 금빛 온기가 번진다 */}
          <div
            className="absolute inset-0"
            style={{ background: "radial-gradient(80% 55% at 50% 80%, hsl(45 92% 72% / 0.45), transparent 72%)", animation: reduced ? undefined : "lureGlow 1.6s ease-out forwards" }}
          />
          {/* 반딧불이 떠오른다 */}
          {!reduced &&
            Array.from({ length: 12 }, (_, i) => (
              <span
                key={`rise-${i}`}
                className="absolute rounded-full bg-[hsl(48 95% 82%)]"
                style={{
                  left: `${10 + (i * 80) / 11}%`,
                  bottom: "10%",
                  width: `${4 + (i % 3) * 2}px`,
                  height: `${4 + (i % 3) * 2}px`,
                  animation: `lureRise ${1.4 + (i % 4) * 0.25}s ease-out ${(i % 5) * 0.12}s forwards`,
                }}
              />
            ))}
          {/* ⚠️ 문구 없음(R4) — 셸 clear 오버레이("다 모여서 친구가 됐어! 해냈어!")가 유일한 성공 문구.
              여기 문구를 또 넣으면 아이가 같은 말을 두 번 듣는다(사용자 판정 2026-07-22 중복 사고).
              모임 여정 동안은 연출(온기·반딧불)만 — 말은 마지막에 한 번. */}
          <style>{`@keyframes lureGlow { 0% { opacity: 0; } 100% { opacity: 1; } }
            @keyframes lureRise { 0% { opacity: 0; transform: translateY(0) scale(0.6); } 20% { opacity: 1; } 100% { opacity: 0; transform: translateY(-260px) scale(1.1); } }`}</style>
        </div>
      )}

      {/* 건너뛰기 — 갇히지 않을 출구(3초 뒤 조용히). 공통 컴포넌트 */}
      <SkipButton onSkip={onSkip} language={language} />

      {/* 온보딩 큐 — 수줍은 다람쥐 앞자리를 짚는다. 첫 친구가 생기면 사라진다(위 cueSquirrel 주석) */}
      {cueSquirrel && !reduced && (
        <div className="pointer-events-none absolute z-[9]" style={{ left: `${cueSquirrel.x}%`, bottom: `${cueY}%`, transform: "translate(-50%, 50%)" }} aria-hidden>
          <span className="block h-16 w-16 rounded-full" style={{ background: "radial-gradient(circle, hsl(48 100% 80% / 0.62) 0%, hsl(48 100% 72% / 0.16) 44%, transparent 70%)", animation: "ttGlow 1.5s ease-in-out infinite" }} />
        </div>
      )}
      <style>{`@keyframes ttGlow { 0%,100% { transform: scale(0.82); opacity: 0.5 } 50% { transform: scale(1.12); opacity: 0.95 } }`}</style>
    </div>
  );
});

LureGame.displayName = "LureGame";
