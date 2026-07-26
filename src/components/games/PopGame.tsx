/**
 * [게임 프로토타입] 터뜨리기(Pop!) — 렌더 + 입력
 * 스펙: docs/superpowers/specs/2026-07-18-story-game-prototype.md
 *
 * 로직은 popEngine.ts(순수). 여기는 rAF 루프와 연출만 담당한다.
 *
 * ## 연출이 이 게임의 전부다
 * 러너에서 배운 것: 로직이 맞아도 연출이 없으면 "노잼"이다. 탭 한 번에 최대한 많은 것이
 * 동시에 터지게 한다 — 파티클 · 확산 링 · 화면 플래시 · 캐릭터 반응 · 콤보 · 소리 피치 상승.
 *   근거: "합리적으로 느껴지는 것보다 훨씬 과하게 넣은 다음 되돌려라" (juice 설계 원칙)
 *
 * ## 진행 표시를 막대가 아니라 방울로 하는 이유
 * 4세에게 막대는 추상적이다. 채워지는 방울 12개는 "몇 개 남았는지"를 셀 수 있게 만든다.
 */
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Mascot } from "@/components/ui/Mascot";
import {
  createPopState,
  tick,
  popAt,
  bubbleX,
  POP_TARGET,
  BUBBLE_R,
  COMBO_MAX,
  type PopState,
  type BubbleKind,
} from "./popEngine";
import { unlockGameAudio, sfxStar, sfxClear, sfxBomb } from "./gameAudio";
import { startGameMusic, stopGameMusic, setMusicIntensity, setMusicTempo } from "./gameMusic";
import { useGameSprites, useGameBackgrounds, type GameSpriteKey, type LoadedSprite } from "./gameAssets";
import { cutoutSprite } from "./spriteCutout";

/** 캐릭터가 서 있는 바닥 높이(화면%) */
const FLOOR_H = 16;

/**
 * 이 게임이 쓰는 스프라이트만 로드한다(F2).
 * ⚠️ **모듈 상수여야 한다** — 인라인 배열을 `useGameSprites`에 넘기면 매 렌더마다
 *    참조가 바뀌어 effect가 다시 돌고 컷아웃을 반복한다.
 */
const POP_SPRITES = ["cloud", "bubble", "orb", "petal", "bomb"] as const satisfies readonly GameSpriteKey[];

type PopGameProps = {
  onClear: () => void;
  onSkip: () => void;
  characterSrc?: string;
};

type Burst = { id: number; x: number; y: number; combo: number; kind: BubbleKind };

/** 파티클 한 조각 — 터진 자리에서 사방으로 흩어진다 */
const PARTICLE_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

