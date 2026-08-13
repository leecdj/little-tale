/**
 * [게임 진입] 시연 오버레이 — 게임 세상 위에서 **조작을 실제로 연기해 보이고** 사라진다.
 *
 * ## 무엇이 바뀌었나 (편집장 판정 2026-08-13)
 * 1차 구현은 금색 아치 + 파문 링이라는 **기호**였다. 판정: **"이건 이해 불가야."**
 * 맞는 지적이다 — 4~8세가 보는 것은 "노란 곡선"이지 *주인공이 장애물을 뛰어넘는 장면*이 아니다.
 * 업계 분류에서도 이 기법의 이름은 Demonstrative Method, 즉 **동작을 보여주는 것**이지
 * 동작을 상징하는 것이 아니다. 그래서 지금은 **게임과 똑같은 스프라이트**(주인공 컷아웃·장애물)로
 * 그 동작을 그대로 연기한다. 아이가 배우는 그림과 곧이어 할 그림이 같아야 배움이 옮겨간다.
 *
 * ## 계약
 * - **게임 판을 건드리지 않는다.** 아래 게임은 `active={false}`로 정지해 있고 여기는 별도 레이어다.
 *   연기하는 주인공은 **사본**이라 아이의 진행은 언제나 0에서 시작한다(2026-07-23 폐기 판정 준수).
 * - **아이가 만지면 즉시 끝난다.** 시연은 문이 아니라 안내다 — 가두면 Auto-Pilot이 된다.
 * - **글자 0개, 검지 손 0개.** 프리리더가 섞여 있고, 검지 손은 2026-07-23 폐기 대상이다.
 *   손가락 대신 **파문**이 "여기를 톡"을 맡고, 그 결과로 주인공이 실제로 뛴다.
 * - **인과 순서를 지킨다.** 파문(원인) → 도약 → 장애물 통과(결과). 순서가 뒤집히면 규칙이 안 읽힌다.
 *
 * ## 왜 연기하는 주인공이 빛나는가
 * 아래 정지한 판에도 같은 자리에 주인공이 서 있다. 사본이 똑같이 생기면 뛰어오르는 순간
 * **아이 눈에 주인공이 둘로 갈라진다.** 그래서 연기 사본에만 금색 후광을 입혀 "이건 시범"으로
 * 읽히게 한다 — 온보딩 맥동과 같은 금색이라 아이가 이미 아는 언어다.
 */
import { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  DEMO_BEAT,
  DEMO_BEAT_PADS,
  DEMO_BLUR_PX,
  DEMO_COPY,
  DEMO_PUSH,
  DEMO_DIM,
  DEMO_FLOOR_H,
  DEMO_MS,
  DEMO_SWEEP,
  DEMO_TARGET_POS,
  demoBeatHeroAt,
  demoPushAt,
  demoBeatLightAt,
  demoLeafPull,
  demoSweepX,
  demoTapTarget,
  cycleAt,
  demoFrame,
  demoHopY,
  demoObstacleX,
  demoTapCue,
  pulsesFor,
  type DemoGesture,
} from "./introDemo";
import { HERO_X, HERO_H_PCT, ROCK_H_PCT } from "./dodgeEngine";
import { useGameSprites, type GameSpriteKey, type ObstacleArt } from "./gameAssets";
import { cutoutPortraitSprite } from "./spriteCutout";
import { sfxJump, sfxStar } from "./gameAudio";

type Props = {
  gesture: DemoGesture;
  /** 아이 캐릭터 — 게임과 **같은 컷아웃**을 쓴다(캐시되어 있어 재계산이 아니다) */
  characterSrc?: string;
  /** 슬롯의 장애물 스킨 — 게임과 같은 그림이어야 배움이 옮겨간다 */
  obstacleArt?: ObstacleArt;
  /**
   * 이 게임이 **아이에게 만지라고 내미는 것**의 스프라이트 키(최대 3개).
   * echo=발광석 · catch=물건 · lure=먹이 · leaf=낙엽 · rhythm=발판.
   * ⚠️ sparkle·slide는 목표물을 스프라이트가 아니라 **그려서** 낸다 — 비면 같은 방식으로 그린다.
   */
  targetSprites?: GameSpriteKey[];
  /** 시연이 끝났거나 아이가 끼어들었을 때 — 셸이 play로 넘긴다 */
  onDone: () => void;
};

/**
 * 쓸기 장면에 흩어 두는 낙엽 자리(%). 손끝이 지나가는 선(DEMO_SWEEP.y) 근처에 있어야
 * "지나가니까 딸려온다"가 읽힌다 — 멀리 있으면 저절로 모이는 것처럼 보인다.
 */
