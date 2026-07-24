/**
 * [게임 G9-slide] 미끄럼틀 — 렌더 + 입력. 로직은 `slideEngine.ts`(순수).
 * 스킬: .claude/skills/game-design
 *
 * ## 이전 게임과 무엇이 다른가 (게임마다 달라야 함 — 스킬)
 * - 조작: **아래로 리듬 맞춰 밀기(스와이프)** — 밀 때마다 속도가 붙는다(그네 pumping). 조준 없음.
 * - 카메라·레이아웃: **세로 미끄럼틀**(탑 위→아래) + 속도 연출(바람·흔들림). 로스터 유일 세로 가속.
 * - 색감: vivid 꿈결 마법 탑 + 무지개 미끄럼틀(dodge 질주·leaf 가을과 정반대).
 * - 감정: **가속** — 내가 밀어 만든 속도로 씽 내려간다(등속 활강 아님).
 */
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import {
  createSlideState,
  tick,
  boost,
  isCleared,
  progress01,
  speed01,
  score01,
  slidePathAt,
  SLIDE_LEN,
  RING_SEGS,
  type SlideState,
} from "./slideEngine";
import { BurstFx, type Burst } from "./BurstFx";
import { GAME_FULLBG_SRC, type SlideArt } from "./gameAssets";
import { cutoutSprite } from "./spriteCutout";
import { unlockGameAudio, sfxStar, sfxClear } from "./gameAudio";
import { startGameMusic, stopGameMusic, setMusicIntensity, setMusicTempo } from "./gameMusic";

type SlideGameProps = {
  onClear: () => void;
  onSkip: () => void;
  characterSrc?: string;
  /** 슬롯 스킨(ST-F) — 배경(vivid 마법 탑). 없으면 마법 숲 */
  slideArt?: SlideArt;
};

/** 아래로 이만큼(하단%) 쓸면 한 번 민다 — 관대(정밀 조준 불필요) */
const SWIPE_PCT = 4;
/** 경로 SVG 샘플 수 */
const PATH_N = 48;
/** 미끄럼틀 통로 반폭(중심선에서 좌우로 x%) — 너비 비례라 화면 크기 무관하게 슬라이드로 보인다 */
const SLIDE_HALF = 8;
/** 주인공 높이(뷰포트 높이 %) — 로스터 dodge/rhythm과 동일 방식(화면 크기 무관 일정) */
const HERO_H = 12;

/** 경로를 SVG d(선)로 — path.y는 하단%라 SVG(상단원점)에선 100-y. */
function pathD(from01: number, to01: number): string {
  const pts: string[] = [];
  for (let i = 0; i <= PATH_N; i++) {
    const f = from01 + (to01 - from01) * (i / PATH_N);
    const p = slidePathAt(f);
    pts.push(`${p.x.toFixed(2)},${(100 - p.y).toFixed(2)}`);
  }
  return "M" + pts.join(" L");
}

/** 미끄럼틀 통로(밴드) — 중심선을 좌우 ±half로 벌린 폴리곤. from01..to01 구간(탄 만큼 무지개 채우기용). */
function bandD(from01: number, to01: number, half: number): string {
  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i <= PATH_N; i++) {
    const f = from01 + (to01 - from01) * (i / PATH_N);
    const p = slidePathAt(f);
    const y = (100 - p.y).toFixed(2);
    left.push(`${(p.x - half).toFixed(2)},${y}`);
    right.push(`${(p.x + half).toFixed(2)},${y}`);
  }
  return "M" + left.join(" L") + " L" + right.reverse().join(" L") + " Z";
}

const FULL_BAND_D = bandD(0, 1, SLIDE_HALF); // 전체 통로(결정적, 1회)
const FULL_CENTER_D = pathD(0, 1); // 통로 중심선(광택)
const TOP = slidePathAt(0); // 출발 지점
const BOTTOM = slidePathAt(1); // 도착 지점

/** 떠다니는 마법 반딧불(매 2초 살아있는 세상). 결정적 드리프트 */
const MOTES = Array.from({ length: 13 }, (_, i) => ({
  x: 6 + ((i * 61) % 88),
  baseY: (i * 37) % 100,
  drift: 5 + (i % 4) * 1.6,
  amp: 2.5 + (i % 3),
  ph: i * 0.7,
  sz: 4 + (i % 3) * 2,
  hue: [45, 285, 190, 330][i % 4],
}));

