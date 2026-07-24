/**
 * [게임 G9-slide] 미끄럼길 밝히기 — 렌더 + 입력. 로직은 `slideEngine.ts`(순수).
 * 스킬: .claude/skills/game-design
 *
 * ## 이전 게임과 무엇이 다른가 (게임마다 달라야 함 — 스킬)
 * - 조작: **아래로 쓸기(스와이프)** — 손가락↓ = 미끄럼길이 앞으로 켜진다(조준 없음, 관대).
 * - 카메라·레이아웃: **세로 미끄럼길**(탑 위→아래). 로스터 유일 세로 하강.
 * - 색감: 깜깜한 마법 탑 → 켜지는 **무지개 빛길**(dodge 질주·leaf 가을과 정반대).
 * - 감정: 반응이 아니라 **흐름** — 내가 켠 빛을 타고 씽 내려간다.
 */
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import {
  createSlideState,
  tick,
  swipeDown,
  isCleared,
  progress01,
  litFrac,
  slidePathAt,
  SLIDE_LEN,
  COMBO_MAX,
  type SlideState,
} from "./slideEngine";
import { BurstFx, type Burst } from "./BurstFx";
import { ComboBadge } from "./ComboBadge";
import { GAME_FULLBG_SRC, type SlideArt } from "./gameAssets";
import { cutoutSprite } from "./spriteCutout";
import { unlockGameAudio, sfxStar, sfxClear } from "./gameAudio";
import { startGameMusic, stopGameMusic, setMusicIntensity, setMusicTempo } from "./gameMusic";

type SlideGameProps = {
  onClear: () => void;
  onSkip: () => void;
  characterSrc?: string;
  /** 슬롯 스킨(ST-F) — 배경(깜깜한 마법 탑). 없으면 마법 숲 어둠 */
  slideArt?: SlideArt;
};

/** 아래로 이만큼(하단%) 쓸면 한 번 밝힌다 — 관대(정밀 조준 불필요) */
const SWIPE_PCT = 4;
/** 경로 SVG 샘플 수 */
const PATH_N = 48;

/** 경로를 SVG d로 — path.y는 하단%라 SVG(상단원점)에선 100-y. from01..to01 구간만. */
function pathD(from01: number, to01: number): string {
  const pts: string[] = [];
  for (let i = 0; i <= PATH_N; i++) {
    const f = from01 + (to01 - from01) * (i / PATH_N);
    const p = slidePathAt(f);
    pts.push(`${p.x.toFixed(2)},${(100 - p.y).toFixed(2)}`);
  }
  return "M" + pts.join(" L");
}

/** 미끄럼틀 통로 폭(중심선에서 좌우로 x% 오프셋) — 밴드 반폭. 너비 비례라 화면 크기와 무관하게 슬라이드처럼 보인다. */
const SLIDE_HALF = 8;
/** 주인공 높이(뷰포트 높이 %) — dodge(22)보다 작게, 통로에 앉는 크기. 화면 크기 무관 일정(너비 기준 폭주 방지). */
const HERO_H = 12;

/**
 * 미끄럼틀을 "선"이 아니라 **넓은 통로(밴드)** 로 그린다 — 중심선을 좌우 ±half(x%)로 벌려 채운다.
 * 아래로 내려간 뒤(right 역순) 되올라와 닫는 폴리곤. from01..to01 구간만(켜진 만큼 채우기용).
 */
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

const FULL_BAND_D = bandD(0, 1, SLIDE_HALF); // 전체 미끄럼틀 통로(결정적, 1회 계산)
const FULL_CENTER_D = pathD(0, 1); // 통로 중심선(항상 흐르는 옅은 광택용)

/** 떠다니는 마법 반딧불(매 2초 살아있는 세상 — 가만히 봐도 움직인다). 결정적: 위치·속도는 index에서 파생 */
const MOTES = Array.from({ length: 13 }, (_, i) => ({
  x: 6 + ((i * 61) % 88), // 가로로 골고루
  baseY: (i * 37) % 100, // 시작 높이
  drift: 5 + (i % 4) * 1.6, // 위로 뜨는 속도(%/s)
  amp: 2.5 + (i % 3), // 좌우 흔들림 폭
  ph: i * 0.7,
  sz: 4 + (i % 3) * 2, // px
  hue: [45, 285, 190, 330][i % 4], // 금·라일락·청록·분홍
}));

