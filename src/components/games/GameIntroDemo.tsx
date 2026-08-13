/**
 * [게임 진입] 시연 오버레이 — 게임 세상 위에 조작을 한 번 보여주고 사라진다.
 *
 * ## 계약 (시간·제스처는 `introDemo.ts`가 진실)
 * - **게임 판을 건드리지 않는다.** 아래 게임은 `active={false}`로 정지해 있고 여기는 순수 렌더다.
 *   AI가 대신 플레이하지 않으므로 아이의 진행은 언제나 0에서 시작한다(2026-07-23 폐기 판정 준수).
 * - **아이가 만지면 즉시 끝난다.** 시연은 문이 아니라 안내다 — 가두면 Auto-Pilot이 된다.
 * - **글자가 0개다.** 4~8세는 상당수가 프리리더고, 업계 집계로도 튜토리얼 텍스트는 80~90%가
 *   읽히지 않는다. 기호와 움직임만 쓴다.
 * - **검지 손을 그리지 않는다.** 2026-07-23 폐기 대상이다. 대신 손가락이 *한 일*의 자취
 *   (파문·궤적·화살)를 그린다 — 누가 했는지가 아니라 무엇이 일어나는지를 보여준다.
 *
 * ## 왜 스포트라이트인가
 * 미감이 아니라 2D의 구조적 약점 때문이다 — 시연 기법의 알려진 실패 조건이
 * "2D에서는 시선을 시연에 붙들기 어렵다"이다. 주변을 눌러야 시선이 한 점에 남는다.
 * 어둠은 `DEMO_DIM`(0.46)까지만 — **세상이 계속 보여야** "이 세상에서 이걸 하는구나"가 된다.
 */
import { memo, useEffect, useRef, useState } from "react";
import { DEMO_MS, cycleAt, demoFrame, pulsesFor, type DemoGesture } from "./introDemo";
import { sfxJump, sfxStar } from "./gameAudio";

type Props = {
  gesture: DemoGesture;
  /** 시연이 끝났거나 아이가 끼어들었을 때 — 셸이 play로 넘긴다 */
  onDone: () => void;
};

/**
 * 스포트라이트 중심(%). 제스처마다 "손가락이 갈 곳"이 다르다.
 *
 * ⚠️ **주인공이 있는 게임은 주인공 위여야 한다** (브라우저 실측 2026-08-13).
 *    tapJump를 화면 중앙(50)에 두고 찍어 보니, 히어로는 왼쪽(dodgeEngine.HERO_X=22)에 서 있는데
 *    폴짝 아치가 놀이기구 위에 떠서 **"놀이기구 너머로 뭔가 날아간다"**로 읽혔다.
 *    시연의 문장이 "톡 = 쟤가 폴짝"인데 주어가 화면 밖에 있었던 셈이다.
 */
const FOCUS: Record<DemoGesture, { x: number; y: number }> = {
  tap: { x: 50, y: 46 },
  // dodgeEngine.HERO_X(22)에 맞춘다 — 조금 오른쪽으로 밀어 파문 링이 왼쪽 화면 밖으로 안 잘리게
  tapJump: { x: 25, y: 68 },
  tapBeat: { x: 50, y: 50 },
  sweep: { x: 50, y: 52 },
  push: { x: 50, y: 44 },
};

