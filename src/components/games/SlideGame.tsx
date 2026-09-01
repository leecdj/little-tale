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
  SLIDE_TARGET,
  RING_SEGS,
  type SlideState,
} from "./slideEngine";
import { BurstFx, type Burst } from "./BurstFx";
import { gameStageCopy } from "./gameStageCopy.ts";
import { heroRim } from "./spriteLegibility";
import { SkipButton } from "./SkipButton";
import { GAME_FULLBG_SRC, type SlideArt } from "./gameAssets";
import { cutoutPortraitSprite } from "./spriteCutout";
import { unlockGameAudio, sfxStar, sfxClear, startSlideWind } from "./gameAudio";
import { startGameMusic, stopGameMusic, setMusicIntensity, setMusicTempo } from "./gameMusic";

type SlideGameProps = {
  /** 아이의 화면이 되었는가(포털이 걷혔나). false면 시뮬레이션을 멈춘다 —
   *  근거·실측은 `GameStage`의 `GameComponentProps.active` 주석. 기본 true(데모·테스트 호환) */
  active?: boolean;
  onClear: () => void;
  onSkip: () => void;
  characterSrc?: string;
  /** [영어 챗 P5] 셸이 내려 주는 언어 — 이 게임은 화면에 글자가 있다(플레어 두 개). */
  language?: string;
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

/**
 * [속도감 재설계 2026-08-04] **미끄럼틀이 차지하는 화면 수.**
 *
 * ## 왜 이 상수가 이 게임의 전부인가
 * 두 번 고쳤는데도 "여전히 약하다"였던 근본 원인은 물리가 아니라 **카메라가 없다는 것**이었다.
 * 트랙 전체가 한 화면(viewBox 0 0 100 100, y 88%→8%)에 그려져 있어, 속도를 5.7배(1.4→8) 올려도
 * 주인공은 게임 내내 **화면 높이의 80%**만 이동했다 — 최고 속도로도 초당 16%다.
 * 즉 가속·부스트·링·음악 템포가 전부 **눈에 안 보였다**.
 *
 * 벤치마크(Alto's Adventure)의 답은 명확하다: 패럴랙스는 "made trivial in 3D" —
 * 스프라이트를 서로 다른 깊이에 놓고 **카메라**를 움직인다. 속도는 물리 변수가 아니라 카메라 변수다.
 * 브라우저는 그 구조를 네이티브로 지원한다(perspective + translate3d) — 라이브러리 0개.
 *
 * 세계를 9화면 높이로 펴면 카메라 이동이 **화면의 720%**가 되어 최고 속도에서 ≈145%/s —
 * 기존 16%/s의 9배다. 트랙 좌표계는 그대로다(모든 요소가 `slidePathAt`의 %를 쓰므로
 * 씬이 높아지면 저절로 펴진다) — **엔진 수정 0**.
 */
const SLIDE_SCREENS = 9;
/** 주인공이 머무는 화면 위치(아래에서 %) — 앞이 보여야 다음 링을 준비한다 */
const CAM_ANCHOR = 34;
/** 원근 거리(px). 작을수록 깊이 이동의 확대 효과가 커진다 */
const CAM_PERSPECTIVE = 1100;
/**
 * 최고 속도에서 카메라가 뒤로 빠지는 거리(px) → 시야가 넓어진다(Alto의 zoom-out).
 *
 * 🔴 300 → 110 (어지러움 판정 2026-08-04). 이 값은 **순간 속도**를 따라가므로 밀 때마다
 * 깊이가 출렁인다 — 스와이프 1회당 왕복 300px는 그 자체로 멀미다. 넓어지는 신호는
 * 남기되 진폭을 3분의 1로 줄인다(속도감의 본체는 세계가 지나가는 것이지 줌이 아니다).
 */
const CAM_PULL = 110;
/** 속도선 — 결정적 배치(황금각). 좌우 가장자리에 몰아 주인공을 가리지 않는다 */
const SPEED_LINES = Array.from({ length: 9 }, (_, i) => {
  const g = (i * 0.618034) % 1;
  const edge = i % 2 === 0 ? 4 + g * 26 : 70 + g * 26; // 중앙(30~70%)은 비운다
  return { x: edge, seed: (i * 0.381966) % 1, len: 0.6 + ((i * 7) % 5) / 10, a: 0.5 + ((i * 3) % 5) / 10 };
});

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

export const SlideGame = memo(({ active = true, onClear, onSkip, characterSrc, slideArt, language }: SlideGameProps) => {
  /** 이 게임의 유일한 글자 — 표는 `gameStageCopy.ts`. */
  const copy = gameStageCopy(language);
  // 루프가 매 프레임 읽는 최신 active. **effect 의존성으로 넣지 않는다** —
  // 넣으면 포털이 걷힐 때 effect가 재생성돼 음악·rAF가 다시 시작된다.
  const activeRef = useRef(active);
  activeRef.current = active;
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
  const clearTimerRef = useRef<number | null>(null); // 착지→onClear 지연 타이머(언마운트 시 거둔다)

  const [snapshot, setSnapshot] = useState<SlideState>(stateRef.current);
  const [bursts, setBursts] = useState<Burst[]>([]);
  /** 착지 충격(0=없음, 0.55~1=세기). 바닥에 **납작하게** 퍼지는 링 하나 — 방향이 있는 폭발 */
  const [landShock, setLandShock] = useState(0);
  const [cleared, setCleared] = useState(false);
  const [flare, setFlare] = useState<{ id: number; big: boolean; x: number; y: number } | null>(null);
  const [hero, setHero] = useState<{ src: string; aspect: number; ok: boolean } | null>(null);

  const bgSrc = GAME_FULLBG_SRC[slideArt?.bg ?? "magicForest"];

  /** 활강 바람 — 속도가 나는 소리. 루프라 **정지가 본체**다(화면을 떠나면 반드시 끈다). */
  const windRef = useRef<{ set: (v: number) => void; stop: () => void } | null>(null);
  useEffect(() => {
    unlockGameAudio();
    startGameMusic();
    windRef.current = startSlideWind();
    return () => {
      windRef.current?.stop();
      windRef.current = null;
      stopGameMusic();
    };
  }, []);

  // 주인공 스티커 — 컷아웃(실패해도 게임은 계속. ok=false면 렌더가 깔끔한 스티커 프레임으로)
  useEffect(() => {
    if (!characterSrc) return;
    let alive = true;
    void cutoutPortraitSprite(characterSrc).then((r) => {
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
    // 🔴 [2026-08-04 "하얀 원형 큰 것들"] 예전엔 **밀 때마다** 확산 링을 하나씩 쌓고 6개를
    //    유지했다. `BurstFx`의 링은 흰 테두리(--paper)에 40+combo×6 px이고 ping이 2배로
    //    부풀린다 — 최고 속도(combo 8)면 176px 흰 원 6개가 상시 떠 있었다. 5초에 47번 미는
    //    게임에서 "한 번의 성공"용 충격파를 매 입력에 쓴 것이 어긋남이었다.
    //    밀기의 피드백은 이미 **씽! 플레어 + 피치 상승 + 속도 자체**가 준다.
    //    링은 **부스트 링 명중(big)에만**, 크기도 절반으로. 유지 개수도 6 → 2.
    if (big) {
      const id = ++burstIdRef.current;
      setBursts((b) => [...b.slice(-2), { id, xPct: p.x, yPct: p.y, combo: 3 }]);
    }
    // 햅틱은 링 명중(big)에만 — 밀기는 5초에 47회라 매번 떨면 손맛이 아니라 소음이다(gameAudio §햅틱 규율).
    sfxStar((big ? 1.25 : 0.95) + speed01(next) * 0.5, big);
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
      const next = tick(stateRef.current, dt);
      stateRef.current = next;

      const spd = speed01(next);
      setMusicIntensity(0.3 + spd * 0.7);
      setMusicTempo(1 + spd * 0.5);
      // 화면만으로는 속도가 절반만 전달된다 — 귀가 나머지를 채운다
      windRef.current?.set(spd);
      setSnapshot(next);

      if (!clearedRef.current && isCleared(next)) {
        clearedRef.current = true;
        sfxClear();
        setCleared(true);
        // 착지 폭발 — 착지 속도에 비례해 크게(빠를수록 화려).
        //
        // 🔴 [2026-08-04] 예전엔 `BurstFx` 확산 링을 **최대 12개 동시에** 터뜨렸다(각 combo 8
        //    → 88px 링이 ping으로 2배 = 176px). 두 가지가 어긋나 있었다:
        //    ① 그 링은 **작은 성공 한 번**을 위한 장치인데 최대값을 12겹으로 쌓았고
        //    ② 착지는 **아래로 쿵**인데 원이 사방으로 퍼져 방향이 없었다.
        //    흰색(--paper)이라 마법 탑 배경 위에서 커다란 비눗방울로 읽혔다(편집장 판정).
        //    이제 별가루는 적게(3), 충격은 전용 **납작한 링**(아래 landShock)이 맡는다.
        const power = 2 + Math.round(score01(next) * 2);
        const burstList: Burst[] = Array.from({ length: power }, (_, i) => ({
          id: ++burstIdRef.current,
          xPct: BOTTOM.x + Math.sin(i * 1.7) * 7,
          // ⚠️ y는 **씬 기준 %**다 — 씬이 screens배 높으므로 그대로 두면 픽셀 흩어짐도 screens배가
          //    된다(5% → 화면의 45%. 착지 불티가 화면 절반 위까지 날았다, 실캡처 2026-08-04).
          //    바닥에 붙어야 착지다.
          yPct: BOTTOM.y + (Math.abs(Math.cos(i * 1.3)) * 5) / SLIDE_SCREENS,
          combo: 3,
        }));
        setBursts((b) => [...b.slice(-2), ...burstList]);
        setLandShock(0.55 + score01(next) * 0.45);
        clearTimerRef.current = window.setTimeout(() => onClear(), 1800);
        return;
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      // [GAM-P2-002] 착지 1.8초 타이머도 거둔다 — 안 거두면 그 사이 "건너뛰기"를 누른 아이가
      //   언마운트된 뒤 onClear까지 맞는다(셸이 clear 단계로 되돌아가려 한다).
      if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current);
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
  // 🔴 5 → 2 (어지러움 판정 2026-08-04). 정지 화면 시절엔 흔들림이 유일한 속도 신호였다.
  //    이제 세계가 지나가므로 같은 진폭은 신호가 아니라 잡음이다(문헌 권고도 "keep minimal").
  const shakeAmp = reduced ? 0 : Math.max(0, spd - 0.35) * 2;
  const shakeX = Math.sin(tSec * 47) * shakeAmp;
  const shakeY = Math.cos(tSec * 41) * shakeAmp * 0.6;
  // 온보딩(무언어) — 캐릭터 아래를 은은히 맥동("여길 밀어!").
  // [GAM-P0-004] 출발 전까지가 아니라 **첫 링을 켤 때까지** 짚어 준다.
  //   안 미는 아이에게 빈 칸 10개를 들이미는 대신 어디를 밀면 되는지 계속 보여준다 —
  //   점수로 가르치지 않는다(무벌 원칙). 한 번 켜면 아이가 규칙을 안 것이므로 조용히 사라진다.
  const showHint = !reduced && !cleared && snapshot.ringsHit === 0;
  const hintP = slidePathAt(Math.min(1, prog + 0.06));

  // ── [카메라] 주인공을 화면에 고정하고 **세계를 흘려보낸다** ──
  //   모션 감소면 화면 1개 = 옛 고정 화면 그대로다(원근·이동 0 — 어지러움 경로를 만들지 않는다).
  const screens = reduced ? 1 : SLIDE_SCREENS;
  //   씬(높이 screens×100%)을 아래로 밀어 주인공을 CAM_ANCHOR에 놓는다.
  //   씬 자신의 높이 기준 %라 화면 크기와 무관하다.
  const camY = reduced ? 0 : heroP.y - CAM_ANCHOR / screens;
  //   빠를수록 뒤로 — 시야가 넓어지는 것 자체가 속도로 읽힌다
  const camZ = reduced ? 0 : -spd * CAM_PULL;
  //   먼 배경은 조금만, 중간(반딧불)은 그 사이. 3층 깊이가 속도의 층을 만든다.
  //
  //   🔴 [2026-08-04 어지러움] 부호가 뒤집혀 있었다 — 카메라가 위로 스크롤하는데 배경이
  //   **아래로** 흘렀다. 서로 반대 방향으로 흐르는 두 시야는 vection conflict의 교과서적
  //   조건이고, 편집장 판정 "너무 어지럽다"의 주된 원인이다. 같은 방향·작은 크기가 패럴랙스다.
  const bgShift = reduced ? 0 : camY * 0.12;
  const midShift = reduced ? 0 : camY * 0.34;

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
        /* 먼 층 — 카메라의 12%만 따라온다. 속도가 붙으면 살짝 흐려진다(주인공엔 절대 안 건다) */
        style={{
          backgroundImage: `url(${bgSrc})`,
          // 🔴 [2026-08-04 가독성] `saturate(1.05)`로 배경을 **더 화려하게** 밀고 있었다.
          //    실캡처: 마법 탑의 금색 아치·창·룬이 전부 고대비인데 트랙은 연분홍이라
          //    **화면에서 가장 중요한 물체(트랙)가 배경보다 안 보였다.** 개념 시안이 실제
          //    게임보다 재밌어 보인 이유가 이것이다 — 시안은 볼 게 3개뿐이라 길이 즉시 읽힌다.
          //    자산은 건드리지 않는다(배경 vivid 원칙 유지). **런타임에서 뒤로 미는 것**뿐이다.
          filter: `saturate(0.78) brightness(0.66) blur(${(reduced ? 0 : spd * 0.8).toFixed(2)}px)`,
          transform: `translateY(${(bgShift - spd * 1.5).toFixed(2)}%) scale(${(1 + spd * 0.02).toFixed(3)})`,
        }}
        aria-hidden
      />
      {/* 속도가 붙을수록 차오르는 따뜻한 광휘 */}
      <div
        className="pointer-events-none absolute inset-0 z-[1]"
        /* 배경을 뒤로 민 만큼 이 헤이즈도 줄인다 — 안 줄이면 눌러 놓고 다시 뿌옇게 덮는 셈 */
        style={{ background: "radial-gradient(120% 80% at 50% 42%, hsl(45 100% 82% / 0.22), transparent 62%)", opacity: 0.16 + prog * 0.22 }}
        aria-hidden
      />

      {/* [GAM-P1-003] 떠다니는 마법 반딧불 — 슬라이드 좌우의 빈 세상을 채운다.
          ⚠️ `MOTES` 상수는 처음부터 있었는데 렌더가 없어 **죽은 코드**였다(감사 2026-08-02).
             슬라이드 통로(z-5)보다 뒤, 배경 광휘(z-1)보다 앞. 흔들림 래퍼 **밖** — 배경이 안 떨듯 세상도 안 떤다. */}
      {!reduced && (
        <div
          className="pointer-events-none absolute inset-0 z-[2]"
          style={{ transform: `translateY(${midShift.toFixed(2)}%)` }}
          aria-hidden
        >
          {MOTES.map((m, i) => {
            const y = (((m.baseY + tSec * m.drift) % 108) + 108) % 108 - 4; // 위로 천천히 떠오른다
            const x = m.x + Math.sin(tSec * 0.6 + m.ph) * m.amp;
            return (
              <span
                key={`mote-${i}`}
                className="absolute rounded-full"
                style={{
                  left: `${x}%`,
                  bottom: `${y}%`,
                  width: m.sz,
                  height: m.sz,
                  transform: "translate(-50%, 50%)",
                  background: `radial-gradient(circle, hsl(${m.hue} 100% 84% / 0.95), hsl(${m.hue} 100% 70% / 0) 70%)`,
                  opacity: 0.45 + Math.sin(tSec * 1.4 + m.ph) * 0.25,
                }}
              />
            );
          })}
        </div>
      )}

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

      {/* [GAM-P0-004] 진행 표시: 불 켠 링 칸 — 로스터 공용 형식(sparkle·dodge·leaf와 같은 ○ 줄).
          ⚠️ 이전엔 이 자리에 게이지 바 2개(진행·속도)였다. 둘 다 정보가 이미 화면에 있다 —
             진행은 **무지개가 차오르는 것**이, 속도는 바람 줄기·흔들림·기울기가 말한다.
             중복인 데다 로스터에서 혼자 다른 형식이라 "게임 UI"처럼 떠 보였다(감사 §C).
          ⚠️ 칸 수는 SLIDE_TARGET(10)이라 좁은 폰에서도 여유롭다 — sparkle이 16칸에 284px를
             쓰므로(14px·gap 4) 10칸은 ≈180px. 320px(SE)에서도 안전하다. */}
      <div className="pointer-events-none absolute left-1/2 top-3 z-20 flex max-w-[calc(100%-1rem)] -translate-x-1/2 items-center justify-center gap-1 rounded-full bg-[hsl(var(--ink)/0.22)] px-2 py-1 backdrop-blur-[2px]">
        {Array.from({ length: SLIDE_TARGET }, (_, i) => (
          <span
            key={i}
            className={`h-3.5 w-3.5 rounded-full border-2 border-[hsl(var(--paper)/0.7)] transition-colors ${
              i < snapshot.ringsHit ? "bg-[hsl(var(--peach))]" : "bg-[hsl(var(--paper)/0.2)]"
            }`}
          />
        ))}
      </div>

      {/* ── 카메라: 흔들림 + 원근. 안쪽 씬이 화면 여러 개 높이라 세계가 지나간다 ── */}
      <div
        className="absolute inset-0"
        style={{
          transform: `translate(${shakeX}px, ${shakeY}px)`,
          perspective: reduced ? undefined : CAM_PERSPECTIVE,
          perspectiveOrigin: `50% ${100 - CAM_ANCHOR}%`,
        }}
      >
        {/* 속도선 — 카메라 **안**, 씬 **밖**(화면 좌표계라 카메라와 함께 흔들리되 흐르진 않는다).
            스쳐 지나가는 선이 있어야 "빠르다"가 몸으로 읽힌다. 속도가 0에 가까우면 아예 안 보인다. */}
        {!reduced && spd > 0.18 && (
          <div className="pointer-events-none absolute inset-0 z-[6]" aria-hidden>
            {SPEED_LINES.map((L, i) => (
              <span
                key={`sl-${i}`}
                className="absolute rounded-full"
                style={{
                  left: `${L.x}%`,
                  top: `${((L.seed + tSec * (0.9 + spd * 2.6)) % 1.25) * 100 - 12}%`,
                  width: 2,
                  height: `${(6 + spd * 26) * L.len}vh`,
                  background: "linear-gradient(180deg, transparent, hsl(0 0% 100% / 0.72), transparent)",
                  opacity: Math.min(0.4, (spd - 0.18) * 0.85) * L.a,
                }}
              />
            ))}
          </div>
        )}

        {/* 씬 — 아래를 바닥에 붙이고 위로 screens배 뻗는다. 모든 자식이 `slidePathAt`의 %를
            쓰므로 씬이 높아지면 트랙이 그만큼 **저절로** 펴진다(좌표 변환 0). */}
        <div
          className="absolute inset-x-0 bottom-0"
          style={{
            height: `${screens * 100}%`,
            transform: `translate3d(0, ${camY.toFixed(3)}%, ${camZ.toFixed(1)}px)`,
            transformStyle: "preserve-3d",
          }}
        >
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
            {/* [GAM-P1-002] 밴드 **자기 자신**을 기준으로 물든다(objectBoundingBox).
                이전엔 userSpaceOnUse(화면 높이 0..100 고정)라 칠해진 구간이 짧으면 그라디언트의
                한 토막만 나왔다 — 활강 초반이 통째로 형광 초록 슬랩이라 장밋빛 마법탑과 충돌했고,
                아이는 "무지개"를 도착 직전에야 봤다. 이제 얼마나 칠했든 그 안에 무지개 전체가 든다. */}
            <linearGradient id="slideGlow" gradientUnits="objectBoundingBox" x1="0" y1="0" x2="0" y2="1">
              {/* 채도·명도를 올린다(2026-08-04) — 눌러 놓은 배경 위에서 이 길만 살아 있어야 한다 */}
              <stop offset="0%" stopColor="hsl(48 100% 62%)" />
              <stop offset="34%" stopColor="hsl(150 88% 52%)" />
              <stop offset="62%" stopColor="hsl(200 96% 56%)" />
              <stop offset="100%" stopColor="hsl(320 96% 64%)" />
            </linearGradient>
          </defs>
          {/* 통로 바닥(항상 보임) — 진주빛 마법 슬라이드.
              ⚠️ 불투명도 0.42는 **너무 옅었다** — magicTower 배경이 장밋빛·금색이라 연보라 리본이
                 배경에 녹아 슬라이드 형태가 안 읽혔다(감사 GAM-P0-003 실플레이). 0.42 → 0.78로 올리고
                 바깥에 먹색 윤곽을 한 겹 깔아 어떤 배경에서도 "물체"로 서게 한다.
                 주인공 테두리(heroRim)가 같은 이유로 쓰는 수법이다. */}
          {/* 🔴 [2026-08-04 가독성] 윤곽을 진하게(0.35→0.62), 통로를 불투명하게(0.78→0.94).
              배경을 뒤로 민 것과 한 쌍이다 — 배경만 누르고 트랙을 그대로 두면 화면이 그냥 어두워질 뿐,
              **위계가 뒤집히지 않는다.** 트랙이 "빛나는 길"로 서야 다음에 갈 곳이 0.1초에 읽힌다. */}
          <path d={FULL_BAND_D} fill="none" stroke="hsl(272 50% 22% / 0.62)" strokeWidth={9} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          <path d={FULL_BAND_D} fill="hsl(288 82% 96% / 0.94)" stroke="hsl(0 0% 100%)" strokeWidth={3} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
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
              {/* 빛의 관문 — **통과하는 것**이지 밟는 것이 아니다.
                  ⚠️ 노랑 금지: magicTower 배경이 금색이라 노란 테두리가 묻혔다. 흰 코어 + 청록 후광(보색).
                  ⚠️ 지름 46px는 통로 폭(≈62px)을 거의 채워 **징검다리 돌**로 읽혔다(실캡처 판정 2026-08-02).
                     34px로 줄이고 안쪽에 아래 방향 갈매기를 넣어 "여기서 아래로 밀어"가 읽히게 한다. */}
              <span
                className="flex items-center justify-center rounded-full"
                style={{
                  width: 34,
                  height: 34,
                  border: "3px solid hsl(0 0% 100% / 0.95)",
                  boxShadow: near
                    ? "0 0 18px hsl(190 95% 60% / 0.95), 0 0 5px hsl(272 45% 25% / 0.55)"
                    : "0 0 9px hsl(190 90% 62% / 0.55), 0 0 3px hsl(272 45% 25% / 0.4)",
                  background: "radial-gradient(circle, hsl(190 95% 80% / 0.34), transparent 70%)",
                  animation: near && !reduced ? "ringPulse 0.6s ease-in-out infinite" : undefined,
                }}
              >
                {/* 아래 방향 갈매기 — 조작(아래로 밀기)을 무언어로 알린다 */}
                <span
                  style={{
                    width: 10,
                    height: 10,
                    marginTop: -3,
                    borderRight: "3px solid hsl(0 0% 100% / 0.9)",
                    borderBottom: "3px solid hsl(0 0% 100% / 0.9)",
                    transform: "rotate(45deg)",
                    borderRadius: 2,
                  }}
                />
              </span>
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
                    /* ⚠️ 높이는 **vh**다 — 씬이 9배 높아졌으므로 `%`로 두면 주인공이 화면보다 커진다
             (씬 기준 12% = 뷰포트 108%). 링·플랫폼 등 나머지는 이미 px/vw라 영향 없다. */
          style={{ left: `${heroP.x}%`, bottom: `${heroP.y}%`, height: `${HERO_H}vh`, transform: `translate(-50%, 30%) rotate(${tilt}deg)`, transformOrigin: "bottom center" }}
          aria-hidden
        >
          {hero ? (
            hero.ok ? (
              /* [B3] 주인공 테두리 — 배경·무지개 길·주인공이 전부 같은 명도의 파스텔이라 아이 자신의
                 캐릭터가 묻혔다. 흰 테두리 + 먹색 후광으로 어떤 배경에서도 주인공이 화면의 주인이 되게. */
              /* [숨 쉬는 세계] 포털 중(active=false)엔 엔진이 멈춰 주인공이 얼어붙는다 —
                 안쪽 img만 숨 쉬게 한다(래퍼 transform은 위치·tilt를 소유. index.css 주석 참조). */
              <img
                src={hero.src} alt="" draggable={false} className={`h-full w-auto${active ? "" : " ww-idle-breathe"}`}
                style={{ filter: heroRim("drop-shadow(0 4px 10px hsl(258 60% 6% / 0.55))") }}
              />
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

        {/* 착지 충격 — 바닥을 따라 **납작하게** 퍼진다(scaleY 0.3). 원이 아니라 타원이라
            "아래로 쿵"의 방향이 읽히고, 색도 흰색이 아니라 무지개 트랙과 같은 계열이라
            마법 탑 배경 위에서 비눗방울로 보이지 않는다. */}
        {landShock > 0 && !reduced && (
          <div
            className="pointer-events-none absolute z-[29]"
            style={{ left: `${BOTTOM.x}%`, bottom: `${BOTTOM.y}%`, transform: "translate(-50%, 50%)" }}
            aria-hidden
          >
            <span
              data-fx="land-shock"
              className="block rounded-full"
              style={{
                width: `${52 * landShock}vw`,
                height: `${52 * landShock}vw`,
                border: "5px solid hsl(320 92% 74% / 0.9)",
                boxShadow: "0 0 26px hsl(48 100% 76% / 0.75)",
                animation: "slideLand 0.75s cubic-bezier(0.2,0.8,0.3,1) forwards",
              }}
            />
          </div>
        )}

        {/* 씽! 손맛 플레어 — 밀 때마다 캐릭터 옆에 팡 */}
        {flare && !reduced && (
          <div
            key={flare.id}
            className="pointer-events-none absolute z-20 font-extrabold"
            style={{ left: `${Math.min(78, flare.x + 10)}%`, bottom: `${flare.y}%`, transform: "translate(-50%, 50%)", color: flare.big ? "hsl(320 92% 60%)" : "hsl(200 92% 52%)", fontSize: flare.big ? 28 : 20, textShadow: "0 2px 6px hsl(0 0% 100% / 0.8)", animation: "slideFlare 0.5s ease-out forwards" }}
            aria-hidden
          >
            {flare.big ? copy.flareBig : copy.flareSmall}
          </div>
        )}

        {/* 온보딩(무언어) — 첫 밀기 전, 캐릭터 아래 맥동("여길 밀어") */}
        {showHint && (
          <div className="pointer-events-none absolute z-[9]" style={{ left: `${hintP.x}%`, bottom: `${hintP.y}%`, transform: "translate(-50%, 50%)" }} aria-hidden>
            <span className="block h-16 w-16 rounded-full" style={{ background: "radial-gradient(circle, hsl(48 100% 78% / 0.65) 0%, hsl(48 100% 72% / 0.12) 46%, transparent 70%)", animation: "slideHint 1.2s ease-in-out infinite" }} />
          </div>
        )}
        </div>
      </div>

      <style>{`
        @keyframes slideHint { 0%,100% { transform: translateY(-7px) scale(0.85); opacity: 0.45 } 50% { transform: translateY(7px) scale(1.14); opacity: 0.95 } }
        @keyframes ringPulse { 0%,100% { transform: scale(0.9); opacity: 0.8 } 50% { transform: scale(1.15); opacity: 1 } }
        /* 착지 충격 — 납작하게 퍼지며 사라진다. scaleY가 작아 "바닥을 따라" 퍼진다 */
        @keyframes slideLand { 0% { transform: scale(0.12) scaleY(0.3); opacity: 0.95 } 100% { transform: scale(1) scaleY(0.3); opacity: 0 } }
        @keyframes slideFlare { 0% { transform: translate(-50%, 50%) scale(0.6); opacity: 0 } 30% { transform: translate(-50%, 20%) scale(1.15); opacity: 1 } 100% { transform: translate(-50%, -30%) scale(1); opacity: 0 } }
      `}</style>

      {/* 건너뛰기 — 갇히지 않을 출구(3초 뒤 조용히). 공통 컴포넌트 */}
      <SkipButton onSkip={onSkip} language={language} />

      {/* 피날레 — 온 슬라이드 무지개 완성 플래시(세상 변화). "해냈다" 축하는 셸(GameStage)이 담당 —
          다른 게임과 동일하게 게임 내부 성공 문구·별점 없음(사용자 판정 2026-07-24). */}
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