export const SlideGame = memo(({ onClear, onSkip, characterSrc, slideArt }: SlideGameProps) => {
  const reduced = useReducedMotion();
  const stateRef = useRef<SlideState>(createSlideState());
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const clearedRef = useRef(false);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const burstIdRef = useRef(0);
  const downRef = useRef(false); // 손가락 눌림
  const anchorPyRef = useRef<number | null>(null); // 마지막 밝힘 지점(하단%)
  const swipedRef = useRef(false); // 이번 누름에서 한 번이라도 밝혔나(탭 폴백 판정)

  const [snapshot, setSnapshot] = useState<SlideState>(stateRef.current);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [cleared, setCleared] = useState(false);
  const [hero, setHero] = useState<{ src: string; aspect: number } | null>(null);

  const bgSrc = GAME_FULLBG_SRC[slideArt?.bg ?? "magicForest"];

  useEffect(() => {
    unlockGameAudio();
    startGameMusic();
    return stopGameMusic;
  }, []);

  // 주인공 스티커 — 컷아웃(가산점: 실패해도 게임은 계속)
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

  const light = useCallback(() => {
    const before = stateRef.current;
    const next = swipeDown(before);
    if (next.litTo > before.litTo) {
      swipedRef.current = true;
      // 새로 켜진 세그먼트마다 반짝 — 좌르륵 켜지는 소리(피치 살짝↑)
      for (const l of next.justLit) {
        const p = slidePathAt(l.seg / SLIDE_LEN);
        const id = ++burstIdRef.current;
        setBursts((b) => [...b.slice(-6), { id, xPct: p.x, yPct: p.y, combo: 0 }]);
      }
      sfxStar(1.15);
    }
    stateRef.current = { ...next, justLit: [] };
    setSnapshot(stateRef.current);
  }, []);

  const pyOf = useCallback((e: React.PointerEvent) => {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box) return null;
    return ((box.bottom - e.clientY) / box.height) * 100; // 하단 기준 %
  }, []);

  const onDown = useCallback(
    (e: React.PointerEvent) => {
      if (clearedRef.current) return;
      const py = pyOf(e);
      if (py === null) return;
      downRef.current = true;
      swipedRef.current = false;
      anchorPyRef.current = py;
    },
    [pyOf],
  );

  const onMove = useCallback(
    (e: React.PointerEvent) => {
      if (!downRef.current || clearedRef.current) return;
      const py = pyOf(e);
      if (py === null) return;
      const anchor = anchorPyRef.current;
      // 아래로 SWIPE_PCT 이상 내려가면 한 번 밝힌다(하단%는 아래로 갈수록 감소)
      if (anchor !== null && anchor - py >= SWIPE_PCT) {
        anchorPyRef.current = py;
        light();
      }
    },
    [pyOf, light],
  );

  const onUp = useCallback(() => {
    // 탭 폴백 — 누르는 동안 한 번도 안 쓸었으면 한 칸 밝힌다(4세도 안 막히게)
    if (downRef.current && !swipedRef.current && !clearedRef.current) light();
    downRef.current = false;
    anchorPyRef.current = null;
  }, [light]);

  useEffect(() => {
    const loop = (ts: number) => {
      const last = lastTsRef.current;
      lastTsRef.current = ts;
      const dt = last === null ? 16.67 : Math.min(48, ts - last);
      const next = tick(stateRef.current, dt);
      stateRef.current = next;

      // 세그먼트를 타고 지날 때마다 반짝 폭발 + 바스락(피치가 콤보로 오른다)
      for (const r of next.justRide) {
        const p = slidePathAt(r.seg / SLIDE_LEN);
        const id = ++burstIdRef.current;
        setBursts((b) => [...b.slice(-6), { id, xPct: p.x, yPct: p.y, combo: r.combo }]);
        sfxStar(0.95 + Math.min(COMBO_MAX, r.combo) * 0.05);
      }

      const f = progress01(next);
      setMusicIntensity(f);
      setMusicTempo(1 + f * 0.25);
      setSnapshot(next);

      if (!clearedRef.current && isCleared(next)) {
        clearedRef.current = true;
        sfxClear();
        setCleared(true); // 무지개 완성 피날레
        window.setTimeout(() => onClear(), 1700);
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
  const lit = litFrac(snapshot);
  const heroP = slidePathAt(prog);
  // 미끄러지는 기울기 — 살짝 앞쪽(다음 지점)을 향해 기운다
  const ahead = slidePathAt(Math.min(1, prog + 0.03));
  const tilt = reduced ? 0 : Math.max(-22, Math.min(22, (ahead.x - heroP.x) * 1.4));
  // 온보딩(무언어, 최대치=첫 타겟 맥동) — 아직 한 번도 안 밝혔을 때만, 캐릭터 아래를 은은히
  const showHint = !reduced && snapshot.litTo === 0 && !cleared;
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
      aria-label="아래로 쓸어 미끄럼길을 밝히기"
      className="relative h-full w-full select-none overflow-hidden"
      style={{ backgroundColor: "hsl(276 45% 74%)", touchAction: "none" }}
    >
      {/* 배경 — vivid·꿈결 마법 탑(그대로 살린다 — 어둡게 덮지 않는다) */}
      <div
        className="pointer-events-none absolute inset-[-4%] z-0 bg-cover bg-center"
        style={{ backgroundImage: `url(${bgSrc})`, filter: "saturate(1.05)" }}
        aria-hidden
      />
      {/* 밝힐수록 차오르는 따뜻한 마법 광휘 — 어둠을 걷는 게 아니라 빛을 더한다(연쇄 연출) */}
      <div
        className="pointer-events-none absolute inset-0 z-[1] transition-opacity duration-500"
        style={{ background: "radial-gradient(120% 80% at 50% 42%, hsl(45 100% 82% / 0.28), transparent 62%)", opacity: 0.35 + lit * 0.5 }}
        aria-hidden
      />

      {/* 계측 프로브 — 하네스가 "밝힘/하강"을 읽는 통로 */}
      <span
        data-game-probe="slide"
        data-pos={snapshot.pos.toFixed(2)}
        data-litto={snapshot.litTo}
        data-combo={snapshot.combo}
        data-sparks={snapshot.sparks}
        data-t={Math.round(snapshot.t)}
        className="hidden"
        aria-hidden
      />

      {/* 진행 게이지 — 얼마나 내려왔나 */}
      <div className="pointer-events-none absolute inset-x-6 top-4 z-20 h-4 overflow-hidden rounded-full bg-[hsl(var(--paper)/0.25)]">
        <div
          className="h-full rounded-full transition-[width] duration-200"
          style={{ width: `${Math.round(prog * 100)}%`, background: "linear-gradient(90deg, hsl(48 100% 62%), hsl(320 90% 68%))" }}
        />
      </div>

      <ComboBadge combo={snapshot.combo} />

      {/* ── 미끄럼틀 통로 ── SVG(preserveAspectRatio none → 퍼센트 div와 선형 정렬).
          "선"이 아니라 넓은 밴드로 그려 실제 미끄럼틀처럼 — 켜기 전에도 통로가 보인다. */}
      <svg className="pointer-events-none absolute inset-0 z-[5] h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <defs>
          {/* userSpaceOnUse — 무지개가 통로 길이(0..100)에 고정. 켜진 만큼만 채워도 색 위치가 안 흔들린다 */}
          <linearGradient id="slideGlow" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100">
            <stop offset="0%" stopColor="hsl(48 100% 66%)" />
            <stop offset="34%" stopColor="hsl(140 80% 60%)" />
            <stop offset="62%" stopColor="hsl(200 92% 62%)" />
            <stop offset="100%" stopColor="hsl(320 92% 70%)" />
          </linearGradient>
        </defs>
        {/* 통로 바닥(항상 보임) — 만개 전에도 은은히 빛나는 진주빛 마법 슬라이드(어둡지 않다) */}
        <path d={FULL_BAND_D} fill="hsl(285 70% 92% / 0.42)" stroke="hsl(0 0% 100% / 0.6)" strokeWidth={1.6} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {/* 안 켠 구간에도 흐르는 옅은 광택 — 미끄럼틀 특유의 반들반들(초대하는 느낌) */}
        <path d={FULL_CENTER_D} fill="none" stroke="hsl(0 0% 100% / 0.3)" strokeWidth={1.8} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {lit > 0 && (
          <>
            {/* 후광 — 켜진 통로보다 조금 넓게, 흐리게(마법 빛 번짐) */}
            <path d={bandD(0, lit, SLIDE_HALF + 2.5)} fill="url(#slideGlow)" opacity={0.34} />
            {/* 만개한 무지개 통로 */}
            <path d={bandD(0, lit, SLIDE_HALF)} fill="url(#slideGlow)" />
            {/* 미끌 광택 — 통로 중앙을 따라 흐르는 밝은 심 */}
            <path d={pathD(0, lit)} fill="none" stroke="hsl(0 0% 100% / 0.7)" strokeWidth={2.4} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </>
        )}
      </svg>

      {/* ── 떠다니는 마법 반딧불 — 가만히 있어도 세상이 살아있다(매 2초). 결정적 드리프트 ── */}
      {!reduced &&
        MOTES.map((m, i) => {
          const tSec = snapshot.t / 1000;
          const y = ((m.baseY + tSec * m.drift) % 112) - 6; // 위로 천천히 떠오른다
          const x = m.x + Math.sin(tSec * 0.8 + m.ph) * m.amp;
          const tw = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(tSec * 1.6 + m.ph * 2)); // 반짝임
          return (
            <span
              key={`mote-${i}`}
              className="pointer-events-none absolute z-[6] rounded-full"
              style={{
                left: `${x}%`,
                bottom: `${y}%`,
                width: `${m.sz}px`,
                height: `${m.sz}px`,
                transform: "translate(-50%, 50%)",
                background: `radial-gradient(circle, hsl(${m.hue} 100% 82% / 0.95), transparent 70%)`,
                boxShadow: `0 0 ${m.sz * 1.5}px hsl(${m.hue} 100% 78% / 0.6)`,
                opacity: tw,
              }}
              aria-hidden
            />
          );
        })}

      {/* 반짝 꼬리 — 캐릭터 뒤로 남는 빛 자취(감정 ③) */}
      {!reduced &&
        [0.03, 0.06, 0.1].map((d, i) => {
          const tp = slidePathAt(Math.max(0, prog - d));
          return (
            <span
              key={`trail-${i}`}
              className="pointer-events-none absolute z-[6] rounded-full"
              style={{
                left: `${tp.x}%`,
                bottom: `${tp.y}%`,
                width: `${10 - i * 2}px`,
                height: `${10 - i * 2}px`,
                transform: "translate(-50%, 50%)",
                background: "radial-gradient(circle, hsl(48 100% 80% / 0.9), transparent 70%)",
                opacity: snapshot.waiting ? 0 : 0.8 - i * 0.22,
              }}
              aria-hidden
            />
          );
        })}

      {/* ── 주인공 — 켜진 통로를 타고 내려간다. 높이 기준 크기(로스터 dodge/rhythm과 동일 방식,
          화면 크기 무관 일정). absolute라 폭이 이미지에 맞춰지고, 발이 통로 위에 얹힌다 ── */}
      <div
        data-hero={snapshot.waiting ? "wait" : "ride"}
        className="pointer-events-none absolute z-10"
        style={{
          left: `${heroP.x}%`,
          bottom: `${heroP.y}%`,
          height: `${HERO_H}%`,
          transform: `translate(-50%, 32%) rotate(${tilt}deg)`,
          transformOrigin: "bottom center",
        }}
        aria-hidden
      >
        {hero ? (
          <img src={hero.src} alt="" draggable={false} className="h-full w-auto drop-shadow-[0_4px_10px_hsl(258_60%_6%/0.7)]" />
        ) : (
          <span className="block h-full rounded-full" style={{ aspectRatio: "3 / 4", background: "radial-gradient(circle, hsl(48 100% 80%), hsl(320 90% 68% / 0.5) 70%)" }} />
        )}
      </div>

      {/* 켜질 때·타고 지날 때 반짝 폭발 */}
      <BurstFx bursts={reduced ? [] : bursts} />

      {/* 온보딩(무언어) — 첫 밝힘 전, 캐릭터 아래를 은은히 맥동(대신 눌러주지 않음) */}
      {showHint && (
        <div className="pointer-events-none absolute z-[9]" style={{ left: `${hintP.x}%`, bottom: `${hintP.y}%`, transform: "translate(-50%, 50%)" }} aria-hidden>
          <span
            className="block h-16 w-16 rounded-full"
            style={{ background: "radial-gradient(circle, hsl(48 100% 78% / 0.6) 0%, hsl(48 100% 72% / 0.12) 46%, transparent 70%)", animation: "slideHint 1.4s ease-in-out infinite" }}
          />
        </div>
      )}
      <style>{`@keyframes slideHint { 0%,100% { transform: translateY(-6px) scale(0.85); opacity: 0.45 } 50% { transform: translateY(6px) scale(1.12); opacity: 0.95 } }`}</style>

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

      {/* 피날레 — 온 미끄럼길이 무지개로(세상 변화는 셸 clear가 이어받는다) */}
      {cleared && (
        <div
          data-fx="slide-clear"
          className="pointer-events-none absolute inset-0 z-30"
          style={{ background: "linear-gradient(160deg, hsl(48 100% 70% / 0.25), hsl(200 90% 62% / 0.2) 50%, hsl(320 90% 68% / 0.28))" }}
          aria-hidden
        />
      )}
    </div>
  );
});

SlideGame.displayName = "SlideGame";
