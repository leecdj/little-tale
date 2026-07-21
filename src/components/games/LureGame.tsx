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
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import {
  createLureState,
  tick,
  dropAcorn,
  isCleared,
  progress01,
  LURE_TARGET,
  SQUIRREL_R,
  type LureState,
} from "./lureEngine";
import { idleBob } from "./juiceMath";
import { useGameSprites, type GameSpriteKey, type LureArt } from "./gameAssets";
import { unlockGameAudio, sfxStar, sfxClear } from "./gameAudio";
import { startGameMusic, stopGameMusic, setMusicIntensity } from "./gameMusic";

type LureGameProps = {
  onClear: () => void;
  onSkip: () => void;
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

export const LureGame = memo(({ onClear, onSkip, lureArt }: LureGameProps) => {
  const reduced = useReducedMotion();
  const stateRef = useRef<LureState>(createLureState());
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const clearedRef = useRef(false);
  const boxRef = useRef<HTMLDivElement | null>(null);

  const [snapshot, setSnapshot] = useState<LureState>(stateRef.current);
  const [hearts, setHearts] = useState<{ id: number; x: number; y: number }[]>([]);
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
      const last = lastTsRef.current;
      lastTsRef.current = ts;
      const dt = last === null ? 16.67 : Math.min(48, ts - last);

      const prev = stateRef.current;
      const next = tick(prev, dt);
      stateRef.current = next;

      // 먹는 순간 하트 연출 + 부드러운 소리
      if (next.justFed.length > 0) {
        const born = next.justFed.map((f, i) => ({ id: heartSeq + i, x: f.x, y: f.y }));
        heartSeq += born.length;
        setHearts((h) => [...h.slice(-6), ...born]);
        sfxStar(1.15);
      }

      setMusicIntensity(progress01(next));
      setSnapshot(next);

      if (!clearedRef.current && isCleared(next)) {
        clearedRef.current = true;
        sfxClear();
        setCleared(true);
        // 다람쥐들이 모인 걸 잠깐 보여준 뒤 이야기로(잔잔)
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

  const { t, squirrels, acorns, befriended } = snapshot;
  const approaching = squirrels.filter((s) => s.phase === "approaching").length;
  const sqSize = 15; // 다람쥐 크기(화면 폭 %)

  return (
    <div
      ref={boxRef}
      onPointerDown={handleTap}
      role="button"
      tabIndex={0}
      aria-label="도토리를 놓아 다람쥐와 친해지기"
      className="relative h-full w-full select-none overflow-hidden"
      style={{ background: "linear-gradient(to bottom, hsl(120 30% 55%) 0%, hsl(110 32% 48%) 40%, hsl(90 38% 42%) 72%, hsl(70 42% 38%) 100%)" }}
    >
      {/* 프로브 — 비액션 축(대상 반응성·유대 진전) */}
      <span data-game-probe="lure" data-befriended={befriended} data-approaching={approaching} data-t={Math.round(t)} className="hidden" aria-hidden />

      {/* 숲 캐노피 그림자 + 빛 웅덩이(깊이감) */}
      <div className="pointer-events-none absolute inset-0 z-0" style={{ background: "radial-gradient(70% 45% at 50% 8%, hsl(90 40% 30% / 0.45), transparent 70%), radial-gradient(55% 35% at 50% 100%, hsl(45 55% 60% / 0.35), transparent 70%)" }} />

      {/* 진행 표시: 친구가 된 다람쥐 칸 */}
      <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center gap-1.5 px-4">
        {Array.from({ length: LURE_TARGET }, (_, i) => (
          <span
            key={i}
            className={`text-xl transition-transform ${i < befriended ? "scale-110" : "opacity-40 grayscale"}`}
          >
            {i < befriended ? "💛" : "🐿️"}
          </span>
        ))}
      </div>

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

      {/* ── 놓인 도토리 ── */}
      {acorns.map((a) =>
        a.taken ? null : (
          <span
            key={a.id}
            className="pointer-events-none absolute z-10"
            style={{ left: `${a.x}%`, bottom: `${a.y}%`, width: "7%", aspectRatio: "1", transform: "translate(-50%, 50%)" }}
          >
            {foodSprite ? (
              <img src={foodSprite.src} alt="" draggable={false} className="h-full w-full object-contain" style={{ filter: "drop-shadow(0 0 6px hsl(45 90% 70% / 0.7))" }} />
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
              width: `${sqSize}%`,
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
            className="pointer-events-none absolute z-30 text-2xl"
            style={{ left: `${h.x}%`, bottom: `${h.y}%`, transform: "translate(-50%, 0)", animation: "lureHeart 1s ease-out forwards" }}
          >
            💛
          </span>
        ))}
      <style>{`@keyframes lureHeart { 0% { opacity: 0; transform: translate(-50%, 0) scale(0.5); } 25% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -40px) scale(1.1); } }`}</style>

      {/* 피날레 — 다 친구가 됐어(잔잔). 셸 clearTone=gentle이라 confetti 없음 */}
      {cleared && (
        <div data-fx="gathered" className="pointer-events-none absolute inset-x-0 bottom-[22%] z-20 text-center text-lg font-bold text-[hsl(var(--paper))]" style={{ textShadow: "0 2px 8px hsl(90 40% 15% / 0.6)" }}>
          다람쥐 가족이 다 모였어!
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

LureGame.displayName = "LureGame";
