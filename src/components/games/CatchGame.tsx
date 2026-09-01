/**
 * [게임 G7-catch] 소풍 잡기 — 렌더 + 입력. 로직은 `catchEngine.ts`(순수).
 * 스킬: .claude/skills/game-design · 리서치 검증(2026-07-23): 관대 판정·느린 상승·무벌 escape.
 *
 * ## 이전 게임과 무엇이 다른가 (게임마다 달라야 함 — 스킬)
 * - 조작: 바람에 위로 떠오르는 소풍 물건을 톡 **잡아** 하단 돗자리에 모은다. sparkle(벽반사·불사·
 *   조준팡)과 달리 **상승 escape + 하단 축적존 + 소풍상 피날레**로 벌린다.
 * - 카메라·색감: 밝은 소풍 언덕(초록·하늘) — 어둠 동굴(echo)·밤하늘(sparkle)과 정반대 톤.
 */
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import {
  createCatchState,
  tick,
  tapAt,
  isCleared,
  progress01,
  CATCH_TARGET,
  COMBO_MAX,
  type CatchState,
} from "./catchEngine";
import { BurstFx, type Burst } from "./BurstFx";
import { targetRim } from "./spriteLegibility";
import { SkipButton } from "./SkipButton";
import { aspectOf } from "./hitGeometry";
import { ComboBadge } from "./ComboBadge";
import { GAME_FULLBG_SRC, useGameSprites, type GameSpriteKey, type CatchArt } from "./gameAssets";
import { unlockGameAudio, sfxStar, sfxClear, sfxBomb } from "./gameAudio";
import { startGameMusic, stopGameMusic, setMusicIntensity, setMusicTempo } from "./gameMusic";

type CatchGameProps = {
  /** 아이의 화면이 되었는가(포털이 걷혔나). false면 시뮬레이션을 멈춘다 —
   *  근거·실측은 `GameStage`의 `GameComponentProps.active` 주석. 기본 true(데모·테스트 호환) */
  active?: boolean;
  onClear: () => void;
  onSkip: () => void;
  /** 화면 글자의 언어 — 셸이 서버 판정값(`chatLanguage`)을 내려 준다. 없으면 한국어. */
  language?: string;
  characterSrc?: string;
  /** 슬롯 스킨(ST-D) — 배경·물건 스프라이트들. 없으면 소풍 언덕·기본 물건 */
  catchArt?: CatchArt;
};

/** 첫 물건 AI 시연 길이(ms) — 손이 그 물건을 가리키다 톡. 이 뒤부터 아이가 직접(ST-O §13.4) */

/** 종류(kind)별 기본 물건 스프라이트 — 슬롯이 catchArt.items로 덮는다 */
const DEFAULT_ITEMS: GameSpriteKey[] = ["sandwich", "picnicApple", "juiceCup"];

/** 돗자리 한 줄에 놓이는 최대 자리 수 — 이보다 많으면 뒷줄로 넘어간다 */
const MAT_ROW_MAX = 8;

/**
 * i번째 자리가 돗자리 어디에 놓이는가(축적존 기준 %).
 *
 * ## 왜 줄을 나누나 (검수 2026-07-26)
 * 옛 코드는 개수와 무관하게 **한 줄**에 `12 + i*76/(N-1)`로 깔았다. CATCH_TARGET을
 * 10→16으로 올리자 간격이 8.4%→5.1%로 줄어 자리(7%)·물건(9%)이 **서로 겹쳐 사슬**이 됐다
 * — 장애물 간격 때와 똑같은 단위 불일치(간격은 개수에 반비례, 크기는 고정)다.
 *
 * 지금은 8자리마다 뒷줄로 넘긴다. 간격이 10.9%로 돌아와 안 겹치고, 소풍상이
 * **한 줄에서 두 줄로 차오르는** 그림이 되어 "상이 가득 찬다"가 오히려 더 잘 보인다.
 * 뒷줄은 살짝 위·살짝 어긋나게 둬 격자가 아니라 차려놓은 상처럼 읽힌다.
 */
function matSpot(i: number): { lx: number; by: number } {
  const row = Math.floor(i / MAT_ROW_MAX);
  const col = i % MAT_ROW_MAX;
  const perRow = Math.min(MAT_ROW_MAX, CATCH_TARGET);
  const lx = 12 + (col * 76) / Math.max(1, perRow - 1) + (row % 2) * 4; // 뒷줄은 반 칸 어긋나게
  const by = 16 + row * 30; // 뒷줄이 위 — 돗자리에 깊이가 생긴다
  return { lx, by };
}

