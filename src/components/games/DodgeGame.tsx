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
  withGeom,
  jumpLeadX,
  DODGE_TARGET,
  HERO_X,
  DUCK_GAP,
  HERO_H_PCT,
  ROCK_H_PCT,
  DUCK_SCALE_Y,
  COMBO_MAX,
  JUMP_V0,
  type DodgeState,
} from "./dodgeEngine";
import { traumaShake, traumaDecay, idleBob, squashStretch, landSquash } from "./juiceMath";
import { BurstFx, type Burst } from "./BurstFx";
import { SkipButton } from "./SkipButton";
import { gameStageCopy } from "./gameStageCopy";
import { ComboBadge } from "./ComboBadge";
import { unlockGameAudio, sfxJump, sfxLand, sfxHit, sfxStar, sfxClear } from "./gameAudio";
import { startGameMusic, stopGameMusic, setMusicIntensity, setMusicTempo } from "./gameMusic";
import { GAME_FULLBG_SRC, useGameSprites, useGameBackgrounds, type GameSpriteKey, type LoadedSprite, type ObstacleArt, type GameVariantParams, type DodgeGlow } from "./gameAssets";
import { dodgeGeometry, type DodgeGeometry } from "./dodgeGeometry";
import { aspectOf } from "./hitGeometry";
import { cutoutPortraitSprite } from "./spriteCutout";
// DESIGN.md §9 — 시스템 컨트롤 아이콘은 lucide 단일 세트(이모지 금지)
import { ArrowBigDown, ArrowBigUp } from "lucide-react";

/** 바닥 밴드 높이(화면%) — 주인공이 여기 위에 선다 */
const FLOOR_H = 20;
/** [피날레 홀드] 클리어 조건 ≠ 종료 조건 (game-design 셀프플레이 축1) — 형제 7엔진
 *  (echo/catch/leaf/lure/rhythm/slide/sparkle)은 전부 1400~2000ms 홀드 후 복귀하는데
 *  dodge만 통과 프레임에 즉시 종료해 마지막 팡·아침 밝아짐을 볼 새가 없었다.
 *  1600ms = 다수 관례(catch/echo/sparkle)와 정렬.
 *  (pop은 여전히 즉시 종료지만 슬롯 0개 레거시라 제외 — 슬롯을 받게 되면 같은 수정 필요.) */
const CLEAR_HOLD_MS = 1600;

/**
 * high 장애물(아치·시소)의 기본 개구부 비율 — 스프라이트 아래에서부터 비어 있는 몫.
 * `gate.webp`는 컷아웃 후 개구부가 전체 높이의 **약 76%**다(원본 1024px 아치 190~830 /
 * 개구부 345~830). ⚠️ 이 «개구부 몫»만 여기 남고, **아치 높이는 `dodgeGeometry.ts`가 숙인
 * 주인공에서 유도한다**(2026-09-01) — 옛 `DUCK_GAP / 개구부` 고정식은 주인공에 폭 상한이
 * 걸리는 순간 아치만 홀로 커졌다.
 * 슬롯이 다른 스프라이트를 쓰면 `obstacleArt.highOpening`으로 덮는다(시소는 판 위치가 달라 ~0.55).
 * ⚠️ 초안은 48%로 잘못 재서 개구부가 주인공 키보다 커졌고, **서 있어도 지나갈 것처럼
 *    보이는데 규칙상 피격**이라는 거짓말이 됐다.
 */
const DEFAULT_HIGH_OPENING = 0.76;

