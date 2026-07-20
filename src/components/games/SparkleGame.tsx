/**
 * [게임 G-sparkle] 반짝이 팡 — 렌더 + 입력.
 * 로직은 `sparkleEngine.ts`(순수). 여기는 rAF 루프와 연출만.
 * 스킬: .claude/skills/game-design
 *
 * ## 이전 게임과 무엇이 다른가 (게임마다 달라야 함 — 스킬)
 * - 배경: 낮 하늘(pop·dodge) → **어스름/밤** — 반짝이가 빛나게
 * - 움직임: 흐름/스크롤 → **사방으로 통통 튐**(물리 반사)
 * - 캐릭터: 있음 → **없음**. 세상을 직접 손가락으로 만진다
 * - 피날레: 없음 → **무지개 생성**(세상이 화사해진다)
 *
 * ## 재사용
 * `BurstFx`(톡=폭발), `GameStage` 셸. juiceMath는 캐릭터가 없어 idle 불필요.
 */
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import {
  createSparkleState,
  tick,
  popAt,
  isCleared,
  SPARKLE_TARGET,
  SPARKLE_R,
  COMBO_MAX,
  type SparkleState,
} from "./sparkleEngine";
import { BurstFx, type Burst } from "./BurstFx";
import { unlockGameAudio, sfxStar, sfxClear } from "./gameAudio";
import { startGameMusic, stopGameMusic, setMusicIntensity, setMusicTempo } from "./gameMusic";

type SparkleGameProps = {
  onClear: () => void;
  onSkip: () => void;
  characterSrc?: string;
};

/** 배경에서 조용히 깜빡이는 별(살아있는 세상 — 매 2초 변화) */
const BG_STARS = Array.from({ length: 14 }, (_, i) => ({
  x: (i * 37) % 100,
  y: 6 + ((i * 53) % 70),
  d: 1.6 + ((i * 7) % 5) * 0.4, // 깜빡임 주기(s)
  s: 4 + ((i * 3) % 4), // 크기(px)
}));