export const CatchGame = memo(({ active = true, onClear, onSkip, catchArt, language }: CatchGameProps) => {
  // 루프가 매 프레임 읽는 최신 active. **effect 의존성으로 넣지 않는다** —
  // 넣으면 포털이 걷힐 때 effect가 재생성돼 음악·rAF가 다시 시작된다.
  const activeRef = useRef(active);
  activeRef.current = active;
  const reduced = useReducedMotion();
  const stateRef = useRef<CatchState>(createCatchState());
  const rafRef = useRef<number | null>(null);
  // [GAM-P2-002] 피날레→onClear 지연 타이머 — 언마운트 시 거둔다(아래 cleanup).
  const clearTimerRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const clearedRef = useRef(false);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const burstIdRef = useRef(0);
  const escapeAtRef = useRef(-9999);

  const [snapshot, setSnapshot] = useState<CatchState>(stateRef.current);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [cleared, setCleared] = useState(false);

  const itemKeys = catchArt?.items ?? DEFAULT_ITEMS;
  const spriteKeys = useRef<GameSpriteKey[]>(itemKeys).current;
  const art = useGameSprites(spriteKeys);
  const bgSrc = GAME_FULLBG_SRC[catchArt?.bg ?? "picnicHill"];

  useEffect(() => {
    unlockGameAudio();
    startGameMusic();
    return stopGameMusic;
  }, []);

  // aspect는 px/py를 재는 그 사각형에서 함께 나온다 — 추가 레이아웃 읽기 0(hitGeometry.ts 참조)
  const applyTap = useCallback((px: number, py: number, aspect: number) => {
    const before = stateRef.current;
    const next = tapAt(before, px, py, aspect);
    stateRef.current = next;
    if (next.justCaught.length > before.justCaught.length) {
      const p = next.justCaught[next.justCaught.length - 1];
      const id = ++burstIdRef.current;
      setBursts((b) => [...b.slice(-5), { id, xPct: p.x, yPct: p.y, combo: p.combo }]);
      // 음계 상승 — 콤보가 쌓일수록 피치가 올라간다(경쾌한 잡기 소리)
      sfxStar(1 + Math.min(COMBO_MAX, next.combo) * 0.07);
      stateRef.current = { ...next, justCaught: [] };
    }
    setSnapshot(stateRef.current);
  }, []);

  const handleTap = useCallback(
    (e: React.PointerEvent) => {
      if (clearedRef.current) return;
      const box = boxRef.current?.getBoundingClientRect();
      if (!box) return;
      const px = ((e.clientX - box.left) / box.width) * 100;
      const py = ((box.bottom - e.clientY) / box.height) * 100;
      applyTap(px, py, aspectOf(box));
    },
    [applyTap],
  );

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
      stateRef.current = tick(prev, dt);
      let next = stateRef.current;

      if (next.justEscaped.length > 0) {
        escapeAtRef.current = next.t;
        sfxBomb(); // 부드러운 "앗" — 벌 아님, 다시 온다
      }


      const f = progress01(next);
      setMusicIntensity(f);
      setMusicTempo(1 + f * 0.25);
      setSnapshot(next);

      if (!clearedRef.current && isCleared(next)) {
        clearedRef.current = true;
        sfxClear();
        setCleared(true); // 소풍상 완성 피날레
        clearTimerRef.current = window.setTimeout(() => onClear(), 1600);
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
  }, [onClear, applyTap]);

  const { t, caught, combo, items } = snapshot;
  const litFrac = progress01(snapshot);
  const sinceEscape = t - escapeAtRef.current;
  const escapeK = !reduced && sinceEscape < 260 ? 1 - sinceEscape / 260 : 0;
  // 온보딩 큐 — 첫 물건에 은은한 맥동. **첫 성공까지** 켜 둔다(2026-08-13 편집장 피드백:
  //   "진입할 때 뭘 해야 할지 몰라 당황"). 옛 `snapshot.t < 3400`은 멈춰 있던 아이에게서
  //   3.4초 뒤 유일한 단서를 걷어갔다 — slide(GAM-P0-004)·rhythm이 이미 쓰는 계약으로 통일.
  //   ⚠️ 주석이 말하던 "검지 손"은 2026-07-23에 폐기됐다(AI 시연 금지). 실제 연출은 맥동뿐이다.
  const pulseTarget = snapshot.caught === 0 ? items[0] : null;
  const spriteFor = (kind: number) => art[itemKeys[kind % itemKeys.length]];

  return (
    <div
      ref={boxRef}
      onPointerDown={handleTap}
      role="button"
      tabIndex={0}
      aria-label="바람에 떠오르는 소풍 물건을 톡 눌러 잡기"
      className="relative h-full w-full select-none overflow-hidden"
      style={{ backgroundColor: "hsl(95 45% 72%)", touchAction: "manipulation" }}
    >
      {/* 배경 — 소풍 언덕(vivid). inset -4%로 크레용 가장자리를 화면 밖으로 */}
      <div className="pointer-events-none absolute inset-[-4%] z-0 bg-cover bg-center" style={{ backgroundImage: `url(${bgSrc})` }} aria-hidden />

      {/* 계측 프로브 — 하네스가 "잡은 순간"을 읽는 통로 */}
      <span data-game-probe="catch" data-caught={caught} data-combo={combo} data-t={Math.round(t)} className="hidden" aria-hidden />

      {/* [B1] 상단 추상 칸 제거 — 진행은 **돗자리**가 보여준다(아래 축적존).
           빈 자리 10칸을 미리 깔아 두면 "얼마나 왔나"와 "얼마나 남았나"가 한 그림에서 읽힌다.
           같은 정보를 두 곳에 그리지 않는다(rhythm 선례 — RhythmGame.tsx 상단 주석). */}

      {/* 연속 성공 배지 */}
      <ComboBadge combo={combo} />

      {/* ── 하단 돗자리 축적존 — 잡을수록 소풍상이 차려진다(세상 변화) ── */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[8]"
        style={{ height: "20%", background: "linear-gradient(hsl(8 55% 62% / 0), hsl(8 60% 55% / 0.55))" }}
        aria-hidden
      >
        {/* [B1] 빈 자리 — 아직 안 채운 칸을 흐리게 깔아 **남은 개수**를 세계 안에서 보여준다.
             상단 추상 점이 하던 일을 돗자리가 대신한다. */}
        {Array.from({ length: CATCH_TARGET }, (_, i) => {
          if (i < caught) return null; // 채운 자리는 아래에서 진짜 물건으로 그린다
          const { lx, by } = matSpot(i);
          return (
            <span
              key={`slot-${i}`}
              className="absolute rounded-full border-2 border-dashed border-[hsl(var(--paper)/0.55)]"
              style={{ left: `${lx}%`, bottom: `${by}%`, width: "7%", aspectRatio: "1", transform: "translateX(-50%)" }}
              aria-hidden
            />
          );
        })}

        {/* 돗자리에 놓인 물건 — 잡은 수만큼(결정적 위치) */}
        {Array.from({ length: caught }, (_, i) => {
          const sp = spriteFor(i);
          const { lx, by } = matSpot(i);
          return (
            <span
              key={`set-${i}`}
              className="absolute"
              style={{ left: `${lx}%`, bottom: `${by}%`, width: "9%", aspectRatio: "1", transform: "translateX(-50%)" }}
            >
              {sp ? <img src={sp.src} alt="" draggable={false} className="h-full w-full object-contain" /> : null}
            </span>
          );
        })}
      </div>

      {/* ── 떠오르는 소풍 물건들(탭 타깃) ── */}
      {items.map((it) => {
        const sp = spriteFor(it.kind);
        return (
          <span
            key={`item-${it.id}`}
            data-item={it.id}
            className="pointer-events-none absolute z-10"
            style={{
              left: `${it.x}%`,
              bottom: `${it.y}%`,
              width: "16%",
              aspectRatio: "1",
              transform: `translate(-50%, 50%) rotate(${reduced ? 0 : Math.sin(it.phase) * 10}deg)`,
              // [B3] 목표물 테두리 — family.1(밀가루 부엌)은 흰 물건이 흰 배경에 묻혀
              //   "어디 있는지 못 찾는" 상태였다(24슬롯 전량 촬영). 먹색 후광 한 겹이면
              //   어느 배경에서도 떨어진다. friendship.3(소풍 언덕)엔 영향이 거의 없다.
              filter: targetRim("drop-shadow(0 4px 8px hsl(95 40% 30% / 0.35))"),
            }}
          >
            {sp ? (
              <img src={sp.src} alt="" draggable={false} className="h-full w-full object-contain" />
            ) : (
              <span className="block h-full w-full rounded-2xl bg-[hsl(var(--peach))]" />
            )}
          </span>
        );
      })}

      {/* 잡기 반짝 — BurstFx(톡 지점 폭발) */}
      <BurstFx bursts={reduced ? [] : bursts} />

      {/* 놓침 "앗" — 상단에서 살짝 어둑(벌 아님, 다시 온다) */}
      {escapeK > 0 && (
        <div
          data-fx="escape"
          className="pointer-events-none absolute inset-x-0 top-0 z-[9]"
          style={{ height: "24%", background: "linear-gradient(hsl(210 30% 40% / 0.22), transparent)", opacity: escapeK }}
          aria-hidden
        />
      )}

      {/* 건너뛰기 — 갇히지 않을 출구(3초 뒤 조용히). 공통 컴포넌트 */}
      <SkipButton onSkip={onSkip} language={language} />

      {/* 온보딩 손(§13.4) — 첫 물건 시연 동안 그 물건을 검지로 가리키다 톡(2번째부턴 X) */}
      {pulseTarget && !reduced && (
        <div className="pointer-events-none absolute z-[9]" style={{ left: `${pulseTarget.x}%`, bottom: `${pulseTarget.y}%`, transform: "translate(-50%, 50%)" }} aria-hidden>
          <span className="block h-16 w-16 rounded-full" style={{ background: "radial-gradient(circle, hsl(48 100% 80% / 0.62) 0%, hsl(48 100% 72% / 0.16) 44%, transparent 70%)", animation: "ttGlow 1.5s ease-in-out infinite" }} />
        </div>
      )}
      <style>{`@keyframes ttGlow { 0%,100% { transform: scale(0.82); opacity: 0.5 } 50% { transform: scale(1.12); opacity: 0.95 } }`}</style>

      {/* 피날레 — 소풍상 완성(세상 변화는 셸 clear가 이어받는다) */}
      {cleared && <div data-fx="catch-clear" className="pointer-events-none absolute inset-0 z-30 bg-[hsl(48_90%_82%/0.28)]" />}
    </div>
  );
});

CatchGame.displayName = "CatchGame";
