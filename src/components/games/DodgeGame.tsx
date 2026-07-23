/**
 * [게임 프로토타입] 피하기(Dodge) — 렌더 + 입력
 * 로직은 `dodgeEngine.ts`(순수). 여기는 rAF 루프와 연출만.
 *
 * ## 폐기된 러너와 무엇이 다른가 (`2026-07-18-story-game-prototype.md` §6)
 * | | 폐기된 러너 | 이 게임 |
 * |---|---|---|
 * | 주인공 | 달리는 척 → **정지 이미지라 얼어 보였다** | **제자리에서 반응만** — 정지 이미지가 자연스럽다 |
 * | 수집물 | 별(서사 무관, "뜬금없다") | 없음 — 장애물 통과가 곧 목표 |
 * | 아트 | SVG 손코딩 | 생성 파이프라인 에셋 |
 * | 카드 연결 | 없음 | **카드가 곧 조작**(점프/숙이기) |
 *
 * ## 왜 화면 탭이 아니라 버튼 2개인가
 * 조작이 두 가지(점프·숙이기)라 화면을 상하로 나눠 탭받으면 4~6세가 경계를 못 읽는다.
 * NN/g 아동 UX: 만 9세 미만은 드래그·영역 구분이 어렵고 터치 타깃은 2cm(≈76px) 이상.
 * → **명시적 큰 버튼 2개.** 무엇을 누를지가 화면에 그대로 쓰여 있다.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import {
  createDodgeState,
  tick,
  jump,
  duck,
  isDucking,
  isAirborne,
  isCleared,
  DODGE_TARGET,
  HERO_X,
  DUCK_GAP,
  HERO_H_PCT,
  ROCK_H_PCT,
  DUCK_SCALE_Y,
  COMBO_MAX,
  JUMP_V0,
  isChaseFrozen,
  chaseGap,
  type DodgeState,
} from "./dodgeEngine";
import { traumaShake, traumaDecay, idleBob, squashStretch, landSquash } from "./juiceMath";
import { BurstFx, type Burst } from "./BurstFx";
import { ComboBadge } from "./ComboBadge";
import { unlockGameAudio, sfxJump, sfxLand, sfxHit, sfxStar, sfxClear } from "./gameAudio";
import { startGameMusic, stopGameMusic, setMusicIntensity, setMusicTempo } from "./gameMusic";
import { useGameSprites, useGameBackgrounds, type GameSpriteKey, type LoadedSprite, type ObstacleArt, type GameVariantParams } from "./gameAssets";
import { cutoutSprite } from "./spriteCutout";

/** 바닥 밴드 높이(화면%) — 주인공이 여기 위에 선다 */
const FLOOR_H = 20;

/**
 * high 장애물(아치·시소)의 기본 개구부 비율 — 스프라이트 아래에서부터 비어 있는 몫.
 * `gate.webp`는 컷아웃 후 개구부가 전체 높이의 **약 76%**다(원본 1024px 아치 190~830 /
 * 개구부 345~830). `GATE_H = DUCK_GAP / 개구부`여야 개구부 상단이 숙이기 통과 높이와 맞는다.
 * 슬롯이 다른 스프라이트를 쓰면 `obstacleArt.highOpening`으로 덮는다(시소는 판 위치가 달라 ~0.55).
 * ⚠️ 초안은 48%로 잘못 재서 개구부가 주인공 키보다 커졌고, **서 있어도 지나갈 것처럼
 *    보이는데 규칙상 피격**이라는 거짓말이 됐다.
 */
const DEFAULT_HIGH_OPENING = 0.76;

type DodgeGameProps = {
  onClear: () => void;
  onSkip: () => void;
  characterSrc?: string;
  /** 조합별 장애물 아트 오버라이드(선택). 없으면 rock(low)·gate(high) 기본 */
  obstacleArt?: ObstacleArt;
  /** 카드 변형(§11.2) — dodgeLocomotion: "roll"이면 지상 이동이 데굴데굴 구르기 연출(조작 불변) */
  variantParams?: GameVariantParams;
};

