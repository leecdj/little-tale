/**
 * [게임 진입] 시연 오버레이의 **시간·제스처 계약** — React·DOM 의존 0의 순수 모듈.
 *
 * ## 왜 있는가 (편집장 지시 2026-08-13)
 * "게임에 진입할 때 어떤 식으로 게임을 해야 할지 설명이 없어서 당황스럽다.
 *  게임 세상은 그대로 유지하고 영상 같은 게 overlay 하면서 시연을 보여주면 되는 것 아닌가.
 *  **게임 자체는 AI가 아예 안 하는 거지** — 게임은 아이가 다 하고, 시작 전에 몇 초 보여주고 바로 시작."
 *
 * 이 계약의 핵심이 그 마지막 문장이다. 2026-07-23에 폐기된 것은 **AI가 진짜 판을 플레이해서
 * 진행이 쌓이는 것**이었다("AI가 너무 많이 해내네"). 여기서 AI는 판을 건드리지 않는다 —
 * 게임 세상은 정지한 채 그대로 보이고, 그 **위에** 조작을 나타내는 기호가 얹혔다 사라진다.
 * 아이의 진행은 언제나 0에서 시작한다. 그래서 되감기도 필요 없다.
 *
 * ## 왜 동영상 파일이 아닌가 (실측 2026-08-13)
 * 슬롯 24개가 쓰는 배경이 **21종**이고 슬롯별 아트 오버라이드가 **35건**, 거기에 카드 A/B
 * 변형이 스킨을 또 바꾼다. 엔진당 클립 하나를 찍으면 대부분의 슬롯에서 **다른 세상이 재생된다** —
 * 아이가 보고 있는 화면과 시연 화면이 어긋나면 시연이 아니라 혼란이다.
 * 게다가 콘텐츠 재저작마다 전부 다시 찍어야 한다.
 * 그래서 클립이 아니라 **그 슬롯의 실제 화면 위에 얹는 기호 애니메이션**으로 간다.
 * 스킨이 무엇이든 자동으로 따라간다.
 *
 * ## 왜 제스처가 5종뿐인가
 * 게임은 8종이지만 **손가락이 하는 일**은 5종이다. 시연은 조작을 가르치는 것이므로
 * 게임이 아니라 제스처 단위로 만든다 — 5벌이 24슬롯 전부를 덮는다.
 */
import type { GameId } from "@/lib/gameSlots";

/**
 * 손가락이 실제로 하는 일. **게임 이름이 아니라 이것이 시연의 단위다.**
 * - `tap`      한 점을 톡 (sparkle·echo·catch·lure)
 * - `tapJump`  아무 데나 톡 → 캐릭터가 폴짝 (dodge)
 * - `tapBeat`  박자에 맞춰 톡 (rhythm)
 * - `sweep`    좌우로 쓸기 (leaf — 로스터 유일 비-탭)
 * - `push`     아래로 밀기 (slide)
 */
export type DemoGesture = "tap" | "tapJump" | "tapBeat" | "sweep" | "push";

export const GESTURE_BY_GAME: Record<GameId, DemoGesture> = {
  sparkle: "tap",
  echo: "tap",
  catch: "tap",
  lure: "tap",
  dodge: "tapJump",
  rhythm: "tapBeat",
  leaf: "sweep",
  slide: "push",
};

/**
 * **시범 범위** — 편집장 선택 ④ "1엔진 먼저 만들고 보여줌"(2026-08-13).
 *
 * `dodge`를 골랐다. 빈칸 기본값은 `sparkle`이었지만 증거가 dodge를 가리킨다:
 * - **노출이 가장 크다** — 24슬롯 중 8개(1/3)가 dodge다. 시범의 판정 표본이 가장 넓다.
 * - **조작이 실제로 모호하다** — jumpOnly 슬롯은 "화면 **아무 데나** 톡 = 폴짝"인데
 *   맥동 큐가 히어로 **위에** 떠서 "히어로를 눌러라"로 읽힐 수 있다.
 *   반대로 sparkle은 "떠 있는 방울을 톡"이라 시연이 가장 덜 필요한 쪽이다 — 배워지는 게 적다.
 *
 * 판정이 통과하면 나머지 게임을 이 배열에 더한다. 되돌리기는 배열 한 줄이다.
 */
export const DEMO_ENABLED_GAMES: readonly GameId[] = ["dodge"];

/** 이 게임에 시연을 붙이나 — 안 붙이면 `null`(셸이 곧바로 play로 간다) */
export function introGestureFor(game: GameId): DemoGesture | null {
  return DEMO_ENABLED_GAMES.includes(game) ? GESTURE_BY_GAME[game] : null;
}

