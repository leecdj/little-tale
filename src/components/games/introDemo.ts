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
export const DEMO_ENABLED_GAMES: readonly GameId[] = [
  "dodge",
  // [2차 확대 2026-08-13 · 편집장 "나머지 게임들도 다 시연"] 나머지 7게임.
  // ⚠️ dodge에 대한 **아이 판정이 아직 안 나온 상태**에서 넓힌다 — 편집장 지시다.
  //    한 장면이 안 통하면 그 제스처만 되돌리면 된다(이 배열에서 해당 게임만 빼면 시연이 꺼진다).
  "sparkle",
  "echo",
  "catch",
  "lure",
  "rhythm",
  "leaf",
  // [뺐다 되살림 2026-08-13] "미끄럼틀은 그냥 시연 없애자" → "미끄럼틀도 시연 넣자".
  // 편집장 "미끄럼틀도 시연 넣자". 1차를 뺀 이유가 장면 자체에 있었으므로
  //   (아래 demoPushHeroY 주석) 같은 장면을 되살리지 않고 **다시 저작**해서 넣는다.
  "slide",
];

/**
 * **장면이 저작된 제스처만** 시연을 켤 수 있다.
 *
 * 시연은 기호가 아니라 **그 동작을 실제 스프라이트로 연기하는 장면**이다. 장면 없이 켜면
 * 화면에 아무것도 안 뜨거나(빈 오버레이) 뜻 모를 도형만 뜬다 — 편집장 판정 2026-08-13:
 * "지금처럼 오버레이로 그냥 이건 **이해 불가**야."
 * 그래서 allowlist를 넓히기 전에 **그 제스처의 장면부터 저작**해야 한다. 이 목록이 그 게이트다.
 */
export const AUTHORED_SCENES: readonly DemoGesture[] = ["tapJump", "tap", "tapBeat", "sweep", "push"];

/**
 * 시연이 화면 아래에 한 줄 띄우는 말 (편집장 2026-08-13: "문구도 모든 시연에 깔끔하게").
 *
 * ## ⚠️ 이 문구는 **보조 채널이다**
 * 4~8세는 상당수가 글을 못 읽는다 — `ComboBadge`가 "연속!"을 배지로 바꾼 것과 같은 이유이고,
 * 업계 집계로도 튜토리얼 텍스트는 80~90%가 읽히지 않는다. 그러니 **문구가 시연을 대신하지
 * 않는다.** 규칙은 장면이 가르치고, 문구는 읽는 아이·옆의 부모에게 얹는 것이다.
 * 프리리더까지 덮으려면 낭독이 필요하다(미도입 — 편집장 판단 대기).
 *
 * ## 문법 — **제품에 이미 있는 목소리를 쓴다**
 * 1차 문구("톡 눌러줘! / 빛이 앉을 때 톡!")는 편집장 판정 **"직관적이지 않네"**로 폐기했다.
 * 원인은 취향이 아니라 **결이 달랐던 것**이다. 이 제품의 아이 대상 문장은 챗 카드가 정한다:
 *   "🍂 낙엽을 쓸어 모으자" · "시소를 타고 폴짝 넘자" · "🙌 만세 점프를 하자!"
 * 즉 **의태어 + ~하자** 청유형이다. 그런데 1차는 "~해줘"(부탁조)에 "빛이 앉는다"(시적 은유)를
 * 썼다 — 4~8세가 파싱하는 말이 아니고, 카드에서 게임으로 넘어오며 화자가 바뀐 것처럼 들린다.
 *
 * - **의태어를 앞에 둔다** — 콕·폴짝·쓱쓱은 뜻을 몰라도 몸이 안다(그림책 문법)
 * - **~하자 청유형** — 카드가 놀이를 권하던 그 말투를 이어받는다("~해줘"는 부탁이라 어색)
 * - **짧게** — 12자 상한(테스트로 고정). 화면에 오래 두고 읽힐 길이가 아니다
 * - **은유 금지** — "빛이 앉는다"는 어른의 말이다
 * - **우리 말을 아이에게 들이밀지 않는다** — "빛"·"박자"는 우리가 메커닉을 부르는 이름이다.
 *   카드가 부르는 이름(건너기·내려가기)이 아이의 말이다. 타이밍 규칙은 장면이 가르친다.
 */
