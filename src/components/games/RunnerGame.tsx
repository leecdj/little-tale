/**
 * [게임 프로토타입] 원탭 러너 — 렌더 + 입력
 * 스펙: docs/superpowers/specs/2026-07-18-story-game-prototype.md §3·§4
 *
 * 로직은 runnerEngine.ts(순수). 여기는 rAF 루프와 그리기만 담당한다.
 * 프레임 상태는 ref에 두고 렌더용 스냅샷만 state로 흘린다 — 부모 리렌더와 게임 루프를 분리.
 *
 * ## 캐릭터를 "살아 있게" 만드는 기법 (기술 선택 근거)
 * 아이 캐릭터는 AI 생성 **이미지 1장**이다. 스프라이트 시트도 스켈레탈 리깅도 쓸 수 없다
 * (포즈를 추가 생성하면 이미지 비용이 늘고, 리깅은 생성 이미지에 불가).
 * 그래서 단일 이미지에 **프로시저럴 트랜스폼**만으로 애니메이션을 만든다:
 *   앤티시페이션(웅크림) → 공중제비 360° → 행타임 → 착지 스쿼시 → 먼지
 *   + 잔상 트레일 · 달리기 전방기울기 · 상하 바운스 · 회전 진자
 * 이 기법은 어떤 아이의 캐릭터에도 그대로 적용된다.
 */
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Mascot } from "@/components/ui/Mascot";
import {
  createRunnerState,
  tick,
  jump,
  jumpHeight,
  squashStretch,
  speedFor,
  JUMP_DURATION_MS,
  SHAKE_MS,
  type RunnerState,
} from "./runnerEngine";
import { unlockGameAudio, sfxJump, sfxLand, sfxStar, sfxHit } from "./gameAudio";

/** 화면에 보이는 앞쪽 진행도 범위(%) — 이만큼 앞의 장애물까지 그린다 */
const VIEW_AHEAD = 22;
/** 주인공이 서 있는 가로 위치(%) */
const PLAYER_X = 24;
/** 지면 높이(%) */
const GROUND_H = 26;
/** 점프 최고점에서의 상승량(화면 %) */
const JUMP_LIFT = 31;
/** 잔상 개수 */
const TRAIL_LEN = 4;

type RunnerGameProps = {
  onClear: () => void;
  onSkip: () => void;
  /** 아이 캐릭터 스티커. 없으면 마스코트 폴백 */
  characterSrc?: string;
};

/** 한 겹의 무한 스크롤 띠 — 같은 타일 2장을 이어붙이고 모듈로로 감는다 */
const ParallaxBand = ({ shift, className, children }: { shift: number; className?: string; children: React.ReactNode }) => (
  <div className={`pointer-events-none absolute inset-x-0 ${className ?? ""}`}>
    <div className="flex w-[200%]" style={{ transform: `translate3d(${-shift}%, 0, 0)` }}>
      <div className="w-1/2 shrink-0">{children}</div>
      <div className="w-1/2 shrink-0">{children}</div>
    </div>
  </div>
);

const Clouds = () => (
  <svg viewBox="0 0 400 100" preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
    <g fill="hsl(var(--paper))" opacity="0.75">
      <ellipse cx="60" cy="34" rx="38" ry="15" />
      <ellipse cx="88" cy="28" rx="26" ry="13" />
      <ellipse cx="230" cy="60" rx="30" ry="12" />
      <ellipse cx="252" cy="54" rx="20" ry="10" />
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
    <path d="M0 90 L70 34 L150 78 L220 40 L300 82 L400 46 L400 90 Z" fill="hsl(var(--secondary))" opacity="0.55" />
  </svg>
);

const NearBushes = () => (
  <svg viewBox="0 0 400 60" preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
    <g fill="hsl(var(--mint-foreground))" opacity="0.35">
      <ellipse cx="40" cy="58" rx="34" ry="20" />
      <ellipse cx="150" cy="60" rx="26" ry="15" />
      <ellipse cx="250" cy="57" rx="40" ry="22" />
      <ellipse cx="350" cy="60" rx="22" ry="13" />
    </g>
  </svg>
);

