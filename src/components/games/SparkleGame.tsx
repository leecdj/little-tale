/**
 * [게임 G-sparkle] 반짝이 팡 — 렌더 + 입력.
 * 로직은 `sparkleEngine.ts`(순수). 여기는 rAF 루프와 연출만.
 * 스킬: .claude/skills/game-design
 *
 * ## 이전 게임과 무엇이 다른가 (게임마다 달라야 함 — 스킬)
 * - 배경: 낮 하늘(pop·dodge) → **진짜 밤하늘 일러스트 에셋**(Gemini 생성, 실제 달) — 반짝이가 빛나게
 * - 움직임: 흐름/스크롤 → **사방으로 통통 튐**(물리 반사)
 * - 캐릭터: 있음 → **없음**. 세상을 직접 손가락으로 만진다
 * - 피날레: 없음 → **무지개 생성**(세상이 화사해진다)
 *
 * ## 재사용
 * `BurstFx`(톡=폭발), `GameStage` 셸. juiceMath는 캐릭터가 없어 idle 불필요.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import {
  createSparkleState,
  tick,
  popAt,
  isCleared,
  SPARKLE_TARGET,
  SPARKLE_R,
  CLOUD_R,
  COMBO_MAX,
  type SparkleState,
} from "./sparkleEngine";
import { BurstFx, type Burst } from "./BurstFx";
import { SkipButton } from "./SkipButton";
import { aspectOf } from "./hitGeometry";
import { ComboBadge } from "./ComboBadge";
import { GAME_FULLBG_SRC, useGameSprites, type GameSpriteKey, type GameVariantParams, type SparkleArt } from "./gameAssets";
import { unlockGameAudio, sfxStar, sfxClear, sfxBomb } from "./gameAudio";
import { startGameMusic, stopGameMusic, setMusicIntensity, setMusicTempo } from "./gameMusic";

type SparkleGameProps = {
  /** 아이의 화면이 되었는가(포털이 걷혔나). false면 시뮬레이션을 멈춘다 —
   *  근거·실측은 `GameStage`의 `GameComponentProps.active` 주석. 기본 true(데모·테스트 호환) */
  active?: boolean;
  onClear: () => void;
  onSkip: () => void;
  /** 화면 글자의 언어 — 셸이 서버 판정값(`chatLanguage`)을 내려 준다. 없으면 한국어. */
  language?: string;
  characterSrc?: string;
  /** 슬롯별 스킨(ST-B) — 목표물 룩(spray/fluff)·배경. 없으면 무지개 방울·밤하늘 */
  sparkleArt?: SparkleArt;
  /** 카드 변형(§11.2) — sparkleStyle: blow(멀리 날림)/waft(살랑 흩어짐). 렌더만 */
  variantParams?: GameVariantParams;
};

/** blow/waft 변형의 날아가는 방울 — 톡 지점에서 태어나 실려 나간다 */
type FlyAway = { id: number; x: number; y: number; drift: number };

/**
 * 룩별 목표물 색 팔레트(렌더만 — 엔진 무관). 대사 명사와 일치(배정표 A.1):
 * 기본=무지개 방울(밤하늘 위) / spray=물방울(파랑·청록, 시냇가 낮) / fluff=홀씨(크림 솜털, 언덕 낮).
 * 낮 배경은 밝아서 fluff엔 그림자를 진하게 줘 대비를 지킨다.
 */
const LOOKS = {
  default: { hue: (id: number) => (id * 47) % 360, sat: 90, lite: 72, bgColor: "hsl(260 42% 18%)", shadow: 0.75 },
  spray: { hue: (id: number) => 185 + ((id * 17) % 45), sat: 85, lite: 62, bgColor: "hsl(200 45% 80%)", shadow: 0.8 },
  fluff: { hue: (_id: number) => 45, sat: 35, lite: 88, bgColor: "hsl(95 35% 82%)", shadow: 0.9 },
} as const;