/**
 * ## 🔴 문구는 **지시가 아니라 중계다** (편집장 판정 2026-08-14, 발견 2-2 채택)
 *
 * 종전 문구는 전부 청유형 지시였다("콕 눌러 보자!"). 그런데 이 오버레이는
 * `onPointerDown={finish}`라 **그 말을 따른 아이의 첫 탭이 게임에 전달되지 않는다** —
 * 주인공은 안 뛰고 목표물도 안 터지고 시연만 사라진다.
 *
 * 이 모듈 전체가 **인과 순서** 위에 서 있다(파문이 도약보다 먼저 끝난다 · 낙엽은 손끝이
 * 지나간 뒤에만 움직인다). 그런데 아이가 이 화면에서 시도하는 **첫 인과**가 결과 없이
 * 끝나고 있었다. 4~8세에게 그건 "이 화면은 내 말을 안 듣는다"이다.
 *
 * 그래서 연기 구간의 문구에서 **명령을 뺀다.** 지시형 한 줄은 시연이 걷히는 마지막 구간
 * (`DEMO_HANDOFF`)으로 옮겼다 — 명령이 도착하는 순간과 그 명령이 통하는 순간을 붙인다.
 *
 * ## 문법 — `[의태어]! 하면 [결과]!`
 * 종전 계약(의태어 앞 · 12자 상한 · 은유 금지 · 내부 메커닉 이름 금지)은 그대로 살아 있고,
 * 청유형만 **인과 서술**로 바뀐다. 이 형태가 곧 장면이 가르치는 것과 같은 문장이다:
 * 원인(의태어) → 결과. 문구와 장면이 같은 말을 하게 된다.
 */
export const DEMO_COPY: Record<DemoGesture, string> = {
  tap: "콕! 하면 쏙!",
  tapJump: "콕! 하면 폴짝!",
  // ⚠️ "빛이 앉을 때 톡" → "빛이 오면 콕" 둘 다 편집장 반려. 원인은 **빛이 우리 말이라는 것**이다 —
  //    이 게임의 카드는 "푹신 점프로 건너자"·"성큼성큼 크게 뛰어넘자"처럼 **건너기**를 말한다.
  //    내부 메커닉 이름(빛·박자)을 아이에게 그대로 들이밀면 안 된다. 타이밍은 장면이 가르친다.
  tapBeat: "콕! 하면 한 칸!",
  sweep: "쓱! 하면 모여!",
  // 카드가 "씽~ 미끄러져 내려가자"·"손 번쩍 들고 슝 내려가자"라 그 결을 잇되,
  // **밀기**는 가장 안 짚이는 제스처라 동작을 이름으로 부른다.
  push: "쓱! 하면 슝!",
};

/**
 * 연기가 끝나고 시연이 걷히는 동안 뜨는 **단 하나의 지시형**.
 *
 * 여기서만 명령을 쓰는 이유는 위 `DEMO_COPY` 주석 그대로다 — 이 구간의 탭은
 * "curtain을 걷는다"는 결과를 실제로 낳고(오버레이가 사라진다), 곧바로 아이 차례가 된다.
 * 제스처와 무관하게 한 문장인 것도 의도다: 이건 조작 설명이 아니라 **차례를 넘기는 말**이다.
 */
export const DEMO_HANDOFF = "이제 네 차례!";

/** 이 게임에 시연을 붙이나 — 안 붙이면 `null`(셸이 곧바로 play로 간다) */
export function introGestureFor(game: GameId): DemoGesture | null {
  if (!DEMO_ENABLED_GAMES.includes(game)) return null;
  const g = GESTURE_BY_GAME[game];
  // 장면이 없는 제스처를 allowlist에 넣어도 시연은 안 뜬다 — 빈 오버레이보다 없는 게 낫다
  return AUTHORED_SCENES.includes(g) ? g : null;
}

/**
 * ## dodge 장면의 좌표 계약 — `DodgeGame`의 렌더와 **같은 값이어야 한다**
 *
 * 시연은 게임 세상 위에 겹쳐 연기하므로, 지면·주인공 위치가 1%p만 어긋나도 두 주인공이
 * 다른 바닥을 밟는 것처럼 보인다. 값의 원본은 `DodgeGame.tsx`(FLOOR_H)와 `dodgeEngine.ts`다 —
 * 여기 사본이 어긋나지 않는지는 `introDemoSource.test.ts`가 소스로 대조한다.
 */
export const DEMO_FLOOR_H = 20;