export const GameIntroDemo = memo(({ gesture, onDone }: Props) => {
  const [t, setT] = useState(0);
  const doneRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  // 효과음은 "연기가 시작되는 순간"에 한 번만 — 매 프레임 울리면 소음이다
  const beatsFiredRef = useRef(0);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone();
  };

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

  // ── 효과음(편집장 선택 ③ "효과음만" — 낭독 없음) ────────────────────────────
  // 제스처가 실제로 "일어나는" 순간에 맞춘다. 탭 계열은 파문이 터질 때, 밀기·쓸기는 흐름 시작에.
  useEffect(() => {
    if (act <= 0) return;
    const pulses = pulsesFor(gesture);
    const want = Math.min(pulses, Math.floor(act * pulses) + 1);
    if (want > beatsFiredRef.current) {
      beatsFiredRef.current = want;
      if (gesture === "tapJump") sfxJump();
      else sfxStar(1 + (want - 1) * 0.12, false);
    }
  }, [act, gesture]);

  const focus = FOCUS[gesture];
  const cycle = cycleAt(act, gesture);

  return (
    <div
      // 아이가 만지면 그 순간이 아이 차례다. `onPointerDown`을 여기서 받아 즉시 걷는다 —
      // ⚠️ 이 탭은 게임에 전달되지 않는다(오버레이가 먹는다). 의도적이다: 시연을 지우는 탭과
      //    게임 조작이 같은 탭이면 아이가 "뭘 눌렀는지" 모른 채 진행이 생긴다.
      onPointerDown={finish}
      // 계측 프로브 — 하네스·브라우저 검증이 "시연이 실제로 떴나/언제 걷혔나"를 읽는 유일한 통로
      // (BurstFx·DodgeGame과 같은 data-fx 관행). 지우면 시연이 소리 없이 사라져도 아무도 모른다.
      data-fx="intro-demo"
      data-gesture={gesture}
      className="absolute inset-0 z-[30]"
      // 시연은 화면을 설명할 뿐 조작하지 않는다 — 스크린리더에는 아래 게임의 aria-label이 진실이다
      aria-hidden
      style={{
        // 스포트라이트 — 초점만 남기고 주변을 누른다(세상은 계속 보인다)
        background: `radial-gradient(circle at ${focus.x}% ${focus.y}%, transparent 0%, transparent 16%, hsl(222 40% 6% / ${dim}) 46%)`,
      }}
    >
      {/* ── 탭 계열: 초점에서 파문이 퍼진다 ("여길 톡") ── */}
      {(gesture === "tap" || gesture === "tapBeat" || gesture === "tapJump") && act > 0 && (
        <span
          className="pointer-events-none absolute rounded-full"
          style={{
            left: `${focus.x}%`,
            top: `${focus.y}%`,
            // 실측 축소(2026-08-13): 18→52%는 화면 절반을 덮어 "여기를 톡"이 아니라 화면 전체 연출로 읽혔다
            width: `${12 + cycle * 22}%`,
            aspectRatio: "1",
            transform: "translate(-50%, -50%)",
            border: "2px solid hsl(48 100% 78% / 0.9)",
            opacity: 1 - cycle,
          }}
        />
      )}

      {/* ── tapJump: 파문에서 위로 솟는 빛 아치 ("톡 = 폴짝") ── */}
      {gesture === "tapJump" && act > 0 && (
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          {/* 아치는 **주인공 머리 위**에서 솟았다 내려앉는다. 중심 x(25)는 FOCUS.tapJump와 같다.
              ⚠️ 처음엔 발치(y 76)에서 그렸는데 브라우저 실측에서 **아치가 주인공 몸을 관통했고**
                 금색 궤적이 노란 우비와 겹쳐 둘이 한 덩어리로 뭉갰다(2026-08-13). 다리 끝을
                 머리 높이(58)로 올려 몸을 비껴간다 — 궤적이 주인공을 가리면 주어가 사라진다.
              ⚠️ preserveAspectRatio="none"이라 x는 화면 폭의 %다(원형 왜곡은 의도 — 화면 덮는 궤적). */}
          <path
            d="M 15 58 Q 25 28 35 58"
            fill="none"
            stroke="hsl(48 100% 78% / 0.95)"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeDasharray="60"
            strokeDashoffset={60 - cycle * 60}
          />
        </svg>
      )}

      {/* ── sweep: 좌→우로 흐르는 빛 꼬리 ("쓸어 모아") ── */}
      {gesture === "sweep" && act > 0 && (
        <span
          className="pointer-events-none absolute rounded-full"
          style={{
            left: `${24 + act * 52}%`,
            top: `${focus.y}%`,
            width: "16%",
            aspectRatio: "1",
            transform: "translate(-50%, -50%)",
            background: "radial-gradient(circle, hsl(48 100% 80% / 0.85) 0%, hsl(48 100% 72% / 0.2) 46%, transparent 72%)",
          }}
        />
      )}

      {/* ── push: 아래로 미는 흐름 ("밀어") ── */}
      {gesture === "push" && act > 0 && (
        <span
          className="pointer-events-none absolute rounded-full"
          style={{
            left: `${focus.x}%`,
            top: `${focus.y + act * 22}%`,
            width: "15%",
            aspectRatio: "1",
            transform: "translate(-50%, -50%)",
            background: "radial-gradient(circle, hsl(48 100% 80% / 0.85) 0%, hsl(48 100% 72% / 0.2) 46%, transparent 72%)",
          }}
        />
      )}
    </div>
  );
});

GameIntroDemo.displayName = "GameIntroDemo";