export const DodgeGame = memo(({ onClear, onSkip, characterSrc, obstacleArt, variantParams }: DodgeGameProps) => {
  const reduced = useReducedMotion();
  // 이동 연출 변형(배정표 A.0-5·A.5) — 렌더 층 전용. 점프 조작·충돌 판정은 완전히 불변.
  // roll=데굴 구르기(지상 회전) · slide=미끄럼 자세(기울기+모션라인 — 정지 이미지라 포즈 대신 연출).
  const roll = variantParams?.dodgeLocomotion === "roll";
  const slide = variantParams?.dodgeLocomotion === "slide";
  // 궤적 연출 — rainbow(무지개 사이로)·spark(반짝 슝). 주인공 뒤로 흐르는 빛띠(렌더만)
  const trail = variantParams?.dodgeTrail;
  // 점프 전용 슬롯(시소 등)은 숙이기 장애물을 안 낸다(§10.1). 마운트 시 고정(슬롯 상수라 안정적)
  const stateRef = useRef<DodgeState>(createDodgeState({ jumpOnly: obstacleArt?.jumpOnly, pattern: obstacleArt?.dodgePattern, collect: obstacleArt?.dodgeCollect, chase: obstacleArt?.dodgeChase }));
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const clearedRef = useRef(false);
  const wasAirborneRef = useRef(false);
  const hitAtRef = useRef(-9999);
  const landedAtRef = useRef(-9999);
  const flashAtRef = useRef(-9999);
  const collectPopAtRef = useRef(-9999); // 별 주운 순간 — 하단 트레이 팝(T3 수집 피드백)
  const burstIdRef = useRef(0);

  const [bursts, setBursts] = useState<Burst[]>([]);

  const [snapshot, setSnapshot] = useState<DodgeState>(stateRef.current);
  const [hero, setHero] = useState<LoadedSprite | null>(null);

  // 슬롯 오버라이드 → 스프라이트 키. ⚠️ useMemo로 배열 ref를 고정(인라인이면 매 렌더 재컷아웃)
  const lowKey = obstacleArt?.low ?? "rock";
  const highKey = obstacleArt?.high ?? "gate";
  const jumpOnly = obstacleArt?.jumpOnly ?? false;
  // jumpOnly면 high 장애물을 안 내므로 high 스프라이트를 로드·컷아웃하지 않는다(F2 — 쓸 키만 넘긴다)
  const spriteKeys = useMemo<GameSpriteKey[]>(() => (jumpOnly ? [lowKey] : [lowKey, highKey]), [lowKey, highKey, jumpOnly]);
  const art = useGameSprites(spriteKeys);
  const lowSprite = art[lowKey];
  const highSprite = art[highKey];
  // high 스프라이트 높이 — 개구부 상단이 숙이기 통과선에 오도록(시소는 highOpening으로 조정)
  const gateH = Math.round(DUCK_GAP / (obstacleArt?.highOpening ?? DEFAULT_HIGH_OPENING));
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

  // 입력 — 엔진이 공중/지상·버퍼를 판정한다. 공중에서도 호출해야 버퍼가 기록된다.
  // 소리는 실제 이륙 순간에만 rAF 루프가 낸다(버퍼 발동 이륙도 포함하기 위해).
  const doJump = useCallback(() => {
    stateRef.current = jump(stateRef.current);
  }, []);

  const doDuck = useCallback(() => {
    const s = stateRef.current;
    if (isAirborne(s)) return;
    stateRef.current = duck(s);
  }, []);

  // jumpOnly 슬롯 — 화면 아무 데나 탭 = 폴짝(액션 버튼 없이 깔끔·탭 타깃 문제 원천 제거).
  // 온보딩: AI 자동시연·검지 손 없음(2026-07-23 폐기 — game-design 스킬). 아이가 첫 프레임부터 직접.
  const handleWorldTap = useCallback(() => {
    if (clearedRef.current) return;
    doJump();
  }, [doJump]);

  useEffect(() => {
    const loop = (ts: number) => {
      const last = lastTsRef.current;
      lastTsRef.current = ts;
      // 탭 전환·스크롤로 dt가 튀면 장애물이 순간이동해 억울한 피격이 난다 → clamp
      const dt = last === null ? 16.67 : Math.min(48, ts - last);

      const prev = stateRef.current;
      const next = tick(prev, dt);
      stateRef.current = next;

      // 이륙 — 직접 점프든 버퍼 발동이든 지면→공중 전환에서 소리를 낸다
      if (!wasAirborneRef.current && isAirborne(next)) {
        sfxJump();
      }
      // 착지 — 정지 이미지라도 먼지와 소리가 있으면 "닿았다"고 느껴진다
      if (wasAirborneRef.current && !isAirborne(next)) {
        landedAtRef.current = next.t;
        sfxLand();
      }
      wasAirborneRef.current = isAirborne(next);

      // 성공 — 장애물을 통과한 순간 무언가 터진다(루브릭 C). 콤보가 높을수록 화려하다.
      if (next.cleared > prev.cleared) {
        flashAtRef.current = next.t;
        const id = ++burstIdRef.current;
        // 방금 주인공을 지난 장애물 자리에서 터진다
        setBursts((prevB) => [
          ...prevB.slice(-4),
          { id, xPct: HERO_X, yPct: FLOOR_H + HERO_H_PCT * 0.5, combo: next.combo },
        ]);
        // 콤보에 따라 피치가 오른다 — "쌓인다"는 느낌
        sfxStar(1 + Math.min(COMBO_MAX, next.combo) * 0.06);
      }

      if (next.hits > prev.hits) {
        hitAtRef.current = next.t;
        sfxHit();
      }

      // [ST-G G-2] 점프 정점 수집 — 팡 + 음계 상승(청각 보상). 미수집은 무벌이라 여기 안 온다.
      for (const c of next.justCollected) {
        const id = ++burstIdRef.current;
        setBursts((prevB) => [...prevB.slice(-4), { id, xPct: c.x, yPct: FLOOR_H + c.y, combo: c.n }]);
        sfxStar(1.5 + Math.min(12, c.n) * 0.05); // 정점 보상은 장애물 통과보다 높은 톤(반짝임)
        collectPopAtRef.current = next.t; // 하단 트레이 팝(수집 피드백)
      }

      // 음악은 진행도에 반응한다 — 후반이 급해진다
      const f = next.cleared / DODGE_TARGET;
      setMusicIntensity(Math.min(1, f));
      setMusicTempo(1 + f * 0.3);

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

  const { t, y, cleared, obstacles, scroll, collectibles } = snapshot;
  const ducking = isDucking(snapshot);

  const firstUnresolved = obstacles.find((o) => !o.resolved);
  // 온보딩 큐(AI 시연·손 대신): 첫 장애물 접근 중 아직 안 뛰었으면 히어로에 은은한 맥동 링 —
  // "여길 탭하면 폴짝"만 몸으로, 대신 눌러주진 않는다(game-design 온보딩 반전).
  const showTapPulse = jumpOnly && cleared === 0 && y <= 0.01 && t < 3400 && !!firstUnresolved;

  // 피격 흔들림 — 공용 trauma 모델(juiceMath). 제곱 감쇠는 함수 안에서 처리된다.
  const sinceHit = t - hitAtRef.current;
  const trauma = reduced ? 0 : traumaDecay(sinceHit, 380);
  const { x: shakeX, y: shakeY } = traumaShake(trauma, t, 15);
  const shakeK = trauma; // 아래 컨테이너 transform 조건에 재사용

  // 성공 플래시 — 통과 순간 화면이 살짝 밝아진다(루브릭 C, 세 번째 동시 신호)
  const sinceFlash = t - flashAtRef.current;
  const flash = !reduced && sinceFlash < 180 ? (1 - sinceFlash / 180) * 0.14 : 0;

  // 착지 먼지
  const sinceLand = t - landedAtRef.current;
  const dustK = !reduced && sinceLand < 320 ? 1 - sinceLand / 320 : 0;

  // [T3] 별 수집 트레이 팝 — 별 주운 직후 살짝 커졌다 돌아온다(수집이 눈에 보이게)
  const sinceColPop = t - collectPopAtRef.current;
  const collectTrayPop = !reduced && sinceColPop < 260 ? 1 + (1 - sinceColPop / 260) * 0.4 : 1;

  // 피격 넉백 — 뒤로 밀렸다 되돌아온다
  const knockback = sinceHit < 300 ? Math.sin((sinceHit / 300) * Math.PI) * 4.5 : 0;

  // 점프 중 살짝 앞으로 기울기 — 정지 이미지에 "움직인다"는 인상을 준다
  const tilt = reduced ? 0 : Math.max(-14, Math.min(14, -snapshot.vy * 0.12));

  // ── B 생명감 (juiceMath) ──
  const airborne = isAirborne(snapshot);
  const grounded = !airborne && !ducking;
  // idle bob — 가만히 서 있어도 숨 쉰다. translateY로 넣어야 하네스 M1이 감지한다.
  const bobPx = grounded && !reduced ? idleBob(t, 3, 1000) : 0;
  // roll 변형(A.0-5) — 지상·비피격에서만 몸이 데굴 회전(800ms/바퀴). 공중·숙임·피격은 바로 선다.
  const rollDeg = roll && grounded && !reduced && sinceHit >= 220 ? Math.round((t / 2.222) % 360) : 0;
  // slide 변형(A.5 #6) — ⚠️ 프로토 1차(상시 -12° 기울기)는 사용자 판정 "어지럽다"로 기각(2026-07-22):
  // 몸은 내리막인데 땅·배경은 평평한 시각 부조화 + 점프마다 0↔-12° 튐이 원인. 재설계 =
  // 기울기 0, 속도감은 모션라인만(아래 slide-lines). 자세는 바꾸지 않는다.
  const slideDeg = 0;
  // 스쿼시·스트레치 — 공중=속도 기반, 착지 직후=충격, 숙이기=고정, 그 외=1
  let sx = 1;
  let sy = 1;
  if (ducking) {
    sx = 1.15;
    sy = DUCK_SCALE_Y;
  } else if (airborne && !reduced) {
    const q = squashStretch(snapshot.vy, JUMP_V0, 0.14);
    sx = q.scaleX;
    sy = q.scaleY;
  } else if (sinceLand < 180 && !reduced) {
    const q = landSquash(sinceLand, 180, 0.16);
    sx = q.scaleX;
    sy = q.scaleY;
  }

  return (
    /* 화면을 꽉 채운다. ⚠️ 초안은 max-w-540px로 폭을 제한했다 — "데스크탑에서 캐릭터가
          작아 보인다"는 걱정 때문이었으나, 터뜨리기(PopGame)가 폭 제한 없이도 멀쩡한 것으로
          반증됐다(사용자 지적 2026-07-20: "달리기 게임만 배경이 안 찬다"). 폭을 제한하면
          데스크탑에서 양옆에 크림색 여백이 생겨 두 게임이 따로 논다. 배경이 꽉 차면 되고,
          캐릭터는 HERO_X=22%에 고정이라 폭이 넓어져도 자리가 자연스럽다. 타이밍은 %라 무영향. */
    <div
      className="flex h-full w-full select-none flex-col overflow-hidden"
      style={{ transform: shakeK > 0 ? `translate3d(${shakeX}px, ${shakeY}px, 0)` : undefined }}
    >
      {/* ── 게임 월드 ──
          ⚠️ 조작 버튼과 **겹치지 않는다.** 초안은 버튼을 월드 위에 absolute로 올렸는데
             버튼이 바닥 밴드와 낮은 장애물(바위)을 통째로 가려 아이가 뭘 피하는지 못 봤다
             (브라우저 검증 2026-07-19). 월드와 조작은 형제 레이어여야 한다. */}
      <div
        className="relative flex-1 overflow-hidden bg-gradient-to-b from-[hsl(var(--sky))] via-[hsl(var(--accent)/0.5)] to-[hsl(var(--peach)/0.4)]"
        onPointerDown={jumpOnly ? handleWorldTap : undefined}
        role={jumpOnly ? "button" : undefined}
        tabIndex={jumpOnly ? 0 : undefined}
        aria-label={jumpOnly ? "화면을 톡 눌러 폴짝 뛰어넘기" : undefined}
        style={jumpOnly ? { touchAction: "manipulation" } : undefined}
      >
      {/* ── 계측 프로브 ──
          화면에 아무것도 그리지 않는다. `scripts/game_feel_capture.mjs`가
          "성공한 순간"·"부딪힌 순간"을 알아내는 유일한 통로다.
          ⚠️ 이게 없으면 하네스는 rAF 루프 안의 사건을 밖에서 볼 수 없다.
             DOM 계측이 게임 play 단계의 표준 검증 수단이다
             (`2026-07-19-game-verification-standard.md` §1ⓔ). */}
      <span
        data-game-probe="dodge"
        data-cleared={cleared}
        data-hits={snapshot.hits}
        data-t={Math.round(t)}
        data-firstx={firstUnresolved ? Math.round(firstUnresolved.x) : ""}
        data-pattern={obstacleArt?.dodgePattern ?? "even"}
        data-nextspawnx={Math.round(snapshot.nextSpawnX)}
        data-collected={snapshot.collected}
        data-collectibles={snapshot.collectibles.filter((c) => !c.collected).length}
        data-firstcolx={(() => { const c = snapshot.collectibles.find((c) => !c.collected && c.x > HERO_X - 4); return c ? Math.round(c.x) : ""; })()}
        data-firstkind={firstUnresolved?.kind ?? ""}
        data-chase={obstacleArt?.dodgeChase ? "1" : "0"}
        data-chasex={Math.round(snapshot.chaseX)}
        data-chasegap={Math.round(chaseGap(snapshot))}
        data-chasefrozen={snapshot.chaseEnabled && isChaseFrozen(cleared) ? "1" : "0"}
        data-trailmarks={snapshot.trailMarks.length}
        className="hidden"
        aria-hidden
      />

      {/* ── [ST-H] 불빛 트레일 — 내가 지나온 자리. 어둠 경계~주인공 사이가 곧 안전 마진 ── */}
      {snapshot.chaseEnabled && (
        <>
          {/* 세상 변화(⑤) — **스크롤에 안 쓸려가는 유일한 축적**.
              ⚠️ 발밑 반딧불 자국은 월드가 초당 38~58% 흐르는 탓에 0.8초면 화면 밖이라 **안 쌓인다**
                 (브라우저 실측 2026-07-23). 러너에서 "쌓이는 트레일"은 구조적으로 불가능해서
                 축적을 화면 전체로 옮겼다 — 통과할수록 그림자가 걷히고 아침이 밝아온다. */}
          <div
            data-fx="chase-dawn"
            className="pointer-events-none absolute inset-0 z-[13]"
            style={{
              opacity: Math.min(1, cleared / DODGE_TARGET),
              background:
                "linear-gradient(to top, hsl(38 100% 72% / 0.40) 0%, hsl(45 100% 82% / 0.22) 38%, transparent 72%)",
              transition: "opacity 420ms",
            }}
            aria-hidden
          />
          <div
            data-fx="trail-lit"
            className="pointer-events-none absolute z-[14]"
            style={{
              left: `${snapshot.chaseX}%`,
              width: `${Math.max(0, HERO_X - snapshot.chaseX)}%`,
              bottom: `${FLOOR_H - 2}%`,
              height: "7%",
              background:
                "linear-gradient(to right, hsl(45 100% 70% / 0.15), hsl(48 100% 78% / 0.65) 45%, hsl(50 100% 86% / 0.9))",
              filter: "blur(2px)",
            }}
            aria-hidden
          />
          {/* 통과할 때마다 찍힌 불빛 자국 — 어둠이 다가오면 하나씩 삼켜진다 */}
          {snapshot.trailMarks.map((m) => {
            const mx = HERO_X - (snapshot.scroll - m);
            if (mx < -5 || mx > 105) return null;
            return (
              <span
                key={m}
                data-fx="trail-mark"
                className="pointer-events-none absolute z-[15] rounded-full"
                style={{
                  left: `${mx}%`,
                  bottom: `${FLOOR_H - 1}%`,
                  width: "4.5%",
                  aspectRatio: "1",
                  transform: "translateX(-50%)",
                  background:
                    "radial-gradient(circle, hsl(50 100% 92% / 0.95) 0%, hsl(45 100% 72% / 0.7) 40%, transparent 72%)",
                }}
                aria-hidden
              />
            );
          })}
          {/* 어둠이 칸을 뺏은 순간 — 스테이크가 **보여야** 스테이크다(스킬 셀프플레이 축 2).
              엔진의 chaseTookAt을 소비: 260ms 동안 화면 가장자리가 어둑 물결친다. */}
          {(() => {
            const since = t - snapshot.chaseTookAt;
            if (!(since >= 0 && since < 260) || reduced) return null;
            const k = 1 - since / 260;
            return (
              <div
                data-fx="chase-took"
                className="pointer-events-none absolute inset-0 z-[17]"
                style={{
                  opacity: k,
                  background: `radial-gradient(ellipse at left center, hsl(255 45% 20% / ${0.55 * k}) 0%, transparent 62%)`,
                }}
                aria-hidden
              />
            );
          })()}

          {/* ── 어둠 — 왼쪽에서 밀려온다. 주인공을 절대 덮치지 않는다(CHASE_MAX_X 상한) ── */}
          <div
            data-fx="chase-dark"
            className="pointer-events-none absolute inset-y-0 left-0 z-[16]"
            style={{
              width: `${Math.max(0, snapshot.chaseX)}%`,
              // ⚠️ 거의 검정(0.97)으로 했더니 파스텔 풍경 위 "밤의 커튼"이라 4~8세엔 위협적이었다.
              //    황혼 보라로 낮추고, 아래에서 차오르게 마스크를 걸어 **지면에서 자라는 그림자**로 읽히게.
              background:
                "linear-gradient(to right, hsl(255 38% 22% / 0.82) 0%, hsl(252 40% 27% / 0.7) 55%, hsl(250 44% 34% / 0.36) 86%, transparent 100%)",
              maskImage: "linear-gradient(to bottom, transparent 0%, hsl(0 0% 0% / 0.25) 32%, #000 62%)",
              WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, hsl(0 0% 0% / 0.25) 32%, #000 62%)",
            }}
            aria-hidden
          />
        </>
      )}

      {/* 성공 플래시 — 통과 순간 화면이 살짝 밝아진다(C, 세 번째 동시 신호) */}
      {flash > 0 && (
        <div
          data-fx="flash"
          className="pointer-events-none absolute inset-0 z-20 bg-[hsl(var(--paper))]"
          style={{ opacity: flash }}
        />
      )}

      {/* 터짐 — 파티클 + 확산 링. data-fx를 달아 하네스가 센다(S2) */}
      <BurstFx bursts={reduced ? [] : bursts} />

      {/* ── 진행 표시: 통과한 장애물 12칸 ── */}
      <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center gap-1.5 px-4">
        {Array.from({ length: DODGE_TARGET }, (_, i) => (
          <span
            key={i}
            className={`h-4 w-4 rounded-full border-2 border-[hsl(var(--paper))] transition-colors ${
              i < cleared ? "bg-[hsl(var(--peach))]" : "bg-[hsl(var(--paper)/0.35)]"
            }`}
          />
        ))}
      </div>

      {/* ── 배경 parallax — 주인공은 제자리, 세계가 흐른다 ──
          ⚠️ **장식용 구름을 두지 않는다.** 초안은 배경에도 구름을 뿌렸는데
             높은 장애물이 같은 `cloud` 에셋이라 아이가 **피할 것과 배경을 구분 못 했다**
             (브라우저 검증 2026-07-19). 화면의 구름은 전부 "피해야 할 것"이어야 한다.
             하늘 장식은 먼 언덕(bg.far)이 대신한다. */}
      {/* ⚠️ 배경 밴드는 **repeat-x**로 깐다. `cutoutSprite`가 여백을 트림해 원본보다 좁아져
             있어서, `<img width:200% objectFit:fill>`로 늘리면 한 조각만 깔리고
             **잘린 사각형 경계**가 보인다(브라우저 검증 2026-07-19). 바닥 타일도 같은 이유. */}
      {bg.far && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 opacity-35"
          style={{
            height: `${FLOOR_H + 26}%`,
            backgroundImage: `url(${bg.far.src})`,
            backgroundRepeat: "repeat-x",
            backgroundSize: "auto 100%",
            backgroundPositionX: `${-((scroll * 0.14) % 100)}%`,
          }}
        />
      )}
      {bg.mid && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 opacity-40"
          style={{
            height: `${FLOOR_H + 12}%`,
            backgroundImage: `url(${bg.mid.src})`,
            backgroundRepeat: "repeat-x",
            backgroundSize: "auto 100%",
            backgroundPositionX: `${-((scroll * 0.35) % 100)}%`,
          }}
        />
      )}

      {/* ── 장애물 ──
          ⚠️ **높은 장애물은 위쪽 통로를 끝까지 막는다.** 초안은 구름 한 덩이만 띄웠는데
             그 위가 텅 비어 아이가 "점프로 넘을 수 있다"고 읽었다. 규칙상 그건 피격이므로
             **화면이 거짓말을 한 것**이다(주은 판정 2026-07-19).
             천장까지 이어 붙여 "숙여야만 지나간다"가 눈에 보이게 한다.
          ⚠️ z는 주인공보다 **위**다. 같은 z면 DOM 순서상 주인공이 얹혀 뚫고 가는 것처럼
             보인다. 장애물이 앞에 있어야 "뒤로 지나간다"는 깊이감이 생긴다. */}
      {/* [ST-G G-2] 점프 정점 수집물(별·반딧불 글로우 모트) — collect 프리셋만. 점프해 스치면 딸려온다.
          판정은 엔진, 여기선 글로우 오브만. 정점 높이(COLLECT_Y)라 점프해야 닿는다. */}
      {collectibles.filter((c) => !c.collected).map((c) => (
        <div
          key={`col-${c.id}`}
          data-collectible
          className="pointer-events-none absolute z-[16]"
          style={{ left: `${c.x}%`, bottom: `${FLOOR_H + c.y}%`, transform: "translate(-50%, 50%)" }}
        >
          {/* 또렷한 골드 별 — 배경(책·커튼) 위에서도 읽히게 흰 외곽선 + 밝은 글로우 + 살랑 회전(T3 가시성) */}
          <div
            className="relative flex items-center justify-center"
            style={{ width: "34px", height: "34px", animation: reduced ? undefined : "colStar 1.6s ease-in-out infinite" }}
          >
            <span className="absolute inset-[-40%] rounded-full" style={{ background: "radial-gradient(circle, rgba(255,225,120,0.85) 0%, rgba(255,210,77,0.28) 40%, transparent 68%)" }} aria-hidden />
            <svg viewBox="0 0 24 24" width="34" height="34" style={{ filter: "drop-shadow(0 1px 3px rgba(120,80,0,0.55))", position: "relative" }}>
              <path d="M12 1.6 L14.9 8.6 L22.4 9.2 L16.7 14 L18.6 21.3 L12 17.2 L5.4 21.3 L7.3 14 L1.6 9.2 L9.1 8.6 Z" fill="#FFCE3A" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" />
              <path d="M12 5 L13.2 9 L10.8 9 Z" fill="#FFF4C4" opacity="0.9" />
            </svg>
          </div>
        </div>
      ))}
      {obstacles.map((o) => {
        const dim = o.resolved ? 0.4 : 1;
        if (o.kind === "low") {
          return (
            <div
              key={o.id}
              data-obstacle="low"
              data-x={o.x.toFixed(1)}
              className="pointer-events-none absolute z-20"
              style={{
                left: `${o.x}%`,
                bottom: `${FLOOR_H}%`,
                // ⚠️ 높이 기준. 폭 기준으로 잡으면 데스크탑에서 부푼다(engine 주석 참조)
                height: `${ROCK_H_PCT}%`,
                transform: "translateX(-50%)",
                opacity: dim,
                filter: "drop-shadow(0 3px 6px hsl(var(--ink) / 0.25))",
              }}
            >
              {lowSprite ? (
                <img src={lowSprite.src} alt="" draggable={false} className="h-full w-auto" />
              ) : (
                <div className="aspect-square h-full rounded-xl bg-[hsl(var(--ink)/0.35)]" />
              )}
            </div>
          );
        }
        // 높은 장애물 — 낮은 꽃 아치. **숙여야 지나가는 문**으로 한눈에 읽힌다.
        // ⚠️ 초안은 구름을 천장까지 세로로 쌓았는데 "구름 기둥"으로 보여
        //    피할 것이 아니라 장식 벽으로 읽혔다(주은 판정 2026-07-19).
        //    아치는 통로가 그림 안에 있어서 "여기로 지나가되 낮다"가 자명하다.
        // 높이 GATE_H는 아치 개구부 상단이 DUCK_GAP에 오도록 잡았다
        // (원본 이미지에서 개구부가 전체 높이의 약 48%).
        return (
          <div
            key={o.id}
            data-obstacle="high"
            data-x={o.x.toFixed(1)}
            className="pointer-events-none absolute z-20 flex justify-center"
            style={{
              left: `${o.x}%`,
              bottom: `${FLOOR_H}%`,
              height: `${gateH}%`,
              transform: "translateX(-50%)",
              opacity: dim,
              filter: "drop-shadow(0 4px 8px hsl(var(--ink) / 0.25))",
            }}
          >
            {highSprite ? (
              <img src={highSprite.src} alt="" draggable={false} className="h-full w-auto" />
            ) : (
              <div className="h-full w-full rounded-t-full border-[10px] border-b-0 border-[hsl(var(--ink)/0.35)]" />
            )}
          </div>
        );
      })}

      {/* ── 바닥 ── */}
      {/* [T7] 바닥 — 하드 밴드 + 잔디/흙 지면 타일(상/하단 분리 → 어지러움, 사용자 검수) 제거.
          하늘과 부드럽게 블렌드되는 소프트 그라디언트 지면(하드 경계 없음) + 은은한 지면선만. */}
      <div
        className="absolute inset-x-0 bottom-0 z-0"
        style={{
          height: `${FLOOR_H + 6}%`,
          background: "linear-gradient(to bottom, hsl(var(--mint) / 0) 0%, hsl(var(--mint) / 0.35) 26%, hsl(var(--mint) / 0.7) 100%)",
        }}
      >
        {/* 히어로가 서는 지면선 — 은은한 소프트 라인(하드 밴드 아님) */}
        <div
          className="absolute inset-x-0"
          style={{ bottom: `${(FLOOR_H / (FLOOR_H + 6)) * 100}%`, height: "2px", background: "hsl(var(--mint) / 0.5)", filter: "blur(1px)" }}
          aria-hidden
        />
      </div>

      {/* ── 주인공: 제자리. 점프=translateY, 숙이기=scaleY. 프레임 애니메이션 없음 ── */}
      <div
        data-hero={ducking ? "duck" : isAirborne(snapshot) ? "air" : "stand"}
        data-locomotion={roll ? "roll" : slide ? "slide" : "run"}
        className="pointer-events-none absolute z-10"
        style={{
          // 피격 시 뒤로 밀렸다 돌아온다 — 부딪혔다는 게 눈에 보여야 한다
          left: `${HERO_X - knockback}%`,
          bottom: `${FLOOR_H + y}%`,
          // ⚠️ 높이 기준. 폭 기준이면 데스크탑에서 아치의 3.85배가 된다
          height: `${HERO_H_PCT}%`,
          // idle·스쿼시·숙이기·기울기를 한 transform으로. ⚠️ transition을 두지 않는다 —
          // idle 연속 운동이 transition에 걸리면 뭉개지고, 없애면 조작도 더 즉각적이다(A축 이득).
          // roll 변형(A.0-5): 지상에서만 몸이 데굴 회전(중심축) — 점프하면 바로 서서 읽기를 지킨다.
          transform: `translateX(-50%) translateY(${-bobPx}px) rotate(${tilt + rollDeg + slideDeg}deg) scaleX(${sx}) scaleY(${sy})`,
          transformOrigin: rollDeg !== 0 ? "center" : "bottom center",
          // 피격 — 탈색(brightness)은 캐릭터를 유령처럼 만든다. 붉게 번쩍이고 살짝 투명해진다
          filter: sinceHit < 220 ? "sepia(0.7) saturate(3) hue-rotate(-25deg)" : undefined,
          opacity: sinceHit < 220 && Math.floor(sinceHit / 55) % 2 === 0 ? 0.55 : 1,
        }}
      >
        {hero ? (
          <img src={hero.src} alt="" draggable={false} className="h-full w-auto" />
        ) : (
          <div className="aspect-[3/4] h-full rounded-2xl bg-[hsl(var(--peach))]" />
        )}
      </div>

      {/* 궤적·미끄럼 연출(A.5) — 주인공 뒤로 흐르는 빛띠/모션라인. 렌더만, 판정 무관 */}
      {(trail || slide) && !reduced && (
        <div
          data-fx={trail ? `trail-${trail}` : "slide-lines"}
          className="pointer-events-none absolute z-[9]"
          style={{ left: `${HERO_X - knockback}%`, bottom: `${FLOOR_H + y + 4}%`, transform: "translateX(-100%)" }}
        >
          {trail === "rainbow" && (
            <div
              className="h-3 w-24 rounded-full opacity-70"
              style={{
                background:
                  "linear-gradient(90deg, transparent, hsl(2 82% 64%), hsl(28 92% 63%), hsl(52 92% 67%), hsl(140 58% 63%), hsl(205 82% 67%), hsl(275 65% 72%))",
                filter: "blur(1.5px)",
              }}
            />
          )}
          {trail === "spark" && (
            <div className="relative h-6 w-24">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className="absolute rounded-full bg-[hsl(48_95%_80%)]"
                  style={{
                    right: `${i * 22}%`,
                    top: `${(i % 2) * 60}%`,
                    width: `${8 - i}px`,
                    height: `${8 - i}px`,
                    opacity: 0.9 - i * 0.18,
                    boxShadow: "0 0 8px hsl(48 95% 75% / 0.9)",
                  }}
                />
              ))}
            </div>
          )}
          {!trail && slide && (
            // 미끄럼 속도감은 이 라인들만 담당(기울기 기각 — 위 slideDeg 주석). 살짝 물결치게.
            <div className="flex flex-col gap-1.5">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className="h-[3px] rounded-full bg-[hsl(0_0%_100%/0.55)]"
                  style={{
                    width: `${58 - i * 12}px`,
                    marginLeft: `${i * 9 + (reduced ? 0 : Math.sin(t / 160 + i) * 4)}px`,
                    opacity: 0.65 - i * 0.12,
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* 착지 먼지 */}
      {dustK > 0 && (
        <div
          className="pointer-events-none absolute z-10"
          style={{ left: `${HERO_X - knockback}%`, bottom: `${FLOOR_H}%`, transform: "translateX(-50%)" }}
        >
          {[-1, 0, 1].map((d) => (
            <span
              key={d}
              className="absolute block h-2 w-2 rounded-full bg-[hsl(var(--paper))]"
              style={{
                opacity: dustK * 0.9,
                transform: `translate(${d * 26 * (1 - dustK)}px, ${-8 * (1 - dustK)}px) scale(${0.6 + (1 - dustK)})`,
              }}
            />
          ))}
        </div>
      )}

      {/* 연속 성공 배지(R3) — 피격이 콤보를 끊으니 "이어가고 싶은" 동기가 보인다 */}
      <ComboBadge combo={snapshot.combo} />

      {/* [T3] 별 수집 트레이 — 주울 때마다 카운트가 오르고 팝(수집을 화면에서 보여준다). collect 프리셋만. */}
      {obstacleArt?.dodgeCollect && (
        <div
          className="absolute left-3 top-10 z-30 flex items-center gap-1.5 rounded-full bg-[hsl(var(--paper)/0.9)] px-3 py-1.5 shadow"
          style={{ transform: `scale(${collectTrayPop})`, transformOrigin: "left center" }}
          aria-label={`모은 별 ${snapshot.collected}개`}
        >
          <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden>
            <path d="M12 1.6 L14.9 8.6 L22.4 9.2 L16.7 14 L18.6 21.3 L12 17.2 L5.4 21.3 L7.3 14 L1.6 9.2 L9.1 8.6 Z" fill="#FFCE3A" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" />
          </svg>
          <span className="text-base font-extrabold tabular-nums text-[hsl(var(--ink))]">{snapshot.collected}</span>
        </div>
      )}
      <style>{`@keyframes colStar { 0%,100% { transform: rotate(-8deg) scale(0.94) } 50% { transform: rotate(8deg) scale(1.08) } }`}</style>

      {/* 건너뛰기 — 갇히지 않을 유일한 출구. 월드 안 상단 우측.
          ⚠️ stopPropagation: jumpOnly 월드가 탭-애니웨어라 skip 탭이 점프로 새지 않게 */}
      <button
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
          onSkip();
        }}
        className="absolute right-3 top-10 z-30 rounded-full bg-[hsl(var(--paper)/0.85)] px-4 py-2 text-sm font-bold text-[hsl(var(--ink-soft))] shadow"
      >
        건너뛰기 ⏭
      </button>

      {/* 온보딩 손(jumpOnly) — 첫 장애물 시연 동안 "톡=폴짝"을 검지로 보여준다(2번째부턴 X) */}
      {showTapPulse && !reduced && (
        <div
          className="pointer-events-none absolute z-[9]"
          style={{ left: `${HERO_X}%`, bottom: `${FLOOR_H + HERO_H_PCT * 0.5}%`, transform: "translate(-50%, 50%)" }}
          aria-hidden
        >
          {/* 히어로에 은은한 숨쉬기 글로우 — "여길 탭하면 폴짝"만, 대신 안 눌러줌 */}
          <span
            className="block h-24 w-24 rounded-full"
            style={{ background: "radial-gradient(circle, hsl(var(--sun) / 0.5) 0%, hsl(var(--sun) / 0.14) 44%, transparent 70%)", animation: "ttGlow 1.5s ease-in-out infinite" }}
          />
        </div>
      )}
      <style>{`@keyframes ttGlow { 0%,100% { transform: scale(0.82); opacity: 0.55 } 50% { transform: scale(1.12); opacity: 0.95 } }`}</style>
      </div>

      {/* ── 조작 ──
          jumpOnly(단일 동작)면 **버튼 없이 화면 아무 데나 탭 = 폴짝** + 첫 장애물 AI 시연(손 힌트) —
          rhythm과 통일된 온보딩, 화면이 깔끔하다(사용자 확정 2026-07-22, ST-O §13.4).
          dual(점프+숙이기, 현 growth.0 1슬롯)만 큰 버튼 2개 유지 — 조작이 둘이라 탭-애니웨어로는
          못 가린다(4~6세는 상하 탭 영역 경계를 못 읽는다, NN/g 아동 UX §13.4·상단 주석).
          버튼: 아이콘-우선 원형 썸(Pok Pok·Toca류), 96px = 물리 ≥2cm(NN/g 타깃). */}
      {!jumpOnly && (
        <div className="z-30 flex shrink-0 items-center justify-center gap-8 bg-[hsl(var(--paper))] px-3 pb-4 pt-3 shadow-[0_-4px_16px_hsl(var(--ink)/0.12)]">
          <button
            type="button"
            onPointerDown={doDuck}
            aria-label="숙이기"
            className="flex h-24 w-24 flex-col items-center justify-center rounded-full bg-[hsl(var(--secondary))] text-[hsl(var(--secondary-foreground))] shadow-lg ring-4 ring-[hsl(var(--secondary)/0.3)] transition-transform active:scale-90"
          >
            <span className="text-3xl leading-none">🙇</span>
            <span className="mt-1 text-sm font-extrabold">숙이기</span>
          </button>
          <button
            type="button"
            onPointerDown={doJump}
            aria-label="점프"
            className="flex h-24 w-24 flex-col items-center justify-center rounded-full bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] shadow-lg ring-4 ring-[hsl(var(--primary)/0.3)] transition-transform active:scale-90"
          >
            <span className="text-3xl leading-none">🦘</span>
            <span className="mt-1 text-sm font-extrabold">점프</span>
          </button>
        </div>
      )}
    </div>
  );
});

DodgeGame.displayName = "DodgeGame";