/**
 * 장애물이 지나가는 x 궤적과, 그에 맞춘 점프 타이밍.
 * 장애물이 주인공(HERO_X=22)에 닿는 순간 주인공은 이미 공중에 있어야 한다 — 그래야
 * "톡 → 떠오름 → 밑으로 지나감"이라는 인과가 순서대로 보인다.
 */
export const DEMO_OBSTACLE_FROM = 82;
export const DEMO_OBSTACLE_TO = -10;

/**
 * 주기 진행도 c(0~1)에서 장애물의 x(%).
 *
 * ⚠️ **등속(linear)이 맞다.** "UI 전환에 linear를 쓰지 말라"(ui-ux-pro-max · Animation/Easing)는
 * 규칙의 대상이 아니다 — 이건 화면 전환이 아니라 **세계가 흐르는 물리 운동**이고 실제 게임에서도
 * 장애물은 등속으로 다가온다. 시연만 가속하면 아이가 배운 타이밍이 본 게임에서 안 맞는다.
 */
export function demoObstacleX(c: number): number {
  return DEMO_OBSTACLE_FROM + (DEMO_OBSTACLE_TO - DEMO_OBSTACLE_FROM) * c;
}

/**
 * 주기 진행도 c에서 주인공이 떠 있는 높이(%p). 0이면 지면.
 * 창을 장애물 도달 시점 앞뒤로 잡아, **뛰어오른 뒤에 장애물이 도착**하게 한다.
 */
export function demoHopY(c: number, clearY = 18): number {
  if (c <= HOP_START || c >= HOP_END) return 0;
  return clearY * Math.sin((Math.PI * (c - HOP_START)) / (HOP_END - HOP_START));
}

/**
 * ## 움직이는 것은 **한 번에 둘까지** (ui-ux-pro-max · Animation/Excessive Motion, severity High)
 *
 * "한 화면에서 동시에 움직이는 핵심 요소는 1~2개까지. 그 이상은 산만하고 멀미를 부른다."
 * 이 장면에서 움직이는 것은 셋이다 — 장애물 · 주인공 · 손가락 신호(파문).
 * 장애물은 장면 내내 흘러야 하므로(그게 위기다) 나머지 둘이 **겹치면 안 된다.**
 *
 * 그래서 파문은 도약이 시작되기 전에 **끝난다**(TAP_END ≤ HOP_START).
 * 부수 효과가 더 크다: 순서가 분리되면 **인과가 읽힌다** — 톡(원인) → 그다음에 뜬다(결과).
 * 겹쳐 있으면 "빛나면서 뜨는 무언가"가 되어 무엇이 무엇을 일으켰는지 사라진다.
 * 이 불변식은 `introDemo.test.ts`가 지킨다.
 */
const TAP_START = 0.18;
const TAP_END = 0.4;
const HOP_START = 0.42;
const HOP_END = 0.78;

/** 손가락 신호(파문)가 보이는 구간의 진행도 0~1. 도약보다 **먼저 끝난다**(원인이 결과 앞) */
export function demoTapCue(c: number): number {
  if (c < TAP_START || c > TAP_END) return 0;
  return (c - TAP_START) / (TAP_END - TAP_START);
}

/** 테스트가 겹침 없음을 검사할 수 있게 창을 노출한다 */
export const DEMO_WINDOWS = { TAP_START, TAP_END, HOP_START, HOP_END } as const;

/**
 * 정지한 게임 판을 뒤로 물리는 블러(px).
 *
 * ## 왜 어둡게만으로는 안 되나 (실측 + 아동 연구)
 * 아래 정지한 판에도 **같은 자리에 주인공이 서 있다.** 시연 사본이 뛰어오르면 아이 눈에는
 * 주인공이 둘로 갈라진다(브라우저 실측 2026-08-13, 캡처 `.qa/demo-v2-jump.png`).
 *
 * 4~5세 대상 시선추적 연구에서 **저관련(low-relevant) 시각 요소는 아이의 시선을 핵심 요소에서
 * 빼앗아 이해를 떨어뜨린다**고 보고됐다. 정지한 원본 주인공이 정확히 그 저관련 요소다 —
 * 지금 봐야 할 것은 "뛰는 저 아이"인데 눈이 둘 사이를 오간다.
 * 어둡게만 하면 둘 다 어두워질 뿐 **분리가 안 된다.** 블러라야 하나가 배경으로 밀려난다.
 *
 * 세게 걸지 않는다(3px) — 세상이 뭉개지면 "이 세상에서 이걸 한다"는 전제가 깨진다.
 */