/** 배경에서 조용히 깜빡이는 별(살아있는 세상 — 매 2초 변화) */
const BG_STARS = Array.from({ length: 14 }, (_, i) => ({
  x: (i * 37) % 100,
  y: 6 + ((i * 53) % 70),
  d: 1.6 + ((i * 7) % 5) * 0.4, // 깜빡임 주기(s)
  s: 4 + ((i * 3) % 4), // 크기(px)
}));

// 위험물 스프라이트는 슬롯 스킨(sparkleArt.hazard)이 정한다 — 기본 bomb(먹구름, 밤하늘 전용).
// R6: 물보라=복어·홀씨밭=벌(사용자 판정 — "천둥은 물·언덕과 안 맞아"). 키 배열은 useMemo로 고정.

export const SparkleGame = memo(({ active = true, onClear, onSkip, sparkleArt, variantParams, language }: SparkleGameProps) => {
  // 루프가 매 프레임 읽는 최신 active. **effect 의존성으로 넣지 않는다** —
  // 넣으면 포털이 걷힐 때 effect가 재생성돼 음악·rAF가 다시 시작된다.
  const activeRef = useRef(active);
  activeRef.current = active;
  const reduced = useReducedMotion();
  // 카드 변형(§11.2). 엔진(popAt)은 동일 — 톡의 결과 그림·소리만 다르다.
  // blow=멀리 날림(magic.2-B) · waft=나비처럼 살랑(adventure.2-B) · burst=기본 팡.
  const fxStyle = variantParams?.sparkleStyle ?? "burst";
  const flies = fxStyle !== "burst"; // blow·waft는 BurstFx 대신 FlyAway 렌더
  const look = LOOKS[sparkleArt?.look ?? "default"];
  const bgSrc = GAME_FULLBG_SRC[sparkleArt?.bg ?? "skyNight"];
  const stateRef = useRef<SparkleState>(createSparkleState({ motion: sparkleArt?.motion, twoStage: sparkleArt?.twoStage }));
  const rafRef = useRef<number | null>(null);
  // [GAM-P2-002] 피날레→onClear 지연 타이머 — 언마운트 시 거둔다(아래 cleanup).
  const clearTimerRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const clearedRef = useRef(false);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const burstIdRef = useRef(0);
  const popAtRef = useRef(-9999);
  const zapAtRef = useRef(-9999); // 먹구름 눌린 시각 — 흔들림·플래시 연출

  const hazardKey = sparkleArt?.hazard ?? "bomb";
  // 피날레 스킨(R6c) — 물살은 무지개 대신 물보라 아치+물방울 축포(순수 CSS — 스프라이트 불필요)
  const finale = sparkleArt?.finale ?? "rainbow";
  const hazardKeys = useMemo<GameSpriteKey[]>(() => [hazardKey], [hazardKey]);
  const art = useGameSprites(hazardKeys);
  const cloudSprite = art[hazardKey];

  const [snapshot, setSnapshot] = useState<SparkleState>(stateRef.current);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [flyAways, setFlyAways] = useState<FlyAway[]>([]);
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    unlockGameAudio();
    startGameMusic();
    return stopGameMusic;
  }, []);

  // 방울을 터뜨린 순간의 연출(팡/실려나감 + 소리). 아이 탭과 AI 시연이 공유한다.
  // justPopped를 비운 상태를 돌려준다.
  const emitPop = useCallback(
    (next: SparkleState) => {
      popAtRef.current = next.t;
      if (flies) {
        // blow/waft 변형: 터지지 않고 실려 나간다 — 부드럽고 낮은 소리
        const born = next.justPopped.map((p, i) => ({
          id: burstIdRef.current + i,
          x: p.x,
          y: p.y,
          drift: ((burstIdRef.current + i) % 3) - 1, // -1·0·1 — 결정적 좌우 흩날림
        }));
        burstIdRef.current += born.length;
        setFlyAways((f) => [...f.slice(-5), ...born]);
        sfxStar((fxStyle === "waft" ? 0.85 : 0.72) + Math.min(COMBO_MAX, next.combo) * 0.05);
      } else {
        const born = next.justPopped.map((p, i) => ({
          id: burstIdRef.current + i,
          xPct: p.x,
          yPct: p.y,
          combo: p.combo,
        }));
        burstIdRef.current += born.length;
        setBursts((b) => [...b.slice(-5), ...born]);
        sfxStar(1 + Math.min(COMBO_MAX, next.combo) * 0.06);
      }
      return { ...next, justPopped: [] };
    },
    [flies, fxStyle],
  );

  const handleTap = useCallback(
    (e: React.PointerEvent) => {
      const box = boxRef.current?.getBoundingClientRect();
      if (!box) return;
      // 화면 좌표 → 게임 좌표(%). y는 아래가 0
      const px = ((e.clientX - box.left) / box.width) * 100;
      const py = ((box.bottom - e.clientY) / box.height) * 100;

      const before = stateRef.current;
      // aspect는 위 사각형에서 함께 나온다 — 추가 레이아웃 읽기 0(hitGeometry.ts 참조).
      // 방울은 관대하게, **먹구름은 그림 크기 그대로** 판정된다.
      const next = popAt(before, px, py, aspectOf(box));
      stateRef.current = next;
      if (next.popped > before.popped) {
        stateRef.current = emitPop(next);
        setSnapshot(stateRef.current);
      } else if (next.justZapped.length > 0) {
        // 먹구름을 눌렀다 — 콤보만 끊기고(벌 없음), 살짝 흔들림 + 뿅 + 낮은 소리로 "만지면 안 돼"를 알린다
        zapAtRef.current = next.t;
        sfxBomb();
        stateRef.current = { ...next, justZapped: [] };
        setSnapshot(stateRef.current);
      }
    },
    [emitPop],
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
      const next = stateRef.current;
      // 온보딩: AI 자동시연·검지 손 없음(2026-07-23 폐기 — game-design 스킬). 아이가 첫 방울부터 직접.

      const f = next.popped / SPARKLE_TARGET;
      setMusicIntensity(Math.min(1, f));
      setMusicTempo(1 + f * 0.25);

      setSnapshot(next);

      if (!clearedRef.current && isCleared(next)) {
        clearedRef.current = true;
        sfxClear();
        setCleared(true); // 무지개 피날레
        // 피날레를 잠깐 보여준 뒤 이야기로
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
  }, [onClear]);

  const { t, popped, sparkles, clouds } = snapshot;
  /**
   * 온보딩 큐(AI 시연·손 대신): 첫 방울에 은은한 맥동 링 — "여길 톡" 만, 대신 안 눌러준다.
   *
   * ## 왜 시간 제한을 뺐나 (2026-08-13 편집장 피드백 "진입할 때 뭘 해야 할지 몰라 당황스럽다")
   * 옛 조건은 `popped === 0 && t < 3400`이었다. **아무것도 안 한 아이에게서 3.4초 뒤에
   * 유일한 단서가 꺼진다** — 당황해서 멈춘 아이가 정확히 그 큐를 잃는 아이다.
   * `slide`는 같은 결함으로 GAM-P0-004에서 이미 "첫 링을 켤 때까지"로 고쳐졌고 `rhythm`도
   * "첫 탭까지"다. 그 계약을 여기로 전파한다 — 새 설계가 아니라 누락된 전파다.
   * 능숙한 아이에겐 첫 성공이 곧바로 오므로 큐는 사실상 보이지 않는다(벌도 재촉도 아니다).
   */
  const pulseTarget = popped === 0 ? sparkles.find((sp) => !sp.popped) : undefined;
  // 톡 직후 화면이 살짝 밝아진다(콤보 신호)
  const sincePop = t - popAtRef.current;
  const flash = !reduced && sincePop < 140 ? (1 - sincePop / 140) * 0.16 : 0;
  // 먹구름 눌림 직후 — 살짝 흔들리고 어두운 플래시(벌 아니라 "앗" 신호)
  const sinceZap = t - zapAtRef.current;
  const zapK = !reduced && sinceZap < 300 ? 1 - sinceZap / 300 : 0;
  const shakeX = zapK > 0 ? Math.sin(sinceZap / 18) * zapK * 6 : 0;

  return (
    <div
      ref={boxRef}
      onPointerDown={handleTap}
      role="button"
      tabIndex={0}
      aria-label={fxStyle === "burst" ? "반짝이를 톡 눌러 터뜨리기" : "방울을 톡 눌러 날려 보내기"}
      className="relative h-full w-full select-none overflow-hidden"
      // [GAM-P1-006] touchAction: "none" — 로스터 8종 중 sparkle·lure만 빠져 있었다(감사 2026-08-02).
      //   둘 다 **연타**가 주 조작이라 더블탭 확대·스크롤 간섭에 가장 취약한 조합이다.
      //   래퍼(GameStage)에도 전역 CSS에도 지정이 없어 이 컴포넌트가 유일한 방어선이다.
      style={{ backgroundColor: look.bgColor, touchAction: "none", transform: shakeX ? `translateX(${shakeX}px)` : undefined }}
    >
      {/* 배경 일러스트 — 슬롯 스킨(sparkleArt.bg, 기본 밤하늘). 로딩 전엔 위 배경색.
          inset -4%로 살짝 넘치게 깔아 크레용 가장자리 깃털을 화면 밖으로 밀어낸다(어느 종횡비든 흰줄 0). */}
      <div
        className="pointer-events-none absolute inset-[-4%] z-0 bg-cover bg-center"
        style={{ backgroundImage: `url(${bgSrc})` }}
        aria-hidden
      />

      {/* 계측 프로브 — 하네스가 "터뜨린 순간"을 읽는 통로(M2) */}
      <span data-game-probe="sparkle" data-popped={popped} data-combo={snapshot.combo} data-t={Math.round(t)} data-motion={sparkleArt?.motion ?? "bounce"} data-twostage={sparkleArt?.twoStage ? "1" : "0"} data-bigs={snapshot.sparkles.filter((s) => !s.popped && s.big).length} data-alive={JSON.stringify(snapshot.sparkles.filter((s) => !s.popped).map((s) => [Math.round(s.x), Math.round(s.y)]))} className="hidden" aria-hidden />

      {/* 진행 표시: 터뜨린 반짝이 칸.
          ⚠️ 칸 수(SPARKLE_TARGET)를 올리면 이 줄이 **좁은 폰에서 넘친다** — 줄바꿈이 없다.
          12→16으로 올렸을 때(2026-07-26) 옛 크기(16px·gap 6)는 378px가 필요해
          390px에선 여백 12px, 360px 안드로이드에선 넘쳤다. 14px·gap 4로 284px까지 줄여
          320px(SE)에서도 들어간다. 터치 대상이 아니라 읽기만 하는 표시라 작아도 된다.
          [2-4] 여기에 배경 분리 칩을 더한다 — 이 트랙은 회화적 배경 일러스트 **위**에 얹혀서
          바탕이 없으면 흰 테두리 점들이 밝은 하늘·들판에 묻힌다(감사 C·5).
          칩 패딩까지 더해도 284+16=300px라 320px 안에 들어간다(위 계산의 연장). */}
      <div className="pointer-events-none absolute left-1/2 top-3 z-20 flex max-w-[calc(100%-1rem)] -translate-x-1/2 items-center justify-center gap-1 rounded-full bg-[hsl(var(--ink)/0.22)] px-2 py-1 backdrop-blur-[2px]">
        {Array.from({ length: SPARKLE_TARGET }, (_, i) => (
          <span
            key={i}
            className={`h-3.5 w-3.5 rounded-full border-2 border-[hsl(var(--paper)/0.7)] transition-colors ${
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

      {/* 연속 성공 배지(R3) */}
      <ComboBadge combo={snapshot.combo} />

      {/* 먹구름 눌림 플래시 — 어둑한 "앗"(벌 아님) */}
      {zapK > 0 && <div data-fx="zap" className="pointer-events-none absolute inset-0 z-10 bg-[hsl(260 40% 10%)]" style={{ opacity: zapK * 0.28 }} />}

      {/* ── 먹구름 ── 만지면 안 되는 것(§10.4). 뾰족·어두운 셰이프로 방울과 대비 */}
      {clouds.map((c) => {
        const size = CLOUD_R * 2;
        const wobble = reduced ? 0 : Math.sin(t / 300 + c.phase) * 4;
        return (
          <span
            key={`cl-${c.id}`}
            data-cloud={c.id}
            className="pointer-events-none absolute z-10"
            style={{
              left: `${c.x}%`,
              bottom: `${c.y}%`,
              width: `${size}%`,
              aspectRatio: "1",
              transform: `translate(-50%, 50%) rotate(${wobble}deg)`,
              filter: "drop-shadow(0 0 10px hsl(270 60% 30% / 0.7))",
            }}
          >
            {cloudSprite ? (
              <img src={cloudSprite.src} alt="" draggable={false} className="h-full w-full object-contain" />
            ) : (
              <span className="absolute inset-0 rounded-2xl bg-[hsl(265 30% 32%)]" style={{ clipPath: "polygon(50% 0, 62% 30%, 100% 42%, 70% 62%, 78% 100%, 50% 78%, 22% 100%, 30% 62%, 0 42%, 38% 30%)" }} />
            )}
          </span>
        );
      })}

      {/* ── 통통 튀는 목표물 ── (이모지 아님 — 룩별 CSS 구슬 + 반짝 glint. 룩=슬롯 스킨, 배정표 A.1) */}
      {sparkles.map((sp) => {
        if (sp.popped) return null;
        // [ST-G G-5] 큰 방울은 1.5배 크게(연쇄의 시작점 — 판정 반경 SPARKLE_R은 불변, 시각만)
        const size = SPARKLE_R * 2 * (sp.big ? 1.5 : 1);
        const hue = look.hue(sp.id);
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
              // 낮 배경(spray·fluff)에서도 또렷하게 — 룩별 그림자 강도
              filter: `drop-shadow(0 2px 6px hsl(${hue} 40% 25% / ${look.shadow - 0.55}))`,
            }}
          >
            {/* 목표물 본체 — 룩별 유리구슬/물방울/솜털 */}
            <span
              className="absolute inset-0 rounded-full"
              style={{
                background: `radial-gradient(circle at 34% 30%, hsl(0 0% 100% / 0.95) 0%, hsl(${hue} ${look.sat}% ${look.lite}% / 0.55) 46%, hsl(${hue} ${Math.max(20, look.sat - 5)}% ${look.lite - 12}% / 0.16) 100%)`,
                boxShadow: `0 0 16px hsl(${hue} ${look.sat}% ${Math.min(92, look.lite + 2)}% / ${look.shadow}), inset 0 -5px 9px hsl(${hue} ${Math.max(20, look.sat - 10)}% ${look.lite - 20}% / 0.4), inset 3px 3px 7px hsl(0 0% 100% / 0.55)`,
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

      {/* 터짐 연출 — 톡 하면 펑 (blow 변형은 아래 flyaway가 대신한다) */}
      <BurstFx bursts={reduced ? [] : bursts} />

      {/* ── blow/waft 변형: 목표물이 실려 나간다(§11.2) — blow=멀리 날아감, waft=나비처럼 살랑 ── */}
      {flies &&
        !reduced &&
        flyAways.map((f) => {
          const hue = look.hue(f.id);
          return (
            <span
              key={`fly-${f.id}`}
              data-fx={fxStyle}
              className="pointer-events-none absolute z-20"
              style={{
                left: `${f.x}%`,
                bottom: `${f.y}%`,
                width: `${SPARKLE_R * 2}%`,
                aspectRatio: "1",
                transform: "translate(-50%, 50%)",
                // blow: 950ms 원근 축소(R3) / waft: 1200ms 살랑 지그재그(나비 — 느리고 부드럽게)
                animation: fxStyle === "waft" ? `sparkleWaft 1200ms ease-in-out forwards` : `sparkleBlowUp 950ms ease-out forwards`,
                // 좌우 흩날림은 CSS 변수로 — 결정적(-1·0·1)
                ["--blow-dx" as string]: `${20 + f.drift * 16}vw`,
                ["--waft-dx" as string]: `${(f.drift === 0 ? 1 : f.drift) * 9}vw`,
              }}
            >
              <span
                className="absolute inset-0 rounded-full"
                style={{
                  background: `radial-gradient(circle at 34% 30%, hsl(0 0% 100% / 0.9) 0%, hsl(${hue} ${look.sat}% ${look.lite}% / 0.5) 46%, hsl(${hue} ${Math.max(20, look.sat - 5)}% ${look.lite - 12}% / 0.12) 100%)`,
                  boxShadow: `0 0 14px hsl(${hue} ${look.sat}% ${Math.min(92, look.lite + 2)}% / 0.6)`,
                }}
              />
              {/* 바람 줄기 — 뒤로 스치는 흰 결(waft는 잔잔해서 생략) */}
              {fxStyle === "blow" && (
                <>
                  <span className="absolute left-[-42%] top-[38%] h-[3px] w-[46%] rounded-full bg-[hsl(0_0%_100%/0.55)]" />
                  <span className="absolute left-[-30%] top-[58%] h-[2px] w-[34%] rounded-full bg-[hsl(0_0%_100%/0.4)]" />
                </>
              )}
            </span>
          );
        })}
      {flies && (
        <style>{`@keyframes sparkleBlowUp {
          0%   { opacity: 1; translate: 0 0; scale: 1; rotate: 0deg; }
          55%  { opacity: 0.95; translate: calc(var(--blow-dx, 20vw) * 0.45) -26vh; scale: 0.55; rotate: 8deg; }
          100% { opacity: 0; translate: var(--blow-dx, 20vw) -58vh; scale: 0.16; rotate: 16deg; }
        }
        @keyframes sparkleWaft {
          0%   { opacity: 1; translate: 0 0; scale: 1; rotate: 0deg; }
          30%  { translate: var(--waft-dx, 9vw) -9vh; rotate: -7deg; }
          60%  { opacity: 0.85; translate: calc(var(--waft-dx, 9vw) * -0.6) -19vh; rotate: 7deg; scale: 0.7; }
          100% { opacity: 0; translate: var(--waft-dx, 9vw) -30vh; scale: 0.45; rotate: -5deg; }
        }`}</style>
      )}

      {/* ── 물보라 피날레(R6c) — 무지개와 같은 "배경 세상 변화" 문법의 물 버전(사용자 판정):
             반짝이는 물보라 아치가 떠오르고 물방울 축포가 솟는다. 스프라이트 없음 — 순수 CSS 배경 연출 ── */}
      {cleared && finale === "splash" && (
        <div data-fx="splash-finale" className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          {/* 물보라 아치 — rainbow 아치와 같은 위치·스케일 문법 */}
          <div
            className="absolute left-1/2 bottom-[4%]"
            style={{
              width: "180%",
              aspectRatio: "2 / 1",
              transform: "translateX(-50%)",
              background:
                "radial-gradient(circle at 50% 100%, transparent 0 34%, hsl(0 0% 100% / 0.98) 34% 40%, hsl(196 95% 82% / 0.95) 40% 46%, hsl(205 100% 62% / 0.9) 46% 52%, hsl(0 0% 100% / 0.85) 52% 57%, hsl(200 90% 88% / 0.5) 57% 62%, transparent 62%)",
              filter: "drop-shadow(0 0 34px hsl(200 100% 85% / 0.9))",
              animation: reduced ? undefined : "splashArch 1.4s ease-out forwards",
            }}
          />
          {/* 물방울 축포 — 결정적 위치·타이밍으로 솟아오른다 */}
          {!reduced &&
            Array.from({ length: 14 }, (_, i) => (
              <span
                key={`sp-${i}`}
                className="absolute"
                style={{
                  left: `${8 + (i * 84) / 13}%`,
                  bottom: "2%",
                  width: `${6 + (i % 3) * 3}px`,
                  height: `${9 + (i % 3) * 4}px`,
                  background: "linear-gradient(180deg, hsl(0 0% 100% / 0.95), hsl(200 88% 70% / 0.85))",
                  borderRadius: "50% 50% 62% 62%",
                  animation: `splashRise ${1.1 + (i % 4) * 0.2}s ease-out ${(i % 5) * 0.1}s forwards`,
                }}
              />
            ))}
          <style>{`
            @keyframes splashArch { 0% { opacity: 0; transform: translateX(-50%) translateY(28%) scale(0.82); } 100% { opacity: 1; transform: translateX(-50%) translateY(0) scale(1); } }
            @keyframes splashRise { 0% { opacity: 0; transform: translateY(0) scale(0.6); } 18% { opacity: 1; } 100% { opacity: 0; transform: translateY(-46vh) scale(1.15); } }
          `}</style>
        </div>
      )}

      {/* ── 별빛 피날레(starglow, A.5 #12) — 밤 침실: 금빛 별무리 아치가 떠오르고 작은 별이 솟는다 ── */}
      {cleared && finale === "starglow" && (
        <div data-fx="starglow-finale" className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          <div
            className="absolute left-1/2 bottom-[4%]"
            style={{
              width: "180%",
              aspectRatio: "2 / 1",
              transform: "translateX(-50%)",
              background:
                "radial-gradient(circle at 50% 100%, transparent 0 34%, hsl(48 100% 88% / 0.95) 34% 40%, hsl(42 100% 70% / 0.9) 40% 46%, hsl(268 80% 78% / 0.8) 46% 52%, hsl(48 95% 90% / 0.6) 52% 58%, transparent 58%)",
              filter: "drop-shadow(0 0 34px hsl(46 100% 80% / 0.9))",
              animation: reduced ? undefined : "splashArch 1.4s ease-out forwards",
            }}
          />
          {!reduced &&
            Array.from({ length: 10 }, (_, i) => (
              <span
                key={`st-${i}`}
                className="absolute"
                style={{
                  left: `${10 + (i * 80) / 9}%`,
                  bottom: "3%",
                  width: `${10 + (i % 3) * 4}px`,
                  height: `${10 + (i % 3) * 4}px`,
                  background: "hsl(48 100% 82%)",
                  clipPath: "polygon(50% 0, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)",
                  filter: "drop-shadow(0 0 6px hsl(48 100% 75% / 0.9))",
                  animation: `splashRise ${1.2 + (i % 4) * 0.22}s ease-out ${(i % 5) * 0.12}s forwards`,
                }}
              />
            ))}
          <style>{`
            @keyframes splashArch { 0% { opacity: 0; transform: translateX(-50%) translateY(28%) scale(0.82); } 100% { opacity: 1; transform: translateX(-50%) translateY(0) scale(1); } }
            @keyframes splashRise { 0% { opacity: 0; transform: translateY(0) scale(0.6); } 18% { opacity: 1; } 100% { opacity: 0; transform: translateY(-46vh) scale(1.15); } }
          `}</style>
        </div>
      )}

      {/* ── 무지개 피날레(기본) — 진짜 무지개 아치가 떠오른다(세상 변화) ── */}
      {cleared && finale === "rainbow" && (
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

      {/* 건너뛰기 — 갇히지 않을 출구(3초 뒤 조용히). 공통 컴포넌트 */}
      <SkipButton onSkip={onSkip} language={language} />

      {/* 온보딩 손(§13.4) — 첫 방울 시연 동안 타깃 방울을 검지로 따라가다 톡(2번째부턴 X) */}
      {pulseTarget && !reduced && (
        <div
          className="pointer-events-none absolute z-[9]"
          style={{ left: `${pulseTarget.x}%`, bottom: `${pulseTarget.y}%`, transform: "translate(-50%, 50%)" }}
          aria-hidden
        >
          {/* 첫 방울에 은은한 숨쉬기 글로우 — "날 만져줘" 어포던스(지시 아님) */}
          <span
            className="block h-20 w-20 rounded-full"
            style={{ background: "radial-gradient(circle, hsl(0 0% 100% / 0.55) 0%, hsl(0 0% 100% / 0.12) 42%, transparent 70%)", animation: "ttGlow 1.5s ease-in-out infinite" }}
          />
        </div>
      )}
      <style>{`@keyframes ttGlow { 0%,100% { transform: scale(0.82); opacity: 0.55 } 50% { transform: scale(1.12); opacity: 0.95 } }`}</style>
    </div>
  );
});

SparkleGame.displayName = "SparkleGame";
