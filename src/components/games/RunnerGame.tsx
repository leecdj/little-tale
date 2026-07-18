/**
 * [게임 프로토타입] 원탭 러너 — 렌더 + 입력
 * 스펙: docs/superpowers/specs/2026-07-18-story-game-prototype.md §3·§4
 *
 * 로직은 runnerEngine.ts(순수). 여기는 rAF 루프와 그리기만 담당한다.
 *
 * ## 캐릭터 표현 — 원형 크롭을 버린 이유
 * 원형 마스크는 **실루엣을 파괴**해 "원 안에 든 그림"(UI 아바타 문법)이 된다. 2D 러너에서
 * 플레이어를 원형으로 보여주는 사례는 리서치에서 찾지 못했다.
 * → `spriteCutout.ts`가 배경을 제거한 알파 스프라이트를 만들고 여기서는 실루엣 그대로 그린다.
 *   근거: https://bigredillustration.com/articles/importance-of-silhouette-in-character-design/
 *
 * ## 단일 이미지로 애니메이션 만들기
 * 프레임 시트도 리깅도 없이 트랜스폼만으로: 공중제비 360° · 스쿼시&스트레치 ·
 * 잔상 트레일 · 달리기 바운스/기울기. 어떤 아이의 캐릭터에도 그대로 적용된다.
 *
 * ## 깊이감
 * 패럴랙스는 **포그라운드 레이어(속도 >100%)** 가 가장 저렴하고 강한 한 방이다.
 *   근거: https://code.tutsplus.com/parallax-scrolling-a-simple-effective-way-to-add-depth-to-a-2d-game--cms-21510t
 */
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Mascot } from "@/components/ui/Mascot";
import {
  createRunnerState,
  tick,
  jump,
  jumpPeak,
  speedFor,
  FORK_POS,
  UPPER_LANE_Y,
  type RunnerState,
  type ForkChoices,
} from "./runnerEngine";
import { useGameSprites, useGameBackgrounds } from "./gameAssets";
import { unlockGameAudio, sfxJump, sfxLand, sfxStar, sfxHit } from "./gameAudio";
import { cutoutSprite } from "./spriteCutout";

/** 화면에 보이는 앞쪽 진행도 범위(%) */
const VIEW_AHEAD = 22;
/** 주인공이 서 있는 가로 위치(%) */
const PLAYER_X = 24;
/** 지면 높이(화면%) */
const GROUND_H = 31;
/** 스프라이트 높이(화면%) */
const SPRITE_H = 21;
const TRAIL_LEN = 4;

/** 갈림길 선택지 — 챗의 선택지 카드를 그대로 받는다 */
export type ForkOption = { id: string; label: string; imageSrc?: string };

type RunnerGameProps = {
  onClear: (chosenId: string | null) => void;
  onSkip: () => void;
  characterSrc?: string;
  /** 갈림길 선택지. 없으면 기존 러너 모드(선택 없음) */
  fork?: { upper: ForkOption; lower: ForkOption };
};

const ParallaxBand = ({
  shift,
  className,
  heightPct,
  children,
}: {
  shift: number;
  className?: string;
  /** Tailwind 임의값은 런타임 보간이 안 되므로 동적 높이는 인라인으로 */
  heightPct?: number;
  children: React.ReactNode;
}) => (
  <div
    className={`pointer-events-none absolute inset-x-0 ${className ?? ""}`}
    style={heightPct !== undefined ? { height: `${heightPct}%` } : undefined}
  >
    <div className="flex w-[200%]" style={{ transform: `translate3d(${-shift}%, 0, 0)` }}>
      <div className="w-1/2 shrink-0">{children}</div>
      <div className="w-1/2 shrink-0">{children}</div>
    </div>
  </div>
);

/** 밴드 한 칸을 꽉 채우는 생성 에셋 이미지 */
const BandImg = ({ src, className }: { src: string; className?: string }) => (
  <img src={src} alt="" draggable={false} className={`block h-full w-full ${className ?? ""}`} style={{ objectFit: "fill" }} />
);

const Clouds = () => (
  <svg viewBox="0 0 400 100" preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
    <g fill="hsl(var(--paper))" opacity="0.8">
      <ellipse cx="60" cy="34" rx="38" ry="15" />
      <ellipse cx="88" cy="28" rx="26" ry="13" />
      <ellipse cx="230" cy="60" rx="30" ry="12" />
      <ellipse cx="340" cy="26" rx="34" ry="13" />
    </g>
  </svg>
);