export const DEMO_BLUR_PX = 3;

/* ────────────────────────────────────────────────────────────────────────────
 * 나머지 제스처의 장면 기하 (2026-08-13 · 편집장 "나머지 게임들도 다 시연")
 *
 * 원칙은 dodge 장면과 같다:
 * - **게임과 같은 스프라이트로 실제 동작을 연기한다**(기호 금지 — "이해 불가" 판정)
 * - **동시에 움직이는 것은 둘까지**(ui-ux-pro-max Animation/Excessive Motion)
 * - **인과 순서**: 손가락 신호(원인) → 결과. 겹치지 않는다
 * ──────────────────────────────────────────────────────────────────────────── */

/**
 * ## 🔴 tap 목표물은 **셋이다** (편집장 판정 2026-08-14, 발견 2-1 채택)
 *
 * 종전엔 화면 한가운데 목표물 **하나**가 떠 있다 사라졌다. 그런데 `tap`이 덮는 게임은 넷이고
 * (`GESTURE_BY_GAME`: sparkle·echo·catch·lure) **넷 다 판에 여러 개가 있다.** 특히 echo는
 * 발광석 16개를 **순서대로** 잇는 게임이고 둔한 바위 4개를 누르면 진행이 깎인다
 * (`echoEngine.ts`). 브라우저 실측(2026-08-14 · adventure.3): 시연은 가운데 발광석 하나를
 * 가리키는데, 시연이 걷히면 **그 자리는 비어 있다.** 아이가 배운 그림과 할 그림이 달랐다.
 *
 * 이건 이 파일 자신의 선정 기준과도 어긋났다 — dodge를 1번으로 고른 근거가 "조작이 실제로
 * 모호하다"였고 sparkle을 "시연이 가장 덜 필요"로 봤는데, tap 계열에서 모호한 것은 애초에
 * **손가락이 아니라 규칙**이었다.
 *
 * ## 왜 게임별 분기가 아니라 셋인가
 * 순서를 **요구**하는 것은 echo뿐이지만, 넷 다 "여러 개를 차례로 톡"이 참이다(sparkle 방울
 * 여럿 · catch 물건 여럿 · lure 먹이 여럿). 그래서 셸에 `GameId`를 흘리지 않고
 * (`GameStage`는 게임 이름을 모른다 — 그 격리가 이 구조의 값어치다) **제스처 단위 그대로**
 * 목표물만 셋으로 늘린다. 순서는 참이 아닌 게임에서도 거짓이 되지 않는다.
 *
 * 자리는 가로로 벌리되 **높이를 조금씩 달리** 둔다 — 한 줄로 정렬하면 "메뉴"로 읽히고,
 * 흩어져 있어야 판 위의 물건으로 보인다.
 */
export const DEMO_TAP_POS = [
  { x: 30, y: 44 },
  { x: 52, y: 58 },
  { x: 72, y: 40 },
] as const;

/** 몇 개를 톡 하나 = 인과를 몇 번 보여주나. `pulsesFor("tap")`과 같아야 한다 */
export const DEMO_TAP_STEPS = DEMO_TAP_POS.length;

/**
 * 연기 진행도 `act`에서 **지금 톡 하는 목표물의 인덱스**.
 * `act`가 1에 닿아도 마지막 인덱스에 머문다(되감기 금지 — `cycleAt`과 같은 규율).
 */
export function demoTapIndex(act: number): number {
  return Math.min(DEMO_TAP_STEPS - 1, Math.floor(Math.max(0, act) * DEMO_TAP_STEPS));
}

/**
 * `tap` — 톡 하면 목표물이 **반응해서 사라진다**.
 * 반환은 목표물의 배율·불투명도. 파문이 끝난 뒤에만 움직인다(인과 순서).
 * 톡 맞은 것이 "쏙 들어간다"가 보여야 "이걸 만지는 거구나"가 된다.
 */
export function demoTapTarget(c: number): { scale: number; opacity: number } {
  if (c <= DEMO_WINDOWS.TAP_END) return { scale: 1, opacity: 1 };
  const k = Math.min(1, (c - DEMO_WINDOWS.TAP_END) / 0.3);
  // 살짝 부풀었다 사라진다 — 터지는 느낌(스쿼시&스트레치의 축약)
  return { scale: 1 + Math.sin(k * Math.PI) * 0.35, opacity: 1 - k };
}