export const PopGame = memo(({ onClear, onSkip, characterSrc }: PopGameProps) => {
  const reduced = useReducedMotion();
  const stateRef = useRef<PopState>(createPopState());
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const clearedRef = useRef(false);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const burstIdRef = useRef(0);
  const poppedAtRef = useRef(-9999);
  const bombedAtRef = useRef(-9999);

  const [snapshot, setSnapshot] = useState<PopState>(stateRef.current);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [tapped, setTapped] = useState(false);
  const [hero, setHero] = useState<LoadedSprite | null>(null);

  const art = useGameSprites(POP_SPRITES);
  const bg = useGameBackgrounds();

  useEffect(() => {
    // 게임 진입은 사용자 탭 이후 — autoplay 정책상 여기서 unlock·start가 먹는다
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

  const handleTap = useCallback(
    (e: React.PointerEvent) => {
      if (!tapped) setTapped(true);
      const box = boxRef.current?.getBoundingClientRect();
      if (!box) return;
      // 화면 좌표 → 게임 좌표(%). y는 아래가 0이다
      const px = ((e.clientX - box.left) / box.width) * 100;
      const py = ((box.bottom - e.clientY) / box.height) * 100;

      const before = stateRef.current.popped;
      const next = popAt(stateRef.current, px, py);
      stateRef.current = next;
      if (next.justBombed) {
        // 되돌아가되 잃지 않는다 — 화면이 흔들리고 낮은 소리가 나지만 게임은 계속된다
        bombedAtRef.current = next.elapsedMs;
        sfxBomb();
        stateRef.current = { ...next, justBombed: null };
        setSnapshot(stateRef.current);
      } else if (next.popped > before) {
        poppedAtRef.current = next.elapsedMs;
        // 콤보가 오를수록 소리가 높아진다 — 잘하고 있다는 신호
        sfxStar();
        const born = next.justPopped.map((p, i) => ({ id: burstIdRef.current + i, ...p }));
        burstIdRef.current += born.length;
        setBursts((b) => [...b, ...born]);
        const ids = born.map((b) => b.id);
        window.setTimeout(() => setBursts((b) => b.filter((x) => !ids.includes(x.id))), 700);
        // justPopped는 연출로 소비했으니 비운다
        stateRef.current = { ...next, justPopped: [] };
        setSnapshot(stateRef.current);
      }
    },
    [tapped],
  );

  useEffect(() => {
    const loop = (ts: number) => {
      const last = lastTsRef.current;
      lastTsRef.current = ts;
      const dt = last === null ? 16 : Math.min(50, ts - last);

      const next = tick(stateRef.current, dt);
      stateRef.current = next;
      setSnapshot(next);
      // 콤보가 오를수록 음악 레이어가 쌓인다 — 잘하고 있다는 걸 귀로 알려준다
      setMusicIntensity(next.combo / COMBO_MAX);
      // 진행할수록 템포가 오른다 — 후반 긴박감을 음악이 만든다
      setMusicTempo(next.popped / POP_TARGET);

      if (next.cleared && !clearedRef.current) {
        clearedRef.current = true;
        sfxClear();
        onClear();
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [onClear]);

  const { elapsedMs, combo, popped } = snapshot;
  const sincePop = elapsedMs - poppedAtRef.current;
  // 캐릭터가 터질 때마다 팔짝 뛴다 — 정지 이미지여도 "반응한다"고 느껴진다
  const heroHop = !reduced && sincePop < 320 ? Math.sin((sincePop / 320) * Math.PI) * 22 : 0;
  const heroSquash = !reduced && sincePop < 320 ? 1 + Math.sin((sincePop / 320) * Math.PI) * 0.1 : 1;
  // 콤보가 높을수록 화면이 살짝 밝아진다
  const flash = !reduced && sincePop < 160 ? (1 - sincePop / 160) * (0.1 + combo * 0.025) : 0;
  // 폭탄 화면 흔들림 — trauma² 곡선(선형이면 작은 것도 크게 흔들려 산만하다)
  const sinceBomb = elapsedMs - bombedAtRef.current;
  const shakeK = !reduced && sinceBomb < 420 ? (1 - sinceBomb / 420) ** 2 : 0;
  const shakeX = shakeK > 0 ? Math.sin(elapsedMs / 16) * 16 * shakeK : 0;
  const shakeY = shakeK > 0 ? Math.cos(elapsedMs / 11) * 11 * shakeK : 0;

  const kindSrc = (k: BubbleKind) => art[k]?.src;

  return (
    <div
      ref={boxRef}
      className="relative h-full w-full select-none overflow-hidden bg-gradient-to-b from-[hsl(var(--sky))] via-[hsl(var(--accent)/0.55)] to-[hsl(var(--peach)/0.45)]"
      onPointerDown={handleTap}
      role="button"
      tabIndex={0}
      aria-label="방울을 눌러 터뜨리기"
      style={{ transform: shakeK > 0 ? `translate3d(${shakeX}px, ${shakeY}px, 0)` : undefined }}
    >
      {/* 배경 — 멀리 있는 언덕이 아래를 받쳐준다 */}
      {bg.mid && (
        <img
          src={bg.mid.src}
          alt=""
          draggable={false}
          className="pointer-events-none absolute inset-x-0 bottom-0 w-full opacity-60"
          style={{ height: `${FLOOR_H + 10}%`, objectFit: "fill" }}
        />
      )}
      {art.cloud &&
        [0, 1, 2].map((i) => (
          <img
            key={`c-${i}`}
            src={art.cloud!.src}
            alt=""
            draggable={false}
            className="pointer-events-none absolute opacity-80"
            style={{
              height: `${8 + i * 2}%`,
              top: `${10 + i * 9}%`,
              left: `${8 + i * 33}%`,
              transform: reduced ? undefined : `translateX(${Math.sin(elapsedMs / (3400 + i * 900)) * 14}px)`,
            }}
          />
        ))}

      {/* 콤보 플래시 */}
      {flash > 0 && (
        <div className="pointer-events-none absolute inset-0 bg-[hsl(var(--paper))]" style={{ opacity: flash }} />
      )}

      {/* ── 방울들 ── */}
      {snapshot.bubbles.map((b) => {
        const src = kindSrc(b.kind);
        const size = BUBBLE_R * 2 * b.scale;
        return (
          <div
            key={b.id}
            className="pointer-events-none absolute"
            style={{
              left: `${bubbleX(b, elapsedMs)}%`,
              bottom: `${b.y}%`,
              width: `${size}%`,
              transform: `translate(-50%, 50%) rotate(${reduced ? 0 : Math.sin(elapsedMs / 900 + b.phase) * 8}deg)`,
              filter: "drop-shadow(0 3px 6px hsl(var(--ink) / 0.18))",
            }}
          >
            {src ? (
              <img src={src} alt="" draggable={false} className="h-auto w-full" />
            ) : (
              <div className="aspect-square w-full rounded-full bg-[hsl(var(--sky))]" />
            )}
          </div>
        );
      })}

      {/* ── 터짐 연출: 확산 링 + 파티클 ── */}
      {bursts.map((bu) => (
        <div key={bu.id} className="pointer-events-none absolute" style={{ left: `${bu.x}%`, bottom: `${bu.y}%` }}>
          <span
            className="absolute rounded-full border-4 border-[hsl(var(--paper))] animate-[ping_0.6s_ease-out_forwards]"
            style={{
              width: `${40 + bu.combo * 5}px`,
              height: `${40 + bu.combo * 5}px`,
              transform: "translate(-50%, 50%)",
            }}
          />
          {PARTICLE_ANGLES.slice(0, 4 + Math.min(4, bu.combo)).map((deg, i) => (
            <span
              key={i}
              className="absolute block h-2.5 w-2.5 rounded-full bg-[hsl(var(--peach))] animate-[ping_0.62s_ease-out_forwards]"
              style={{
                transform: `translate(-50%, 50%) rotate(${deg}deg) translateY(${-24 - bu.combo * 3}px)`,
              }}
            />
          ))}
        </div>
      ))}

      {/* ── 바닥 + 주인공 ── */}
      <div className="absolute inset-x-0 bottom-0 bg-[hsl(var(--mint))]" style={{ height: `${FLOOR_H}%` }} />
      {bg.ground && (
        <img
          src={bg.ground.src}
          alt=""
          draggable={false}
          className="pointer-events-none absolute inset-x-0 w-full"
          style={{ bottom: `${FLOOR_H - 8}%`, height: "8%", objectFit: "fill" }}
        />
      )}
      <div
        className="pointer-events-none absolute z-20"
        style={{
          left: "50%",
          bottom: `calc(${FLOOR_H}% + ${heroHop}px)`,
          height: "22%",
          transform: `translateX(-50%) scale(${heroSquash}, ${2 - heroSquash})`,
          transformOrigin: "50% 100%",
        }}
      >
        {hero ? (
          <img
            src={hero.src}
            alt=""
            draggable={false}
            className="h-full w-auto"
            style={{ filter: "drop-shadow(0 4px 6px hsl(var(--ink) / 0.28))" }}
          />
        ) : (
          <Mascot size={96} animate={!reduced} />
        )}
      </div>

      {/* ── HUD: 채워지는 방울 12개 (막대보다 셀 수 있어 4세에게 구체적) ── */}
      {/* [2-4] 배경 분리 칩 — 이 트랙은 회화적 배경 일러스트 **위**에 얹힌다. 바탕 없이 두면
          흰 테두리 점들이 밝은 하늘·들판에 묻혀 "미완성 디버그 요소"처럼 읽혔다(감사 C·5).
          어두운 반투명 칩은 밝은·어두운 배경 양쪽에서 동작한다. 중첩 div 대신 컨테이너
          자체를 left-1/2 중앙 고정 + w-fit으로 바꿔 태그 구조를 건드리지 않는다. */}
      <div className="absolute left-1/2 top-4 z-30 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 rounded-full bg-[hsl(var(--ink)/0.22)] px-2.5 py-1.5 backdrop-blur-[2px]">
        {Array.from({ length: POP_TARGET }).map((_, i) => (
          <span
            key={i}
            className="block h-5 w-5 rounded-full border-[3px] transition-all duration-200"
            style={{
              borderColor: "hsl(var(--paper))",
              background: i < popped ? "hsl(var(--peach))" : "hsl(var(--ink) / 0.14)",
              transform: i === popped - 1 && sincePop < 240 ? "scale(1.5)" : "scale(1)",
            }}
          />
        ))}
      </div>

      {/* 콤보 — 2연속부터 보인다 */}
      {combo >= 2 && (
        <div
          className="pointer-events-none absolute left-1/2 top-[14%] z-30 -translate-x-1/2 text-3xl font-extrabold text-[hsl(var(--primary))]"
          style={{ textShadow: "0 2px 0 hsl(var(--paper))", transform: `translateX(-50%) scale(${1 + Math.min(combo, COMBO_MAX) * 0.05})` }}
        >
          {combo}개 연속!
        </div>
      )}

      {/* 튜토리얼 — 텍스트 0. 첫 탭 전까지 손가락이 방울을 가리킨다 */}
      {!tapped && snapshot.bubbles[0] && (
        <div
          className="pointer-events-none absolute z-30"
          style={{ left: `${bubbleX(snapshot.bubbles[0], elapsedMs)}%`, bottom: `${snapshot.bubbles[0].y}%`, transform: "translate(-50%, 50%)" }}
        >
          <span className="absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full bg-[hsl(var(--paper)/0.7)]" />
          <svg viewBox="0 0 48 60" className="relative h-16 w-16 animate-bounce" aria-hidden="true">
            <path d="M24 20 v14 M18 26 c0-4 12-4 12 0 v12 a6 6 0 0 1-12 0 z" fill="hsl(var(--paper))" stroke="hsl(var(--ink))" strokeWidth="2.5" strokeLinejoin="round" />
          </svg>
        </div>
      )}

      <button
        type="button"
        className="absolute bottom-4 right-4 z-40 flex min-h-[52px] items-center gap-2 rounded-full bg-[hsl(var(--paper))] px-6 py-3 text-base font-bold text-[hsl(var(--ink))] shadow-lg"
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

PopGame.displayName = "PopGame";
