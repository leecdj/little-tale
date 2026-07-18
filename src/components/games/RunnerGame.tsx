/**
 * [게임 프로토타입] 원탭 러너 — 렌더 + 입력
 * 스펙: docs/superpowers/specs/2026-07-18-story-game-prototype.md §3·§4
 *
 * 로직은 runnerEngine.ts(순수). 여기는 rAF 루프와 그리기만 담당한다.
 * 프레임 상태는 ref에 두고 렌더용 스냅샷만 state로 흘린다 — 부모 리렌더와 게임 루프를 분리.
 *
 * "게임처럼 느껴지는가"는 로직이 아니라 연출에서 나온다. 여기 있는 것들:
 *   패럴랙스 4겹 · 달리기 사이클(바운스+기울기) · 스쿼시&스트레치 · 착지 먼지
 *   · 충돌 화면흔들림 · 속도선 · 별 수집 팝 · 목표 깃발이 다가옴
 * 배경은 조용해야 한다 — 장면 삽화를 그대로 깔았더니 게임 요소가 전부 묻혔다(2026-07-18 검증).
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
  SHAKE_MS,
  type RunnerState,
} from "./runnerEngine";

/** 화면에 보이는 앞쪽 진행도 범위(%) — 이만큼 앞의 장애물까지 그린다 */
const VIEW_AHEAD = 30;
/** 주인공이 서 있는 가로 위치(%) */
const PLAYER_X = 24;
/** 지면 높이(%) */
const GROUND_H = 32;

type RunnerGameProps = {
  onClear: () => void;
  onSkip: () => void;
  /** 아이 캐릭터 스티커(선택지 카드 아트). 없으면 마스코트 폴백 */
  characterSrc?: string;
};

/** 한 겹의 무한 스크롤 띠 — 같은 타일 2장을 이어붙이고 모듈로로 감는다 */
const ParallaxBand = ({
  shift,
  className,
  children,
}: {
  shift: number;
  className?: string;
  children: React.ReactNode;
}) => (
  <div className={`pointer-events-none absolute inset-x-0 ${className ?? ""}`}>
    <div className="flex w-[200%]" style={{ transform: `translate3d(${-shift}%, 0, 0)` }}>
      <div className="w-1/2 shrink-0">{children}</div>
      <div className="w-1/2 shrink-0">{children}</div>
    </div>
  </div>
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
    <g fill="hsl(var(--ink))" opacity="0.09">
      {[10, 90, 170, 250, 330].map((x) => (
        <rect key={x} x={x} y={12} width="46" height="6" rx="3" />
      ))}
    </g>
  </svg>
);

const Rock = () => (
  <svg viewBox="0 0 40 34" className="h-full w-full drop-shadow" aria-hidden="true">
    <path d="M3 33 L11 11 L21 3 L33 12 L37 33 Z" fill="hsl(var(--ink))" opacity="0.82" />
    <path d="M11 11 L21 3 L24 15 Z" fill="hsl(var(--paper))" opacity="0.35" />
  </svg>
);

const Puddle = () => (
  <svg viewBox="0 0 56 20" className="h-full w-full" aria-hidden="true">
    <ellipse cx="28" cy="12" rx="26" ry="8" fill="hsl(var(--sky))" />
    <ellipse cx="28" cy="10" rx="26" ry="8" fill="hsl(var(--accent))" opacity="0.8" />
    <ellipse cx="19" cy="8" rx="8" ry="2.4" fill="hsl(var(--paper))" opacity="0.75" />
  </svg>
);

