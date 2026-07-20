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
      className="relative h-full w-full select-none overflow-hidden"
      style={{ background: "linear-gradient(to bottom, hsl(250 55% 10%) 0%, hsl(258 50% 18%) 42%, hsl(272 45% 26%) 78%, hsl(285 42% 32%) 100%)" }}
    >
      {/* 계측 프로브 — 하네스가 "터뜨린 순간"을 읽는 통로(M2) */}
      <span data-game-probe="sparkle" data-popped={popped} data-combo={snapshot.combo} data-t={Math.round(t)} className="hidden" aria-hidden />

      {/* 밤하늘 성운 — 은은한 보라/파랑 빛 웅덩이(깊이감) */}
      <div className="pointer-events-none absolute inset-0 z-0" style={{ background: "radial-gradient(60% 40% at 25% 30%, hsl(280 60% 45% / 0.35), transparent 70%), radial-gradient(50% 35% at 80% 55%, hsl(210 70% 50% / 0.3), transparent 70%)" }} />
      {/* 달 — 부드럽게 빛난다 */}
      <div className="pointer-events-none absolute right-[14%] top-[10%] z-0 h-14 w-14 rounded-full" style={{ background: "radial-gradient(circle at 38% 35%, hsl(48 60% 96%), hsl(45 45% 82%) 70%, hsl(40 35% 72%))", boxShadow: "0 0 34px hsl(48 80% 88% / 0.65), 0 0 70px hsl(48 70% 80% / 0.35)" }} />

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

      {/* ── 통통 튀는 무지개 방울 ── (이모지 아님 — 빛나는 CSS 방울 + 반짝 glint) */}
      {sparkles.map((sp) => {
        if (sp.popped) return null;
        const size = SPARKLE_R * 2;
        const hue = (sp.id * 47) % 360; // 방울마다 무지갯빛
        const twinkle = reduced ? 1 : 0.9 + 0.1 * Math.sin(t / 260 + sp.phase);
        const glint = reduced ? 0 : Math.sin(t / 480 + sp.phase) * 28;
        return (
          <span
            key={sp.id}
            data-sparkle={sp.id}
            className="pointer-events-none absolute z-10"
            style={{
              left: `${sp.x}%`,
              bottom: `${sp.y}%`,
              width: `${size}%`,
              aspectRatio: "1",
              transform: `translate(-50%, 50%) scale(${twinkle})`,
            }}
          >
            {/* 방울 본체 — 무지갯빛 유리구슬 */}
            <span
              className="absolute inset-0 rounded-full"
              style={{
                background: `radial-gradient(circle at 34% 30%, hsl(0 0% 100% / 0.95) 0%, hsl(${hue} 90% 72% / 0.5) 46%, hsl(${hue} 85% 60% / 0.12) 100%)`,
                boxShadow: `0 0 16px hsl(${hue} 90% 70% / 0.75), inset 0 -5px 9px hsl(${hue} 80% 52% / 0.4), inset 3px 3px 7px hsl(0 0% 100% / 0.55)`,
              }}
            />
            {/* 반짝 glint — 4갈래 별빛 */}
            {!reduced && (
              <span
                className="absolute"
                style={{
                  left: "16%",
                  top: "12%",
                  width: "36%",
                  height: "36%",
                  background: "hsl(0 0% 100% / 0.92)",
                  clipPath: "polygon(50% 0, 58% 42%, 100% 50%, 58% 58%, 50% 100%, 42% 58%, 0 50%, 42% 42%)",
                  transform: `rotate(${glint}deg)`,
                }}
              />
            )}
          </span>
        );
      })}

      {/* 터짐 연출 — 톡 하면 펑 */}
      <BurstFx bursts={reduced ? [] : bursts} />

      {/* ── 무지개 피날레 — 진짜 무지개 아치가 떠오른다(세상 변화) ── */}
      {cleared && (
        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          <div
            data-fx="rainbow"
            className="absolute left-1/2 bottom-[6%]"
            style={{
              width: "175%",
              aspectRatio: "2 / 1",
              transform: "translateX(-50%)",
              background:
                "radial-gradient(circle at 50% 100%, transparent 0 44%, hsl(275 65% 72%) 44% 47%, hsl(235 72% 70%) 47% 50%, hsl(205 82% 67%) 50% 53%, hsl(140 58% 63%) 53% 56%, hsl(52 92% 67%) 56% 59%, hsl(28 92% 63%) 59% 62%, hsl(2 82% 64%) 62% 65%, transparent 65%)",
              filter: "drop-shadow(0 0 20px hsl(45 90% 78% / 0.5))",
              animation: reduced ? undefined : "sparkleRainbow 1.5s ease-out forwards",
            }}
          />
          <style>{`@keyframes sparkleRainbow { 0% { opacity: 0; transform: translateX(-50%) translateY(24%) scale(0.85); } 100% { opacity: 0.95; transform: translateX(-50%) translateY(0) scale(1); } }`}</style>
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