const FarMountains = () => (
  <svg viewBox="0 0 400 120" preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
    <path d="M0 120 L60 44 L110 96 L170 30 L240 100 L300 56 L360 104 L400 70 L400 120 Z" fill="hsl(var(--lilac))" opacity="0.5" />
  </svg>
);

const MidHills = () => (
  <svg viewBox="0 0 400 90" preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
    <path d="M0 90 L70 34 L150 78 L220 40 L300 82 L400 46 L400 90 Z" fill="hsl(var(--secondary))" opacity="0.6" />
    <g fill="hsl(var(--mint-foreground))" opacity="0.28">
      <path d="M96 62 l7-16 7 16 z M110 66 l6-13 6 13 z M268 70 l8-18 8 18 z" />
    </g>
  </svg>
);

/** 지면 디테일 — 풀·자갈. 단색 초록을 살리는 최소 비용 기법 */
const GroundDetail = () => (
  <svg viewBox="0 0 400 60" preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
    <g fill="hsl(var(--mint-foreground))" opacity="0.32">
      {[14, 96, 178, 262, 344].map((x) => (
        <path key={x} d={`M${x} 22 q3 -12 6 0 q3 -9 6 0 q3 -12 6 0 z`} />
      ))}
    </g>
    <g fill="hsl(var(--ink))" opacity="0.14">
      {[
        [52, 34, 5],
        [138, 41, 3.4],
        [214, 31, 4.2],
        [300, 44, 3],
        [376, 33, 4.6],
      ].map(([x, y, r]) => (
        <ellipse key={`${x}-${y}`} cx={x} cy={y} rx={r} ry={r * 0.6} />
      ))}
    </g>
  </svg>
);

/** 포그라운드 — 카메라에 가장 가까워 가장 빠르게 흐른다. 속도감 증폭용 */
const Foreground = () => (
  <svg viewBox="0 0 400 70" preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
    <g fill="hsl(var(--mint-foreground))" opacity="0.5">
      {[30, 150, 268, 372].map((x) => (
        <path key={x} d={`M${x} 68 q6 -30 12 0 q6 -22 12 0 q6 -30 12 0 z`} />
      ))}
    </g>
  </svg>
);

const Rock = ({ tall }: { tall?: boolean }) => (
  <svg viewBox="0 0 64 56" className="h-full w-full" aria-hidden="true">
    <ellipse cx="32" cy="53" rx="28" ry="5" fill="hsl(var(--ink))" opacity="0.22" />
    <path d={tall ? "M8 53 L15 14 L31 2 L49 12 L57 53 Z" : "M6 53 L16 20 L31 6 L48 17 L58 53 Z"} fill="hsl(var(--ink))" opacity="0.8" />
    <path d={tall ? "M15 14 L31 2 L38 22 L22 30 Z" : "M16 20 L31 6 L38 25 L22 33 Z"} fill="hsl(var(--paper))" opacity="0.32" />
    <path d={tall ? "M49 12 L57 53 L42 53 L40 23 Z" : "M48 17 L58 53 L42 53 L40 26 Z"} fill="hsl(var(--ink))" opacity="0.35" />
    <g fill="hsl(var(--mint))" opacity="0.9">
      <ellipse cx="24" cy="45" rx="8" ry="3.5" />
      <ellipse cx="45" cy="48" rx="6" ry="3" />
    </g>
  </svg>
);

const Puddle = ({ phase }: { phase: number }) => (
  <svg viewBox="0 0 80 26" className="h-full w-full" aria-hidden="true">
    <ellipse cx="40" cy="17" rx="38" ry="9" fill="hsl(var(--ink))" opacity="0.18" />
    <ellipse cx="40" cy="15" rx="36" ry="8.5" fill="hsl(var(--sky))" />
    <ellipse cx="40" cy="14" rx="34" ry="7.5" fill="hsl(var(--accent))" opacity="0.85" />
    <ellipse cx={28 + Math.sin(phase) * 4} cy="12" rx="10" ry="2.2" fill="hsl(var(--paper))" opacity="0.85" />
    <ellipse cx={56 + Math.sin(phase + 1.6) * 3} cy="17" rx="7" ry="1.6" fill="hsl(var(--paper))" opacity="0.55" />
  </svg>
);

