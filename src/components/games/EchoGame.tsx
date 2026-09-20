/**
 * [게임 G5-echo] 메아리 길찾기 — 렌더 + 입력. 로직은 `echoEngine.ts`(순수).
 * 스킬: .claude/skills/game-design
 *
 * ## 이전 게임과 무엇이 다른가 (게임마다 달라야 함 — 스킬)
 * - 조작: 어둠을 톡 눌러 **메아리 빛 파동**을 퍼뜨려 발광석을 드러내고, 빛나는 돌을 순서대로 잇는다.
 *   리듬(타이밍)·dodge(피하기)·sparkle(조준 팡)·lure(놓기)와 전혀 다른 **발견형**.
 * - 카메라·색감: 처음으로 **깜깜한 어둠이 주인공** — 탭한 곳만 빛이 번진다(강한 명암). 길을 이을수록
 *   동굴 전체가 밝아진다(세상 변화).
 * - 소리: 동굴 에코(맑은 울림, 콤보마다 음 상승) — 청각이 길 안내.
 */
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import {
  createEchoState,
  tick,
  tapAt,
  nextStone,
  isCleared,
  progress01,
  ECHO_TARGET,
  COMBO_MAX,
  type EchoState,
} from "./echoEngine";
import { ComboBadge } from "./ComboBadge";
import { hazardRim, HAZARD_MIN_OPACITY, HAZARD_MIN_BRIGHTNESS } from "./spriteLegibility";
import { SkipButton } from "./SkipButton";
import { aspectOf } from "./hitGeometry";
import { GAME_FULLBG_SRC, useGameSprites, type GameSpriteKey, type EchoArt } from "./gameAssets";
import { unlockGameAudio, sfxStar, sfxClear, sfxBomb } from "./gameAudio";
import { startGameMusic, stopGameMusic, setMusicIntensity, setMusicTempo } from "./gameMusic";

type EchoGameProps = {
  /** 아이의 화면이 되었는가(포털이 걷혔나). false면 시뮬레이션을 멈춘다 —
   *  근거·실측은 `GameStage`의 `GameComponentProps.active` 주석. 기본 true(데모·테스트 호환) */
  active?: boolean;
  onClear: () => void;
  onSkip: () => void;
  /** 화면 글자의 언어 — 셸이 서버 판정값(`chatLanguage`)을 내려 준다. 없으면 한국어. */
  language?: string;
  characterSrc?: string;
  /** 슬롯 스킨(ST-D) — 배경·발광석·바위. 없으면 깜깜 동굴·수정·바위 */
  echoArt?: EchoArt;
};

/** 첫 발광석 AI 시연 길이(ms) — 손이 그 돌을 가리키다 톡. 이 뒤부터 아이가 직접(ST-O §13.4) */

/** 메아리 빛 파동 한 겹 — 톡 지점에서 퍼져 나간다(어둠을 잠깐 밝힌다) */
type Ripple = { id: number; x: number; y: number; at: number; kind: "echo" | "lit" | "zap" };