const SWEEP_LEAVES = [
  { x: 32, y: 42 },
  { x: 48, y: 50 },
  { x: 64, y: 44 },
] as const;

/** 스프라이트가 없는 게임(sparkle)의 목표물 — 게임이 실제로 그리는 것과 같은 빛 방울 */
const GLOW_ORB = "radial-gradient(circle at 38% 34%, hsl(0 0% 100% / 0.95) 0%, hsl(48 100% 78% / 0.9) 34%, hsl(28 90% 62% / 0.55) 68%, transparent 78%)";

export const GameIntroDemo = memo(({ gesture, characterSrc, obstacleArt, targetSprites, onDone }: Props) => {
  const [t, setT] = useState(0);
  const [hero, setHero] = useState<{ src: string; aspect: number } | null>(null);
  const doneRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const beatsFiredRef = useRef(0);

  // ⚠️ useGameSprites의 keys는 참조 안정적이어야 한다(인라인 배열이면 매 렌더 컷아웃 반복)
  const lowKey: GameSpriteKey = obstacleArt?.low ?? "rock";
  // ⚠️ 참조 안정 — 인라인 배열이면 매 렌더 컷아웃이 반복된다(useGameSprites 주석)
  const targetKeys = (targetSprites ?? []).slice(0, 3);
  const targetSig = targetKeys.join("|");
  const spriteKeys = useMemo<GameSpriteKey[]>(
    () => (gesture === "tapJump" ? [lowKey] : (targetSig ? (targetSig.split("|") as GameSpriteKey[]) : [])),
    [gesture, lowKey, targetSig],
  );
  const art = useGameSprites(spriteKeys);
  const obstacle = art[lowKey];
  /** tap 계열이 내미는 첫 목표물. 없는 게임(sparkle)은 빛 방울로 그린다 */
  const firstTarget = targetKeys.length ? art[targetKeys[0]] : undefined;

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone();
  };

  // 게임과 같은 주인공 컷아웃 — spriteCutout이 Map 캐시라 게임이 이미 받아 둔 결과를 그대로 쓴다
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

  useEffect(() => {
    const start = performance.now();
    const loop = () => {
      const elapsed = performance.now() - start;
      setT(elapsed);
      if (elapsed >= DEMO_MS) {
        finish();
        return;
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
    // 마운트 1회 — onDone은 셸에서 안정적으로 내려온다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { dim, act } = demoFrame(t);
  const cycle = cycleAt(act, gesture);
  const hopY = demoHopY(cycle);
  const tapCue = demoTapCue(cycle);
  const obstacleX = demoObstacleX(cycle);

  // ── 효과음(편집장 선택 ③ "효과음만") — 파문이 뜰 때 톡, 발이 뜰 때 폴짝 ──
  useEffect(() => {
    if (act <= 0) return;
    const want = Math.min(pulsesFor(gesture), Math.floor(act * pulsesFor(gesture)) + 1);
    if (want > beatsFiredRef.current) {
      beatsFiredRef.current = want;
      sfxStar(1 + (want - 1) * 0.12, false);
      // 도약은 파문보다 조금 뒤 — 인과가 귀로도 들린다
      window.setTimeout(() => sfxJump(), 220);
    }
  }, [act, gesture]);

  return (
    <div
      // 아이가 만지면 그 순간이 아이 차례다.
      // ⚠️ 이 탭은 게임에 전달되지 않는다(오버레이가 먹는다). 의도적이다 — 시연을 지우는 탭과
      //    게임 조작이 같은 탭이면 아이가 "뭘 눌렀는지" 모른 채 진행이 생긴다.
      onPointerDown={finish}
      // 계측 프로브 — 하네스·브라우저 검증이 "시연이 실제로 떴나/언제 걷혔나"를 읽는 통로
      data-fx="intro-demo"
      data-gesture={gesture}
      className="absolute inset-0 z-[30] overflow-hidden"
      // 시연은 화면을 설명할 뿐 조작하지 않는다 — 스크린리더에는 아래 게임의 aria-label이 진실이다
      aria-hidden
      style={{
        // 정지한 판을 **배경으로 밀어낸다.** 어둡게만 하면 원본 주인공과 시연 사본이 둘 다
        // 어두워질 뿐 분리가 안 되고, 아이 눈에는 주인공이 둘로 보인다(introDemo.DEMO_BLUR_PX 주석).
        background: `hsl(222 40% 6% / ${dim})`,
        backdropFilter: `blur(${DEMO_BLUR_PX * (dim / DEMO_DIM)}px)`,
        WebkitBackdropFilter: `blur(${DEMO_BLUR_PX * (dim / DEMO_DIM)}px)`,
      }}
    >
      {/* ── 연기 장면 — 게임과 같은 스프라이트로 실제 동작을 보여준다 ── */}
      {gesture === "tapJump" && act > 0 && (
        <>
          {/* 장애물 — 오른쪽에서 다가와 주인공 발밑을 지나간다 */}
          {obstacle && (
            <div
              data-fx="intro-demo-obstacle"
              className="pointer-events-none absolute"
              style={{
                left: `${obstacleX}%`,
                bottom: `${DEMO_FLOOR_H}%`,
                height: `${ROCK_H_PCT}%`,
                maxWidth: "38%",
                transform: "translateX(-50%)",
                filter: "drop-shadow(0 3px 6px hsl(222 40% 6% / 0.4))",
              }}
            >
              <img src={obstacle.src} alt="" draggable={false} className="h-full max-w-full w-auto object-contain" />
            </div>
          )}

          {/* 주인공 사본 — 파문 뒤에 떠올랐다 내려앉는다. 금색 후광이 "이건 시범"을 말한다 */}
          <div
            data-fx="intro-demo-hero"
            data-hop={hopY > 0.5 ? "air" : "ground"}
            className="pointer-events-none absolute z-10"
            style={{
              left: `${HERO_X}%`,
              bottom: `${DEMO_FLOOR_H + hopY}%`,
              height: `${HERO_H_PCT}%`,
              transform: "translateX(-50%)",
              filter: "drop-shadow(0 0 10px hsl(48 100% 72% / 0.95)) drop-shadow(0 0 26px hsl(48 100% 66% / 0.55))",
            }}
          >
            {hero ? (
              <img src={hero.src} alt="" draggable={false} className="h-full w-auto" />
            ) : (
              <div className="aspect-[3/4] h-full rounded-2xl bg-[hsl(var(--peach))]" />
            )}
          </div>

          {/* 손가락 신호 — 파문이 퍼진다. **도약보다 먼저** 시작해 원인이 결과 앞에 온다 */}
          {tapCue > 0 && (
            <span
              data-fx="intro-demo-tap"
              className="pointer-events-none absolute z-20 rounded-full"
              style={{
                left: `${HERO_X}%`,
                bottom: `${DEMO_FLOOR_H + HERO_H_PCT * 0.55}%`,
                width: `${8 + tapCue * 16}%`,
                aspectRatio: "1",
                transform: "translate(-50%, 50%)",
                border: "3px solid hsl(48 100% 80% / 0.95)",
                opacity: 1 - tapCue,
              }}
            />
          )}
        </>
      )}

      {/* ── tap — 목표물을 톡 하면 **반응해서 쏙 사라진다** (sparkle·echo·catch·lure) ── */}
      {gesture === "tap" && act > 0 && (
        <>
          <div
            data-fx="intro-demo-target"
            className="pointer-events-none absolute z-10"
            style={{
              left: `${DEMO_TARGET_POS.x}%`,
              bottom: `${DEMO_TARGET_POS.y}%`,
              width: "16%",
              aspectRatio: "1",
              transform: `translate(-50%, 50%) scale(${demoTapTarget(cycle).scale})`,
              opacity: demoTapTarget(cycle).opacity,
              filter: "drop-shadow(0 0 10px hsl(48 100% 72% / 0.9))",
            }}
          >
            {firstTarget ? (
              <img src={firstTarget.src} alt="" draggable={false} className="h-full w-full object-contain" />
            ) : (
              // 스프라이트가 없는 게임(sparkle)은 게임이 그리는 것과 같은 빛 방울로
              <span className="block h-full w-full rounded-full" style={{ background: GLOW_ORB }} />
            )}
          </div>
          {tapCue > 0 && (
            <span
              data-fx="intro-demo-tap"
              className="pointer-events-none absolute z-20 rounded-full"
              style={{
                left: `${DEMO_TARGET_POS.x}%`,
                bottom: `${DEMO_TARGET_POS.y}%`,
                width: `${10 + tapCue * 18}%`,
                aspectRatio: "1",
                transform: "translate(-50%, 50%)",
                border: "3px solid hsl(48 100% 80% / 0.95)",
                opacity: 1 - tapCue,
              }}
            />
          )}
        </>
      )}

      {/* ── sweep — 손끝이 좌→우로 지나가고 **지나간 자리의 낙엽이 딸려온다** (leaf) ── */}
      {gesture === "sweep" && act > 0 && (
        <>
          {SWEEP_LEAVES.map((lf, i) => {
            const pull = demoLeafPull(cycle, lf.x);
            const sprite = art[targetKeys[i % Math.max(1, targetKeys.length)]];
            return (
              <div
                key={i}
                data-fx="intro-demo-target"
                className="pointer-events-none absolute z-10"
                style={{
                  left: `${lf.x + (DEMO_SWEEP.pileX - lf.x) * pull}%`,
                  bottom: `${lf.y + (DEMO_SWEEP.pileY - lf.y) * pull}%`,
                  width: "11%",
                  aspectRatio: "1",
                  transform: `translate(-50%, 50%) rotate(${pull * 220}deg)`,
                  filter: pull > 0 ? "drop-shadow(0 0 8px hsl(48 100% 72% / 0.8))" : undefined,
                }}
              >
                {sprite ? (
                  <img src={sprite.src} alt="" draggable={false} className="h-full w-full object-contain" />
                ) : (
                  <span className="block h-full w-full rounded-full" style={{ background: GLOW_ORB }} />
                )}
              </div>
            );
          })}
          {/* 손끝 자취 — 화면을 **가로지르는 것 자체**가 이 제스처의 전부다 */}
          <span
            data-fx="intro-demo-tap"
            className="pointer-events-none absolute z-20 rounded-full"
            style={{
              left: `${demoSweepX(cycle)}%`,
              bottom: `${DEMO_SWEEP.y}%`,
              width: "15%",
              aspectRatio: "1",
              transform: "translate(-50%, 50%)",
              background: "radial-gradient(circle, hsl(48 100% 80% / 0.9) 0%, hsl(48 100% 72% / 0.25) 46%, transparent 72%)",
            }}
          />
        </>
      )}

      {/* ── push — **밀 때마다 훅 내려간다** (slide) ──
           ⚠️ 1차는 주인공이 한 번에 주욱 미끄러지기만 해서 **아이 동작이 무엇을 일으키는지
              안 보였다**(저절로 떨어지는 그림). 그래서 편집장이 뺐다. 이제 밀기(원인) →
              훅 내려감(결과)을 2회 반복하고, 사이에 **멈춤**을 둔다. ── */}
      {gesture === "push" && act > 0 && (
        <>
          {/* 미는 손끝 — 아래로 쓸고 지나간다. 주인공이 움직이기 **전에** 끝난다 */}
          {demoPushAt(act).stroke > 0 && (
            <span
              data-fx="intro-demo-tap"
              className="pointer-events-none absolute z-20 rounded-full"
              style={{
                left: `${DEMO_PUSH.x}%`,
                bottom: `${demoPushAt(act).y - demoPushAt(act).stroke * DEMO_PUSH.strokeLen}%`,
                width: "13%",
                aspectRatio: "1",
                transform: "translate(-50%, 50%)",
                background: "radial-gradient(circle, hsl(48 100% 80% / 0.9) 0%, hsl(48 100% 72% / 0.2) 48%, transparent 72%)",
                opacity: 1 - demoPushAt(act).stroke * 0.45,
              }}
            />
          )}

          <div
            data-fx="intro-demo-hero"
            data-moving={demoPushAt(act).moving > 0.05 ? "yes" : "no"}
            className="pointer-events-none absolute z-10"
            style={{
              left: `${DEMO_PUSH.x}%`,
              bottom: `${demoPushAt(act).y}%`,
              height: `${HERO_H_PCT}%`,
              transform: "translate(-50%, 0)",
              filter: "drop-shadow(0 0 10px hsl(48 100% 72% / 0.95))",
            }}
          >
            {hero ? (
              <img src={hero.src} alt="" draggable={false} className="h-full w-auto" />
            ) : (
              <div className="aspect-[3/4] h-full rounded-2xl bg-[hsl(var(--peach))]" />
            )}
            {/* 속도선 — 움직이는 동안만. "밀었더니 빨라졌다"가 눈에 보이는 유일한 신호다 */}
            {demoPushAt(act).moving > 0.05 && (
              <span
                className="pointer-events-none absolute inset-x-0 bottom-full mx-auto block h-[60%] w-[38%] rounded-full"
                style={{
                  background: "linear-gradient(hsl(48 100% 80% / 0.75), transparent)",
                  opacity: demoPushAt(act).moving,
                }}
              />
            )}
          </div>
        </>
      )}

      {/* ── tapBeat — **징검다리를 건넌다.** 빛이 다음 돌에 앉는 순간 톡 (rhythm) ──
           ⚠️ 1차는 발판 둘에 3회 반복이라 주인공이 매 주기 출발점으로 **순간이동해 되돌아갔다**
              (편집장 "박자는 이게 시연이 이상해"). 이제 발판 셋을 **한 방향으로만** 건넌다. ── */}
      {gesture === "tapBeat" && act > 0 && (
        <>
          {DEMO_BEAT_PADS.map((px, i) => {
            const sprite = art[targetKeys[0]];
            return (
              <div
                key={i}
                data-fx="intro-demo-target"
                className="pointer-events-none absolute z-[9]"
                style={{
                  left: `${px}%`,
                  bottom: `${DEMO_BEAT.padY}%`,
                  width: "15%",
                  aspectRatio: "1",
                  transform: "translate(-50%, 50%)",
                }}
              >
                {sprite ? (
                  <img src={sprite.src} alt="" draggable={false} className="h-full w-full object-contain" />
                ) : (
                  <span className="block h-full w-full rounded-[50%] bg-[hsl(var(--peach))]" />
                )}
              </div>
            );
          })}

          {/* 통통 튀는 빛 — 다음 돌에 **앉는 순간**이 곧 박이다 */}
          <span
            className="pointer-events-none absolute z-20 rounded-full"
            style={{
              left: `${demoBeatLightAt(act).x}%`,
              bottom: `${demoBeatLightAt(act).y}%`,
              width: "8%",
              aspectRatio: "1",
              transform: "translate(-50%, 50%)",
              background: "radial-gradient(circle, hsl(0 0% 100% / 0.95) 0%, hsl(48 100% 78% / 0.85) 45%, transparent 74%)",
            }}
          />

          {/* 톡 하는 순간 — 빛이 앉는 그 돌에 파문. **1차엔 이게 없어서** 저절로 굴러가 보였다 */}
          {demoBeatLightAt(act).landing > 0 && (
            <span
              data-fx="intro-demo-tap"
              className="pointer-events-none absolute z-[21] rounded-full"
              style={{
                left: `${demoBeatLightAt(act).x}%`,
                bottom: `${DEMO_BEAT.padY}%`,
                width: `${10 + demoBeatLightAt(act).landing * 14}%`,
                aspectRatio: "1",
                transform: "translate(-50%, 50%)",
                border: "3px solid hsl(48 100% 80% / 0.95)",
                opacity: 1 - demoBeatLightAt(act).landing,
              }}
            />
          )}

          {/* 주인공 — 빛보다 **반 박 뒤**를 따라 건넌다(톡이 먼저, 건너감이 나중) */}
          <div
            data-fx="intro-demo-hero"
            className="pointer-events-none absolute z-10"
            style={{
              left: `${demoBeatHeroAt(act).x}%`,
              bottom: `${demoBeatHeroAt(act).y}%`,
              height: `${HERO_H_PCT}%`,
              transform: "translate(-50%, 0)",
              filter: "drop-shadow(0 0 10px hsl(48 100% 72% / 0.95))",
            }}
          >
            {hero ? (
              <img src={hero.src} alt="" draggable={false} className="h-full w-auto" />
            ) : (
              <div className="aspect-[3/4] h-full rounded-2xl bg-[hsl(var(--peach))]" />
            )}
          </div>
        </>
      )}

      {/* ── 한 줄 문구 (편집장 2026-08-13) ──
           ⚠️ 이건 **보조 채널**이다 — 4~8세는 상당수가 못 읽는다. 규칙은 위 장면이 가르치고
              여기는 읽는 아이·옆의 부모에게 얹는 것이다(introDemo.DEMO_COPY 주석). */}
      {act > 0 && DEMO_COPY[gesture] && (
        <div
          data-fx="intro-demo-copy"
          className="pointer-events-none absolute inset-x-0 bottom-[7%] flex justify-center px-6"
          // 장면이 다 뜬 뒤에 따라 들어온다 — 글자가 먼저 뜨면 눈이 그리로 먼저 간다
          style={{ opacity: Math.min(1, act * 4) }}
        >
          <span
            className="rounded-full px-5 py-2 text-lg font-extrabold sm:text-xl"
            style={{
              background: "hsl(var(--paper) / 0.92)",
              color: "hsl(var(--ink))",
              boxShadow: "0 4px 18px hsl(222 40% 6% / 0.35)",
            }}
          >
            {DEMO_COPY[gesture]}
          </span>
        </div>
      )}
    </div>
  );
});

GameIntroDemo.displayName = "GameIntroDemo";
