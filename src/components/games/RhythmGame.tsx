/**
 * [게임 G6-rhythm] 리듬/스텝 — 렌더 + 입력. 로직은 `rhythmEngine.ts`(순수).
 * 스킬: .claude/skills/game-design · 배정표 A.1 #5(magic.0 버섯 바운스)부터 스킨 소비.
 *
 * ## 이전 게임과 무엇이 다른가 (게임마다 달라야 함 — 스킬)
 * - 조작: 조준 없는 **전면 탭 타이밍** — 발판이 캐릭터 앞에 "도착한 순간" 톡(탭 타깃 문제 원천 제거).
 * - 시각화: 발판의 접근 자체가 타이밍 큐(비트 링 불필요 — 무언어 온보딩: 리드 비트 동안 눈으로 배운다).
 * - 캐릭터: 있음(폴짝폴짝 뛰는 주인공) — sparkle(캐릭터 없음)·dodge(장애물 회피)와 다른 "함께 리듬".
 * - 보상: 스텝마다 음계가 올라가는 소리 + 음표 팡 — 청각이 주인공인 첫 게임.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import {
  createRhythmState,
  tick,
  tapAt,
  beatPhase,
  inHitWindow,
  isCleared,
  progress01,
  RHYTHM_TARGET,
  COMBO_MAX,
  type RhythmState,
} from "./rhythmEngine";
import { ComboBadge } from "./ComboBadge";
import { idleBob } from "./juiceMath";
import { useGameSprites, GAME_FULLBG_SRC, type GameSpriteKey, type RhythmArt, type LoadedSprite } from "./gameAssets";
import { cutoutSprite } from "./spriteCutout";
import { unlockGameAudio, sfxStar, sfxBomb, sfxClear } from "./gameAudio";
import { startGameMusic, stopGameMusic, setMusicIntensity, setMusicTempo } from "./gameMusic";

type RhythmGameProps = {
  onClear: () => void;
  onSkip: () => void;
  characterSrc?: string;
  /** 슬롯별 발판·배경 스킨(A.5 축 0 — 대사 명사와 일치). 없으면 버섯·마법 숲 */
  rhythmArt?: RhythmArt;
};

/** 주인공(=착지 지점)의 화면 x(%) */
const HERO_X = 30;
/** 발판이 태어나는 오른쪽 바깥 x(%) */
const SPAWN_X = 112;
/** 바닥 밴드 높이(%) — dodge와 같은 문법 */
const FLOOR_H = 22;