const StarShape = () => (
  <svg viewBox="0 0 24 24" className="h-full w-full" aria-hidden="true">
    <path
      d="M12 1.6 L14.9 8.4 L22.3 9.1 L16.7 14 L18.4 21.2 L12 17.4 L5.6 21.2 L7.3 14 L1.7 9.1 L9.1 8.4 Z"
      fill="hsl(var(--peach))"
      stroke="hsl(var(--paper))"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </svg>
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

/**
 * 튜토리얼 — 텍스트 0으로 조작을 알린다 (pre-reader 대응).
 * 주인공 바로 위에 띄운다: 화면 한가운데 박스는 "무엇을 눌러야 하는지"를 안 알려준다.
 */
const TapHint = ({ playerX, groundH }: { playerX: number; groundH: number }) => (
  <div
    className="pointer-events-none absolute z-30 -translate-x-1/2"
    style={{ left: `${playerX}%`, bottom: `calc(${groundH}% + 100px)` }}
  >
    <div className="relative flex flex-col items-center">
      <span className="absolute -top-1 h-16 w-16 animate-ping rounded-full bg-[hsl(var(--paper)/0.55)]" />
      <svg viewBox="0 0 48 60" className="relative h-16 w-16 animate-bounce" aria-hidden="true">
        <path
          d="M24 20 v14 M18 26 c0-4 12-4 12 0 v12 a6 6 0 0 1-12 0 z"
          fill="hsl(var(--paper))"
          stroke="hsl(var(--ink))"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      </svg>
      {/* 위로 뛴다는 방향 신호 */}
      <svg viewBox="0 0 24 24" className="absolute -top-9 h-8 w-8 animate-bounce" aria-hidden="true">
        <path d="M12 3 L20 13 H15 V21 H9 V13 H4 Z" fill="hsl(var(--primary))" stroke="hsl(var(--paper))" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    </div>
  </div>
);

type Puff = { id: number; x: number; dx: number };

export const RunnerGame = memo(({ onClear, onSkip, characterSrc }: RunnerGameProps) => {
  const reduced = useReducedMotion();
  const stateRef = useRef<RunnerState>(createRunnerState());
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const clearedRef = useRef(false);
  const tappedRef = useRef(false);
  const landedAtRef = useRef<number>(-9999);
  const puffIdRef = useRef(0);

  const [snapshot, setSnapshot] = useState<RunnerState>(stateRef.current);
  const [tapped, setTapped] = useState(false);
  const [puffs, setPuffs] = useState<Puff[]>([]);

  const handleTap = useCallback(() => {
    if (!tappedRef.current) {
      tappedRef.current = true;
      setTapped(true);
    }
    stateRef.current = jump(stateRef.current);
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

      // 착지 먼지 — 연출은 렌더 쪽 책임, 트리거만 엔진에서 받는다
      if (next.justLanded) {
        landedAtRef.current = next.elapsedMs;
        if (!reduced) {
          const base = puffIdRef.current;
          puffIdRef.current += 3;
          const born: Puff[] = [0, 1, 2].map((i) => ({ id: base + i, x: 0, dx: (i - 1) * 16 }));
          setPuffs((p) => [...p, ...born]);
          window.setTimeout(() => setPuffs((p) => p.filter((q) => q.id < base || q.id >= base + 3)), 460);
        }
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
  const { sx, sy } = squashStretch(jumpElapsedMs, elapsedMs - landedAtRef.current);

  // 달리기 사이클 — 지면일 때만 위아래로 통통 + 살짝 기울기
  const runPhase = (elapsedMs / 1000) * 9;
  const runBob = airborne || reduced ? 0 : Math.abs(Math.sin(runPhase)) * 7;
  const runTilt = airborne ? height * 10 : reduced ? 0 : Math.sin(runPhase) * 4;

  // 화면 흔들림 — 충돌 순간만
  const shakeK = reduced ? 0 : shakeMs / SHAKE_MS;
  const shakeX = shakeK > 0 ? Math.sin(elapsedMs / 18) * 9 * shakeK : 0;
  const shakeY = shakeK > 0 ? Math.cos(elapsedMs / 13) * 6 * shakeK : 0;

  const fast = speedFor(progress) >= 1.5;
  const xFor = (pos: number) => PLAYER_X + ((pos - progress) / VIEW_AHEAD) * (100 - PLAYER_X);

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden bg-gradient-to-b from-[hsl(var(--sky))] via-[hsl(var(--accent)/0.5)] to-[hsl(var(--paper))]"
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
      <div
        className="absolute inset-0"
        style={{ transform: `translate3d(${shakeX}px, ${shakeY}px, 0)` }}
      >
        {/* 패럴랙스 — 먼 것일수록 느리게 흐른다. 깊이감이 "달린다"는 느낌의 8할. */}
        <ParallaxBand shift={(progress * 0.45) % 50} className="top-[9%] h-[22%]">
          <Clouds />
        </ParallaxBand>
        <ParallaxBand shift={(progress * 0.9) % 50} className="bottom-[32%] h-[18%]">
          <FarMountains />
        </ParallaxBand>
        <ParallaxBand shift={(progress * 2.2) % 50} className="bottom-[32%] h-[13%]">
          <MidHills />
        </ParallaxBand>
        <ParallaxBand shift={(progress * 4.4) % 50} className="bottom-[30%] h-[8%]">
          <NearBushes />
        </ParallaxBand>

        {/* 지면 */}
        <div className="absolute inset-x-0 bottom-0 z-[5] bg-[hsl(var(--mint))]" style={{ height: `${GROUND_H}%` }} />
        <div className="absolute inset-x-0 z-[6] h-[3px] bg-[hsl(var(--mint-foreground)/0.35)]" style={{ bottom: `${GROUND_H}%` }} />
        <ParallaxBand shift={(progress * 7.5) % 50} className="z-[6] h-[7%]" >
          <GroundStripes />
        </ParallaxBand>

        {/* 속도선 — 마지막 구간에서만. "빨라졌다"를 몸으로 알린다 */}
        {fast && !reduced && (
          <div className="pointer-events-none absolute inset-x-0 z-[7]" style={{ bottom: `${GROUND_H + 4}%` }}>
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="absolute h-[3px] rounded-full bg-[hsl(var(--paper)/0.75)]"
                style={{
                  width: `${18 + i * 10}%`,
                  top: `${i * 22}px`,
                  left: `${(100 - ((progress * 26 + i * 37) % 130))}%`,
                }}
              />
            ))}
          </div>
        )}

        {/* 목표 — 마지막 구간에서 폭포가 다가온다 */}
        {progress > 100 - VIEW_AHEAD && (
          <div
            className="absolute z-[8]"
            style={{ left: `${xFor(100)}%`, bottom: `${GROUND_H}%`, width: "28%", height: "34%" }}
          >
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
              className="absolute z-[9] h-[7%] w-[7%]"
              style={{
                left: `${xFor(s.pos)}%`,
                bottom: `${GROUND_H + 13 + (reduced ? 0 : Math.sin(elapsedMs / 260 + s.pos) * 2)}%`,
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
                width: o.kind === "rock" ? "13%" : "17%",
                height: o.kind === "rock" ? "15%" : "6%",
              }}
            >
              {o.kind === "rock" ? <Rock /> : <Puddle />}
            </div>
          ))}

        {/* 착지 먼지 */}
        {puffs.map((p) => (
          <div
            key={p.id}
            className="pointer-events-none absolute z-[11] h-3 w-3 animate-ping rounded-full bg-[hsl(var(--paper)/0.85)]"
            style={{ left: `calc(${PLAYER_X}% + ${p.dx}px)`, bottom: `${GROUND_H}%` }}
          />
        ))}

        {/* 주인공 — 아이 캐릭터 스티커. 달리기 바운스 + 스쿼시&스트레치 + 충돌 기울기 */}
        <div
          className="absolute z-20"
          style={{
            left: `${PLAYER_X}%`,
            bottom: `calc(${GROUND_H}% + ${height * 30}% + ${runBob}px)`,
            transform: `translateX(-50%) rotate(${snapshot.justHit ? -18 : runTilt}deg) scale(${sx}, ${sy})`,
            transformOrigin: "50% 100%",
            filter: snapshot.justHit ? "brightness(1.5) saturate(0.4)" : undefined,
          }}
        >
          {characterSrc ? (
            <div
              className="h-24 w-24 rounded-full border-4 border-[hsl(var(--paper))] bg-[hsl(var(--paper))] shadow-lg"
              style={{
                backgroundImage: `url(${characterSrc})`,
                backgroundSize: "175%",
                backgroundPosition: "50% 34%",
              }}
            />
          ) : (
            <Mascot size={76} animate={!reduced} />
          )}
          {/* 그림자 — 점프 높이에 따라 작아진다. 공중에 떠 있다는 신호. */}
          <div
            className="absolute left-1/2 h-2 -translate-x-1/2 rounded-[50%] bg-[hsl(var(--ink)/0.22)]"
            style={{ bottom: -8 - height * 4, width: `${72 - height * 34}px`, opacity: 1 - height * 0.5 }}
          />
        </div>
      </div>

      {/* HUD — 진행 바에 목표 깃발, 그 아래 모은 별. 숫자 점수·타이머 없음 */}
      <div className="absolute inset-x-4 top-4 z-30">
        <div className="relative h-5 rounded-full bg-[hsl(var(--ink)/0.22)]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[hsl(var(--peach))] to-[hsl(var(--primary))]"
            style={{ width: `${progress}%` }}
          />
          <div
            className="absolute top-1/2 h-8 w-8 -translate-y-1/2 rounded-full border-[3px] border-[hsl(var(--paper))] bg-[hsl(var(--primary))] shadow"
            style={{ left: `calc(${progress}% - 16px)` }}
          />
          <span className="absolute -right-1 top-1/2 -translate-y-1/2 text-2xl" aria-hidden="true">
            <svg viewBox="0 0 24 24" className="h-7 w-7">
              <path d="M6 2 v20" stroke="hsl(var(--ink))" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M7 3 L19 7 L7 11 Z" fill="hsl(var(--primary))" />
            </svg>
          </span>
        </div>
        {snapshot.starsCollected > 0 && (
          <div className="mt-2 flex gap-1">
            {Array.from({ length: Math.min(snapshot.starsCollected, 8) }).map((_, i) => (
              <div key={i} className="h-5 w-5">
                <StarShape />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 튜토리얼: 첫 탭 전까지만 */}
      {!tapped && <TapHint playerX={PLAYER_X} groundH={GROUND_H} />}

      {/* 건너뛰기 — 처음부터 보인다. 아이가 막혔을 때 빠져나갈 문은 항상 열려 있어야 한다. */}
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
