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
  DEMO_BLUR_PX,
  DEMO_DIM,
  DEMO_FLOOR_H,
  DEMO_MS,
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
  /** 시연이 끝났거나 아이가 끼어들었을 때 — 셸이 play로 넘긴다 */
  onDone: () => void;
};

export const GameIntroDemo = memo(({ gesture, characterSrc, obstacleArt, onDone }: Props) => {
  const [t, setT] = useState(0);
  const [hero, setHero] = useState<{ src: string; aspect: number } | null>(null);
  const doneRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const beatsFiredRef = useRef(0);

  // ⚠️ useGameSprites의 keys는 참조 안정적이어야 한다(인라인 배열이면 매 렌더 컷아웃 반복)
  const lowKey: GameSpriteKey = obstacleArt?.low ?? "rock";
  const spriteKeys = useMemo<GameSpriteKey[]>(() => [lowKey], [lowKey]);
  const art = useGameSprites(spriteKeys);
  const obstacle = art[lowKey];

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
    </div>
  );
});

GameIntroDemo.displayName = "GameIntroDemo";