export const EchoGame = memo(({ active = true, onClear, onSkip, echoArt, language }: EchoGameProps) => {
  // 루프가 매 프레임 읽는 최신 active. **effect 의존성으로 넣지 않는다** —
  // 넣으면 포털이 걷힐 때 effect가 재생성돼 음악·rAF가 다시 시작된다.
  const activeRef = useRef(active);
  activeRef.current = active;
  const reduced = useReducedMotion();
  const stateRef = useRef<EchoState>(createEchoState());
  const rafRef = useRef<number | null>(null);
  // [GAM-P2-002] 피날레→onClear 지연 타이머 — 언마운트 시 거둔다(아래 cleanup).
  const clearTimerRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const clearedRef = useRef(false);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const rippleIdRef = useRef(0);

  const [snapshot, setSnapshot] = useState<EchoState>(stateRef.current);
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const [cleared, setCleared] = useState(false);

  const stoneKey = echoArt?.stone ?? "glowCrystal";
  const decoyKey = echoArt?.decoy ?? "rock";
  const spriteKeys = useRef<GameSpriteKey[]>([stoneKey, decoyKey]).current;
  const art = useGameSprites(spriteKeys);
  const stoneSprite = art[stoneKey];
  const decoySprite = art[decoyKey];
  const bgSrc = GAME_FULLBG_SRC[echoArt?.bg ?? "caveDark"];

  useEffect(() => {
    unlockGameAudio();
    startGameMusic();
    return stopGameMusic;
  }, []);

  // 톡 지점에서 메아리 파동을 낸다(어둠을 잠깐 밝힌다) — 아이 탭·AI 시연 공유
  const spawnRipple = useCallback((x: number, y: number, kind: Ripple["kind"], t: number) => {
    const id = ++rippleIdRef.current;
    setRipples((r) => [...r.slice(-6), { id, x, y, at: t, kind }]);
  }, []);

  // aspect는 px/py를 재는 그 사각형에서 함께 나온다 — 추가 레이아웃 읽기 0(hitGeometry.ts 참조)
  const applyTap = useCallback(
    (px: number, py: number, aspect: number) => {
      const before = stateRef.current;
      const next = tapAt(before, px, py, aspect);
      stateRef.current = next;
      if (next.justLit.length > 0) {
        const p = next.justLit[0];
        spawnRipple(p.x, p.y, "lit", next.t);
        // 음계 상승 — 콤보가 쌓일수록 피치가 올라간다(동굴 울림)
        sfxStar(1 + Math.min(COMBO_MAX, next.combo) * 0.07);
        stateRef.current = { ...next, justLit: [] };
      } else if (next.justZapped.length > 0) {
        const p = next.justZapped[0];
        spawnRipple(p.x, p.y, "zap", next.t);
        sfxBomb(); // 둔한 쿵
        stateRef.current = { ...next, justZapped: [] };
      } else if (next.justEcho.length > 0) {
        const p = next.justEcho[0];
        spawnRipple(p.x, p.y, "echo", next.t); // 빈 어둠 — 파동만(무벌)
        stateRef.current = { ...next, justEcho: [] };
      }
      setSnapshot(stateRef.current);
    },
    [spawnRipple],
  );

  const handleTap = useCallback(
    (e: React.PointerEvent) => {
      if (clearedRef.current) return;
      const box = boxRef.current?.getBoundingClientRect();
      if (!box) return;
      const px = ((e.clientX - box.left) / box.width) * 100;
      const py = ((box.bottom - e.clientY) / box.height) * 100; // y는 아래가 0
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
      stateRef.current = tick(stateRef.current, dt);
      let next = stateRef.current;


      const f = progress01(next);
      setMusicIntensity(f);
      setMusicTempo(1 + f * 0.25);
      setSnapshot(next);

      if (!clearedRef.current && isCleared(next)) {
        clearedRef.current = true;
        sfxClear();
        setCleared(true); // 동굴 전체 밝아짐 피날레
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

  const { t, lit, combo, stones, decoys } = snapshot;
  const litFrac = progress01(snapshot);
  // 세상 변화 — 길을 이을수록 동굴 어둠이 걷힌다(피날레엔 완전히 밝아짐)
  const darkness = cleared ? 0 : 0.82 - litFrac * 0.5;
  // 온보딩 큐 — 다음 발광석에 은은한 맥동. **첫 성공까지** 켜 둔다(2026-08-13 편집장 피드백:
  //   "진입할 때 뭘 해야 할지 몰라 당황"). 옛 `snapshot.t < 3400`은 멈춰 있던 아이에게서
  //   3.4초 뒤 유일한 단서를 걷어갔다 — slide(GAM-P0-004)·rhythm이 이미 쓰는 계약으로 통일.
  //   ⚠️ 주석이 말하던 "검지 손"은 2026-07-23에 폐기됐다(AI 시연 금지). 실제 연출은 맥동뿐이다.
  const pulseTarget = snapshot.lit === 0 ? nextStone(snapshot) : null;
  const target = nextStone(snapshot); // 지금 켜야 할 돌(메아리가 드러낸다)

  return (
    <div
      ref={boxRef}
      onPointerDown={handleTap}
      role="button"
      tabIndex={0}
      aria-label="깜깜한 곳을 톡 눌러 빛나는 돌을 이어 길을 밝히기"
      className="relative h-full w-full select-none overflow-hidden"
      style={{ backgroundColor: "hsl(245 45% 10%)", touchAction: "manipulation" }}
    >
      {/* 배경 — 깜깜 동굴 일러스트(vivid). inset -4%로 크레용 가장자리를 화면 밖으로 */}
      <div className="pointer-events-none absolute inset-[-4%] z-0 bg-cover bg-center" style={{ backgroundImage: `url(${bgSrc})` }} aria-hidden />

      {/* 어둠 장막 — 길을 밝힐수록 걷힌다(세상 변화). 발광석 위(z-10)는 이 아래서 빛난다 */}
      <div
        className="pointer-events-none absolute inset-0 z-[5] transition-opacity duration-500"
        style={{ background: "radial-gradient(120% 90% at 50% 40%, hsl(245 50% 6% / 0.4), hsl(245 55% 4% / 0.96) 80%)", opacity: darkness }}
        aria-hidden
      />

      {/* 계측 프로브 — 하네스가 "밝힌 순간"을 읽는 통로 */}
      {/* 계측 프로브 — 하네스가 진행을 읽는 통로.
          🔴 `data-next`는 **랜딩 시연 캡처**가 쓴다(`scripts/capture_game.mjs`의 `echoProbe`).
             echo는 판정 대상이 언제나 «다음 돌» 하나라, 좌표를 모르면 캡처가 빈 어둠만 톡 해서
             파동만 나고 **빛의 길이 안 생긴다** — 시연의 전부가 그 길인데. sparkle이 같은 이유로
             `data-alive`를 내보내는 것과 같은 계약이다(`SparkleGame.tsx`).
             좌표계는 퍼센트이고 y는 **bottom 기준**이다(아래 돌 렌더가 `bottom:${y}%`를 쓴다). */}
      <span data-game-probe="echo" data-lit={lit} data-combo={combo} data-t={Math.round(t)}
        data-next={(() => { const n = nextStone(snapshot); return n ? JSON.stringify([Math.round(n.x), Math.round(n.y)]) : ""; })()}
        className="hidden" aria-hidden />

      {/* [B1] 상단 추상 칸 제거 — 진행은 **길 그 자체**가 보여준다.
           발광석 8개가 처음부터 전부 화면에 있고(켜짐 / 다음=맥동 / 미래=어둠 속 희미),
           켜진 수 = 진행, 꺼지는 돌 = 스테이크(-1)다. 같은 정보를 두 곳에 그리지 않는다.
           rhythm이 먼저 이 판단을 했고(RhythmGame.tsx 상단 주석) 그 패턴을 따른다. */}

      {/* 연속 성공 배지 */}
      <ComboBadge combo={combo} />

      {/* ── 둔한 바위(만지면 안 되는 것) — 어둠 속 흐릿하게 ── */}
      {decoys.map((d) => (
        <span
          key={`decoy-${d.id}`}
          data-decoy={d.id}
          className="pointer-events-none absolute z-[8]"
          // [B3] 폭탄 가시성 바닥 — 옛 값은 검은 폭탄을 검은 동굴에 묻었다. 어둠은 컨셉이지만
          //   **위험물까지 안 보이면 난이도가 아니라 불공정**이다. 어둠 연출은 유지, 하한만 깐다.
          style={{
            left: `${d.x}%`, bottom: `${d.y}%`, width: "12%", aspectRatio: "1",
            transform: "translate(-50%, 50%)",
            opacity: Math.max(HAZARD_MIN_OPACITY, 0.4 + litFrac * 0.35),
            filter: hazardRim(`brightness(${HAZARD_MIN_BRIGHTNESS}) saturate(0.8)`),
          }}
        >
          {decoySprite ? <img src={decoySprite.src} alt="" draggable={false} className="h-full w-full object-contain" /> : <span className="block h-full w-full rounded-full bg-[hsl(245_15%_35%)]" />}
        </span>
      ))}

      {/* ── 발광석 길 — 켠 것=환히, 다음=메아리가 드러내 맥동, 미래=어둠 속 희미 ── */}
      {stones.map((st, i) => {
        const isLit = i < lit;
        const isTarget = target?.id === st.id;
        const breathe = reduced ? 1 : 0.85 + 0.15 * Math.sin(t / 300 + i);
        const glow = isLit ? 1 : isTarget ? 0.7 + 0.3 * breathe : 0.12;
        return (
          <span
            key={`stone-${st.id}`}
            data-stone={st.id}
            data-lit={isLit ? "1" : "0"}
            data-target={isTarget ? "1" : "0"}
            className="pointer-events-none absolute z-10"
            style={{
              left: `${st.x}%`,
              bottom: `${st.y}%`,
              width: "13%",
              aspectRatio: "1",
              transform: `translate(-50%, 50%) scale(${isTarget && !reduced ? 1.0 + 0.1 * breathe : 1})`,
              opacity: glow,
              filter: isLit
                ? "drop-shadow(0 0 12px hsl(48 95% 65% / 0.95)) drop-shadow(0 0 26px hsl(45 95% 60% / 0.6)) brightness(1.15)"
                : isTarget
                  ? `drop-shadow(0 0 ${8 + 8 * breathe}px hsl(190 90% 70% / 0.9)) brightness(1.05)`
                  : "brightness(0.5)",
            }}
          >
            {stoneSprite ? (
              <img src={stoneSprite.src} alt="" draggable={false} className="h-full w-full object-contain" />
            ) : (
              <span className="block h-full w-full rounded-full bg-[hsl(48_90%_65%)]" />
            )}
          </span>
        );
      })}

      {/* ── 메아리 빛 파동 — 톡 지점에서 퍼진다(어둠을 잠깐 밝힌다) ── */}
      {!reduced &&
        ripples.map((r) => {
          const age = t - r.at;
          if (age > 640) return null;
          const k = age / 640; // 0→1
          const size = 6 + k * 60; // % 폭
          const color = r.kind === "lit" ? "hsl(48 95% 70%)" : r.kind === "zap" ? "hsl(245 25% 45%)" : "hsl(190 85% 72%)";
          return (
            <span
              key={r.id}
              data-fx="ripple"
              className="pointer-events-none absolute z-[9] rounded-full"
              style={{
                left: `${r.x}%`,
                bottom: `${r.y}%`,
                width: `${size}%`,
                aspectRatio: "1",
                transform: "translate(-50%, 50%)",
                border: `2px solid ${color}`,
                opacity: (1 - k) * 0.7,
                boxShadow: `0 0 24px ${color}`,
              }}
            />
          );
        })}

      {/* 건너뛰기 — 갇히지 않을 출구(3초 뒤 조용히). 공통 컴포넌트 */}
      <SkipButton onSkip={onSkip} language={language} />

      {/* 온보딩 손(§13.4) — 첫 발광석 시연 동안 다음 돌을 검지로 가리키다 톡(2번째부턴 X) */}
      {pulseTarget && !reduced && (
        <div className="pointer-events-none absolute z-[9]" style={{ left: `${pulseTarget.x}%`, bottom: `${pulseTarget.y}%`, transform: "translate(-50%, 50%)" }} aria-hidden>
          <span className="block h-16 w-16 rounded-full" style={{ background: "radial-gradient(circle, hsl(48 100% 80% / 0.62) 0%, hsl(48 100% 72% / 0.16) 44%, transparent 70%)", animation: "ttGlow 1.5s ease-in-out infinite" }} />
        </div>
      )}
      <style>{`@keyframes ttGlow { 0%,100% { transform: scale(0.82); opacity: 0.5 } 50% { transform: scale(1.12); opacity: 0.95 } }`}</style>

      {/* 피날레 — 길 완성: 동굴 전체가 환하게 밝아진다(세상 변화는 셸 clear가 이어받는다) */}
      {cleared && <div data-fx="echo-clear" className="pointer-events-none absolute inset-0 z-30 bg-[hsl(48_90%_82%/0.28)]" />}
    </div>
  );
});

EchoGame.displayName = "EchoGame";
