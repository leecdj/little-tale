/**
 * [게임 G8-leaf] 낙엽 모으기 — 렌더 + 입력. 로직은 `leafEngine.ts`(순수).
 * 스킬: .claude/skills/game-design · 리서치 검증(2026-07-23): 쓸기(sweep)·동적 낙엽·바람 돌풍.
 *
 * ## 이전 게임과 무엇이 다른가 (게임마다 달라야 함 — 스킬)
 * - 조작: **쓸기(스와이프)** — 손가락 지나간 반경의 낙엽이 중앙 더미로 딸려온다. 로스터 유일 비-탭.
 * - 카메라·색감: 따뜻한 가을 단풍 언덕(catch 밝은 소풍 초록·echo 어둠과 정반대).
 * - 감정: 반응(catch)이 아니라 **명상 축조**(내 손으로 낙엽 산을 쌓는다).
 */
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import {
  createLeafState,
  tick,
  sweepAt,
  isCleared,
  progress01,
  LEAF_TARGET,
  COMBO_MAX,
  type LeafState,
} from "./leafEngine";
import { BurstFx, type Burst } from "./BurstFx";
import { SkipButton } from "./SkipButton";
import { aspectOf } from "./hitGeometry";
import { ComboBadge } from "./ComboBadge";
import { GAME_FULLBG_SRC, useGameSprites, type GameSpriteKey, type LeafArt } from "./gameAssets";
import { unlockGameAudio, sfxStar, sfxClear, sfxBomb } from "./gameAudio";
import { startGameMusic, stopGameMusic, setMusicIntensity, setMusicTempo } from "./gameMusic";

type LeafGameProps = {
  /** 아이의 화면이 되었는가(포털이 걷혔나). false면 시뮬레이션을 멈춘다 —
   *  근거·실측은 `GameStage`의 `GameComponentProps.active` 주석. 기본 true(데모·테스트 호환) */
  active?: boolean;
  onClear: () => void;
  onSkip: () => void;
  /** 화면 글자의 언어 — 셸이 서버 판정값(`chatLanguage`)을 내려 준다. 없으면 한국어. */
  language?: string;
  characterSrc?: string;
  /** 슬롯 스킨(ST-E) — 배경·낙엽 스프라이트들. 없으면 단풍 언덕·오색 낙엽 */
  leafArt?: LeafArt;
};

/** 시연 구간(ms) — 이 사이 AI가 좌→우로 쓸어 몇 장 모은다. 손이 따라간다. */

/** 종류별 기본 낙엽 스프라이트 */
const DEFAULT_LEAVES: GameSpriteKey[] = ["leafRed", "leafOrange", "leafGold"];