/** 지면 줄무늬 — 발밑이 흐르는 게 보여야 달리는 느낌이 난다 */
const GroundStripes = () => (
  <svg viewBox="0 0 400 40" preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
    <g fill="hsl(var(--ink))" opacity="0.1">
      {[10, 90, 170, 250, 330].map((x) => (
        <rect key={x} x={x} y={14} width="48" height="7" rx="3.5" />
      ))}
    </g>
  </svg>
);

/** 바위 — 면 3개로 입체감, 이끼와 접지 그림자 */
const Rock = ({ shake }: { shake: number }) => (
  <svg viewBox="0 0 64 56" className="h-full w-full" aria-hidden="true" style={{ transform: `rotate(${shake}deg)`, transformOrigin: "50% 100%" }}>
    <ellipse cx="32" cy="53" rx="28" ry="5" fill="hsl(var(--ink))" opacity="0.2" />
    <path d="M6 53 L16 20 L31 6 L48 17 L58 53 Z" fill="hsl(var(--ink))" opacity="0.78" />
    <path d="M16 20 L31 6 L38 25 L22 33 Z" fill="hsl(var(--paper))" opacity="0.3" />
    <path d="M48 17 L58 53 L42 53 L40 26 Z" fill="hsl(var(--ink))" opacity="0.35" />
    <g fill="hsl(var(--mint))" opacity="0.85">
      <ellipse cx="24" cy="44" rx="8" ry="3.5" />
      <ellipse cx="45" cy="47" rx="6" ry="3" />
    </g>
  </svg>
);