/**
 * `sweep`(leaf) — 손가락이 좌→우로 지나가고, **지나간 자리의 낙엽이 딸려온다.**
 * 쓸기는 로스터 유일 비-탭이라 "한 점을 톡"으로 오독되면 아이가 아무것도 못 한다.
 * 그래서 손가락 자취가 **화면을 가로지르는 것 자체**가 이 장면의 전부다.
 */
export const DEMO_SWEEP = { fromX: 22, toX: 78, y: 46, pileX: 50, pileY: 30 } as const;

/** 진행도 c에서 쓸기 손끝의 x(%) */
export function demoSweepX(c: number): number {
  return DEMO_SWEEP.fromX + (DEMO_SWEEP.toX - DEMO_SWEEP.fromX) * c;
}

/**
 * 낙엽 i가 더미로 딸려온 정도(0~1). **손끝이 지나간 뒤에만** 움직인다 —
 * 먼저 움직이면 "쓸어서 모인다"가 아니라 "저절로 모인다"가 된다(원인 소실).
 */
export function demoLeafPull(c: number, leafX: number): number {
  const passed = demoSweepX(c) - leafX;
  if (passed <= 0) return 0;
  return Math.min(1, passed / 18);
}

/**
 * `push`(slide) — **밀 때마다 훅 내려간다.**
 *
 * ## 1차 장면을 왜 뺐나 (편집장 "미끄럼틀은 그냥 시연 없애자" → 이번에 재저작해 복귀)
 * 1차는 주인공이 위에서 아래로 **한 번에 주욱 미끄러지기만** 했다. 그런데 이 게임의 규칙은
 * "내려간다"가 아니라 **"밀수록 빨라진다"**(안 밀면 공기저항으로 느려진다 — slideEngine.DRAG).
 * 즉 1차는 **아이의 동작이 무엇을 일으키는지 안 보이는** 장면이었다. 저절로 떨어지는 그림이라
 * 배울 게 없었고, 그래서 "없애자"가 맞는 판정이었다.
 *
 * ## 다시 만든 규칙 — 인과를 2번 반복한다
 * 밀기(원인) → **훅 내려간다**(결과) → 잠깐 멈춤 → 다시. tap 계열이 파문을 2회 반복해
 * "한 번은 우연, 두 번은 규칙"을 만드는 것과 같은 문법이다.
 * 구간 사이에 **멈춤**이 있어야 "내가 밀어서 간 것"이 읽힌다 — 등속으로 흐르면 다시 낙하가 된다.
 */
export const DEMO_PUSH = { x: 50, fromY: 76, toY: 24, strokeLen: 14 } as const;

/** 몇 번 미나 = 인과를 몇 번 보여주나. `pulsesFor("push")`와 같아야 한다 */
export const DEMO_PUSH_STEPS = 2;

/**
 * 연기 진행도 `act`에서 주인공의 y(%)와, 지금이 미는 순간인지.
 * 각 구간은 앞쪽 40%가 **밀기(손끝이 지나간다)**, 뒤쪽 60%가 **훅 내려감**이다.
 * y는 `act` 하나로 계산하므로 **되돌아가는 프레임이 없다**(tapBeat에서 겪은 순간이동 방지).
 */
export function demoPushAt(act: number): { y: number; stroke: number; moving: number } {
  const s = Math.min(DEMO_PUSH_STEPS, Math.max(0, act) * DEMO_PUSH_STEPS);
  const i = Math.min(DEMO_PUSH_STEPS - 1, Math.floor(s));
  const f = Math.min(1, s - i);
  const PUSH_END = 0.4;
  // 밀기 구간에서는 제자리(멈춤), 그 뒤에 가속하며 한 칸 내려간다
  const glide = f <= PUSH_END ? 0 : Math.min(1, (f - PUSH_END) / (1 - PUSH_END));
  const eased = glide * glide; // 가속 — 등속이면 "떠내려간다"로 보인다
  const span = (DEMO_PUSH.toY - DEMO_PUSH.fromY) / DEMO_PUSH_STEPS;
  return {
    y: DEMO_PUSH.fromY + span * (i + eased),
    // 손끝이 지나가는 구간 0~1(그 밖은 0)
    stroke: f <= PUSH_END ? f / PUSH_END : 0,
    moving: eased,
  };
}