export const LeafGame = memo(({ active = true, onClear, onSkip, leafArt, language }: LeafGameProps) => {
  // 루프가 매 프레임 읽는 최신 active. **effect 의존성으로 넣지 않는다** —
  // 넣으면 포털이 걷힐 때 effect가 재생성돼 음악·rAF가 다시 시작된다.
  const activeRef = useRef(active);
  activeRef.current = active;
  const reduced = useReducedMotion();
  const stateRef = useRef<LeafState>(createLeafState());
  const rafRef = useRef<number | null>(null);
  // [GAM-P2-002] 피날레→onClear 지연 타이머 — 언마운트 시 거둔다(아래 cleanup).
  const clearTimerRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const clearedRef = useRef(false);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const burstIdRef = useRef(0);
  const gustAtRef = useRef(-9999);
  const sweepingRef = useRef(false); // 손가락이 눌린 채 드래그 중
  const lastSweepRef = useRef<{ x: number; y: number } | null>(null);

  const [snapshot, setSnapshot] = useState<LeafState>(stateRef.current);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [cleared, setCleared] = useState(false);

  const leafKeys = leafArt?.leaves ?? DEFAULT_LEAVES;
  const spriteKeys = useRef<GameSpriteKey[]>(leafKeys).current;
  const art = useGameSprites(spriteKeys);
  const bgSrc = GAME_FULLBG_SRC[leafArt?.bg ?? "autumnHill"];
  const spriteFor = (kind: number) => art[leafKeys[kind % leafKeys.length]];

  useEffect(() => {
    unlockGameAudio();
    startGameMusic();
    return stopGameMusic;
  }, []);

  // aspect는 px/py를 재는 그 사각형에서 함께 나온다 — 추가 레이아웃 읽기 0(hitGeometry.ts 참조)
  const applySweep = useCallback((px: number, py: number, aspect: number) => {
    const before = stateRef.current;
    const next = sweepAt(before, px, py, aspect);
    if (next.justGathered.length > before.justGathered.length) {
      const p = next.justGathered[next.justGathered.length - 1];
      const id = ++burstIdRef.current;
      setBursts((b) => [...b.slice(-5), { id, xPct: p.x, yPct: p.y, combo: p.combo }]);
      // 바스락 — 콤보가 쌓일수록 피치가 올라간다
      sfxStar(0.9 + Math.min(COMBO_MAX, next.combo) * 0.06);
      stateRef.current = { ...next, justGathered: [] };
    } else {
      stateRef.current = next;
    }
    setSnapshot(stateRef.current);
  }, []);

  const coords = useCallback((e: React.PointerEvent) => {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box) return null;
    return {
      px: ((e.clientX - box.left) / box.width) * 100,
      py: ((box.bottom - e.clientY) / box.height) * 100,
      aspect: aspectOf(box),
    };
  }, []);

  const onDown = useCallback(
    (e: React.PointerEvent) => {
      if (clearedRef.current) return;
      const c = coords(e);
      if (!c) return;
      sweepingRef.current = true;
      lastSweepRef.current = { x: c.px, y: c.py };
      applySweep(c.px, c.py, c.aspect);
    },
    [applySweep, coords],
  );

  const onMove = useCallback(
    (e: React.PointerEvent) => {
      if (!sweepingRef.current || clearedRef.current) return;
      const c = coords(e);
      if (!c) return;
      const last = lastSweepRef.current;
      // 관대한 거리 스로틀 — 손가락이 ~3% 움직일 때마다 쓴다(연속 스윕 궤적)
      if (!last || Math.hypot(c.px - last.x, c.py - last.y) >= 3) {
        lastSweepRef.current = { x: c.px, y: c.py };
        applySweep(c.px, c.py, c.aspect);
      }
    },
    [applySweep, coords],
  );

  const onUp = useCallback(() => {
    sweepingRef.current = false;
    lastSweepRef.current = null;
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
      let next = stateRef.current;

      if (next.justGust.length > 0) {
        gustAtRef.current = next.t;
        sfxBomb(); // 부드러운 바람 — 벌 아님(다시 쓸면 회복)
      }


      const f = progress01(next);
      setMusicIntensity(f);
      setMusicTempo(1 + f * 0.25);
      setSnapshot(next);

      if (!clearedRef.current && isCleared(next)) {
        clearedRef.current = true;
        sfxClear();
        setCleared(true); // 풍덩 피날레
        clearTimerRef.current = window.setTimeout(() => onClear(), 1700);
        return;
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
  }, [onClear, applySweep]);

  const { t, gathered, combo, leaves } = snapshot;
  const litFrac = progress01(snapshot);
  const sinceGust = t - gustAtRef.current;
  const gustK = !reduced && sinceGust < 400 ? 1 - sinceGust / 400 : 0;
  // 온보딩 큐 — 좌→우로 흐르는 맥동이 **쓸기 제스처 자체**를 몸으로 보여준다(로스터 유일 비-탭).
  //   **첫 성공까지** 켜 둔다(2026-08-13 편집장 피드백: "진입할 때 뭘 해야 할지 몰라 당황").
  //   옛 `t < 3400`은 멈춰 있던 아이에게서 3.4초 뒤 유일한 단서를 걷어갔다 —
  //   여기선 특히 치명적이다. 조작이 탭이 아니라서 **큐가 없으면 추측할 방법이 없다.**
  //   ⚠️ 주석이 말하던 "검지 손"은 2026-07-23에 폐기됐다(AI 시연 금지). 실제 연출은 맥동뿐이다.
  const showSweepHint = snapshot.gathered === 0;
  const sweepHintX = 26 + (((t % 1500) / 1500) * 48);

  return (
    <div
      ref={boxRef}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerLeave={onUp}
      role="button"
      tabIndex={0}
      aria-label="낙엽을 손가락으로 쓸어 가운데로 모으기"
      className="relative h-full w-full select-none overflow-hidden"
      style={{ backgroundColor: "hsl(28 55% 60%)", touchAction: "none" }}
    >
      {/* 배경 — 단풍 언덕(vivid 가을). inset -4%로 크레용 가장자리를 화면 밖으로 */}
      <div className="pointer-events-none absolute inset-[-4%] z-0 bg-cover bg-center" style={{ backgroundImage: `url(${bgSrc})` }} aria-hidden />

      {/* 계측 프로브 — 하네스가 "모은 순간"을 읽는 통로 */}
      <span data-game-probe="leaf" data-gathered={gathered} data-combo={combo} data-t={Math.round(t)} className="hidden" aria-hidden />

      {/* 진행 표시: 채움 게이지(더미가 얼마나 찼나) */}
      <div className="pointer-events-none absolute inset-x-6 top-4 z-20 h-4 overflow-hidden rounded-full bg-[hsl(var(--paper)/0.35)]">
        <div className="h-full rounded-full bg-[hsl(28_85%_55%)] transition-[width] duration-200" style={{ width: `${Math.round(litFrac * 100)}%` }} />
      </div>

      {/* 연속 성공 배지 */}
      <ComboBadge combo={combo} />

      {/* ── 흩날리는 낙엽(쓸기 타깃) ── */}
      {leaves.map((lf) => {
        const sp = spriteFor(lf.kind);
        return (
          <span
            key={`leaf-${lf.id}`}
            data-leaf={lf.id}
            className="pointer-events-none absolute z-10"
            style={{
              left: `${lf.x}%`,
              bottom: `${lf.y}%`,
              width: "11%",
              aspectRatio: "1",
              transform: `translate(-50%, 50%) rotate(${reduced ? 0 : Math.sin(lf.phase) * 40}deg)`,
              filter: "drop-shadow(0 3px 5px hsl(28 40% 25% / 0.3))",
            }}
          >
            {sp ? <img src={sp.src} alt="" draggable={false} className="h-full w-full object-contain" /> : <span className="block h-full w-full rounded-full bg-[hsl(24_80%_55%)]" />}
          </span>
        );
      })}

      {/* ── 낙엽 더미(하단 중앙) — 모을수록 커진다(세상 변화) ── */}
      <div
        className="pointer-events-none absolute bottom-0 left-1/2 z-[11]"
        style={{ transform: `translateX(-50%) translateX(${gustK ? Math.sin(sinceGust / 18) * gustK * 4 : 0}%)`, width: "56%", height: `${8 + litFrac * 26}%` }}
        aria-hidden
      >
        {/* 더미 = 모은 수만큼 낙엽이 무더기로 쌓임(결정적 배치, 아래가 넓은 산) */}
        {Array.from({ length: gathered }, (_, i) => {
          const sp = spriteFor(i);
          const row = Math.floor(i / 6);
          const col = i % 6;
          const lx = 12 + col * 15 + (row % 2) * 6;
          const ly = 6 + row * 16;
          return (
            <span
              key={`pile-${i}`}
              className="absolute"
              style={{ left: `${lx}%`, bottom: `${ly}%`, width: "22%", aspectRatio: "1", transform: `translateX(-50%) rotate(${(i * 47) % 360}deg)` }}
            >
              {sp ? <img src={sp.src} alt="" draggable={false} className="h-full w-full object-contain" /> : null}
            </span>
          );
        })}
      </div>

      {/* 쓸어 모은 반짝 — BurstFx */}
      <BurstFx bursts={reduced ? [] : bursts} />

      {/* 바람 돌풍 — 화면을 스치는 바람(벌 아님, 다시 쓸면 회복) */}
      {gustK > 0 && (
        <div data-fx="gust" className="pointer-events-none absolute inset-0 z-[12]" style={{ background: "linear-gradient(105deg, transparent 40%, hsl(35 60% 85% / 0.3) 50%, transparent 60%)", opacity: gustK }} aria-hidden />
      )}

      {/* 건너뛰기 — 갇히지 않을 출구(3초 뒤 조용히). 공통 컴포넌트 */}
      <SkipButton onSkip={onSkip} language={language} />

      {/* 온보딩 손(§13.4) — 시연 구간 좌→우 스윕 아크를 따라간다(쓸기 시범, 누르지 않음) */}
      {showSweepHint && !reduced && (
        <div className="pointer-events-none absolute z-[9]" style={{ left: `${sweepHintX}%`, bottom: `${55}%`, transform: "translate(-50%, 50%)" }} aria-hidden>
          <span className="block h-20 w-20 rounded-full" style={{ background: "radial-gradient(circle, hsl(48 100% 80% / 0.62) 0%, hsl(48 100% 72% / 0.16) 44%, transparent 70%)", animation: "ttGlow 1.5s ease-in-out infinite" }} />
        </div>
      )}
      <style>{`@keyframes ttGlow { 0%,100% { transform: scale(0.82); opacity: 0.5 } 50% { transform: scale(1.12); opacity: 0.95 } }`}</style>

      {/* 피날레 — 풍덩(세상 변화는 셸 clear가 이어받는다). 오색 잎 소용돌이 */}
      {cleared && <div data-fx="leaf-clear" className="pointer-events-none absolute inset-0 z-30 bg-[hsl(35_90%_75%/0.3)]" />}
    </div>
  );
});

LeafGame.displayName = "LeafGame";