export const SparkleGame = memo(({ onClear, onSkip }: SparkleGameProps) => {
  const reduced = useReducedMotion();
  const stateRef = useRef<SparkleState>(createSparkleState());
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const clearedRef = useRef(false);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const burstIdRef = useRef(0);
  const popAtRef = useRef(-9999);

  const [snapshot, setSnapshot] = useState<SparkleState>(stateRef.current);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    unlockGameAudio();
    startGameMusic();
    return stopGameMusic;
  }, []);

  const handleTap = useCallback((e: React.PointerEvent) => {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box) return;
    // 화면 좌표 → 게임 좌표(%). y는 아래가 0
    const px = ((e.clientX - box.left) / box.width) * 100;
    const py = ((box.bottom - e.clientY) / box.height) * 100;

    const before = stateRef.current.popped;
    const next = popAt(stateRef.current, px, py);
    stateRef.current = next;
    if (next.popped > before) {
      popAtRef.current = next.t;
      const born = next.justPopped.map((p, i) => ({
        id: burstIdRef.current + i,
        xPct: p.x,
        yPct: p.y,
        combo: p.combo,
      }));
      burstIdRef.current += born.length;
      setBursts((b) => [...b.slice(-5), ...born]);
      sfxStar(1 + Math.min(COMBO_MAX, next.combo) * 0.06);
      // justPopped는 연출로 소비했으니 비운다
      stateRef.current = { ...next, justPopped: [] };
      setSnapshot(stateRef.current);
    }
  }, []);

  useEffect(() => {
    const loop = (ts: number) => {
      const last = lastTsRef.current;
      lastTsRef.current = ts;
      const dt = last === null ? 16.67 : Math.min(48, ts - last);

      stateRef.current = tick(stateRef.current, dt);
      const next = stateRef.current;

      const f = next.popped / SPARKLE_TARGET;
      setMusicIntensity(Math.min(1, f));
      setMusicTempo(1 + f * 0.25);

      setSnapshot(next);

      if (!clearedRef.current && isCleared(next)) {
        clearedRef.current = true;
        sfxClear();
        setCleared(true); // 무지개 피날레
        // 피날레를 잠깐 보여준 뒤 이야기로
        window.setTimeout(() => onClear(), 1600);
        return;
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [onClear]);

  const { t, popped, sparkles } = snapshot;
  // 톡 직후 화면이 살짝 밝아진다(콤보 신호)
  const sincePop = t - popAtRef.current;
  const flash = !reduced && sincePop < 140 ? (1 - sincePop / 140) * 0.16 : 0;

  return (
    <div
      ref={boxRef}
      onPointerDown={handleTap}
      role="button"
      tabIndex={0}
      aria-label="반짝이를 톡 눌러 터뜨리기"
      className="relative h-full w-full select-none overflow-hidden bg-gradient-to-b from-[hsl(var(--ink)/0.85)] via-[hsl(var(--primary)/0.45)] to-[hsl(var(--accent)/0.4)]"
    >
      {/* 계측 프로브 — 하네스가 "터뜨린 순간"을 읽는 통로(M2) */}
      <span data-game-probe="sparkle" data-popped={popped} data-combo={snapshot.combo} data-t={Math.round(t)} className="hidden" aria-hidden />

      {/* 진행 표시: 터뜨린 반짝이 칸 */}
      <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center gap-1.5 px-4">
        {Array.from({ length: SPARKLE_TARGET }, (_, i) => (
          <span
            key={i}
            className={`h-4 w-4 rounded-full border-2 border-[hsl(var(--paper)/0.7)] transition-colors ${
              i < popped ? "bg-[hsl(var(--peach))]" : "bg-[hsl(var(--paper)/0.2)]"
            }`}
          />
        ))}
      </div>

      {/* 살아있는 세상 — 배경 별이 조용히 깜빡인다 */}
      {!reduced &&
        BG_STARS.map((st, i) => (
          <span
            key={`bg-${i}`}
            className="pointer-events-none absolute rounded-full bg-[hsl(var(--paper))]"
            style={{
              left: `${st.x}%`,
              bottom: `${st.y}%`,
              width: `${st.s}px`,
              height: `${st.s}px`,
              opacity: 0.3 + 0.5 * (0.5 + 0.5 * Math.sin(t / (st.d * 1000) * Math.PI * 2 + i)),
            }}
          />
        ))}

      {/* 성공 플래시 */}
      {flash > 0 && <div data-fx="flash" className="pointer-events-none absolute inset-0 z-10 bg-[hsl(var(--paper))]" style={{ opacity: flash }} />}

      {/* ── 통통 튀는 반짝이 ── */}
      {sparkles.map((sp) => {
        if (sp.popped) return null;
        const size = SPARKLE_R * 2;
        const spin = reduced ? 0 : Math.sin(t / 500 + sp.phase) * 18;
        const twinkle = reduced ? 1 : 0.85 + 0.15 * Math.sin(t / 260 + sp.phase);
        return (
          <span
            key={sp.id}
            data-sparkle={sp.id}
            className="pointer-events-none absolute z-10 flex items-center justify-center"
            style={{
              left: `${sp.x}%`,
              bottom: `${sp.y}%`,
              width: `${size}%`,
              aspectRatio: "1",
              transform: `translate(-50%, 50%) rotate(${spin}deg) scale(${twinkle})`,
              filter: "drop-shadow(0 0 8px hsl(var(--peach)/0.8))",
            }}
          >
            <span className="text-[2.2rem] leading-none">✨</span>
          </span>
        );
      })}

      {/* 터짐 연출 — 톡 하면 펑 */}
      <BurstFx bursts={reduced ? [] : bursts} />

      {/* ── 무지개 피날레 — 다 터뜨리면 세상이 화사해진다 ── */}
      {cleared && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
          <div
            className="h-[70%] w-[140%] rounded-t-full opacity-0"
            style={{
              background:
                "linear-gradient(to top, transparent 55%, hsl(0 80% 75%) 58%, hsl(35 85% 75%) 63%, hsl(55 85% 78%) 68%, hsl(140 55% 75%) 73%, hsl(200 70% 78%) 78%, hsl(265 60% 80%) 83%, transparent 86%)",
              animation: reduced ? undefined : "sparkleRainbow 1.4s ease-out forwards",
            }}
          />
          <style>{`@keyframes sparkleRainbow { 0% { opacity: 0; transform: translateY(30%) scale(0.7); } 100% { opacity: 0.9; transform: translateY(0) scale(1); } }`}</style>
        </div>
      )}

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
    </div>
  );
});

SparkleGame.displayName = "SparkleGame";