/**
 * `tapBeat`(rhythm) — **징검다리를 건넌다.** 빛이 다음 돌에 앉는 순간 톡, 그러면 한 칸 간다.
 *
 * ## 1차 설계가 왜 이상했나 (편집장 2026-08-13 "박자는 이게 시연이 이상해")
 * 발판을 **둘만** 놓고 3회 반복시켰다. 그래서 주기가 돌 때마다 주인공이 **출발 발판으로
 * 순간이동해 되돌아갔다** — 아이 눈에는 앞으로 가는 게 아니라 **뒤로 튕기는** 그림이다.
 * 게다가 **톡 하는 순간이 화면에 없었다** — 빛과 주인공만 움직이고 "네가 누른다"는 신호가
 * 빠져서, 저절로 굴러가는 장면이 됐다.
 *
 * ## 다시 만든 규칙
 * - 발판 **3개**, 주인공은 `act` 전체에 걸쳐 **한 방향으로만** 나아간다(되돌아감 0)
 * - 빛이 다음 돌에 **앉는 순간** 그 돌에 파문이 터진다 = "지금 톡!"
 * - 주인공은 빛보다 **반 박 뒤**를 따라간다 — 톡(원인)이 먼저, 건너감(결과)이 나중
 *
 * 이 게임의 규칙은 "어디를"이 아니라 **"언제"**라, 파문이 도착 시각과 붙어 있어야 한다.
 */
export const DEMO_BEAT_PADS = [26, 50, 74] as const;
export const DEMO_BEAT = { padY: 32, hopH: 15 } as const;

/** 몇 번 건너나 = 발판 사이 구간 수. `pulsesFor("tapBeat")`와 같아야 박이 맞는다 */
export const DEMO_BEAT_STEPS = DEMO_BEAT_PADS.length - 1;

/** 두 발판 사이를 선형 보간 — 구간 인덱스 `i`와 그 안의 진행 `f`로 x(%)를 낸다 */
function padLerp(i: number, f: number): number {
  const a = DEMO_BEAT_PADS[Math.min(i, DEMO_BEAT_STEPS)];
  const b = DEMO_BEAT_PADS[Math.min(i + 1, DEMO_BEAT_STEPS)];
  return a + (b - a) * f;
}

/**
 * 연기 진행도 `act`(0~1)에서 통통 튀는 빛의 자리와, **지금이 톡 하는 순간인지**.
 * 빛은 구간마다 포물선을 그리며 다음 돌에 앉는다 — 앉는 그 프레임이 박이다.
 */
export function demoBeatLightAt(act: number): { x: number; y: number; landing: number } {
  const s = Math.min(DEMO_BEAT_STEPS, act * DEMO_BEAT_STEPS);
  const i = Math.min(DEMO_BEAT_STEPS - 1, Math.floor(s));
  const f = Math.min(1, s - i);
  return {
    x: padLerp(i, f),
    y: DEMO_BEAT.padY + Math.sin(f * Math.PI) * DEMO_BEAT.hopH,
    // 도착 직전·직후에만 1에 가까워진다 = 파문이 터지는 창
    landing: Math.max(0, (f - 0.78) / 0.22),
  };
}

/**
 * 주인공의 자리. **빛보다 반 박 뒤**를 따라간다 — 톡이 먼저고 건너감이 나중이다.
 * `act` 하나로 계산하므로 **되돌아가는 프레임이 없다**(1차 설계의 순간이동 사고 방지).
 */