/** 웅덩이 — 물결 3겹 + 하이라이트. 정지 이미지가 아니라 일렁인다 */
const Puddle = ({ phase }: { phase: number }) => (
  <svg viewBox="0 0 80 26" className="h-full w-full" aria-hidden="true">
    <ellipse cx="40" cy="17" rx="38" ry="9" fill="hsl(var(--ink))" opacity="0.16" />
    <ellipse cx="40" cy="15" rx="36" ry="8.5" fill="hsl(var(--sky))" />
    <ellipse cx="40" cy="14" rx="34" ry="7.5" fill="hsl(var(--accent))" opacity="0.85" />
    <ellipse cx={28 + Math.sin(phase) * 4} cy="12" rx="10" ry="2.2" fill="hsl(var(--paper))" opacity="0.8" />
    <ellipse cx={56 + Math.sin(phase + 1.6) * 3} cy="17" rx="7" ry="1.6" fill="hsl(var(--paper))" opacity="0.5" />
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

/** 튜토리얼 — 텍스트 0. 주인공 바로 위에 띄워 "무엇을 눌러야 하는지"를 가리킨다 */
const TapHint = () => (
  <div className="pointer-events-none absolute z-30 -translate-x-1/2" style={{ left: `${PLAYER_X}%`, bottom: `calc(${GROUND_H}% + 110px)` }}>
    <div className="relative flex flex-col items-center">
      <span className="absolute top-2 h-14 w-14 animate-ping rounded-full bg-[hsl(var(--paper)/0.6)]" />
      <svg viewBox="0 0 48 60" className="relative h-16 w-16 animate-bounce" aria-hidden="true">
        <path d="M24 20 v14 M18 26 c0-4 12-4 12 0 v12 a6 6 0 0 1-12 0 z" fill="hsl(var(--paper))" stroke="hsl(var(--ink))" strokeWidth="2.5" strokeLinejoin="round" />
      </svg>
      <svg viewBox="0 0 24 24" className="absolute -top-9 h-8 w-8 animate-bounce" aria-hidden="true">
        <path d="M12 3 L20 13 H15 V21 H9 V13 H4 Z" fill="hsl(var(--primary))" stroke="hsl(var(--paper))" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    </div>
  </div>
);

type Puff = { id: number; dx: number };
type Flyer = { id: number };
type TrailNode = { lift: number; rot: number; bob: number };

export const RunnerGame = memo(({ onClear, onSkip, characterSrc }: RunnerGameProps) => {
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
  const [flyers, setFlyers] = useState<Flyer[]>([]);

  const handleTap = useCallback(() => {
    if (!tappedRef.current) {
      tappedRef.current = true;
      setTapped(true);
    }
    const before = stateRef.current.jumpElapsedMs;
    stateRef.current = jump(stateRef.current);
    if (before === null && stateRef.current.jumpElapsedMs === 0) sfxJump();
  }, []);

  useEffect(() => {
    // 게임 진입은 사용자 탭 이후 — autoplay 정책상 여기서 unlock이 먹는다
    unlockGameAudio();
  }, []);

  useEffect(() => {
    const loop = (ts: number) => {
      const last = lastTsRef.current;
      lastTsRef.current = ts;
      // 첫 프레임·탭 전환으로 생긴 큰 간격은 잘라낸다 (한 방에 여러 장애물 통과 방지)
      const dt = last === null ? 16 : Math.min(50, ts - last);

      const next = tick(stateRef.current, dt);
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
      if (next.justHit) sfxHit();
      if (next.justCollected > 0) {
        sfxStar();
        const base = idRef.current;
        idRef.current += next.justCollected;
        setFlyers((f) => [...f, ...Array.from({ length: next.justCollected }, (_, i) => ({ id: base + i }))]);
        window.setTimeout(() => setFlyers((f) => f.filter((q) => q.id < base || q.id >= base + next.justCollected)), 700);
      }

      if (next.cleared) {
        if (!clearedRef.current) {
          clearedRef.current = true;
          onClear();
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

  const { progress, elapsedMs, jumpElapsedMs, shakeMs } = snapshot;
  const height = jumpHeight(jumpElapsedMs);
  const airborne = jumpElapsedMs !== null;
  const jumpT = airborne ? (jumpElapsedMs as number) / JUMP_DURATION_MS : 0;
  const { sx, sy } = squashStretch(jumpElapsedMs, elapsedMs - landedAtRef.current);

  // 달리기 사이클 — 지면일 때만 통통 튀고 앞으로 기운다
  const runPhase = (elapsedMs / 1000) * 9;
  const runBob = airborne || reduced ? 0 : Math.abs(Math.sin(runPhase)) * 8;
  // 공중제비 — 이미지 1장을 게임 캐릭터로 만드는 가장 값싼 기법.
  // 이륙 직후부터 착지 직전까지 한 바퀴, 양 끝은 완만하게(ease-in-out).
  const flipRot = airborne && !reduced ? (jumpT < 0.12 ? 0 : jumpT > 0.92 ? 360 : ((jumpT - 0.12) / 0.8) ** 0.85 * 360) : 0;
  const runTilt = reduced ? 0 : -7 + Math.sin(runPhase) * 5;
  const rot = snapshot.justHit ? -20 : airborne ? flipRot : runTilt;

  // 잔상 — 공중에서만 쌓는다
  if (airborne && !reduced) {
    trailRef.current = [{ lift: height * JUMP_LIFT, rot, bob: 0 }, ...trailRef.current].slice(0, TRAIL_LEN);
  } else if (trailRef.current.length) {
    trailRef.current = [];
  }

  const shakeK = reduced ? 0 : shakeMs / SHAKE_MS;
  const shakeX = shakeK > 0 ? Math.sin(elapsedMs / 18) * 10 * shakeK : 0;
  const shakeY = shakeK > 0 ? Math.cos(elapsedMs / 13) * 7 * shakeK : 0;

  const fast = speedFor(progress) >= 1.5;
  const xFor = (pos: number) => PLAYER_X + ((pos - progress) / VIEW_AHEAD) * (100 - PLAYER_X);

  const sprite = (opacity = 1, scale = 1) =>
    characterSrc ? (
      <div
        className="h-[120px] w-[120px] rounded-full border-[5px] border-[hsl(var(--paper))] bg-[hsl(var(--paper))] shadow-lg"
        style={{ backgroundImage: `url(${characterSrc})`, backgroundSize: "175%", backgroundPosition: "50% 34%", opacity, transform: `scale(${scale})` }}
      />
    ) : (
      <div style={{ opacity, transform: `scale(${scale})` }}>
        <Mascot size={112} animate={!reduced} />
      </div>
    );

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden bg-gradient-to-b from-[hsl(var(--sky))] via-[hsl(var(--sky))] to-[hsl(var(--accent)/0.65)]"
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
      <div className="absolute inset-0" style={{ transform: `translate3d(${shakeX}px, ${shakeY}px, 0)` }}>
        {/* 패럴랙스 — 먼 것일수록 느리게. 깊이감이 "달린다"는 느낌의 8할 */}
        <ParallaxBand shift={(progress * 0.45) % 50} className="top-[7%] h-[18%]"><Clouds /></ParallaxBand>
        <ParallaxBand shift={(progress * 0.9) % 50} className="bottom-[25%] h-[34%]"><FarMountains /></ParallaxBand>
        <ParallaxBand shift={(progress * 2.2) % 50} className="bottom-[25%] h-[24%]"><MidHills /></ParallaxBand>
        <ParallaxBand shift={(progress * 4.4) % 50} className="bottom-[25%] h-[12%]"><NearBushes /></ParallaxBand>

        <div className="absolute inset-x-0 bottom-0 z-[5] bg-[hsl(var(--mint))]" style={{ height: `${GROUND_H}%` }} />
        <div className="absolute inset-x-0 z-[6] h-[3px] bg-[hsl(var(--mint-foreground)/0.4)]" style={{ bottom: `${GROUND_H}%` }} />
        <ParallaxBand shift={(progress * 7.5) % 50} className="z-[6] h-[8%]"><GroundStripes /></ParallaxBand>

        {/* 속도선 — 마지막 구간에서만. "빨라졌다"를 몸으로 알린다 */}
        {fast && !reduced && (
          <div className="pointer-events-none absolute inset-x-0 z-[7]" style={{ bottom: `${GROUND_H + 5}%` }}>
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="absolute h-[4px] rounded-full bg-[hsl(var(--paper)/0.8)]"
                style={{ width: `${18 + i * 10}%`, top: `${i * 24}px`, left: `${100 - ((progress * 26 + i * 37) % 130)}%` }}
              />
            ))}
          </div>
        )}

        {/* 목표 — 마지막 구간에서 폭포가 다가온다 */}
        {progress > 100 - VIEW_AHEAD && (
          <div className="absolute z-[8]" style={{ left: `${xFor(100)}%`, bottom: `${GROUND_H}%`, width: "30%", height: "36%" }}>
            <svg viewBox="0 0 60 90" className="h-full w-full" aria-hidden="true">
              <path d="M12 0 h36 v62 q-18 12-36 0 z" fill="hsl(var(--sky))" />
              <path d="M18 4 h7 v58 h-7 z" fill="hsl(var(--paper))" opacity="0.7" />
              <path d="M34 10 h6 v52 h-6 z" fill="hsl(var(--paper))" opacity="0.5" />
              <ellipse cx="30" cy="72" rx="26" ry="9" fill="hsl(var(--accent))" />
            </svg>
          </div>
        )}

        {/* 별 — 점프 정점에서만 닿는다. 점프할 이유. */}
        {snapshot.stars
          .filter((s) => s.pos - progress <= VIEW_AHEAD)
          .map((s) => (
            <div
              key={`star-${s.pos}`}
              className="absolute z-[9] h-[11%] w-[11%] drop-shadow"
              style={{
                left: `${xFor(s.pos)}%`,
                bottom: `${GROUND_H + 15 + (reduced ? 0 : Math.sin(elapsedMs / 260 + s.pos) * 2.5)}%`,
                transform: `rotate(${reduced ? 0 : Math.sin(elapsedMs / 400 + s.pos) * 14}deg)`,
              }}
            >
              <StarShape />
            </div>
          ))}

        {/* 장애물 */}
        {snapshot.obstacles
          .filter((o) => o.pos - progress <= VIEW_AHEAD)
          .map((o) => (
            <div
              key={`${o.kind}-${o.pos}`}
              className="absolute z-10"
              style={{
                left: `${xFor(o.pos)}%`,
                bottom: o.kind === "rock" ? `${GROUND_H}%` : `${GROUND_H - 2}%`,
                width: o.kind === "rock" ? "21%" : "26%",
                height: o.kind === "rock" ? "22%" : "9%",
              }}
            >
              {o.kind === "rock" ? <Rock shake={shakeK > 0 ? Math.sin(elapsedMs / 22) * 5 * shakeK : 0} /> : <Puddle phase={elapsedMs / 320 + o.pos} />}
            </div>
          ))}

        {/* 착지 먼지 */}
        {puffs.map((p) => (
          <div
            key={p.id}
            className="pointer-events-none absolute z-[11] h-4 w-4 animate-ping rounded-full bg-[hsl(var(--paper)/0.9)]"
            style={{ left: `calc(${PLAYER_X}% + ${p.dx}px)`, bottom: `${GROUND_H}%` }}
          />
        ))}

        {/* 잔상 — 이미지 1장으로 속도감을 만드는 장치 */}
        {trailRef.current.slice(1).map((t, i) => (
          <div
            key={`trail-${i}`}
            className="pointer-events-none absolute z-[15]"
            style={{
              left: `${PLAYER_X}%`,
              bottom: `calc(${GROUND_H}% + ${t.lift}%)`,
              transform: `translateX(-50%) rotate(${t.rot}deg)`,
              transformOrigin: "50% 50%",
            }}
          >
            {sprite(0.26 - i * 0.07, 0.96 - i * 0.04)}
          </div>
        ))}

        {/* 주인공 */}
        <div
          className="absolute z-20"
          style={{
            left: `${PLAYER_X}%`,
            bottom: `calc(${GROUND_H}% + ${height * JUMP_LIFT}% + ${runBob}px)`,
            transform: `translateX(-50%) rotate(${rot}deg) scale(${sx}, ${sy})`,
            transformOrigin: airborne ? "50% 50%" : "50% 100%",
            filter: snapshot.justHit ? "brightness(1.6) saturate(0.3)" : undefined,
          }}
        >
          {sprite()}
          {/* 그림자 — 점프 높이에 따라 작아진다. 공중에 떠 있다는 신호 */}
          <div
            className="absolute left-1/2 h-2.5 -translate-x-1/2 rounded-[50%] bg-[hsl(var(--ink)/0.24)]"
            style={{ bottom: -10 - height * 6, width: `px`, opacity: 1 - height * 0.55 }}
          />
        </div>

        {/* 별 획득 — 주인공에서 HUD로 날아간다 */}
        {flyers.map((f) => (
          <div
            key={f.id}
            className="pointer-events-none absolute z-[35] h-8 w-8 animate-[ping_0.7s_ease-out_forwards]"
            style={{ left: `${PLAYER_X}%`, bottom: `calc(${GROUND_H}% + ${JUMP_LIFT}%)` }}
          >
            <StarShape />
          </div>
        ))}
      </div>

      {/* HUD */}
      <div className="absolute inset-x-4 top-4 z-30">
        <div className="relative h-5 rounded-full bg-[hsl(var(--ink)/0.22)]">
          <div className="h-full rounded-full bg-gradient-to-r from-[hsl(var(--peach))] to-[hsl(var(--primary))]" style={{ width: `${progress}%` }} />
          <div
            className="absolute top-1/2 h-8 w-8 -translate-y-1/2 overflow-hidden rounded-full border-[3px] border-[hsl(var(--paper))] bg-[hsl(var(--primary))] shadow"
            style={{
              left: `calc(${progress}% - 16px)`,
              backgroundImage: characterSrc ? `url(${characterSrc})` : undefined,
              backgroundSize: "175%",
              backgroundPosition: "50% 34%",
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
            {Array.from({ length: Math.min(snapshot.starsCollected, 8) }).map((_, i) => (
              <StarShape key={i} className="h-6 w-6 drop-shadow" />
            ))}
          </div>
        )}
      </div>

      {!tapped && <TapHint />}

      {/* 건너뛰기 — 처음부터 보인다. 막혔을 때 빠져나갈 문은 항상 열려 있어야 한다 */}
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
