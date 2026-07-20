/**
 * [게임 G5] 살펴보기(찾기) — 렌더 + 입력.
 * 로직은 `findEngine.ts`(순수). 여기는 rAF 루프와 연출만.
 *
 * ## pop·dodge와 무엇이 다른가
 * 위협도 실패도 없다. 목표물이 은신처에서 잠깐 얼굴을 내밀면(반짝) 탭해서 찾는다.
 * 아이가 자기 속도로 **관찰**한다 — 액션이 아니라 살펴보기(Q2 낌새). 리서치 §7.
 *
 * ## 재사용
 * - `BurstFx`: 찾은 순간 터짐(pop·dodge와 공용, data-fx로 하네스가 계측)
 * - `juiceMath.idleBob`: 마스코트가 숨 쉰다(생명감 M1)
 * - `GameStage` 셸 · `useGameBackgrounds` 배경
 *
 * ## 프로토타입 표기
 * 은신처·목표물을 **CSS로 그린다**(테마 아트 없음) — dodge가 rock으로 시작했듯.
 * 조합별 테마 아트(덤불·낙엽더미·클로버…)는 에셋 오버라이드(로스터 §2)에서.
 */
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import {
  createFindState,
  tick,
  tapSpot,
  visibleTargetAtSpot,
  isCleared,
  FIND_TARGET,
  FIND_COMBO_MAX,
  type FindState,
} from "./findEngine";
import { idleBob } from "./juiceMath";
import { BurstFx, type Burst } from "./BurstFx";
import { unlockGameAudio, sfxStar, sfxClear } from "./gameAudio";
import { startGameMusic, stopGameMusic, setMusicIntensity, setMusicTempo } from "./gameMusic";
import { useGameBackgrounds, type LoadedSprite } from "./gameAssets";
import { cutoutSprite } from "./spriteCutout";

/** 바닥 밴드 높이(화면%) */
const FLOOR_H = 20;

/**
 * 은신처 6곳의 위치(화면 %, 좌하단 기준). 장면 중단(하늘도 바닥도 아닌)에 흩어 둔다.
 * findEngine의 SPOT_COUNT(6)와 개수가 맞아야 한다.
 */
const SPOTS: { x: number; y: number }[] = [
  { x: 16, y: 30 },
  { x: 38, y: 44 },
  { x: 60, y: 32 },
  { x: 82, y: 46 },
  { x: 28, y: 58 },
  { x: 72, y: 60 },
];

type FindGameProps = {
  onClear: () => void;
  onSkip: () => void;
  characterSrc?: string;
};