/**
 * ## 시간 배분 (총 1800ms — 편집장 선택 "첫 성공 1회, 약 1.8초")
 *
 *   0 ─ 300    스포트라이트가 든다. 세상은 그대로 있고 **주변만 어두워진다**
 *   300 ─ 1500 제스처 1회 (여기서 아이가 만지면 즉시 끝난다 — 가두지 않는다)
 *   1500 ─ 1800 밝기가 돌아오고 오버레이가 사라진다 → 아이 차례
 *
 * ⚠️ 스포트라이트가 필요한 이유는 미감이 아니라 **2D의 구조적 약점**이다.
 *    업계 정리(Game Developer, invisible tutorials)의 시연 기법 실패 조건이
 *    "2D에서는 시선을 시연에 붙들기 어렵다"이다. 주변을 눌러야 시선이 남는다.
 */
export const DEMO_FADE_IN_MS = 300;
export const DEMO_ACT_MS = 1200;
export const DEMO_FADE_OUT_MS = 300;
export const DEMO_MS = DEMO_FADE_IN_MS + DEMO_ACT_MS + DEMO_FADE_OUT_MS;

/** 스포트라이트 밖 어둠의 최대 불투명도 — 세상이 **보이되** 시선은 안 흩어지는 선 */
export const DEMO_DIM = 0.46;

/**
 * 시연을 트나?
 *
 * - `runId > 0`(= "한 번 더"로 다시 시작한 판)에는 **안 튼다.** 방금 해 본 아이다.
 * - `reduced`(모션 최소화)에는 **안 튼다.** 시연은 본질이 움직임이라 정지 시연은 의미가 없다.
 *   대신 이 아이도 온보딩 맥동 큐는 그대로 받는다(첫 성공까지 유지 — `onboardingCue.test.ts`).
 *   즉 시연이 **유일한** 안내 경로가 아니다. 이게 시연을 꺼도 되는 근거다.
 *
 * ⚠️ "무입력 N초 뒤에만 튼다"(조건부 발동)는 **편집장이 '항상 튼다'로 기각**했다(2026-08-13).
 *    되살리려면 여기 조건을 늘리는 게 아니라 그 판정부터 다시 받는다.
 */
export function shouldShowIntroDemo(opts: { runId: number; reduced: boolean }): boolean {
  return opts.runId === 0 && !opts.reduced;
}

/**
 * 시연 진행도 0~1 구간별 세부값.
 * 렌더가 매 프레임 이걸 부르므로 **상태를 안 갖는다**(순수) — 테스트가 시각별로 직접 찍어볼 수 있다.
 *
 * @param elapsedMs 시연 시작 이후 경과
 */
export function demoFrame(elapsedMs: number): {
  /** 주변 어둠 0~DEMO_DIM */
  dim: number;
  /** 제스처 애니메이션 진행도 0~1 (연기 구간 밖에서는 0 또는 1) */
  act: number;
  /** 끝났나 — 셸이 이 시각에 play로 넘긴다 */
  done: boolean;
} {
  const t = Math.max(0, elapsedMs);
  const fadeIn = Math.min(1, t / DEMO_FADE_IN_MS);
  const outStart = DEMO_FADE_IN_MS + DEMO_ACT_MS;
  const fadeOut = t <= outStart ? 0 : Math.min(1, (t - outStart) / DEMO_FADE_OUT_MS);
  const dim = DEMO_DIM * fadeIn * (1 - fadeOut);
  const act = t <= DEMO_FADE_IN_MS ? 0 : Math.min(1, (t - DEMO_FADE_IN_MS) / DEMO_ACT_MS);
  return { dim, act, done: t >= DEMO_MS };
}

/**
 * 연기 구간에서 제스처를 몇 번 반복하나.
 * 탭은 "한 번은 우연, 두 번은 규칙"이라 2회, 박자 탭은 박이 보여야 하므로 3회.
 * 쓸기·밀기는 **한 번의 긴 동작**이라 반복하지 않는다(끊으면 제스처가 토막 난다).
 */
export function pulsesFor(gesture: DemoGesture): number {
  if (gesture === "tapBeat") return 3;
  if (gesture === "tap" || gesture === "tapJump") return 2;
  return 1;
}

/**
 * 한 주기 안의 진행도 0~1. 렌더는 이걸로 파문 반지름·아치 dashoffset·불투명도를 만든다.
 *
 * ## ⚠️ 마지막 주기는 되감지 않는다 (브라우저 실측 2026-08-13)
 * 옛 식은 `(act * pulses) % 1`이었다. `act`가 1에 닿는 순간 `(2) % 1 === 0`으로 떨어져서
 * **시연의 마지막 순간에 아치가 통째로 사라지고** 파문 링이 가장 작고 가장 진한 상태로
 * 되돌아간 채 페이드아웃했다 — 아이가 보는 마지막 그림이 "완성된 동작"이 아니라 "리셋"이었다.
 * 시연은 완성을 보여주려고 있는 것이므로, 연기가 끝나면 주기도 끝난 자리(1)에 머문다:
 * 아치는 다 그려진 채 남고, 링은 최대로 퍼진 채 사라진다.
 */
export function cycleAt(act: number, gesture: DemoGesture): number {
  if (act >= 1) return 1;
  return (act * pulsesFor(gesture)) % 1;
}