/**
 * 세계별 "진행할수록 변하는" 연출표(세상 축적 ⑤). 배정 이유는 `gameAssets.ts`의 DodgeGlow 주석.
 *
 * ## 왜 mix-blend-mode인가 (브라우저 실측 2026-07-26)
 * 처음엔 전부 **평범한 알파 오버레이**로 짰다가 화면에서 보고 버렸다. 파란 하늘에 주황을
 * 알파로 얹으면 보색이 상쇄돼 **하늘이 회색으로 탁해진다** — 노을이 아니라 필름을 씌운 꼴이었다.
 * 크레용 그림책 화풍의 생명이 채도인데 그걸 깎는 연산이었다.
 *
 * 지금은 두 연산을 나눈다:
 * - **soft-light** — 색이 *도는* 세계(노을·새벽·무지개). 원본 채도를 지키면서 빛만 물들인다.
 *   실측: 하늘은 파랑을 유지한 채 따뜻해지고 바닥이 금빛으로 간다.
 * - **screen** — 빛이 *더해지는* 세계(무대 조명·창빛). 어두운 데는 그대로, 밝은 데가 더 밝아진다.
 *   실측: 무대 배경에 그려진 랜턴이 실제로 "켜진" 것처럼 보인다.
 *
 * `max`는 다 통과했을 때의 최종 불투명도다.
 * ⚠️ 이 레이어는 **배경(z-0)과 주인공(z-10) 사이(z-5)** 에 깔린다 — 변하는 건 세계뿐이고
 *    주인공도 장애물(z-16)도 원래 색 그대로다. 무지개를 아치로 넣을 때 이 순서가 틀려
 *    아이가 씻겨 나간 적이 있다(실측 2026-07-26).
 */
const WORLD_GLOW: Record<DodgeGlow, { background: string; blend: "soft-light" | "screen" | "normal"; max: number }> = {
  // 새벽빛이 아래에서 차오른다 — 길·언덕
  dawn: {
    background: "linear-gradient(to top, hsl(38 100% 62%) 0%, hsl(45 100% 70% / 0.50) 40%, transparent 74%)",
    blend: "soft-light",
    max: 1,
  },
  // 노을이 위에서 내린다 — 운동장·놀이터
  sunset: {
    background: "linear-gradient(to bottom, hsl(18 95% 58%) 0%, hsl(32 95% 62% / 0.55) 46%, transparent 82%)",
    blend: "soft-light",
    max: 1,
  },
  // 무지개 띠 — 물보라·사탕하늘. soft-light라 옅은 값이어도 색이 산다
  // ⚠️ **아치여야 한다.** 처음엔 가로 띠(linear-gradient)로 짰는데 화면에서는 "색이 살짝 도는"
  //    것일 뿐 무지개로 안 읽혔다(실측 2026-07-26). 화면 아래 바깥을 중심으로 한 radial의
  //    얇은 링이라야 하늘을 가로지르는 활이 된다.
  //    blend도 normal이다 — screen으로는 밝은 낮 배경 위에서 희끄무레해져 색 띠가 안 보였다.
  //    주인공 아래 레이어라 실색을 써도 아이가 안 씻긴다.
  rainbow: {
    background:
      "radial-gradient(115% 88% at 50% 126%, transparent 60%, hsl(285 70% 66% / 0.42) 63.5%, hsl(215 80% 62% / 0.45) 67%, hsl(150 65% 58% / 0.40) 70.5%, hsl(48 95% 62% / 0.45) 74%, hsl(14 85% 62% / 0.42) 77.5%, transparent 81%)",
    blend: "normal",
    max: 1,
  },
  // 무대 조명이 위에서 원뿔로 내려온다 — 커튼·무대
  spotlight: {
    background: "radial-gradient(120% 78% at 50% -6%, hsl(48 100% 72% / 0.55) 0%, hsl(45 95% 66% / 0.22) 42%, transparent 70%)",
    blend: "screen",
    max: 1,
  },
  // 창빛이 왼쪽 위에서 비스듬히 든다 — 도서관 같은 실내
  window: {
    background: "linear-gradient(148deg, hsl(45 100% 70% / 0.50) 0%, hsl(42 90% 62% / 0.20) 36%, transparent 64%)",
    blend: "screen",
    max: 1,
  },
};

type DodgeGameProps = {
  /** 아이의 화면이 되었는가(포털이 걷혔나). false면 시뮬레이션을 멈춘다 —
   *  근거·실측은 `GameStage`의 `GameComponentProps.active` 주석. 기본 true(데모·테스트 호환) */
  active?: boolean;
  onClear: () => void;
  onSkip: () => void;
  /** 화면 글자의 언어 — 셸이 서버 판정값(`chatLanguage`)을 내려 준다. 없으면 한국어. */
  language?: string;
  characterSrc?: string;
  /** 조합별 장애물 아트 오버라이드(선택). 없으면 rock(low)·gate(high) 기본 */
  obstacleArt?: ObstacleArt;
  /** 카드 변형(§11.2) — dodgeLocomotion: "roll"이면 지상 이동이 데굴데굴 구르기 연출(조작 불변) */
  variantParams?: GameVariantParams;
};