export const RhythmGame = memo(({ onClear, onSkip, characterSrc, rhythmArt }: RhythmGameProps) => {
  const reduced = useReducedMotion();
  const stateRef = useRef<RhythmState>(createRhythmState());
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const clearedRef = useRef(false);
  const stepAtRef = useRef(-9999); // 성공 순간 — 폴짝·음표 연출
  const missAtRef = useRef(-9999); // 미스 순간 — "앗" 연출
  const autoTapDoneRef = useRef(false); // 첫 발판 자동성공 플래그 (정점에 한 번만)

  const [snapshot, setSnapshot] = useState<RhythmState>(stateRef.current);
  const [cleared, setCleared] = useState(false);
  const [hero, setHero] = useState<LoadedSprite | null>(null);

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

  // 주인공 스티커 — dodge와 같은 컷아웃 경로(가산점: 실패해도 게임은 계속)
  useEffect(() => {
    if (!characterSrc) return;
    let alive = true;
    void cutoutSprite(characterSrc).then((r) => {
      if (alive) setHero({ src: r.src, aspect: r.aspect });
    });
    return () => {
      alive = false;
    };
  }, [characterSrc]);

  const handleTap = useCallback(() => {
    const before = stateRef.current;
    if (clearedRef.current || before.steps === 0) return; // 첫 발판은 아이 탭 무시 (AI 자동성공)
    const next = tapAt(before);
    stateRef.current = next;
    if (next.justStepped.length > 0) {
      stepAtRef.current = next.t;
      // 음계 상승 — 콤보가 쌓일수록 피치가 올라간다(보상음)
      sfxStar(1 + Math.min(COMBO_MAX, next.combo) * 0.08);
      stateRef.current = { ...next, justStepped: [] };
    } else if (next.justMissed.length > 0) {
      missAtRef.current = next.t;
      sfxBomb();
      stateRef.current = { ...next, justMissed: [] };
    }
    setSnapshot(stateRef.current);
  }, []);

  useEffect(() => {
    const loop = (ts: number) => {
      const last = lastTsRef.current;
      lastTsRef.current = ts;
      const dt = last === null ? 16.67 : Math.min(48, ts - last);
      stateRef.current = tick(stateRef.current, dt);
      let next = stateRef.current;

      // 첫 발판 자동성공 — 정점 도착 직전(phase>0.95)에 한 번만 실행
      const period = next.lastBeatAt === null ? 900 * 3 : 900; // 대략의 주기 추정
      const due = next.lastBeatAt === null ? 900 * 3 : next.lastBeatAt + 900;
      const phase = next.t >= due ? 1 : Math.max(0, Math.min(1, (next.t - (next.lastBeatAt ?? 0)) / period));
      if (next.steps === 0 && phase > 0.95 && !autoTapDoneRef.current && !clearedRef.current) {
        next = tapAt(next);
        autoTapDoneRef.current = true;
        stateRef.current = next;
        if (next.justStepped.length > 0) {
          stepAtRef.current = next.t;
          sfxStar(1 + Math.min(COMBO_MAX, next.combo) * 0.08);
          stateRef.current = { ...next, justStepped: [] };
        }
      }

      // 첫 발판을 성공하면 플래그 리셋
      if (next.steps >= 1) {
        autoTapDoneRef.current = false;
      }

      setMusicIntensity(progress01(next));
      setMusicTempo(progress01(next));
      setSnapshot(next);

      if (!clearedRef.current && isCleared(next)) {
        clearedRef.current = true;
        sfxClear();
        setCleared(true);
        window.setTimeout(() => onClear(), 1500);
        return;
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [onClear]);

  const { t, steps, combo } = snapshot;
  const phase = beatPhase(snapshot);
  const tappable = inHitWindow(snapshot);
  const sinceStep = t - stepAtRef.current;
  const sinceMiss = t - missAtRef.current;

  // 성공 직후 폴짝 — 300ms 포물선(스킬: 0.1초 안 첫 반응)
  const hopK = !reduced && sinceStep < 320 ? Math.sin((sinceStep / 320) * Math.PI) : 0;
  const hopPx = hopK * 46;
  /**
   * 미스 — 제자리 "헛폴짝" + 살짝 흔들. ⚠️ 어둑 플래시만으로는 아무 일도 없는 것처럼
   * 보였다("점프 자체가 안 돼", 사용자 라이브 판정 2026-07-22). **모든 탭은 몸으로
   * 보여야 한다** — 성공=큰 폴짝, 미스=작은 헛폴짝(벌 아님, "아직!").
   */
  const missK = !reduced && sinceMiss < 280 ? 1 - sinceMiss / 280 : 0;
  const missHopPx = missK > 0 ? Math.sin((sinceMiss / 280) * Math.PI) * 16 : 0;
  const shakeX = missK > 0 ? Math.sin(sinceMiss / 16) * missK * 5 : 0;
  // 착지 지점 글로우 — 판정 창 안이면 확 밝아진다("지금!"). 신호 식은 판정과 동일(inHitWindow)
  const zoneGlow = tappable ? 0.85 : 0.2 + phase * 0.3;
  const bob = reduced ? 0 : idleBob(t, 2.5, 900);

  // 다가오는 발판 3개 — 비트 간격만큼 등간격으로 접근, 판정 발판(i=0)이 정점에 HERO_X 도착(결정적)
  const PAD_SPACING = (SPAWN_X - HERO_X) / 2; // 한 비트 거리
  const pads = [0, 1, 2].map((i) => ({
    i,
    x: HERO_X + (1 - phase) * PAD_SPACING + i * PAD_SPACING,
  }));

  return (
    <div
      onPointerDown={handleTap}
      role="button"
      tabIndex={0}
      aria-label="발판이 앞에 온 순간 톡 눌러 폴짝 건너기"
      className="relative h-full w-full select-none overflow-hidden"
      style={{
        backgroundColor: "hsl(150 30% 24%)",
        // 리듬 = 빠른 연타 — 더블탭 줌·제스처가 탭을 삼키지 않게
        touchAction: "manipulation",
        transform: shakeX ? `translateX(${shakeX}px)` : undefined,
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
        className="hidden"
        aria-hidden
      />

      {/* 진행 칸 — 스텝(미스 시 -1이 보인다 = 스테이크 가시화) */}
      <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center gap-1.5 px-4">
        {Array.from({ length: RHYTHM_TARGET }, (_, i) => (
          <span
            key={i}
            className={`h-4 w-4 rounded-full border-2 border-[hsl(var(--paper)/0.7)] transition-colors ${
              i < steps ? "bg-[hsl(var(--peach))]" : "bg-[hsl(var(--paper)/0.2)]"
            }`}
          />
        ))}
      </div>

      {/* 미스 플래시 — 어둑한 "앗" */}
      {missK > 0 && <div data-fx="miss" className="pointer-events-none absolute inset-0 z-10 bg-[hsl(150 35% 8%)]" style={{ opacity: missK * 0.3 }} />}

      {/* 연속 성공 배지 */}
      <ComboBadge combo={combo} />

      {/* ── 착지 지점 글로우 — 비트에 맞춰 숨쉬는 무언어 타이밍 힌트 ── */}
      <div
        className="pointer-events-none absolute z-10 rounded-full"
        style={{
          left: `${HERO_X}%`,
          bottom: `${FLOOR_H - 3}%`,
          width: "26%",
          height: "5%",
          transform: "translateX(-50%)",
          background: `radial-gradient(ellipse, hsl(48 95% 75% / ${zoneGlow}), transparent 70%)`,
        }}
      />

      {/* ── 다가오는 발판들 — 접근 자체가 타이밍 큐 ── */}
      {pads.map(({ i, x }) => {
        // 판정 발판이 창 안이면 금빛 + 살짝 커진다 — "버섯이 빛날 때 톡"(무언어 신호,
        // 식은 판정과 동일한 inHitWindow라 빛나는데 미스가 구조적으로 불가능)
        const glowing = i === 0 && tappable;
        return (
        <span
          key={`pad-${i}-${snapshot.lastBeatAt ?? "first"}`}
          data-pad={i}
          data-glow={glowing ? "1" : "0"}
          className="pointer-events-none absolute z-10"
          style={{
            left: `${x}%`,
            bottom: `${FLOOR_H - 2}%`,
            width: "22%",
            aspectRatio: "1.6",
            transform: `translateX(-50%) scale(${glowing && !reduced ? 1.12 : 1})`,
            opacity: i === 0 ? 1 : 0.75 - i * 0.2,
            filter: glowing
              ? "drop-shadow(0 0 14px hsl(48 95% 62% / 0.95)) drop-shadow(0 0 30px hsl(48 95% 70% / 0.6)) brightness(1.15)"
              : "drop-shadow(0 4px 8px hsl(150 40% 12% / 0.4))",
            transition: "filter 120ms, transform 120ms",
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

      {/* ── 주인공 — 성공마다 폴짝(포물선), 평소엔 콩콩 숨쉼 ── */}
      <div
        data-hero={hopK > 0 ? "hop" : missK > 0 ? "stumble" : "stand"}
        className="pointer-events-none absolute z-20"
        style={{
          left: `${HERO_X}%`,
          bottom: `${FLOOR_H + 1}%`,
          height: "20%",
          transform: `translateX(-50%) translateY(${-(bob + hopPx + missHopPx)}px) rotate(${hopK * 8 - missK * 6}deg)`,
          transformOrigin: "bottom center",
        }}
      >
        {hero ? (
          <img src={hero.src} alt="" draggable={false} className="h-full w-auto" />
        ) : (
          <div className="aspect-[3/4] h-full rounded-2xl bg-[hsl(var(--peach))]" />
        )}
      </div>

      {/* 첫 발판 온보딩 — AI가 시연할 때 손이 다가오는 발판을 검지로 가리키다 톡(2번째부턴 X).
          yPct는 발판 바로 위 = 캐릭터 얼굴 안 가리고 "이 버섯을 눌러"가 읽힌다 */}
      {steps === 0 && !reduced && (
        <div className="pointer-events-none absolute z-[9]" style={{ left: `${pads[0].x}%`, bottom: `${FLOOR_H + 6}%`, transform: "translate(-50%, 50%)" }} aria-hidden>
          <span className="block h-16 w-16 rounded-full" style={{ background: "radial-gradient(circle, hsl(48 100% 80% / 0.62) 0%, hsl(48 100% 72% / 0.16) 44%, transparent 70%)", animation: "ttGlow 1.5s ease-in-out infinite" }} />
        </div>
      )}
      <style>{`@keyframes ttGlow { 0%,100% { transform: scale(0.82); opacity: 0.5 } 50% { transform: scale(1.12); opacity: 0.95 } }`}</style>

      {/* 성공 음표 팡 */}
      {hopK > 0 && (
        <span
          data-fx="note"
          className="pointer-events-none absolute z-20 text-3xl"
          style={{ left: `${HERO_X + 8}%`, bottom: `${FLOOR_H + 22 + hopK * 8}%`, opacity: 1 - sinceStep / 320 }}
        >
          {combo % 2 === 0 ? "🎵" : "🎶"}
        </span>
      )}

      {/* 건너뛰기 */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
          onSkip();
        }}
        className="absolute right-3 top-10 z-40 rounded-full bg-[hsl(var(--paper)/0.85)] px-4 py-2 text-sm font-bold text-[hsl(var(--ink-soft))] shadow"
      >
        건너뛰기 ⏭
      </button>

      {/* 클리어 반짝 — 길 완성(세상 변화는 셸 clear가 이어받는다) */}
      {cleared && <div data-fx="rhythm-clear" className="pointer-events-none absolute inset-0 z-30 bg-[hsl(48_95%_80%/0.25)]" />}
    </div>
  );
});

RhythmGame.displayName = "RhythmGame";