export const FindGame = memo(({ onClear, onSkip, characterSrc }: FindGameProps) => {
  const reduced = useReducedMotion();
  const stateRef = useRef<FindState>(createFindState());
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const clearedRef = useRef(false);
  const burstIdRef = useRef(0);
  const foundAtRef = useRef(-9999);

  const [snapshot, setSnapshot] = useState<FindState>(stateRef.current);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [hero, setHero] = useState<LoadedSprite | null>(null);

  const bg = useGameBackgrounds();

  useEffect(() => {
    unlockGameAudio();
    startGameMusic();
    return stopGameMusic;
  }, []);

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

  const handleTapSpot = useCallback(
    (spot: number) => {
      const before = stateRef.current.found;
      const next = tapSpot(stateRef.current, spot);
      stateRef.current = next;
      if (next.found > before) {
        foundAtRef.current = next.t;
        const pos = SPOTS[spot];
        const id = ++burstIdRef.current;
        setBursts((b) => [...b.slice(-4), { id, xPct: pos.x, yPct: pos.y, combo: next.combo }]);
        sfxStar(1 + Math.min(FIND_COMBO_MAX, next.combo) * 0.06);
        setSnapshot(next);
      }
    },
    [],
  );

  useEffect(() => {
    const loop = (ts: number) => {
      const last = lastTsRef.current;
      lastTsRef.current = ts;
      const dt = last === null ? 16.67 : Math.min(48, ts - last);

      stateRef.current = tick(stateRef.current, dt);
      const next = stateRef.current;

      const f = next.found / FIND_TARGET;
      setMusicIntensity(Math.min(1, f));
      setMusicTempo(1 + f * 0.2);

      setSnapshot(next);

      if (!clearedRef.current && isCleared(next)) {
        clearedRef.current = true;
        sfxClear();
        onClear();
        return;
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [onClear]);

  const { t, found } = snapshot;
  // 마스코트 idle — 서 있어도 숨 쉰다(생명감 M1)
  const bobPx = reduced ? 0 : idleBob(t, 3, 1000);
  // 찾은 직후 살짝 반짝이는 화면(콤보 신호)
  const sinceFound = t - foundAtRef.current;
  const flash = !reduced && sinceFound < 160 ? (1 - sinceFound / 160) * 0.1 : 0;

  return (
    <div className="relative h-full w-full select-none overflow-hidden bg-gradient-to-b from-[hsl(var(--sky))] via-[hsl(var(--accent)/0.4)] to-[hsl(var(--peach)/0.4)]">
      {/* 계측 프로브 — 하네스가 "찾은 순간"을 읽는 통로(M2). 화면에 안 그린다 */}
      <span
        data-game-probe="find"
        data-found={found}
        data-combo={snapshot.combo}
        data-t={Math.round(t)}
        className="hidden"
        aria-hidden
      />

      {/* 진행 표시: 찾은 목표물 칸 */}
      <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center gap-1.5 px-4">
        {Array.from({ length: FIND_TARGET }, (_, i) => (
          <span
            key={i}
            className={`h-4 w-4 rounded-full border-2 border-[hsl(var(--paper))] transition-colors ${
              i < found ? "bg-[hsl(var(--peach))]" : "bg-[hsl(var(--paper)/0.35)]"
            }`}
          />
        ))}
      </div>

      {/* 배경 언덕 */}
      {bg.mid && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 opacity-50"
          style={{
            height: `${FLOOR_H + 20}%`,
            backgroundImage: `url(${bg.mid.src})`,
            backgroundRepeat: "repeat-x",
            backgroundSize: "auto 100%",
          }}
        />
      )}

      {/* 성공 반짝 */}
      {flash > 0 && (
        <div data-fx="flash" className="pointer-events-none absolute inset-0 z-10 bg-[hsl(var(--paper))]" style={{ opacity: flash }} />
      )}

      {/* ── 은신처 6곳 + peek 중인 목표물 ──
          은신처는 항상 보이는 덤불(탭 대상). 목표물이 그 자리에 보일 때만 반짝이 뜬다. */}
      {SPOTS.map((pos, i) => {
        const visible = visibleTargetAtSpot(snapshot, i) !== null;
        return (
          <button
            key={i}
            type="button"
            data-spot={i}
            data-visible={visible ? "1" : "0"}
            onPointerDown={() => handleTapSpot(i)}
            className="absolute z-10 flex items-end justify-center"
            style={{
              left: `${pos.x}%`,
              bottom: `${pos.y}%`,
              width: "18%",
              height: "16%",
              transform: "translate(-50%, 50%)",
            }}
            aria-label="살펴보기"
          >
            {/* 덤불(은신처) */}
            <span className="absolute bottom-0 h-[62%] w-full rounded-[45%] bg-[hsl(var(--mint))] shadow-[inset_0_-4px_0_hsl(var(--ink)/0.08)]" />
            {/* peek 중인 목표물 — 반짝. 보일 때만 위로 쏙 올라온다 */}
            <span
              data-target={visible ? "1" : "0"}
              className="absolute bottom-[45%] block text-4xl transition-all duration-200"
              style={{
                opacity: visible ? 1 : 0,
                transform: visible ? "translateY(0) scale(1)" : "translateY(30%) scale(0.3)",
                filter: "drop-shadow(0 2px 4px hsl(var(--ink)/0.25))",
              }}
            >
              ✨
            </span>
          </button>
        );
      })}

      {/* 터짐 — 찾은 순간 */}
      <BurstFx bursts={reduced ? [] : bursts} />

      {/* ── 마스코트: 장면 왼쪽에서 숨 쉬며 지켜본다(생명감) ── */}
      <div
        data-hero="stand"
        className="pointer-events-none absolute bottom-0 left-2 z-10"
        style={{
          height: "22%",
          transform: `translateY(${-bobPx}px)`,
          transformOrigin: "bottom center",
        }}
      >
        {hero ? (
          <img src={hero.src} alt="" draggable={false} className="h-full w-auto" />
        ) : (
          <div className="aspect-[3/4] h-full rounded-2xl bg-[hsl(var(--peach))]" />
        )}
      </div>

      {/* 바닥 */}
      <div className="absolute inset-x-0 bottom-0 z-0 bg-[hsl(var(--mint))]" style={{ height: `${FLOOR_H}%` }}>
        {bg.ground && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: `url(${bg.ground.src})`,
              backgroundRepeat: "repeat-x",
              backgroundSize: "auto 100%",
            }}
          />
        )}
      </div>

      {/* 건너뛰기 — 갇히지 않을 출구 */}
      <button
        type="button"
        onPointerDown={onSkip}
        className="absolute right-3 top-10 z-30 rounded-full bg-[hsl(var(--paper)/0.85)] px-4 py-2 text-sm font-bold text-[hsl(var(--ink-soft))] shadow"
      >
        건너뛰기 ⏭
      </button>
    </div>
  );
});

FindGame.displayName = "FindGame";