export const DodgeGame = memo(({ active = true, onClear, onSkip, characterSrc, obstacleArt, variantParams, language }: DodgeGameProps) => {
  /** 버튼 라벨 — 표는 `gameStageCopy.ts`. */
  const copy = gameStageCopy(language);
  // 루프가 매 프레임 읽는 최신 active. **effect 의존성으로 넣지 않는다** —
  // 넣으면 포털이 걷힐 때 effect가 재생성돼 음악·rAF가 다시 시작된다.
  const activeRef = useRef(active);
  activeRef.current = active;
  const reduced = useReducedMotion();
  // 이동 연출 변형(배정표 A.0-5·A.5) — 렌더 층 전용. 점프 조작·충돌 판정은 완전히 불변.
  // roll=데굴 구르기(지상 회전) · slide=미끄럼 자세(기울기+모션라인 — 정지 이미지라 포즈 대신 연출).
  const roll = variantParams?.dodgeLocomotion === "roll";
  const slide = variantParams?.dodgeLocomotion === "slide";
  // 궤적 연출 — rainbow(무지개 사이로)·spark(반짝 슝). 주인공 뒤로 흐르는 빛띠(렌더만)
  const trail = variantParams?.dodgeTrail;
  // 점프 전용 슬롯(시소 등)은 숙이기 장애물을 안 낸다(§10.1). 마운트 시 고정(슬롯 상수라 안정적)
  const stateRef = useRef<DodgeState>(createDodgeState({ jumpOnly: obstacleArt?.jumpOnly, pattern: obstacleArt?.dodgePattern, collect: obstacleArt?.dodgeCollect }));
  const worldRef = useRef<HTMLDivElement | null>(null);
  /** 스테이지 높이/너비 — 그림 치수와 판정 폭이 **둘 다** 여기서 나온다(dodgeGeometry.ts) */
  const [stageAspect, setStageAspect] = useState(0);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const clearedRef = useRef(false);
  const holdTimerRef = useRef<number | null>(null);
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
  const highOpening = obstacleArt?.highOpening ?? DEFAULT_HIGH_OPENING;
  /**
   * 그림 치수 + 판정 폭 — **한 계산에서 같이 나온다**(2026-09-01).
   * 옛 코드는 CSS가 자기 치수를 따로 정하고 엔진이 고정 상수로 판정해 폰에서 5.3배 어긋났다.
   * 스프라이트가 아직 안 왔으면 null을 넘겨 기본 종횡비로 계산한다 — 도착하면 다시 계산된다.
   */
  const geo = useMemo<DodgeGeometry | null>(
    () =>
      stageAspect > 0
        ? dodgeGeometry(
            stageAspect,
            hero,
            lowSprite ? { aspect: lowSprite.aspect, key: lowKey } : null,
            highSprite ? { aspect: highSprite.aspect, key: highKey } : null,
            highOpening,
          )
        : null,
    [stageAspect, hero, lowSprite, highSprite, lowKey, highKey, highOpening],
  );
  const bg = useGameBackgrounds();
  // [B5] 슬롯별 세로 풀블리드 배경(선택). 없으면 옛 가로 밴드 경로 그대로 — 회귀 0
  const fullBgSrc = obstacleArt?.bg ? GAME_FULLBG_SRC[obstacleArt.bg] : null;
  // 세상 축적 ⑤ — 슬롯이 종류를 안 고르면 세계가 안 변한다(옛 dodgeDawn 미지정과 같은 동작)
  const glow = obstacleArt?.dodgeGlow ? WORLD_GLOW[obstacleArt.dodgeGlow] : null;

  // ⚠️ effect 의존성으로 넣지 않는다 — 넣으면 스프라이트가 도착할 때마다 rAF·음악이 재시작된다
  //    (`activeRef`와 같은 이유). 루프는 매 프레임 최신 값을 ref로 읽는다.
  const geoRef = useRef<DodgeGeometry | null>(geo);
  geoRef.current = geo;

  /** 스테이지 크기를 관찰한다 — 회전·창 크기 변경에도 그림과 판정이 함께 따라간다 */
  useEffect(() => {
    const el = worldRef.current;
    if (!el) return;
    const read = () => {
      const box = el.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) setStageAspect(aspectOf(box));
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    unlockGameAudio();
    startGameMusic();
    return stopGameMusic;
  }, []);

  useEffect(() => {
    if (!characterSrc) return;
    let alive = true;
    void cutoutPortraitSprite(characterSrc).then((r) => {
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
      // ⏸ 아직 아이의 화면이 아니다(포털 연출 중) — 세계를 멈춰 둔다.
      //    루프는 계속 돌려 두고 **엔진만** 안 돌린다. 근거·실측은 GameStage의 `active` 주석.
      if (!activeRef.current) {
        lastTsRef.current = null; // 재개 시 dt 점프 방지(멈춘 동안의 시간이 한 프레임에 몰리면 순간이동)
        rafRef.current = requestAnimationFrame(loop);
        return;
      }
      const last = lastTsRef.current;
      lastTsRef.current = ts;
      // 탭 전환·스크롤로 dt가 튀면 장애물이 순간이동해 억울한 피격이 난다 → clamp
      const dt = last === null ? 16.67 : Math.min(48, ts - last);

      // 판정 폭을 그림에서 받아 붙인다. 값이 안 바뀌면 같은 객체가 돌아온다(withGeom).
      const g = geoRef.current;
      const prev = g ? withGeom(stateRef.current, g) : stateRef.current;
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
      // (홀드 중엔 억제 — 클리어 이후의 통과·피격·수집은 게임이 끝난 세계의 잔향이라
      //  팡·피격음이 성공의 순간을 오염시킨다. 점프·착지음은 물리 마무리라 유지.)
      if (!clearedRef.current && next.cleared > prev.cleared) {
        flashAtRef.current = next.t;
        const id = ++burstIdRef.current;
        // 방금 주인공을 지난 장애물 자리에서 터진다
        setBursts((prevB) => [
          ...prevB.slice(-4),
          { id, xPct: HERO_X, yPct: FLOOR_H + (geoRef.current?.heroH ?? HERO_H_PCT) * 0.5, combo: next.combo },
        ]);
        // 콤보에 따라 피치가 오른다 — "쌓인다"는 느낌
        sfxStar(1 + Math.min(COMBO_MAX, next.combo) * 0.06);
      }

      if (!clearedRef.current && next.hits > prev.hits) {
        hitAtRef.current = next.t;
        sfxHit();
      }

      // [ST-G G-2] 점프 정점 수집 — 팡 + 음계 상승(청각 보상). 미수집은 무벌이라 여기 안 온다.
      // (알려진 좁은 갭: 홀드 중 착지 관성 구간에서 별을 스치면 엔진 카운트는 올라가는데
      //  FX만 억제돼 트레이 숫자가 소리 없이 +1 될 수 있다 — jumpOnly+collect 조합은
      //  growth.1 하나뿐이고 창이 <1s라 수용. 거슬리면 엔진 tick에 cleared 전달로 원천 차단.)
      for (const c of clearedRef.current ? [] : next.justCollected) {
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
        // [피날레 홀드] 즉시 복귀(옛 동작)는 마지막 팡·아침 밝아짐이 눈에 담기기 전에
        // 화면을 걷어갔다 — 다른 6엔진과 같은 관례로 여운을 준다. 탭 입력은 clearedRef가 막는다.
        holdTimerRef.current = window.setTimeout(() => onClear(), CLEAR_HOLD_MS);
      }
      if (clearedRef.current) {
        // 홀드 중 물리: 주인공이 공중이면 **착지까지만** 계속 돌린다 — 마지막 장애물은
        // 점프로 넘는 순간 클리어되는 게 보통이라, 즉시 멈추면 공중에 얼어붙는다(lure R3 사고의
        // 변형). 착지하면 루프를 멈춰 성공 프레임에서 여운 — 이후 새 장애물이 주인공을
        // 소리 없이 관통하는 그림(축4 신빙성 위반)을 만들지 않는다. 버스트·새벽 빛·음악은
        // rAF 밖(CSS·오디오)이라 계속 살아 있다.
        if (isAirborne(next)) rafRef.current = requestAnimationFrame(loop);
        return;
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
    };
  }, [onClear]);

  const { t, y, cleared, obstacles, scroll, collectibles } = snapshot;
  const ducking = isDucking(snapshot);

  const firstUnresolved = obstacles.find((o) => !o.resolved);
  /**
   * 온보딩 큐(AI 시연·손 대신): 장애물이 다가오는데 아직 한 번도 못 넘었으면 히어로에 은은한
   * 맥동 링 — "여길 탭하면 폴짝"만 몸으로, 대신 눌러주진 않는다(game-design 온보딩 반전).
   *
   * ## 왜 시간 제한을 뺐나 (2026-08-13 편집장 피드백 "진입할 때 뭘 해야 할지 몰라 당황스럽다")
   * 옛 조건에 `t < 3400`이 있었다. **아무것도 안 한 아이에게서 3.4초 뒤에 유일한 단서가 꺼진다** —
   * 당황해서 멈춘 아이가 정확히 그 큐를 잃는 아이다. `slide`는 같은 결함으로 GAM-P0-004에서
   * 이미 "첫 링을 켤 때까지"로 고쳐졌고 `rhythm`도 "첫 탭까지"다. 그 계약을 여기로 전파한다.
   *
   * 나머지 조건은 그대로 남긴다 — `y <= 0.01`(공중에선 안 뜬다)·`firstUnresolved`(넘을 게 있을 때만).
   * 즉 큐는 "지금 뛰어야 할 순간"에만 켜지므로, 계속 켜 두어도 잔소리가 되지 않는다.
   */
  const showTapPulse = jumpOnly && cleared === 0 && y <= 0.01 && !!firstUnresolved;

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
        ref={worldRef}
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
        /* 촬영·검수 하네스가 «언제 눌러야 하는가»를 여기서 읽는다(엔진 `jumpLeadX` 주석).
           하네스가 물리를 흉내 내면 튜닝을 바꿀 때마다 조용히 어긋난다. */
        data-tapat={Math.round(jumpLeadX(snapshot))}
        data-pattern={obstacleArt?.dodgePattern ?? "even"}
        data-nextspawnx={Math.round(snapshot.nextSpawnX)}
        data-collected={snapshot.collected}
        data-collectibles={snapshot.collectibles.filter((c) => !c.collected).length}
        data-firstcolx={(() => { const c = snapshot.collectibles.find((c) => !c.collected && c.x > HERO_X - 4); return c ? Math.round(c.x) : ""; })()}
        data-firstkind={firstUnresolved?.kind ?? ""}
        className="hidden"
        aria-hidden
      />

      {/* ── 세상 축적 ⑤ — 통과할수록 세계가 변한다 ──
          "잘해도 화면에 남는 게 없다"를 고치는 유일한 장치다. 같이 있던 어둠 추격은 접었고
          (2026-07-23 — dodgeEngine.ts 상단 [ST-H 접음]), 이 연출만 남겼다.
          ⚠️ 발밑 자국으로 축적을 만들 수는 없다 — 월드가 초당 38~58% 흐르는 탓에 0.8초면
             화면 밖이라 **안 쌓인다**(브라우저 실측 2026-07-23). 그래서 축적을 화면 전체로 옮겼다.
          ⚠️ 렌더 전용이다 — 엔진 상태를 안 읽고 `cleared` 하나만 본다(판정·스테이크 불변).
          종류·세계별 배정 이유는 `gameAssets.ts`의 DodgeGlow 주석. */}
      {glow && (
        <div
          data-fx="world-glow"
          data-glow={obstacleArt?.dodgeGlow}
          // ⚠️ z는 배경(z-0)보다 위, **주인공(z-10)보다 아래**여야 한다.
          //    옛 chase-dawn은 z-13이라 주인공 위에 덮였고, 값을 세게 주자 빨간 장화가
          //    분홍으로 씻겼다(브라우저 실측 2026-07-26). 변해야 하는 건 세계지 아이가 아니다.
          className="pointer-events-none absolute inset-0 z-[5]"
          style={{
            opacity: Math.min(1, cleared / DODGE_TARGET) * glow.max,
            background: glow.background,
            mixBlendMode: glow.blend,
            transition: "opacity 420ms",
          }}
          aria-hidden
        />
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
      {/* [2-4] 배경 분리 칩 — 이 트랙은 회화적 배경 일러스트 **위**에 얹힌다. 바탕 없이 두면
          흰 테두리 점들이 밝은 하늘·들판에 묻혀 "미완성 디버그 요소"처럼 읽혔다(감사 C·5).
          어두운 반투명 칩은 밝은·어두운 배경 양쪽에서 동작한다. 중첩 div 대신 컨테이너
          자체를 left-1/2 중앙 고정 + w-fit으로 바꿔 태그 구조를 건드리지 않는다. */}
      <div className="pointer-events-none absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[hsl(var(--ink)/0.22)] px-2.5 py-1.5 backdrop-blur-[2px]">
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
      {/* [B5] 슬롯 배경이 있으면 **세로 풀블리드 한 장**이 화면을 다 덮는다 — 다른 6엔진과 같은 문법.
           옛 가로 밴드(far·mid)는 하단에만 깔려 세로 폰에서 상단 54%가 단색 하늘이었다(검수 2026-07-25).
           inset -4%는 크레용 가장자리 깃털을 화면 밖으로 미는 로스터 공통 기법.
           패럴랙스를 얹지 않는 이유: 장면이 이어붙는 그림이 아니라 반복하면 이음매가 보인다.
           "세계가 흐른다"는 감각은 스크롤하는 장애물·바닥 타일이 이미 담당한다. */}
      {fullBgSrc ? (
        <div
          className="pointer-events-none absolute inset-[-4%] z-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${fullBgSrc})` }}
          aria-hidden
        />
      ) : (
        <>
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
        </>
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
        // 판정이 끝나도 아직 앞에 있으면 그대로 그린다 — 다가오는 장애물이 흐려지면
        // «이미 지나갔다»로 잘못 읽힌다(새 판정은 겹침 시작에 결론이 나므로 훨씬 이르다).
        const dim = o.resolved && o.x < HERO_X ? 0.4 : 1;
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
                // ⚠️ 치수는 **판정과 같은 계산**에서 온다(`dodgeGeometry.ts`). 여기서 따로 정하면
                //    그림과 판정이 다시 갈라진다 — 그게 2026-09-01에 고친 병이다.
                //    폭은 %화면폭, 높이는 %화면높이. 상한이 걸리면 높이도 같이 줄어 온다.
                height: `${geo ? geo.lowH : ROCK_H_PCT}%`,
                width: geo ? `${geo.lowW}%` : "max-content",
                transform: "translateX(-50%)",
                opacity: dim,
                filter: "drop-shadow(0 3px 6px hsl(var(--ink) / 0.25))",
              }}
            >
              {lowSprite ? (
                // 상한 안에서 비율 유지 — 폰에선 폭이 먼저 걸려 높이가 함께 줄어든다
                // object-bottom — 남는 세로 공간이 생겨도 **바닥에 붙는다**. 옛 코드는 폭 상한만
                // 걸고 높이를 그대로 둬서 자갈 무더기가 폰에서 28px 떠 있었다.
                <img src={lowSprite.src} alt="" draggable={false} className="h-full w-full object-contain object-bottom" />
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
        // 높이는 숙인 주인공 + 여유에서 되나눈 값이다(dodgeGeometry.ts)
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
              // 아치 높이는 **숙인 주인공에서 유도**된다(`dodgeGeometry.ts`) — 주인공이 상한에
              // 걸려 작아지면 아치도 같이 준다. 고정값이면 폰에서 아치만 남아 부푼다.
              height: `${geo ? geo.highH : Math.round(DUCK_GAP / highOpening)}%`,
              width: geo ? `${geo.highW}%` : "max-content",
              transform: "translateX(-50%)",
              opacity: dim,
              filter: "drop-shadow(0 4px 8px hsl(var(--ink) / 0.25))",
            }}
          >
            {highSprite ? (
              <img src={highSprite.src} alt="" draggable={false} className="h-full w-full object-contain object-bottom" />
            ) : (
              <div className="h-full w-full rounded-t-full border-[10px] border-b-0 border-[hsl(var(--ink)/0.35)]" />
            )}
          </div>
        );
      })}

      {/* ── 바닥 ── */}
      {/* [T7] 바닥 — 하드 밴드 + 잔디/흙 지면 타일(상/하단 분리 → 어지러움, 사용자 검수) 제거.
          하늘과 부드럽게 블렌드되는 소프트 그라디언트 지면(하드 경계 없음) + 은은한 지면선만.
          [B5] 슬롯 배경이 있으면 **민트 지면을 걷는다** — 새 배경은 자기 바닥(무대 마루·도서관
          바닥·모래·잔디)을 이미 그려서 갖고 있어, 그 위에 민트를 덮으면 색이 싸운다
          (무대 슬롯에서 나무 마루가 초록으로 물드는 걸 브라우저에서 확인). 지면선만 남긴다. */}
      <div
        className="absolute inset-x-0 bottom-0 z-0"
        style={{
          height: `${FLOOR_H + 6}%`,
          background: fullBgSrc
            ? undefined
            : "linear-gradient(to bottom, hsl(var(--mint) / 0) 0%, hsl(var(--mint) / 0.35) 26%, hsl(var(--mint) / 0.7) 100%)",
        }}
      >
        {/* 히어로가 서는 지면선 — 은은한 소프트 라인(하드 밴드 아님).
            슬롯 배경일 땐 배경 바닥 위에 얹히므로 더 옅게(있다는 것만 알면 된다). */}
        <div
          className="absolute inset-x-0"
          style={{
            bottom: `${(FLOOR_H / (FLOOR_H + 6)) * 100}%`,
            height: "2px",
            background: fullBgSrc ? "hsl(var(--paper) / 0.35)" : "hsl(var(--mint) / 0.5)",
            filter: "blur(1px)",
          }}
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
          // ⚠️ 판정과 같은 계산에서 온다(`dodgeGeometry.ts`). 폭 상한이 **판정 기하의 지배항**이라
          //    여기서 임의로 키우면 «넘을 수 없는 크기»가 다시 만들어진다.
          height: `${geo ? geo.heroH : HERO_H_PCT}%`,
          // ⚠️ 기하가 아직 없으면(스테이지 크기 미측정 첫 프레임) **폭을 지정하지 않는다** —
          //    아래 img가 그때는 `w-auto`라 내재 종횡비로 자기 폭을 정한다(옛 동작 그대로).
          //    여기서 폭을 비운 채 img에 `w-full`을 주면 «부모 폭 미확정 ← 자식이 부모의 100%»
          //    순환이 된다(검수 지적 2026-09-01). 장애물 분기가 `max-content`로 같은 구멍을
          //    막고 있는 것과 짝을 맞춘다.
          width: geo ? `${geo.heroW}%` : undefined,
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
          /* [숨 쉬는 세계] 포털 중(active=false)엔 엔진이 멈춰 주인공이 얼어붙는다 —
             안쪽 img만 숨 쉬게 한다(래퍼 transform은 엔진 스냅샷 소유. index.css 주석 참조). */
          <img
            src={hero.src}
            alt=""
            draggable={false}
            className={`h-full object-contain object-bottom ${geo ? "w-full" : "w-auto"}${active ? "" : " ww-idle-breathe"}`}
          />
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

      {/* 건너뛰기 — 갇히지 않을 출구(3초 뒤 조용히). 공통 컴포넌트.
          ⚠️ stopPropagation은 SkipButton 안에 있다 — jumpOnly 월드가 탭-애니웨어라
             skip 탭이 점프로 새면 안 된다(옛 주석의 이유 그대로 보존). */}
      <SkipButton onSkip={onSkip} language={language} />

      {/* 온보딩 손(jumpOnly) — 첫 장애물 시연 동안 "톡=폴짝"을 검지로 보여준다(2번째부턴 X) */}
      {showTapPulse && !reduced && (
        <div
          className="pointer-events-none absolute z-[9]"
          style={{ left: `${HERO_X}%`, bottom: `${FLOOR_H + (geo?.heroH ?? HERO_H_PCT) * 0.5}%`, transform: "translate(-50%, 50%)" }}
          aria-hidden
        >
          {/* 히어로에 은은한 숨쉬기 글로우 — "여길 탭하면 폴짝"만, 대신 안 눌러줌 */}
          <span
            className="block h-24 w-24 rounded-full"
            // ⚠️ 여기 있던 `--sun`은 **정의된 적 없는 유령 토큰**이었다 — `hsl( / 0.5)`가 되어
            //    gradient 선언 전체가 무효가 되고, 이 글로우가 **투명하게 렌더돼 왔다**(2026-08-02 실측).
            //    무언어 온보딩의 탭 힌트가 소리 없이 죽어 있던 것. `--gold`로 교체(정의된 토큰).
            style={{ background: "radial-gradient(circle, hsl(var(--gold) / 0.5) 0%, hsl(var(--gold) / 0.14) 44%, transparent 70%)", animation: "ttGlow 1.5s ease-in-out infinite" }}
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
          버튼: 아이콘-우선 원형 썸(Pok Pok·Toca류).

          ⚠️ **크기 산식이 틀려 있었다** (실측 2026-07-26). 옛 주석은 "96px = 물리 ≥2cm"라고
             적었는데, 390 CSS px 뷰포트 폰(아이폰 13 = 실폭 64.6mm)에서 1 CSS px ≈ 0.166mm다.
             즉 96px = **15.9mm** — game-design 스킬의 절대 하한 18mm(0.7in)에도 못 미쳤다.
             120px = 19.9mm ≈ 권장 2cm. 아동 미스율이 급등하는 구간이라 하한이 아니라 권장으로 맞춘다.

          ⚠️ 아이콘은 **이모지가 아니라 lucide**다(DESIGN.md §9 — 시스템 컨트롤은 단일 세트).
             2026-07-26까지 여기만 🙇·🦘가 남아 있었다(이모지 제거 PR #470의 누락분). 이모지는
             기기마다 다르게 그려져 "이 버튼이 뭐다"가 폰마다 달라지고, 크레용 화풍과도 안 맞았다.
             제스처는 **위=폴짝 / 아래=숙이기** 화살표가 프리리더에게 가장 직관적이다
             (글자 "점프"는 4~6세가 못 읽는다 — 라벨은 부모용으로 남긴다). */}
      {!jumpOnly && (
        <div className="z-30 flex shrink-0 items-center justify-center gap-8 bg-[hsl(var(--paper))] px-3 pb-4 pt-3 shadow-[0_-4px_16px_hsl(var(--ink)/0.12)]">
          <button
            type="button"
            onPointerDown={doDuck}
            aria-label={copy.duck}
            className="flex h-[120px] w-[120px] flex-col items-center justify-center rounded-full bg-[hsl(var(--secondary))] text-[hsl(var(--secondary-foreground))] shadow-lg ring-4 ring-[hsl(var(--secondary)/0.3)] transition-transform active:scale-90"
          >
            <ArrowBigDown size={34} strokeWidth={2} fill="currentColor" aria-hidden />
            <span className="mt-0.5 text-sm font-extrabold">{copy.duck}</span>
          </button>
          <button
            type="button"
            onPointerDown={doJump}
            aria-label={copy.jump}
            className="flex h-[120px] w-[120px] flex-col items-center justify-center rounded-full bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] shadow-lg ring-4 ring-[hsl(var(--primary)/0.3)] transition-transform active:scale-90"
          >
            <ArrowBigUp size={34} strokeWidth={2} fill="currentColor" aria-hidden />
            <span className="mt-0.5 text-sm font-extrabold">{copy.jump}</span>
          </button>
        </div>
      )}
    </div>
  );
});

DodgeGame.displayName = "DodgeGame";