const StarShape = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className ?? "h-full w-full"} aria-hidden="true">
    <path
      d="M12 1.6 L14.9 8.4 L22.3 9.1 L16.7 14 L18.4 21.2 L12 17.4 L5.6 21.2 L7.3 14 L1.7 9.1 L9.1 8.4 Z"
      fill="hsl(var(--peach))"
      stroke="hsl(var(--paper))"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </svg>
);

const TapHint = () => (
  <div
    className="pointer-events-none absolute z-30 -translate-x-1/2"
    style={{ left: `${PLAYER_X}%`, bottom: `calc(${GROUND_H}% + ${SPRITE_H}% + 22px)` }}
  >
    <div className="relative flex flex-col items-center">
      <span className="absolute top-2 h-14 w-14 animate-ping rounded-full bg-[hsl(var(--paper)/0.6)]" />
      <svg viewBox="0 0 48 60" className="relative h-14 w-14 animate-bounce" aria-hidden="true">
        <path d="M24 20 v14 M18 26 c0-4 12-4 12 0 v12 a6 6 0 0 1-12 0 z" fill="hsl(var(--paper))" stroke="hsl(var(--ink))" strokeWidth="2.5" strokeLinejoin="round" />
      </svg>
      <svg viewBox="0 0 24 24" className="absolute -top-8 h-7 w-7 animate-bounce" aria-hidden="true">
        <path d="M12 3 L20 13 H15 V21 H9 V13 H4 Z" fill="hsl(var(--primary))" stroke="hsl(var(--paper))" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    </div>
  </div>
);

type Puff = { id: number; dx: number };
type Debris = { id: number; dx: number; dy: number; rot: number };
type Flyer = { id: number };
type TrailNode = { y: number; rot: number };