/** 속도 줄기(바람) — 고정 x, t·속도로 아래로 흐른다. 결정적 */
const STREAKS = Array.from({ length: 10 }, (_, i) => ({ x: 8 + ((i * 53) % 84), off: (i * 31) % 100, len: 10 + (i % 3) * 6, w: 2 + (i % 2) }));

export const SlideGame = memo(({ onClear, onSkip, characterSrc, slideArt }: SlideGameProps) => {
  const reduced = useReducedMotion();
  const stateRef = useRef<SlideState>(createSlideState());
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const clearedRef = useRef(false);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const burstIdRef = useRef(0);
  const downRef = useRef(false);
  const anchorPyRef = useRef<number | null>(null);
  const lastBoostAtRef = useRef(0); // 부스트 쿨다운(연타·긴 스와이프 과다 방지)

  const [snapshot, setSnapshot] = useState<SlideState>(stateRef.current);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [cleared, setCleared] = useState(false);
  const [flare, setFlare] = useState<{ id: number; big: boolean; x: number; y: number } | null>(null);
  const [hero, setHero] = useState<{ src: string; aspect: number; ok: boolean } | null>(null);

  const bgSrc = GAME_FULLBG_SRC[slideArt?.bg ?? "magicForest"];

  useEffect(() => {
    unlockGameAudio();
    startGameMusic();
    return stopGameMusic;
  }, []);

  // 주인공 스티커 — 컷아웃(실패해도 게임은 계속. ok=false면 렌더가 깔끔한 스티커 프레임으로)
  useEffect(() => {
    if (!characterSrc) return;
    let alive = true;
    void cutoutSprite(characterSrc).then((r) => {
      if (alive) setHero({ src: r.src, aspect: r.aspect, ok: r.ok });
    });
    return () => {
      alive = false;
    };
  }, [characterSrc]);

  const pushBoost = useCallback(() => {
    const before = stateRef.current;
    if (before.landed) return;
    const next = boost(before);
    stateRef.current = { ...next, justBoost: [], justRing: [] };
    const p = slidePathAt(progress01(next));
    const big = next.justBoost[0]?.big ?? false;
    // 속도가 붙는 손맛 — 씽! 플레어 + 피치가 속도로 오른다
    setFlare({ id: ++burstIdRef.current, big, x: p.x, y: p.y });
    const id = ++burstIdRef.current;
    setBursts((b) => [...b.slice(-6), { id, xPct: p.x, yPct: p.y, combo: big ? 8 : Math.round(speed01(next) * 6) }]);
    sfxStar((big ? 1.25 : 0.95) + speed01(next) * 0.5);
    setSnapshot(stateRef.current);
  }, []);

  const pyOf = useCallback((e: React.PointerEvent) => {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box) return null;
    return ((box.bottom - e.clientY) / box.height) * 100;
  }, []);

  // 쿨다운 게이트 — 탭이든 긴 스와이프든 한 번의 "밀기"는 최대 이 빈도로만(펌프 리듬)
  const tryBoost = useCallback(() => {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (now - lastBoostAtRef.current < 110) return;
    lastBoostAtRef.current = now;
    pushBoost();
  }, [pushBoost]);

  const onDown = useCallback(
    (e: React.PointerEvent) => {
      if (clearedRef.current) return;
      const py = pyOf(e);
      if (py === null) return;
      downRef.current = true;
      anchorPyRef.current = py;
      tryBoost(); // 누르는 순간(탭·플릭) 한 번 민다
    },
    [pyOf, tryBoost],
  );

  const onMove = useCallback(
    (e: React.PointerEvent) => {
      if (!downRef.current || clearedRef.current) return;
      const py = pyOf(e);
      if (py === null) return;
      const anchor = anchorPyRef.current;
      // 아래로 SWIPE_PCT 이상 밀면 또 민다 — 단 쿨다운이 과다 부스트를 막는다(긴 스와이프=펌프 몇 번)
      if (anchor !== null && anchor - py >= SWIPE_PCT) {
        anchorPyRef.current = py;
        tryBoost();
      }
    },
    [pyOf, tryBoost],
  );

  const onUp = useCallback(() => {
    downRef.current = false;
    anchorPyRef.current = null;
  }, []);

  useEffect(() => {
    const loop = (ts: number) => {
      const last = lastTsRef.current;
      lastTsRef.current = ts;
      const dt = last === null ? 16.67 : Math.min(48, ts - last);
      const next = tick(stateRef.current, dt);
      stateRef.current = next;

      const spd = speed01(next);
      setMusicIntensity(0.3 + spd * 0.7);
      setMusicTempo(1 + spd * 0.5);
      setSnapshot(next);

      if (!clearedRef.current && isCleared(next)) {
        clearedRef.current = true;
        sfxClear();
        setCleared(true);
        // 착지 폭발 — 착지 속도에 비례해 크게(빠를수록 화려)
        const power = 4 + Math.round(score01(next) * 8);
        const burstList: Burst[] = Array.from({ length: power }, (_, i) => ({
          id: ++burstIdRef.current,
          xPct: BOTTOM.x + Math.sin(i * 1.7) * 10,
          yPct: BOTTOM.y + Math.abs(Math.cos(i * 1.3)) * 8,
          combo: 8,
        }));
        setBursts((b) => [...b.slice(-2), ...burstList]);
        window.setTimeout(() => onClear(), 1800);
        return;
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [onClear]);

  const prog = progress01(snapshot);
  const spd = speed01(snapshot);
  const heroP = slidePathAt(prog);
  const ahead = slidePathAt(Math.min(1, prog + 0.03));
  // 미끄러지는 기울기 — 진행 방향 + 속도가 붙을수록 앞으로 더 눕는다
  const tilt = reduced ? 0 : Math.max(-26, Math.min(26, (ahead.x - heroP.x) * 1.4 + spd * 6));
  // 속도 흔들림(씽~ 진동) — 빠를수록. 결정적(t 파생)
  const tSec = snapshot.t / 1000;
  const shakeAmp = reduced ? 0 : Math.max(0, spd - 0.35) * 5;
  const shakeX = Math.sin(tSec * 47) * shakeAmp;
  const shakeY = Math.cos(tSec * 41) * shakeAmp * 0.6;
  // 온보딩(무언어) — 출발 전(탑 대기) 캐릭터 아래를 은은히 맥동("여길 밀어 출발!")
  const showHint = !reduced && !snapshot.launched && !cleared;
  const hintP = slidePathAt(Math.min(1, prog + 0.06));

  return (
    <div
      ref={boxRef}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerLeave={onUp}
      role="button"
      tabIndex={0}
      aria-label="아래로 밀어 미끄럼틀을 타기"
      className="relative h-full w-full select-none overflow-hidden"
      style={{ backgroundColor: "hsl(276 45% 74%)", touchAction: "none" }}
    >
      {/* 배경 — vivid 꿈결 마법 탑. 속도가 붙으면 살짝 위로 밀려(하강 착시) */}
      <div
        className="pointer-events-none absolute inset-[-6%] z-0 bg-cover bg-center"
        style={{ backgroundImage: `url(${bgSrc})`, filter: "saturate(1.05)", transform: `translateY(${-prog * 4 - spd * 1.5}%)` }}
        aria-hidden
      />
      {/* 속도가 붙을수록 차오르는 따뜻한 광휘 */}
      <div
        className="pointer-events-none absolute inset-0 z-[1]"
        style={{ background: "radial-gradient(120% 80% at 50% 42%, hsl(45 100% 82% / 0.28), transparent 62%)", opacity: 0.35 + prog * 0.4 }}
        aria-hidden
      />

      {/* 계측 프로브 — 하네스가 속도·진행·링을 읽는 통로 */}
      <span
        data-game-probe="slide"
        data-pos={snapshot.pos.toFixed(2)}
        data-speed={snapshot.speed.toFixed(2)}
        data-maxspeed={snapshot.maxSpeed.toFixed(2)}
        data-ringshit={snapshot.ringsHit}
        data-t={Math.round(snapshot.t)}
        className="hidden"
        aria-hidden
      />

      {/* 진행 게이지(왼쪽) + 씽 속도 게이지(오른쪽) */}
      <div className="pointer-events-none absolute inset-x-6 top-4 z-20 flex gap-2">
        <div className="h-4 flex-1 overflow-hidden rounded-full bg-[hsl(var(--paper)/0.25)]">
          <div className="h-full rounded-full" style={{ width: `${Math.round(prog * 100)}%`, background: "linear-gradient(90deg, hsl(48 100% 62%), hsl(320 90% 68%))" }} />
        </div>
        <div className="relative h-4 w-24 overflow-hidden rounded-full bg-[hsl(var(--paper)/0.25)]">
          <div className="h-full rounded-full transition-[width] duration-100" style={{ width: `${Math.round(spd * 100)}%`, background: "linear-gradient(90deg, hsl(200 92% 62%), hsl(320 92% 68%))" }} />
        </div>
      </div>

      {/* ── 속도 흔들림 래퍼: 미끄럼틀 통로·캐릭터·연출을 함께 진동 ── */}
      <div className="absolute inset-0" style={{ transform: `translate(${shakeX}px, ${shakeY}px)` }}>
        {/* 속도 줄기(바람) — 빠를수록 진하게, 아래로 흐른다 */}
        {!reduced && spd > 0.15 && (
          <div className="pointer-events-none absolute inset-0 z-[4]" aria-hidden>
            {STREAKS.map((st, i) => {
              const y = ((st.off - tSec * (40 + spd * 160)) % 110 + 110) % 110 - 5; // 아래로 스크롤
              return (
                <span
                  key={`streak-${i}`}
                  className="absolute rounded-full"
                  style={{
                    left: `${st.x}%`,
                    bottom: `${y}%`,
                    width: `${st.w}px`,
                    height: `${st.len + spd * 20}%`,
                    transform: "translateX(-50%)",
                    background: "linear-gradient(to bottom, transparent, hsl(0 0% 100% / 0.55), transparent)",
                    opacity: spd * 0.55,
                  }}
                />
              );
            })}
          </div>
        )}

        {/* ── 미끄럼틀 통로 ── SVG(preserveAspectRatio none → 퍼센트 div와 선형 정렬) */}
        <svg className="pointer-events-none absolute inset-0 z-[5] h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id="slideGlow" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100">
              <stop offset="0%" stopColor="hsl(48 100% 66%)" />
              <stop offset="34%" stopColor="hsl(140 80% 60%)" />
              <stop offset="62%" stopColor="hsl(200 92% 62%)" />
              <stop offset="100%" stopColor="hsl(320 92% 70%)" />
            </linearGradient>
          </defs>
          {/* 통로 바닥(항상 보임) — 은은한 진주빛 마법 슬라이드 + 레일(가장자리) */}
          <path d={FULL_BAND_D} fill="hsl(285 70% 92% / 0.42)" stroke="hsl(0 0% 100% / 0.7)" strokeWidth={2.2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          {/* 탄 만큼 물드는 무지개 — 0..prog. 후광 + 본통로 + 중앙 광택 */}
          {prog > 0.001 && (
            <>
              <path d={bandD(0, prog, SLIDE_HALF + 2.5)} fill="url(#slideGlow)" opacity={0.34} />
              <path d={bandD(0, prog, SLIDE_HALF)} fill="url(#slideGlow)" />
            </>
          )}
          {/* 반들반들 중앙 광택(전 구간) — 미끄럼틀 재질 */}
          <path d={FULL_CENTER_D} fill="none" stroke="hsl(0 0% 100% / 0.55)" strokeWidth={2.6} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>

        {/* 출발 플랫폼(위) + 도착 curl(아래) — 한눈에 "미끄럼틀!" */}
        <div className="pointer-events-none absolute z-[5]" style={{ left: `${TOP.x}%`, bottom: `${TOP.y}%`, transform: "translate(-50%, 40%)" }} aria-hidden>
          <div className="rounded-md" style={{ width: "22vw", maxWidth: 120, height: 10, background: "hsl(280 45% 70%)", boxShadow: "0 3px 0 hsl(280 40% 55%)" }} />
        </div>
        <div className="pointer-events-none absolute z-[7]" style={{ left: `${BOTTOM.x}%`, bottom: `${BOTTOM.y}%`, transform: "translate(-50%, 10%)" }} aria-hidden>
          <div style={{ width: `${SLIDE_HALF * 2}vw`, maxWidth: 140, height: 26, borderRadius: "0 0 60% 60%", background: "hsl(285 70% 90% / 0.5)", border: "2px solid hsl(0 0% 100% / 0.6)", borderTop: "none" }} />
        </div>

        {/* ── 부스트 링(기대감·스킬) — 지날 때 맞춰 밀면 큰 가속 ── */}
        {RING_SEGS.map((seg, i) => {
          const r = snapshot.rings[i];
          if (r?.hit) return null;
          const rp = slidePathAt(seg / SLIDE_LEN);
          const dist = Math.abs(seg - snapshot.pos);
          const near = dist < 2.2; // 다가오면 밝게 맥동(여기 밀어!)
          const passed = snapshot.pos > seg + 1.4;
          return (
            <div
              key={`ring-${i}`}
              className="pointer-events-none absolute z-[8]"
              style={{ left: `${rp.x}%`, bottom: `${rp.y}%`, transform: "translate(-50%, 50%)", opacity: passed ? 0.15 : 1 }}
              aria-hidden
            >
              <span
                className="block rounded-full"
                style={{
                  width: 46,
                  height: 46,
                  border: "4px solid hsl(48 100% 66%)",
                  boxShadow: near ? "0 0 18px hsl(48 100% 70% / 0.9)" : "0 0 8px hsl(48 100% 70% / 0.5)",
                  background: "radial-gradient(circle, hsl(48 100% 80% / 0.35), transparent 68%)",
                  animation: near && !reduced ? "ringPulse 0.6s ease-in-out infinite" : undefined,
                }}
              />
            </div>
          );
        })}

        {/* 반짝 꼬리 — 속도가 붙을수록 길고 진하게(감정 ③) */}
        {!reduced &&
          [0.025, 0.05, 0.08, 0.12].map((d, i) => {
            const tp = slidePathAt(Math.max(0, prog - d));
            return (
              <span
                key={`trail-${i}`}
                className="pointer-events-none absolute z-[9] rounded-full"
                style={{
                  left: `${tp.x}%`,
                  bottom: `${tp.y}%`,
                  width: `${(12 - i * 2) * (0.6 + spd)}px`,
                  height: `${(12 - i * 2) * (0.6 + spd)}px`,
                  transform: "translate(-50%, 50%)",
                  background: "radial-gradient(circle, hsl(48 100% 82% / 0.95), transparent 70%)",
                  opacity: spd * (0.85 - i * 0.18),
                }}
                aria-hidden
              />
            );
          })}

        {/* ── 주인공 — 통로를 타고 가속하며 내려간다 ── */}
        <div
          data-hero={snapshot.landed ? "land" : "ride"}
          className="pointer-events-none absolute z-10"
          style={{ left: `${heroP.x}%`, bottom: `${heroP.y}%`, height: `${HERO_H}%`, transform: `translate(-50%, 30%) rotate(${tilt}deg)`, transformOrigin: "bottom center" }}
          aria-hidden
        >
          {hero ? (
            hero.ok ? (
              <img src={hero.src} alt="" draggable={false} className="h-full w-auto drop-shadow-[0_4px_10px_hsl(258_60%_6%/0.55)]" />
            ) : (
              // cutout 실패 폴백 — 원본을 뭉개지 않고 깔끔한 둥근 스티커 프레임으로(자연 비율 유지)
              <div className="h-full overflow-hidden rounded-2xl border-2 border-[hsl(0_0%_100%/0.85)] bg-[hsl(0_0%_100%/0.85)] shadow-[0_4px_10px_hsl(258_60%_6%/0.4)]" style={{ aspectRatio: String(hero.aspect || 0.8) }}>
                <img src={hero.src} alt="" draggable={false} className="h-full w-full object-cover" />
              </div>
            )
          ) : (
            <span className="block h-full rounded-full" style={{ aspectRatio: "3 / 4", background: "radial-gradient(circle, hsl(48 100% 80%), hsl(320 90% 68% / 0.5) 70%)" }} />
          )}
        </div>

        {/* 밀 때·링 명중·착지 반짝 폭발 */}
        <BurstFx bursts={reduced ? [] : bursts} />

        {/* 씽! 손맛 플레어 — 밀 때마다 캐릭터 옆에 팡 */}
        {flare && !reduced && (
          <div
            key={flare.id}
            className="pointer-events-none absolute z-20 font-extrabold"
            style={{ left: `${Math.min(78, flare.x + 10)}%`, bottom: `${flare.y}%`, transform: "translate(-50%, 50%)", color: flare.big ? "hsl(320 92% 60%)" : "hsl(200 92% 52%)", fontSize: flare.big ? 28 : 20, textShadow: "0 2px 6px hsl(0 0% 100% / 0.8)", animation: "slideFlare 0.5s ease-out forwards" }}
            aria-hidden
          >
            {flare.big ? "부스트!" : "씽!"}
          </div>
        )}

        {/* 온보딩(무언어) — 첫 밀기 전, 캐릭터 아래 맥동("여길 밀어") */}
        {showHint && (
          <div className="pointer-events-none absolute z-[9]" style={{ left: `${hintP.x}%`, bottom: `${hintP.y}%`, transform: "translate(-50%, 50%)" }} aria-hidden>
            <span className="block h-16 w-16 rounded-full" style={{ background: "radial-gradient(circle, hsl(48 100% 78% / 0.65) 0%, hsl(48 100% 72% / 0.12) 46%, transparent 70%)", animation: "slideHint 1.2s ease-in-out infinite" }} />
          </div>
        )}
      </div>

      <style>{`
        @keyframes slideHint { 0%,100% { transform: translateY(-7px) scale(0.85); opacity: 0.45 } 50% { transform: translateY(7px) scale(1.14); opacity: 0.95 } }
        @keyframes ringPulse { 0%,100% { transform: scale(0.9); opacity: 0.8 } 50% { transform: scale(1.15); opacity: 1 } }
        @keyframes slideFlare { 0% { transform: translate(-50%, 50%) scale(0.6); opacity: 0 } 30% { transform: translate(-50%, 20%) scale(1.15); opacity: 1 } 100% { transform: translate(-50%, -30%) scale(1); opacity: 0 } }
        @keyframes slidePop { 0% { transform: scale(0.4); opacity: 0 } 100% { transform: scale(1); opacity: 1 } }
      `}</style>

      {/* 건너뛰기 — 갇히지 않을 출구 */}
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

      {/* 피날레 — 최고 속도로 도착! 별점(씽 게이지) + 무지개 완성 */}
      {cleared && (
        <>
          <div
            data-fx="slide-clear"
            className="pointer-events-none absolute inset-0 z-30"
            style={{ background: "linear-gradient(160deg, hsl(48 100% 70% / 0.25), hsl(200 90% 62% / 0.2) 50%, hsl(320 90% 68% / 0.28))" }}
            aria-hidden
          />
          <div className="pointer-events-none absolute inset-x-0 top-1/3 z-30 flex flex-col items-center gap-2" aria-hidden>
            <div className="text-4xl font-black text-[hsl(320_92%_55%)]" style={{ textShadow: "0 3px 8px hsl(0 0% 100% / 0.9)", animation: reduced ? undefined : "slidePop 0.45s cubic-bezier(0.2,1.4,0.4,1) forwards" }}>
              쌩! 도착!
            </div>
            <div className="flex gap-1.5">
              {[0, 1, 2].map((i) => {
                const on = score01(snapshot) >= (i + 1) / 3 - 0.16;
                return (
                  <svg key={i} width="34" height="34" viewBox="0 0 24 24" style={{ opacity: on ? 1 : 0.28 }} aria-hidden>
                    <path
                      d="M12 2l2.9 6.3 6.9.7-5.1 4.6 1.4 6.8L12 17.8 5.9 21.4l1.4-6.8L2.2 9l6.9-.7z"
                      fill={on ? "hsl(45 100% 60%)" : "hsl(280 20% 70%)"}
                      stroke="hsl(0 0% 100% / 0.9)"
                      strokeWidth="1"
                      strokeLinejoin="round"
                    />
                  </svg>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
});

SlideGame.displayName = "SlideGame";