export function demoBeatHeroAt(act: number): { x: number; y: number } {
  /**
   * ⚠️ 지연을 **끝에서 회수한다.** 단순히 `act*STEPS - 0.5`로 늦추면 시연이 끝나는 순간
   * 주인공이 마지막 발판에 **도착하지 못한 채** 공중에서 멈춘다 — "건넜다"가 미완이고,
   * 아이가 보는 마지막 그림이 완성이 아니게 된다(테스트가 이 결함을 잡았다).
   * 그래서 출발만 반 박 늦추고 도착은 act=1에 맞춘다.
   */
  const LAG = 0.5 / DEMO_BEAT_STEPS;
  const heroAct = Math.max(0, Math.min(1, (act - LAG) / (1 - LAG)));
  const s = Math.min(DEMO_BEAT_STEPS, heroAct * DEMO_BEAT_STEPS);
  const i = Math.min(DEMO_BEAT_STEPS - 1, Math.floor(s));
  const f = Math.min(1, s - i);
  return { x: padLerp(i, f), y: DEMO_BEAT.padY + Math.sin(f * Math.PI) * (DEMO_BEAT.hopH * 0.7) };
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
/**
 * ## 🔴 어둠은 이제 **연기와 함께** 든다 — 예산이 아니라 램프다 (편집장 판정 2026-08-14, 발견 1-2 채택)
 *
 * 종전엔 이 300ms가 **연기 앞에 붙는 별도 구간**이었다(`act`는 이 시간이 지나야 0을 벗어났다).
 * 브라우저 실측(2026-08-14): 시연 오버레이 4,142ms 등장 → 첫 장면 4,441ms. 그 299ms 동안
 * 화면에는 아무 일도 없고 방금 열린 세상이 **다시 어두워지기만** 했다 — 그런데 그 "주변을
 * 눌러 시선을 남긴다"는 일은 **직전까지 포털 덮개가 이미 하고 있었다.** 같은 일을 두 번 하며
 * 아이를 0.3초 세워 둔 셈이다.
 *
 * 이제 이 값은 총 길이에 더해지지 않는다. 연기는 t=0에 시작하고, 어둠은 그 위로 짧게
 * 겹쳐 든다. 죽은 박이 사라지고 총 진입이 그만큼 짧아진다.
 * ⚠️ 0으로 두지 않는 이유: 스크림이 한 프레임에 튀면 세상이 열리는 순간에 하드컷이 생긴다.
 */
export const DEMO_FADE_IN_MS = 160;
/**
 * ## 왜 1200 → 2200 → 3400인가 (편집장 판정 2회)
 * 연기는 2회 반복하므로 **1회 길이 = 이 값 ÷ 2**다. 아이가 좇아야 하는 사건은 넷이다:
 * `장애물이 온다 → 톡 → 뛴다 → 밑으로 지나간다`.
 *
 * | 값 | 1회 | 사건당 | 판정 |
 * |---|---|---|---|
 * | 1200 | 600ms | 150ms | "너무 빨라"(2026-08-13) |
 * | 2200 | 1100ms | 275ms | "좀 더 느리게, 4초로"(2026-08-13) |
 * | **3400** | 1700ms | **425ms** | 아동 반응 창(400ms 내외)을 사건마다 온전히 준다 |
 *
 * 어른에게 적당한 속도가 아이에겐 빠르다 — 두 번 다 그 방향으로 틀렸다.
 *
 * ⚠️ 총 진입 시간이 늘어난다(포털 4.0s + 시연 4.0s = 8초). 반복을 1회로 줄이면 절반이 되지만
 *    **반복은 유아 학습의 핵심**이라 회수를 줄이는 대신 속도를 늦췄다.
 *    더 늘려야 하면 회수(pulsesFor)부터 재검토한다 — 길이만 늘리면 8초가 12초가 된다.
 */
export const DEMO_ACT_MS = 3400;
/**
 * 연기가 끝나고 걷히는 구간 = **차례를 넘기는 구간**(`DEMO_HANDOFF`가 여기 뜬다).
 *
 * 300 → 500으로 늘렸다. 종전엔 순수한 페이드였지만 이제 이 창이 "이제 네 차례!"를 띄우는
 * 자리라, 300ms로는 어른도 못 읽고 마커로도 짧다. 늘어난 200ms는 위 `DEMO_FADE_IN_MS`가
 * 예산에서 빠지며 회수한 300ms 안에서 낸다 — **총 길이는 여전히 줄어든다**(4,000 → 3,900).
 */
export const DEMO_FADE_OUT_MS = 500;
/**
 * ⚠️ `DEMO_FADE_IN_MS`는 더 이상 더하지 않는다 — 연기 위로 겹쳐 드는 램프이기 때문이다.
 *    (그 근거는 `DEMO_FADE_IN_MS` 주석. 값을 만질 땐 `introDemo.test.ts`의 합 검사도 같이 본다.)
 */
export const DEMO_MS = DEMO_ACT_MS + DEMO_FADE_OUT_MS;

/** 스포트라이트 밖 어둠의 최대 불투명도 — 세상이 **보이되** 시선은 안 흩어지는 선 */
export const DEMO_DIM = 0.46;

/**
 * 자막 아래에 까는 **어둠 띠**의 세기 — `DEMO_DIM`에 대한 배수다(따로 굳히지 않는다).
 *
 * ## 왜 필요한가 (편집장 "더 잘 보이게" 2026-08-14 · 브라우저 실측)
 * 문구에서 알약을 걷고 자막으로 바꾸자 어두운 세상(동굴)에서는 또렷해졌지만 **밝은 세상**
 * (소풍 언덕·가을 숲)에서는 흰 글자가 연한 흙길 위에 얹혀 약했다 — `DEMO_DIM` 하나로는
 * 밝은 바닥이 충분히 안 내려온다. 자막 영화가 쓰는 그 방법으로 바닥만 조금 더 누른다.
 *
 * ⚠️ 이건 **상자가 아니다.** 화면 폭 전체에 걸친 그라디언트라 테두리·모서리·끝이 없다 —
 *    알약을 걷어낸 이유(「건너뛰기」와 같은 버튼 언어)를 되살리지 않는 것이 이 값의 조건이다.
 *    되돌리려면 이 상수를 `[0, 0]`으로 두면 띠가 사라지고 자막만 남는다(A안).
 */
export const DEMO_CAPTION_SCRIM = {
  /** 화면 맨 아래에서의 추가 어둠 = DEMO_DIM × 이 값 */
  bottom: 1.35,
  /** 자막 윗선쯤(화면 높이 13%)에서의 추가 어둠 */
  mid: 0.74,
  /** 여기부터 위로는 띠가 없다(%) — 장면 대역(20~76%)을 건드리지 않는다 */
  topPct: 30,
} as const;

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
/**
 * 시연 시계 — **마운트가 아니라 뜸이 끝난 시각부터** 흐른다(편집장 판정 2026-08-28).
 *
 * 시연은 화면이 다 열린 뒤에 시작해야 한다. 그 전에는 0에 머물러 `demoFrame(0)`이 되므로
 * 어둠도 연기도 없다 — 오버레이는 떠 있되 **아무 일도 일어나지 않는다**(스프라이트만 미리 굽는다).
 * 뜸 값은 셸이 정한다(`gameStageTiming.DEMO_START_DELAY_MS`) — 여기는 산술만 소유한다.
 *
 * ⚠️ 순수 함수로 뽑은 이유: "언제부터 흐르나"가 이 변경의 전부이고, rAF·타이머 없이
 *    테스트로 잠글 수 있어야 회귀(마운트 즉시 시작)를 잡는다.
 */
export function demoElapsedMs(sinceMountMs: number, startDelayMs: number): number {
  return Math.max(0, sinceMountMs - Math.max(0, startDelayMs));
}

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
  /** 제스처 애니메이션 진행도 0~1 (연기가 끝난 뒤에는 1로 머문다 — 되감기지 않는다) */
  act: number;
  /**
   * 연기가 끝나고 **차례를 넘기는 구간**인가 — 여기서만 지시형(`DEMO_HANDOFF`)이 뜬다.
   * 연기 구간의 문구는 중계다(`DEMO_COPY` 주석 — 명령이 통하지 않는 창에서 명령하지 않는다).
   */
  handoff: boolean;
  /** 끝났나 — 셸이 이 시각에 play로 넘긴다 */
  done: boolean;
} {
  const t = Math.max(0, elapsedMs);
  // 어둠은 연기 **위로 겹쳐** 든다(발견 1-2) — 연기를 기다리게 하지 않는다
  const fadeIn = Math.min(1, t / DEMO_FADE_IN_MS);
  const outStart = DEMO_ACT_MS;
  const fadeOut = t <= outStart ? 0 : Math.min(1, (t - outStart) / DEMO_FADE_OUT_MS);
  const dim = DEMO_DIM * fadeIn * (1 - fadeOut);
  const act = Math.min(1, t / DEMO_ACT_MS);
  return { dim, act, handoff: t > outStart, done: t >= DEMO_MS };
}

/**
 * 연기 구간에서 제스처를 몇 번 반복하나.
 * 탭은 "한 번은 우연, 두 번은 규칙"이라 2회, 박자 탭은 박이 보여야 하므로 3회.
 * 쓸기·밀기는 **한 번의 긴 동작**이라 반복하지 않는다(끊으면 제스처가 토막 난다).
 */
export function pulsesFor(gesture: DemoGesture): number {
  if (gesture === "tapBeat") return 3;
  // tap은 목표물 수와 같아야 한다 — 주기 하나가 목표물 하나를 톡 한다(`DEMO_TAP_POS` 주석)
  if (gesture === "tap") return DEMO_TAP_STEPS;
  if (gesture === "tapJump") return 2;
  // push는 "밀 때마다 간다"는 인과를 2회 보여준다(demoPushAt 주석) — 회수가 어긋나면 박이 깨진다
  if (gesture === "push") return DEMO_PUSH_STEPS;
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