export const RunnerGame = memo(({ onClear, onSkip, characterSrc, fork }: RunnerGameProps) => {
  const reduced = useReducedMotion();
  const stateRef = useRef<RunnerState>(createRunnerState());
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const clearedRef = useRef(false);
  const tappedRef = useRef(false);
  const landedAtRef = useRef(-9999);
  const idRef = useRef(0);
  const trailRef = useRef<TrailNode[]>([]);

  const [snapshot, setSnapshot] = useState<RunnerState>(stateRef.current);
  const [tapped, setTapped] = useState(false);
  const [puffs, setPuffs] = useState<Puff[]>([]);
  const [debris, setDebris] = useState<Debris[]>([]);
  const [flyers, setFlyers] = useState<Flyer[]>([]);
  const [sprite, setSprite] = useState<{ src: string; aspect: number } | null>(null);
  const art = useGameSprites();
  const bg = useGameBackgrounds();
  // 루프 안에서 최신 값을 읽되 재구독은 피한다
  const forkRef = useRef<ForkChoices | null>(null);
  forkRef.current = fork ? { upper: { id: fork.upper.id, label: fork.upper.label }, lower: { id: fork.lower.id, label: fork.lower.label } } : null;

  // 배경 제거는 1회 전처리 — 런타임 매 프레임이 아니다
  useEffect(() => {
    if (!characterSrc) return;
    let alive = true;
    void cutoutSprite(characterSrc).then((r) => {
      if (alive) setSprite({ src: r.src, aspect: r.aspect });
    });
    return () => {
      alive = false;
    };
  }, [characterSrc]);

  const handleTap = useCallback(() => {
    if (!tappedRef.current) {
      tappedRef.current = true;
      setTapped(true);
    }
    const [next, didJump] = jump(stateRef.current);
    stateRef.current = next;
    if (didJump) sfxJump();
  }, []);

  useEffect(() => {
    unlockGameAudio();
  }, []);

  useEffect(() => {
    const loop = (ts: number) => {
      const last = lastTsRef.current;
      lastTsRef.current = ts;
      const dt = last === null ? 16 : Math.min(50, ts - last);

      const next = tick(stateRef.current, dt, Math.random, forkRef.current);
      stateRef.current = next;
      setSnapshot(next);

      if (next.justLanded) {
        landedAtRef.current = next.elapsedMs;
        sfxLand();
        if (!reduced) {
          const base = idRef.current;
          idRef.current += 4;
          setPuffs((p) => [...p, ...[0, 1, 2, 3].map((i) => ({ id: base + i, dx: (i - 1.5) * 15 }))]);
          window.setTimeout(() => setPuffs((p) => p.filter((q) => q.id < base || q.id >= base + 4)), 480);
        }
      }
      if (next.justHit) {
        sfxHit();
        if (!reduced) {
          const base = idRef.current;
          idRef.current += 7;
          setDebris((d) => [
            ...d,
            ...Array.from({ length: 7 }, (_, i) => ({ id: base + i, dx: (i - 3) * 24 + 12, dy: 34 + (i % 3) * 28, rot: (i - 3) * 60 })),
          ]);
          window.setTimeout(() => setDebris((d) => d.filter((q) => q.id < base || q.id >= base + 7)), 640);
        }
      }
      if (next.justCollected > 0) {
        sfxStar();
        const base = idRef.current;
        const n = next.justCollected;
        idRef.current += n;
        setFlyers((f) => [...f, ...Array.from({ length: n }, (_, i) => ({ id: base + i }))]);
        window.setTimeout(() => setFlyers((f) => f.filter((q) => q.id < base || q.id >= base + n)), 640);
      }

      if (next.cleared) {
        if (!clearedRef.current) {
          clearedRef.current = true;
          onClear(next.chosenId);
        }
        return;
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [onClear, reduced]);

  const { progress, elapsedMs, y, vy, grounded, trauma } = snapshot;
  const peak = jumpPeak();

  // 달리기 사이클
  const runPhase = (elapsedMs / 1000) * 9;
  const runBob = grounded && !reduced ? Math.abs(Math.sin(runPhase)) * 9 : 0;
  // 공중제비 — 수직속도로 체공 진행률을 만든다(+v0 → -v0을 0→1로)
  const airFrac = grounded ? 0 : Math.min(1, Math.max(0, (221 - vy) / 442));
  const flipRot = grounded || reduced ? 0 : airFrac * 360;
  const runTilt = reduced ? 0 : -8 + Math.sin(runPhase) * 5;
  const rot = snapshot.justHit ? -22 : grounded ? runTilt : flipRot;

  // 스쿼시&스트레치 — 상승엔 늘고, 착지 직후 180ms 눌린다
  const sinceLand = elapsedMs - landedAtRef.current;
  let sx = 1;
  let sy = 1;
  if (!grounded && !reduced) {
    const s = Math.min(1, Math.abs(vy) / 200);
    sx = 1 - 0.14 * s;
    sy = 1 + 0.2 * s;
  } else if (sinceLand < 180 && !reduced) {
    const k = 1 - sinceLand / 180;
    sx = 1 + 0.32 * k;
    sy = 1 - 0.3 * k;
  }

  if (!grounded && !reduced) {
    trailRef.current = [{ y, rot: flipRot }, ...trailRef.current].slice(0, TRAIL_LEN);
  } else if (trailRef.current.length) {
    trailRef.current = [];
  }

  // 화면 흔들림 — trauma² (선형이면 작은 충돌도 크게 흔들려 산만하다)
  const shake = reduced ? 0 : trauma * trauma;
  const shakeX = shake > 0 ? Math.sin(elapsedMs / 17) * 14 * shake : 0;
  const shakeY = shake > 0 ? Math.cos(elapsedMs / 12) * 10 * shake : 0;
  const shakeRot = shake > 0 ? Math.sin(elapsedMs / 21) * 1.6 * shake : 0;

  const fast = speedFor(progress) >= 1.5;
  const xFor = (pos: number) => PLAYER_X + ((pos - progress) / VIEW_AHEAD) * (100 - PLAYER_X);
  const spriteW = sprite ? SPRITE_H * sprite.aspect : SPRITE_H;

  const renderSprite = (opacity = 1) =>
    sprite ? (
      <img
        src={sprite.src}
        alt=""
        draggable={false}
        className="h-full w-auto"
        style={{ opacity, filter: "drop-shadow(0 3px 4px hsl(var(--ink) / 0.3))" }}
      />
    ) : (
      <div style={{ opacity }}>
        <Mascot size={96} animate={!reduced} />
      </div>
    );

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden bg-gradient-to-b from-[hsl(var(--sky))] via-[hsl(var(--sky))] to-[hsl(var(--accent)/0.7)]"
      onPointerDown={handleTap}
      role="button"
      tabIndex={0}
      aria-label="탭해서 점프"
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          handleTap();
        }
      }}
    >
      <div className="absolute inset-0" style={{ transform: `translate3d(${shakeX}px, ${shakeY}px, 0) rotate(${shakeRot}deg)` }}>
        {/* 패럴랙스 — 먼 것일수록 느리게. 전부 생성 에셋(크레용 화풍) */}
        {art.cloud &&
          [0, 1, 2].map((i) => (
            <img
              key={`cloud-${i}`}
              src={art.cloud!.src}
              alt=""
              draggable={false}
              className="pointer-events-none absolute z-[2] opacity-85"
              style={{
                height: `${7 + i * 1.6}%`,
                top: `${8 + i * 6}%`,
                left: `${100 - ((progress * 0.45 + i * 43) % 145)}%`,
              }}
            />
          ))}
        {bg.far && (
          <ParallaxBand shift={(progress * 0.9) % 50} className="bottom-[31%] opacity-75" heightPct={17}>
            <BandImg src={bg.far.src} />
          </ParallaxBand>
        )}
        {bg.mid && (
          <ParallaxBand shift={(progress * 2.2) % 50} className="bottom-[31%]" heightPct={13}>
            <BandImg src={bg.mid.src} />
          </ParallaxBand>
        )}

        {/* 지면 */}
        {/* 지면 — 생성 타일을 좌우로 반복 */}
        <div className="absolute inset-x-0 bottom-0 z-[5] bg-[hsl(var(--mint))]" style={{ height: `${GROUND_H}%` }} />
        {bg.ground && (
          // 타일은 지면 윗면에 얇게 얹는다 — 지면 전체 높이로 늘리면 풀이 거대해진다
          <div className="pointer-events-none absolute inset-x-0 z-[6]" style={{ bottom: `calc(${GROUND_H}% - 13%)`, height: "13%" }}>
            <ParallaxBand shift={(progress * 7.5) % 50} heightPct={100}>
              <BandImg src={bg.ground.src} />
            </ParallaxBand>
          </div>
        )}

        {fast && !reduced && (
          <div className="pointer-events-none absolute inset-x-0 z-[7]" style={{ bottom: `${GROUND_H + 6}%` }}>
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="absolute h-[4px] rounded-full bg-[hsl(var(--paper)/0.85)]"
                style={{ width: `${18 + i * 10}%`, top: `${i * 26}px`, left: `${100 - ((progress * 26 + i * 37) % 130)}%` }}
              />
            ))}
          </div>
        )}

        {/* 목표 폭포 */}
        {progress > 100 - VIEW_AHEAD && (
          <div className="absolute z-[8]" style={{ left: `${xFor(100)}%`, bottom: `${GROUND_H}%`, width: "32%", height: "40%" }}>
            <svg viewBox="0 0 60 90" className="h-full w-full" aria-hidden="true">
              <path d="M12 0 h36 v62 q-18 12-36 0 z" fill="hsl(var(--sky))" />
              <path d="M18 4 h7 v58 h-7 z" fill="hsl(var(--paper))" opacity="0.75" />
              <path d="M34 10 h6 v52 h-6 z" fill="hsl(var(--paper))" opacity="0.55" />
              <ellipse cx="30" cy="72" rx="26" ry="9" fill="hsl(var(--accent))" />
            </svg>
          </div>
        )}

        {/* ── 갈림길: 아이의 선택이 게임 안으로 들어오는 지점 ──
             탭해서 윗문으로 뛰어오르거나, 그대로 달려 아랫문을 지난다. 둘 다 정답이다. */}
        {fork && (
          <>
            {/* 윗길 발판 — 갈림길부터 끝까지 이어진다 */}
            <div
              className="absolute z-[7] rounded-l-3xl bg-[hsl(var(--mint))] shadow-md"
              style={{
                left: `${xFor(FORK_POS - 3)}%`,
                bottom: `calc(${GROUND_H}% + ${UPPER_LANE_Y}% - 14px)`,
                width: `${Math.max(0, 100 - xFor(FORK_POS - 3)) + 10}%`,
                height: "14px",
              }}
            />
            {([
              { opt: fork.upper, laneY: UPPER_LANE_Y },
              { opt: fork.lower, laneY: 0 },
            ] as const).map(({ opt, laneY }) => {
              const picked = snapshot.chosenId === opt.id;
              const rejected = snapshot.chosenId !== null && !picked;
              return (
                <div
                  key={opt.id}
                  className="absolute z-[9] flex flex-col items-center transition-opacity duration-300"
                  style={{
                    left: `${xFor(FORK_POS)}%`,
                    bottom: `calc(${GROUND_H}% + ${laneY}%)`,
                    width: "30%",
                    transform: "translateX(-50%)",
                    opacity: rejected ? 0.3 : 1,
                  }}
                >
                  {/* 선택지 그림이 아치 안에 들어간다 — 무엇을 고르는지 글자 없이 보인다 */}
                  <div className="relative w-full" style={{ aspectRatio: "1 / 1" }}>
                    {art.gate && <img src={art.gate.src} alt="" draggable={false} className="absolute inset-0 h-full w-full object-contain" />}
                    {opt.imageSrc && (
                      <img
                        src={opt.imageSrc}
                        alt=""
                        draggable={false}
                        className="absolute left-1/2 top-[46%] h-[46%] w-[46%] -translate-x-1/2 rounded-full object-cover"
                      />
                    )}
                    {picked && (
                      <span className="absolute inset-0 animate-ping rounded-full bg-[hsl(var(--peach)/0.35)]" />
                    )}
                  </div>
                  <span className="mt-1 rounded-full bg-[hsl(var(--paper)/0.92)] px-3 py-1 text-sm font-bold text-[hsl(var(--ink))] shadow">
                    {opt.label}
                  </span>
                </div>
              );
            })}
          </>
        )}

        {/* 별 — 실제 점프 궤적 아치 위에 놓인다 */}
        {snapshot.stars
          .filter((s) => s.pos - progress <= VIEW_AHEAD && s.pos > progress - 2)
          .map((s) => (
            <div
              key={`star-${s.pos.toFixed(2)}`}
              className="absolute z-[9] h-[8%] w-[8%] drop-shadow"
              style={{
                left: `${xFor(s.pos)}%`,
                bottom: `calc(${GROUND_H}% + ${s.h}% + ${SPRITE_H * 0.45}%)`,
                transform: `translate(-50%, 50%) rotate(${reduced ? 0 : Math.sin(elapsedMs / 400 + s.pos) * 14}deg)`,
              }}
            >
              {art.star ? <img src={art.star.src} alt="" draggable={false} className="h-full w-full object-contain" /> : <StarShape />}
            </div>
          ))}

        {/* 장애물 */}
        {snapshot.obstacles
          .filter((o) => o.pos - progress <= VIEW_AHEAD)
          .map((o) => (
            <div
              key={`${o.kind}-${o.pos.toFixed(2)}`}
              className="absolute z-10"
              style={{
                left: `${xFor(o.pos)}%`,
                bottom: o.kind === "puddle" ? `${GROUND_H - 2}%` : `${GROUND_H}%`,
                width: o.kind === "puddle" ? "22%" : o.kind === "rockTall" ? "20%" : "17%",
                height: o.kind === "puddle" ? "8%" : o.kind === "rockTall" ? "27%" : "18%",
              }}
            >
              {o.kind === "puddle" ? (
                art.puddle ? <img src={art.puddle.src} alt="" draggable={false} className="h-full w-full object-contain" /> : <Puddle phase={elapsedMs / 320 + o.pos} />
              ) : art.rock ? (
                <img src={art.rock.src} alt="" draggable={false} className="h-full w-full object-contain object-bottom" />
              ) : (
                <Rock tall={o.kind === "rockTall"} />
              )}
            </div>
          ))}

        {/* 충돌 파편 — 바위가 부서져 흩어진다 */}
        {debris.map((d) => (
          <div
            key={d.id}
            className="pointer-events-none absolute z-[12] h-2.5 w-2.5 rounded-[2px] bg-[hsl(var(--ink)/0.75)] animate-[ping_0.62s_ease-out_forwards]"
            style={{ left: `calc(${PLAYER_X}% + ${d.dx}px)`, bottom: `calc(${GROUND_H}% + ${d.dy}px)`, transform: `rotate(${d.rot}deg)` }}
          />
        ))}

        {/* 착지 먼지 */}
        {puffs.map((p) => (
          <div
            key={p.id}
            className="pointer-events-none absolute z-[11] h-4 w-4 animate-ping rounded-full bg-[hsl(var(--paper)/0.9)]"
            style={{ left: `calc(${PLAYER_X}% + ${p.dx}px)`, bottom: `${GROUND_H}%` }}
          />
        ))}

        {/* 접지 그림자 — 점프 높이에 따라 작아진다 */}
        <div
          className="pointer-events-none absolute z-[4] h-2.5 rounded-[50%] bg-[hsl(var(--ink)/0.24)]"
          style={{
            left: `${PLAYER_X}%`,
            bottom: `calc(${GROUND_H}% - 6px)`,
            width: `${90 - (y / peak) * 46}px`,
            transform: "translateX(-50%)",
            opacity: 1 - (y / peak) * 0.6,
          }}
        />

        {/* 잔상 */}
        {trailRef.current.slice(1).map((t, i) => (
          <div
            key={`trail-${i}`}
            className="pointer-events-none absolute z-[15]"
            style={{
              left: `${PLAYER_X}%`,
              bottom: `calc(${GROUND_H}% + ${t.y}%)`,
              height: `${SPRITE_H}%`,
              width: `${spriteW}%`,
              transform: `translateX(-50%) rotate(${t.rot}deg)`,
            }}
          >
            {renderSprite(0.24 - i * 0.07)}
          </div>
        ))}

        {/* 주인공 */}
        <div
          className="absolute z-20 flex items-end justify-center"
          style={{
            left: `${PLAYER_X}%`,
            bottom: `calc(${GROUND_H}% + ${y}% + ${runBob}px)`,
            height: `${SPRITE_H}%`,
            width: `${spriteW}%`,
            transform: `translateX(-50%) rotate(${rot}deg) scale(${sx}, ${sy})`,
            transformOrigin: grounded ? "50% 100%" : "50% 50%",
            filter: snapshot.justHit ? "brightness(1.7) saturate(0.25)" : undefined,
          }}
        >
          {renderSprite()}
        </div>

        {flyers.map((f) => (
          <div
            key={f.id}
            className="pointer-events-none absolute z-[35] h-9 w-9 animate-[ping_0.64s_ease-out_forwards]"
            style={{ left: `${PLAYER_X}%`, bottom: `calc(${GROUND_H}% + ${y}%)` }}
          >
            <StarShape />
          </div>
        ))}
      </div>

      {/* 포그라운드 — 가장 빠르게 흘러 속도감을 증폭한다 */}
      <ParallaxBand shift={(progress * 14) % 50} className="bottom-0 z-[25] h-[12%]">
        <Foreground />
      </ParallaxBand>

      {/* HUD */}
      <div className="absolute inset-x-4 top-4 z-30">
        <div className="relative h-5 rounded-full bg-[hsl(var(--ink)/0.22)]">
          <div className="h-full rounded-full bg-gradient-to-r from-[hsl(var(--peach))] to-[hsl(var(--primary))]" style={{ width: `${progress}%` }} />
          <div
            className="absolute top-1/2 h-9 w-9 -translate-y-1/2 rounded-full border-[3px] border-[hsl(var(--paper))] bg-[hsl(var(--sky))] shadow"
            style={{
              left: `calc(${progress}% - 18px)`,
              backgroundImage: sprite ? `url(${sprite.src})` : undefined,
              backgroundSize: "78%",
              backgroundPosition: "center 60%",
              backgroundRepeat: "no-repeat",
            }}
          />
          <span className="absolute -right-1 top-1/2 -translate-y-1/2" aria-hidden="true">
            <svg viewBox="0 0 24 24" className="h-7 w-7">
              <path d="M6 2 v20" stroke="hsl(var(--ink))" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M7 3 L19 7 L7 11 Z" fill="hsl(var(--primary))" />
            </svg>
          </span>
        </div>
        {snapshot.starsCollected > 0 && (
          <div className="mt-2 flex gap-1">
            {Array.from({ length: Math.min(snapshot.starsCollected, 10) }).map((_, i) => (
              <StarShape key={i} className="h-6 w-6 drop-shadow" />
            ))}
          </div>
        )}
      </div>

      {!tapped && <TapHint />}

      <button
        type="button"
        className="absolute bottom-5 right-5 z-40 flex min-h-[52px] items-center gap-2 rounded-full bg-[hsl(var(--paper))] px-6 py-3 text-base font-bold text-[hsl(var(--ink))] shadow-lg"
        onPointerDown={(e) => {
          e.stopPropagation();
          onSkip();
        }}
      >
        건너뛰기
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
          <path d="M5 5 L13 12 L5 19 Z M14 5 L14 19" fill="hsl(var(--ink))" stroke="hsl(var(--ink))" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
});

RunnerGame.displayName = "RunnerGame";
