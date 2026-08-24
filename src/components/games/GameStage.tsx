/**
 * [게임 여정] 무대 전환 셸 — 포털 → 플레이 → 피날레 → 자동 복귀 (ADR-0016)
 *
 * ## 왜 intro/outro 화면이 없는가 (2026-07-23 구조 개편)
 * 초기 셸은 데모 시절 "챗 연결을 정적으로 모사"하려고 intro/outro 말풍선 화면을 가졌다.
 * 실제 챗(companion)이 배선된 지금, 그 대역이 남아 **같은 사건을 두 화자가 두 번** 말했다:
 * 위기는 챗 위기 버블이 이미 말했고(음성 포함), 해결은 복귀 직후 챗 result가 말한다.
 * 그래서 셸은 서사를 말하지 않는다 — **말은 챗이, 행동은 게임이** (ADR-0016).
 * 카드 문구가 "~하자!" 청유형이라 카드 탭 = 놀이 승낙이며, 별도 시작 버튼도 없다.
 *
 * ## 문턱 의식 (portal) — 매번 같은 문법
 * 카드 탭 → 빛이 차오르며 포털 전주(sfxPortalOpen) → 빛이 걷히면 게임 세계.
 * 게임은 포털 **아래에 먼저 마운트**된다 — 파문이 걷히는 순간 이미 돌아가는 세계가
 * 드러나야 "교체"가 아니라 "변신"으로 들리기 때문이다(음악은 화면보다 먼저 오지 않는다 —
 * 전주와 게임 BGM 다운비트가 **같이** 도착하도록 맞춰져 있다). lazy 청크 로드도 이 2초가 흡수한다.
 * 복귀는 역방향 소리(sfxPortalClose)가 닫는 괄호를 친다. 연출은 게임/테마와 무관하게
 * 항상 동일하다 — 반복이 "이 소리 나오면 놀이다"라는 기대를 만든다.
 *
 * ## 빛의 파문 — 카드에서 세계가 피어난다 (2026-07-25 재설계, 마스크 구멍으로 정정)
 * 아이가 탭한 카드 자리를 원점으로 **덮개에 마스크로 구멍이 뚫리며** 게임이 드러나고,
 * 그 구멍 가장자리를 밝은 빛 띠가 타고 퍼진다. 화면이 하얘지는 순간이 한 번도 없다 —
 * 두 화풍(카드=플랫 스티커 / 게임 배경=페인팅)이 맞닿는 경계는 언제나 띠 아래에 있고,
 * 띠가 그 자리를 태우며 지나간다.
 * ⚠️ 최초 구현은 `clip-path circle()` 3층(세계<빛띠<번짐)이었다 — 그러나 clip-path는
 * 요소를 원 **안에만** 보이게 할 뿐 구멍을 뚫지 않는다. 그 구성은 반투명 덮개가 화면
 * 전체를 처음부터 덮은 채 원이 커지며 게임을 **하얗게 덮어가는** 정반대 그림이었다
 * (2026-07-25 브라우저 스크린샷으로 확증). 지금은 덮개에 `mask-image` 구멍을 내고
 * (`ripple-cover`), 그 구멍 가장자리 오프셋만큼 띠 그라디언트(`ripple-ring`)를 얹는
 * 2층 구성이다 — 반지름(구멍 크기) 하나가 마스크와 띠를 함께 몬다.
 * 카드는 **확대하지 않는다**(현행 다이브는 768px 카드를 데스크탑에서 2227px로 늘려
 * 2.9배 업스케일이었다). 뜸(1박) 동안 카드 자리에서 빛을 머금고 숨을 들이켠 뒤 파문이 나간다.
 * 드러나는 것은 정지 이미지가 아니라 **이미 마운트되어 돌아가는 게임 캔버스**라
 * 풀배경이 없는 게임(dodge의 패럴랙스 밴드)에도 그대로 적용된다.
 * 로딩을 가릴 커튼이 없으므로 프리페치는 StoryStudio가 탭 전에 끝낸다.
 *
 * ## 피날레는 가리지 않는다
 * 보상의 본체는 "해냈다!" 문구가 아니라 **아이가 바꾼 세상**(밝아진 아침, 완성된 길)이다.
 * 클리어 스크림은 옅게 유지하고, 클리어 차임은 게임 내부가 이미 울리므로 셸은 울리지
 * 않는다(중복 차임 제거). 홀드 뒤 자동 복귀 — "계속" 버튼을 읽고 눌러야 하는 건
 * 프리리더에게 문턱이고, 갇힘(D7) 자체가 구조적으로 사라진다.
 *
 * ## "한 번 더" (검수 2026-07-25 · A3)
 * game-design 스킬 출고 게이트의 마지막 줄은 **"한 번 더!"가 나오나**인데, 정작 아이가
 * 그걸 말할 방법이 없었다 — 클리어하면 홀드 뒤 무조건 이야기로 돌아갔다.
 *
 * 그래서 피날레에 **다시 하기**를 하나 얹는다. 규칙 셋:
 * 1. **기본은 여전히 자동 복귀** — 안 누르면 예전과 똑같다(갇힘 D7 재발 없음).
 *    반복은 매번 아이의 **능동적 탭**을 요구하므로 스스로 멈춘다.
 * 2. **글자 없음** — 프리리더에게 읽히는 버튼은 문턱이다(위 문단과 같은 이유).
 *    lucide 회전 화살표만(DESIGN.md §9 — 시스템 아이콘은 lucide 단일 세트).
 * 3. **출구와 반대로 칠한다** — 건너뛰기는 옅게 물리고(`SkipButton`), 한 번 더는
 *    브랜드 코랄로 밝게. 화면에서 제일 밝은 것이 **나가는 문이 아니라 다시 노는 문**이 되게.
 *
 * 다시 시작은 게임을 **새 key로 remount**한다 — 각 게임이 자기 상태·음악을 처음부터 다시
 * 만든다(엔진에 reset API를 새로 뚫지 않는다). 포털 의식은 재생하지 않는다: 이미 그
 * 세계 안이라 문턱을 또 넘을 이유가 없다.
 */
import { GameGlyph } from "@/components/GameGlyph";
import { trackFunnel } from "@/lib/funnelClient";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { m, useReducedMotion, useMotionValue, useMotionTemplate, useTransform, animate } from "motion/react";
import { RotateCcw } from "lucide-react";
import confetti from "canvas-confetti";
import { sfxPortalPool, sfxPortalPaper, sfxPortalRise, sfxPortalClose, unlockGameAudio } from "./gameAudio";
import { confettiColors } from "@/lib/confettiColors";
import { glyphConfettiShapes } from "@/lib/confettiShapes";
import type { ObstacleArt, LureArt, SparkleArt, RhythmArt, EchoArt, CatchArt, LeafArt, SlideArt, GameVariantParams, GameSpriteKey } from "./gameAssets";
import { PORTAL_MS, PORTAL_REDUCED_MS, PORTAL_POOL_MS, PORTAL_SNAP_MS, PORTAL_CLOSE_MS, CARD_BREATH_MS, snapSpreadStart, RIPPLE, CARD_EXIT } from "./portalTiming";
import { motePositions } from "./portalMotes";
import { PortalVariantFx } from "./PortalVariantFx";
import { DEFAULT_PORTAL_VARIANT, type PortalVariant } from "./portalVariants";
import { GameIntroDemo } from "./GameIntroDemo";
import { shouldShowIntroDemo, type DemoGesture } from "./introDemo";


/**
 * `demo` — 포털이 걷힌 뒤, 아이 차례 직전에 조작을 한 번 보여주는 구간(1.8초).
 *   게임 세상은 이미 보이지만 **아직 돌지 않는다**(`active=false` 유지) — AI가 판을 대신
 *   플레이하지 않으므로 아이의 진행은 언제나 0에서 시작한다(2026-07-23 폐기 판정 준수).
 *   `introGesture`가 없으면 이 단계는 통째로 건너뛴다. 계약은 `introDemo.ts`.
 */
export type GameStagePhase = "portal" | "demo" | "play" | "clear";

/**
 * 게임 컴포넌트가 지켜야 할 계약. 어떤 게임이든 이것만 지키면 무대에 올라간다.
 * ⚠️ 최소로 유지한다 — 2종째를 만들 때 실제로 필요한 것만 넓힌다(프레임 감사 권고).
 */
export type GameComponentProps = {
  onClear: () => void;
  onSkip: () => void;
  characterSrc?: string;
  /**
   * **아이의 화면이 되었는가.** false면 게임은 그려지되 시뮬레이션을 진행하지 않는다.
   * 기본 true — 이 값을 안 읽는 게임·데모·테스트는 옛 동작 그대로다.
   *
   * ## 왜 필요했나 (실측 2026-07-26)
   * 게임은 포털 아래에 **먼저 마운트**되는데(위 §문턱 의식), 마운트되는 순간부터
   * rAF 루프가 돌기 시작했다. 그래서 아이가 화면을 갖기 전에 세계가 2초를 소모했다:
   *
   * | | |
   * |---|---|
   * | 게임 마운트 | 116ms |
   * | 첫 장애물 등장 | 244ms ← 포털 연출 중 |
   * | 포털 걷힘(화면이 아이 것) | 2117ms |
   * | 첫 장애물이 주인공에 닿음 | 2524ms |
   * | **아이 몫** | **407ms** |
   *
   * 4~8세 단순 반응시간이 0.5~0.9초다 — **구조적으로 무조건 첫 장애물을 놓쳤다**
   * (사용자 폰 실검수: "첫 번째 방해물은 벌써 지나가는데 점프 클릭되는 속도는 그것보다 느려서
   * 무조건 첫 번째 장애물은 놓치던데"). dodge만의 문제가 아니었다 — catch도 포털이 걷힐 때
   * 엔진 시계가 이미 1884ms였다. 8게임 전부 2초씩 잃고 있었다.
   *
   * "첫 장애물만 늦추자"는 dodge만 고치고 나머지 7게임을 그대로 둔다. 그래서 셸에서 막는다:
   * **세계는 아이가 도착할 때 시작한다.** 앞으로 만들 게임에도 자동 적용된다.
   */
  active?: boolean;
  /** 조합별 장애물 아트 오버라이드(선택). dodge만 소비 — 없으면 게임 기본 스프라이트 */
  obstacleArt?: ObstacleArt;
  /** 유인 게임의 대상·먹이 아트(선택). lure만 소비 */
  lureArt?: LureArt;
  /** 반짝이 팡의 스킨(선택, ST-B). sparkle만 소비 */
  sparkleArt?: SparkleArt;
  /** 리듬/스텝의 발판·배경 스킨(선택, ST-C). rhythm만 소비 */
  rhythmArt?: RhythmArt;
  /** 메아리 길찾기의 배경·발광석·바위 스킨(선택, ST-D). echo만 소비 */
  echoArt?: EchoArt;
  /** 소풍 잡기의 배경·물건 스킨(선택, ST-D). catch만 소비 */
  catchArt?: CatchArt;
  /** 낙엽 모으기의 배경·낙엽 스킨(선택, ST-E). leaf만 소비 */
  leafArt?: LeafArt;
  /** 미끄럼길 밝히기의 배경 스킨(선택, ST-F). slide만 소비 */
  slideArt?: SlideArt;
  /** 카드 변형의 연출 파라미터(§11.2, 선택). 렌더 층 전용 — 소비하는 게임만 읽는다 */
  variantParams?: GameVariantParams;
};

type GameStageProps = {
  /** 아이 캐릭터 스티커(선택지 카드 아트) — 주인공 스프라이트 */
  characterSrc?: string;
  /** 올릴 게임 — registry가 슬롯의 GameId로 고른다 */
  game: React.ComponentType<GameComponentProps>;
  /**
   * 진입 시연에서 보여줄 제스처(선택). **없으면 시연 단계 자체가 없다** — 포털이 걷히면 곧바로 플레이.
   * 값은 `introDemo.ts`의 `introGestureFor(gameId)`가 정한다(시범 범위 allowlist 포함).
   * ⚠️ 여기 프롭으로 받는 이유: 셸은 `GameId`가 아니라 이미 고른 **컴포넌트**를 받으므로
   *    게임 종류를 스스로 알 수 없다. `clearTone`과 같은 패턴이다.
   */
  introGesture?: DemoGesture | null;
  /** 조합별 장애물 아트 오버라이드(선택) — 게임 컴포넌트로 전달된다 */
  obstacleArt?: ObstacleArt;
  /** 유인 게임의 대상·먹이 아트(선택) — 게임 컴포넌트로 전달된다 */
  lureArt?: LureArt;
  /** 반짝이 팡의 스킨(선택, ST-B) — 게임 컴포넌트로 전달된다 */
  sparkleArt?: SparkleArt;
  /** 리듬/스텝의 발판·배경 스킨(선택, ST-C) — 게임 컴포넌트로 전달된다 */
  rhythmArt?: RhythmArt;
  /** 메아리 길찾기의 스킨(선택, ST-D) — 게임 컴포넌트로 전달된다 */
  echoArt?: EchoArt;
  /** 소풍 잡기의 스킨(선택, ST-D) — 게임 컴포넌트로 전달된다 */
  catchArt?: CatchArt;
  /** 낙엽 모으기의 스킨(선택, ST-E) — 게임 컴포넌트로 전달된다 */
  leafArt?: LeafArt;
  /** 미끄럼길 밝히기의 스킨(선택, ST-F) — 게임 컴포넌트로 전달된다 */
  slideArt?: SlideArt;
  /** 카드 변형의 연출 파라미터(§11.2, 선택) — 게임 컴포넌트로 전달된다 */
  variantParams?: GameVariantParams;
  /**
   * 클리어 톤(로스터 §9.6 결정 ②). 기본 `celebrate`(confetti 폭발).
   * `gentle`이면 confetti를 생략하고 잔잔하게 — 유대·달래기 게임(lure·G4)의 톤을 지킨다.
   * 값은 `registry.ts`의 `GAME_CLEAR_TONE`이 게임별로 정한다.
   */
  clearTone?: "celebrate" | "gentle";
  /**
   * 피날레 홀드가 끝나 이야기로 돌아가는 시점에 호출된다(자동 — 버튼 없음).
   * 스킵 시에도 호출된다. StoryStudio의 finishGame은 1회성 가드(D8)로 재발화에 안전하다.
   */
  onContinue?: () => void;
  /**
   * [Phase 2] 탭한 카드의 그림과 시작 좌표(뷰포트 기준 — 셸이 fixed inset-0이라 그대로 씀).
   * 없으면(폴백 카드·데모) 빛 블룸만으로 강하. from이 없으면 중앙에서 작게 시작해 커진다.
   */
  portalCard?: { src: string; from?: { x: number; y: number; w: number; h: number } } | null;
  /**
   * [시안 비교] 문턱 연출 후보. 기본 `current` = **아무것도 얹지 않는다**(라이브 경로 불변).
   * 나머지는 파문 위에 레이어를 한 겹 덧댈 뿐이며, 타이밍·마스크·불티에는 손대지 않는다.
   * 갈아 끼우는 곳은 `/lab` 하나뿐이다(`portalVariants.ts` 참조).
   */
  portalVariant?: PortalVariant;
  /**
   * 계측을 보낼 것인가. 기본 `true`(실제 이야기 경로).
   *
   * 🔴 하네스 라우트(`/lab`·`/play`·`/game-demo`)는 **반드시 false**다. 이 셸은 완주·건너뛰기를
   * 서버로 보내는데(`game_cleared`·`game_skipped`), 검수 플레이가 그대로 집계되면 **완주율이
   * 오염**된다 — 게다가 하네스에는 짝이 되는 `game_started`(StoryStudio가 보낸다)가 없어
   * 분모 없는 이벤트가 쌓인다. 완주율은 "24슬롯이 몰입 장치인가 방해물인가"에 답하는 유일한
   * 숫자라(GAM-P0-001) 검수로 더럽히면 그 판단이 불가능해진다.
   */
  countTelemetry?: boolean;
};


/**
 * 피날레 홀드 — 세상 변화 연출을 **끝까지 본 뒤** 자동 복귀(셀프플레이 축 1).
 * 게임 내부 피날레(각 게임 ~2s)와 이 홀드는 겹쳐 흐른다 — 게임이 onClear를
 * 피날레 종료 시점에 부르므로, 여기서는 환호를 얹고 여운만 준다.
 *
 * ⚠️ 2400 → 4400 (A3): "한 번 더"를 **알아보고 누를** 시간이 필요하다. 버튼이
 * 900ms에 뜨므로 아이에게 실제로 주어지는 창은 약 3.5초다. 4~8세가 화면을 읽고
 * 손을 뻗기에 2400ms는 짧다(그 안엔 축하 문구조차 다 안 읽힌다).
 *
 * ⚠️ 4400 → 3200 (A3'): **A3가 지킨 것은 홀드가 아니라 "버튼이 떠 있는 창"** 이다.
 * 그래서 버튼을 먼저 당기고(900 → 600, REPLAY_REVEAL_MS) 홀드를 줄였다 —
 * 창은 3.5초 → 2.6초로만 줄고, 아이가 느끼는 대기는 4.4초 → 3.2초(-27%)다.
 * 기각된 옛 값의 창(2400-900=1.5초)보다 여전히 1초 이상 길다.
 * 창을 이보다 더 줄이려면 홀드가 아니라 **버튼 인지 시간을 실측**하고 내려야 한다.
 */
const CLEAR_HOLD_MS = 3200;

/**
 * "한 번 더"가 나타나는 시점(ms) — 축하가 먼저, 선택은 그다음. 보상을 가리지 않는다.
 *
 * ⚠️ 900 → 600 (A3'): 문구가 **안착한 직후**가 이 버튼의 자리다. 축하 문구는
 * celebrate가 spring(220/14, 감쇠비 0.47 → ≈430ms 안착), gentle이 fade 500ms라
 * 600ms면 두 톤 모두 문구가 멈춘 뒤에 버튼이 뜬다(겹침 0). 500ms로 더 당기면
 * gentle 페이드가 끝나는 프레임과 붙어 두 모션이 한 덩어리로 읽힌다.
 */
const REPLAY_REVEAL_MS = 600;

/**
 * 플레이 상한 — **아이가 손을 놓아도 게임은 반드시 끝난다.**
 *
 * 배경(2026-07-26 감사 P0-7): 셸에 play 단계 타임아웃이 없어 **24슬롯 중 23개가 무입력 시 무한**이었다.
 * 8엔진 중 7개는 입력 없이 `isCleared`가 영원히 false이고(dodge는 오히려 `cleared`가 역행),
 * slide만 자동 출발+중력으로 9초에 자기 종료했다. 그동안 `pendingGameAnswerRef`가 물려
 * **이야기도 그 턴에서 함께 정지**했다 — 탈출구는 부모가 「건너뛰기」를 찾는 것뿐이라
 * 자율 플레이가 구조적으로 성립하지 않았다.
 *
 * 엔진 8곳이 아니라 **셸 한 곳**에서 막는다 → 24슬롯 전부 덮이고 엔진 회귀면 0.
 * `clear`로 보내므로 기존 축하·자동 복귀 경로를 그대로 타고, 아이는 "실패"를 보지 않는다
 * (ADR-0015 스테이크≠벌).
 *
 * 값 근거: 유능한 플레이 실측이 대략 10~15초(dodge 11.9s 등)이므로 3배 여유.
 */
const PLAY_MAX_MS = 45_000;

/**
 * [계측 2026-08-13] 첫 조작이 이보다 늦으면 **늦게 시작한 판**으로 따로 센다(`game_input_late`).
 *
 * 값 근거: 무언 튜토리얼의 조건부 발동 관행이 "플레이어가 **5~10초** 움직이지 않으면 이해하지
 * 못한 것"을 문턱으로 쓴다(Game Developer, invisible tutorials). 그 하한을 취한다 —
 * 4~8세는 성인보다 느리므로 상한(10초)을 쓰면 진짜 당황한 아이도 정상으로 집계된다.
 *
 * ⚠️ 이 값은 **판정선이지 처방이 아니다.** 늦은 판이 많다고 시연을 더 길게 하는 게 답이라는
 *    뜻이 아니다 — 개시율(`first_input/started`)과 같이 읽어야 무엇을 고칠지 갈린다.
 */
const FIRST_INPUT_LATE_MS = 5_000;

/**
 * 슬롯이 아트를 덮어쓰지 않았을 때 시연이 쓸 **기본 목표물 그림** — 게임의 기본값과 같아야 한다.
 * (echo `glowCrystal` · lure `acorn` · rhythm `mushroomPad` — 각 게임 컴포넌트의 `?? "…"`와 한 쌍)
 * ⚠️ `tap`은 게임 넷이 공유하는 제스처라 여기서 하나로 못 정한다 — 슬롯 아트가 없으면 빈 배열이고,
 *    시연은 sparkle과 같은 방식(빛 방울)으로 그린다. 그림이 다른 게임을 억지로 끌어오지 않는다.
 */
const DEFAULT_TARGET_SPRITES: Record<DemoGesture, GameSpriteKey[]> = {
  tap: [],
  tapJump: [],
  tapBeat: ["mushroomPad"],
  sweep: ["leafRed", "leafOrange", "leafGold"],
  push: [],
};

const burst = () => {
  try {
    confetti({
      particleCount: 110,
      spread: 80,
      startVelocity: 42,
      origin: { y: 0.6 },
      colors: confettiColors(),
      shapes: glyphConfettiShapes(),
      scalar: 1.4,
      disableForReducedMotion: true,
    });
  } catch {
    /* 파티클은 가산점 — 실패해도 흐름은 간다 */
  }
};

/**
 * 파문의 원점(뷰포트 % — clip-path circle()의 `at`에 그대로 들어간다).
 * 탭한 카드 중심이 원점이다. 좌표가 없으면(폴백 카드·데모) 화면 중앙보다 살짝 아래 —
 * 카드가 원래 있던 자리에 가깝다.
 */
function portalOrigin(from?: { x: number; y: number; w: number; h: number }): { x: number; y: number } {
  if (!from || from.w <= 0 || typeof window === "undefined") return { x: 50, y: 68 };
  return {
    x: Math.round(((from.x + from.w / 2) / window.innerWidth) * 100),
    y: Math.round(((from.y + from.h / 2) / window.innerHeight) * 100),
  };
}

export const GameStage = ({ characterSrc, game: Game, obstacleArt, lureArt, sparkleArt, rhythmArt,
  echoArt, catchArt, leafArt, slideArt, variantParams, clearTone = "celebrate", onContinue, portalCard,
  portalVariant = DEFAULT_PORTAL_VARIANT, countTelemetry = true, introGesture = null }: GameStageProps) => {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<GameStagePhase>("portal");
  /** 다시 하기 세대 — 바뀌면 게임이 remount돼 처음부터 시작한다(A3) */
  const [runId, setRunId] = useState(0);
  /** "한 번 더"가 화면에 떴나 — 축하 뒤에 등장(REPLAY_REVEAL_MS) */
  const [replayShown, setReplayShown] = useState(false);
  const gentle = clearTone === "gentle";

  // ── [빛의 파문] 구멍 반지름 하나가 덮개 마스크와 밝은 띠를 함께 몬다 ──
  /**
   * **드러난 면적**(0~1). 파문을 반지름이 아니라 면적으로 몬다.
   *
   * ## 왜 (2026-08-02 실측)
   * 반지름을 선형·slow-in으로 몰면 **면적은 제곱으로 따라온다** — 초반이 거의 안 열린다.
   * 실측: 2,000~2,500ms 동안 드러난 면적이 4%였고 2,500~3,500ms에 96%가 몰렸다.
   * 사용자 판정도 같았다("4초가 긴 건 아닌데 느리다"). 길이가 아니라 **에너지가 한 곳에 몰린** 문제다.
   * 면적을 선형으로 몰면 파문 2초 내내 세상이 **같은 속도로** 자란다.
   * 반지름 = 끝값 × √면적 — 이 한 줄이 곡선 추측을 대신한다.
   */
  const reveal = useMotionValue(0);
  const hole = useTransform(reveal, (v) => RIPPLE.hole[0] + (RIPPLE.hole[1] - RIPPLE.hole[0]) * Math.sqrt(v));
  /**
   * [삼킴] 박1 동안 카드 자리에서 자라나 이야기를 덮는 반지름. 파문(hole)의 역방향 —
   * 같은 기하를 쓰되 마스크의 안팎이 반대다(안쪽이 불투명).
   */
  const swallow = useMotionValue(RIPPLE.hole[0]);
  /** 이야기가 완전히 덮였나 — 이때부터 게임이 덮개 아래에서 보일 자격을 얻는다 */
  const [swallowed, setSwallowed] = useState(false);
  // [겹침 재발 방지 2026-07-26] 카드도 **모션 값 + 마운트 1회 구동**으로 돌린다.
  //   `animate` prop에 키프레임 배열을 주면 매 리렌더마다 배열 identity가 바뀌어 motion이
  //   애니메이션을 **재시작**한다. 카드 키프레임은 앞 25%에서 끝나므로, 그 뒤의 리렌더는
  //   현재값(≈0)에서 첫 키프레임(1)을 향해 다시 차오르게 만든다 — 실측으로 391ms 0.07 →
  //   1591ms 0.88로 **카드가 되살아나 게임 위에 얹혔다**. 셸은 피날레·리플레이 상태 때문에
  //   포털 중에도 리렌더된다. hole이 이미 쓰던 방식으로 통일한다.
  const cardOpacity = useMotionValue(CARD_EXIT.opacity[0]);
  const cardScale = useMotionValue(CARD_EXIT.scale[0]);
  /** 빛 번짐(px) — 사라지는 순간 가장 세다. "꺼지는" 게 아니라 "빛이 된다" */
  const cardGlow = useMotionValue(0);
  const cardShadow = useMotionTemplate`0 0 ${cardGlow}px hsl(var(--paper))`;
  const o = portalOrigin(portalCard?.from);
  const at = `${o.x}% ${o.y}%`;

  /**
   * [문은 아이가 연다] 파문이 시작된 시각(포털 시작 후 경과 ms). null이면 아직 대기 중.
   * ⚠️ ref가 아니라 state — 대기 중에만 뜨는 「고인 빛」 렌더가 이 값을 봐야 한다.
   */
  const [spreadAt, setSpreadAt] = useState<number | null>(null);
  /**
   * [불티] 상행 음마다 하나씩, 그 순간 밝은 띠가 있는 자리에 뜬다. 릴리즈 때 한 번 계산한다 —
   * 개수·시각·위치가 전부 파문 길이에서 나오므로 아이가 일찍 밀수록 불티도 많아진다.
   */
  const [motes, setMotes] = useState<{ i: number; delayMs: number; x: number; y: number; size: number }[]>([]);
  /**
   * 「고인 빛」이 떠 있나. **카드가 빛으로 풀리기 시작하는 박2(CARD_BREATH_MS)** 부터다 —
   * 대기 창(PORTAL_GATE_MS)보다 앞이다.
   *
   * ## 왜 앞당겼나 (2026-08-02 실측)
   * 삼킴(0~500ms)이 끝나고 파문이 실질적으로 시작할 때까지 **1,750ms 동안 화면이 정지**였다
   * (250ms당 변화 0%가 일곱 칸 연속). 카드 페이드와 작은 글로우 맥동뿐이라 아무것도 자라지 않았다.
   * 이제 빛이 박2부터 **계속 커지며** 그 구간을 채운다 — 카드가 풀린 빛이 고이는 그림이라
   * 서사도 이어진다. 탭 가능 시각은 그대로 PORTAL_GATE_MS다(snapSpreadStart가 올려준다).
   */
  const [poolLit, setPoolLit] = useState(false);
  /** 고인 빛의 성장(0~1) — 박2부터 자동 열림까지. 기다림이 "쌓임"으로 보이게 한다 */
  const pool = useMotionValue(0);
  /** 포털이 시작된 시각(performance.now). 탭 시각을 경과 ms로 환산하는 기준 */
  const portalStartRef = useRef(0);
  /** 이중 발화 방지 — 탭과 자동 타이머가 같은 프레임에 겹칠 수 있다 */
  const releasedRef = useRef(false);

  useEffect(() => {
    if (reduced) return;
    // 카드는 절대 시각에 묶여 있다(박1 숨 → 박2 소멸) — 뜸이 길어져도 늘어지지 않는다
    const opts = { duration: PORTAL_MS / 1000, times: CARD_EXIT.times, ease: "easeOut" as const };
    const cO = animate(cardOpacity, [...CARD_EXIT.opacity], opts);
    const cS = animate(cardScale, [...CARD_EXIT.scale], opts);
    const cG = animate(cardGlow, [8, 22, 40, 52], opts);
    // [삼킴] 이야기가 카드 자리에서부터 덮인다. 파문보다 빠르게 — exit faster than enter.
    const sw = animate(swallow, [RIPPLE.hole[0], RIPPLE.hole[1]], {
      duration: PORTAL_CLOSE_MS / 1000,
      ease: [0.32, 0, 0.67, 0],
    });
    const swDone = window.setTimeout(() => setSwallowed(true), PORTAL_CLOSE_MS);
    // [고인 빛] 카드가 풀리기 시작하는 박2부터 자동 열림까지 계속 커진다 — 죽은 구간을 채운다
    const pl = animate(pool, 1, {
      duration: (PORTAL_POOL_MS - CARD_BREATH_MS) / 1000,
      delay: CARD_BREATH_MS / 1000,
      ease: "linear",
    });
    return () => { cO.stop(); cS.stop(); cG.stop(); sw.stop(); pl.stop(); window.clearTimeout(swDone); };
    // 마운트 1회 의식
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * **문을 민다** — 아이의 탭(또는 자동 폴백)이 파문을 시작시킨다.
   *
   * 탭 시각은 8분음표 격자로 올림된다(`snapSpreadStart`): 손가락은 박자를 못 맞추지만
   * 문은 언제나 박자에 맞춰 열리고, 도착(PORTAL_MS)은 어느 경로에서도 고정이라
   * 게임 BGM 다운비트와 어긋나지 않는다 — 그 다운비트는 이미 게임 마운트 시점에
   * 확정돼 있어(`startGameMusic`이 `takeStartDelay`를 소비) 나중에 옮길 수 없다.
   * 남는 시간이 곧 파문 길이이므로, **일찍 밀수록 파문이 길고 상행이 더 높이 올라간다.**
   */
  const pushDoor = useCallback(() => {
    if (releasedRef.current || reduced) return;
    releasedRef.current = true;
    const elapsed = performance.now() - portalStartRef.current;
    const at = snapSpreadStart(elapsed);
    // ⚠️ 스냅은 **올림**이라 격자 시각이 탭보다 최대 8분음표 뒤다. 그만큼 시작을 미뤄야
    //    파문이 정확히 PORTAL_MS에 끝난다 — 즉시 시작하면 그 차이만큼 일찍 끝나
    //    "도착 효과음이 없다"(전주 끝 = 다운비트)가 깨진다.
    const lead = Math.max(0, at - elapsed);
    const spreadMs = PORTAL_MS - at;
    setSpreadAt(at);
    sfxPortalRise(spreadMs, lead);
    // [불티] 소리와 같은 격자에서 좌표를 뽑는다 — 음 하나 = 알갱이 하나, 같은 시각·같은 반지름
    if (typeof window !== "undefined") {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const size = Math.round(Math.min(w, h) * 0.05);
      setMotes(
        motePositions(spreadMs, o.x, o.y, w, h, size).map((p) => ({
          i: p.i,
          delayMs: lead + p.atMs,
          x: p.x,
          y: p.y,
          size,
        })),
      );
    }
    // ⚠️ 면적을 **선형**으로 몬다(ease 없음). 곡선은 hole의 √ 변환이 이미 갖고 있다 —
    //    여기에 ease를 또 얹으면 그 둘이 곱해져 다시 한쪽으로 몰린다.
    animate(reveal, 1, { duration: spreadMs / 1000, delay: lead / 1000, ease: "linear" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  const holeEdge = useTransform(hole, (v) => v + RIPPLE.feather);
  const ringIn   = useTransform(hole, (v) => Math.max(0, v + RIPPLE.ring.inner));
  const ringPeak = useTransform(hole, (v) => v + RIPPLE.ring.peak);
  const ringOut  = useTransform(hole, (v) => v + RIPPLE.ring.outer);
  const ringFade = useTransform(hole, (v) => v + RIPPLE.ring.fade);

  // [삼킴] 파문 마스크의 정확한 역: 안쪽이 불투명(#000)이고 바깥이 투명 → 덮개가 원점에서 자란다.
  //   바깥이 투명해야 그 너머의 이야기 화면이 아직 보인다(그게 이 연출의 전부다).
  const swallowEdge = useTransform(swallow, (v) => v + RIPPLE.feather);
  const swallowMask = useMotionTemplate`radial-gradient(circle at ${at}, #000 ${swallow}%, transparent ${swallowEdge}%)`;

  // [고인 빛] 반지름이 자란다 — 코어 3%→10%, 번짐 11%→34%. 파문(101%)에 비하면 여전히 작다:
  //   덮개를 뚫는 게 아니라 그 위에서 빛이 모이는 그림이어야 한다.
  const poolCore = useTransform(pool, (v) => 3 + v * 7);
  const poolEdge = useTransform(pool, (v) => 11 + v * 23);
  const poolBg = useMotionTemplate`radial-gradient(circle at ${at}, hsl(var(--paper)) 0%, hsl(var(--paper) / 0.6) ${poolCore}%, transparent ${poolEdge}%)`;

  const coverMask = useMotionTemplate`radial-gradient(circle at ${at}, transparent ${hole}%, #000 ${holeEdge}%)`;
  const ringBg = useMotionTemplate`radial-gradient(circle at ${at}, transparent ${ringIn}%, #fff ${ringPeak}%, hsl(var(--paper) / 0.55) ${ringOut}%, transparent ${ringFade}%)`;

  /**
   * [계측 · GAM-P0-001] 완주. `game_started`와 짝으로 읽어 **완주율**을 낸다.
   * ⚠️ **슬롯당 1회만** 센다 — "다시 하기"(handleReplay)로 몇 번을 더 깨도 `game_started`는
   *    슬롯당 1회뿐이라, 안 막으면 완주율이 100%를 넘어 지표가 무의미해진다.
   * ⚠️ `started - skipped`로 대체 불가 — 도중 이탈(앱 종료·새로고침)이 둘 다에 안 잡혀
   *    조용히 완주로 계산된다. 완주는 자기 이벤트를 가져야 한다.
   */
  const clearTrackedRef = useRef(false);
  const handleClear = useCallback(() => {
    if (!clearTrackedRef.current && countTelemetry) {
      clearTrackedRef.current = true;
      trackFunnel("game_cleared");
    }
    setPhase("clear");
  }, [countTelemetry]);
  // 스킵 = 조용히 이야기로 — 닫는 괄호 소리만 치고 즉시 복귀(게임은 장식, 답변은 그대로 확정)
  const handleSkip = useCallback(() => {
    // [계측] 건너뛰기. `game_started`와 짝으로 읽는다 — 이 둘의 비율이
    // "24슬롯이 몰입 장치인가 방해물인가"에 답하는 유일한 숫자다.
    if (countTelemetry) trackFunnel("game_skipped");
    sfxPortalClose();
    onContinue?.();
  }, [onContinue, countTelemetry]);

  // 한 번 더 — 같은 세계 안이라 포털 의식 없이 곧바로 플레이로. 게임은 새 key로 다시 태어난다.
  // 자동 복귀 타이머는 phase 변화로 아래 effect의 cleanup이 걷어간다(복귀가 새지 않는다).
  const handleReplay = useCallback(() => {
    setReplayShown(false);
    setRunId((n) => n + 1);
    setPhase("play");
  }, []);

  /**
   * [감사 P1 A-3] 피날레 홀드 조기 탈출 — 축하 화면을 탭하면 기다리지 않고 이야기로 돌아간다.
   *
   * 홀드(3.2초) 동안 나가는 수단이 "한 번 더"(600ms에 등장)뿐이라, 이미 충분히 본 아이·
   * 재플레이 아이는 홀드를 그대로 기다려야 했다. 통제감 상실은 이 연령 이탈 1순위다.
   * **기본은 여전히 자동 복귀** — 안 누르면 예전과 똑같다(갇힘 재발 없음).
   *
   * ⚠️ 타이밍 계약 v3는 건드리지 않는다: 답변 확정·다음 질문 fetch는 여전히 복귀 시점에
   * 일어난다(§1 "게임은 답변 확정 전 원자적 이벤트"). 이 탭은 복귀를 **앞당길 뿐**이고,
   * onContinue는 StoryStudio의 finishGame이 1회성 가드(D8)를 갖고 있어 자동 타이머와
   * 겹쳐도 안전하다. 스킵 경로(handleSkip)와 완전히 같은 종료 문법을 쓴다.
   */
  const handleClearTapContinue = useCallback(() => {
    if (phase !== "clear") return;
    sfxPortalClose();
    onContinue?.();
  }, [phase, onContinue]);

  // ── 문턱: 여는 괄호 소리 + 빛 → 아이가 문을 민다 → 걷히면 플레이 ──
  useEffect(() => {
    unlockGameAudio();
    portalStartRef.current = performance.now();
    // reduced-motion은 450ms 하드컷이라 4초짜리 전주를 얹으면 게임 음악과 겹친다
    //   (이 경로는 지연도 걸지 않으므로 BGM이 즉시 시작한다).
    // 종이 판이면 뜸을 종이 소리가 채운다 — 구 저역 페달(98Hz)은 실기기에서 안 들려
    //   앞 2초가 무음으로 읽혔다(편집장 지적 "첫음과 두 번째 음 사이 공백").
    if (!reduced) (portalVariant === "paper" ? sfxPortalPaper : sfxPortalPool)();
    // 고인 빛 점등(박2) — 카드가 빛으로 풀리는 그 순간부터 빛이 고이기 시작한다
    const gate = window.setTimeout(() => setPoolLit(true), CARD_BREATH_MS);
    // 자동 폴백 — 안 눌러도 열린다. 기다림을 벌하지 않는다(ADR-0015)
    const auto = window.setTimeout(pushDoor, PORTAL_POOL_MS);
    // 포털이 걷히면 시연(있으면) → 플레이. 시연이 없으면 예전처럼 곧바로 플레이다.
    //   ⚠️ runId는 여기서 항상 0이다(이 effect는 마운트 1회) — "한 번 더"는 아래 handleReplay가
    //      phase를 직접 play로 되돌리므로 시연이 두 번 뜨지 않는다.
    const next: GameStagePhase = introGesture && shouldShowIntroDemo({ runId: 0, reduced }) ? "demo" : "play";
    const t = window.setTimeout(() => setPhase(next), reduced ? PORTAL_REDUCED_MS : PORTAL_MS);
    return () => {
      window.clearTimeout(gate);
      window.clearTimeout(auto);
      window.clearTimeout(t);
    };
    // 마운트 1회 의식 — reduced는 마운트 시점 값이면 충분
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── 안전망: 무입력이어도 플레이는 반드시 끝난다(P0-7) ──
  // runId를 의존성에 두어 "한 번 더"로 다시 태어난 판도 자기 몫의 상한을 새로 받는다.
  useEffect(() => {
    if (phase !== "play") return;
    const t = window.setTimeout(() => setPhase("clear"), PLAY_MAX_MS);
    return () => window.clearTimeout(t);
  }, [phase, runId]);

  /**
   * ── [계측 2026-08-13] 아이가 **조작을 시작했는가** ──
   *
   * ## 왜 필요한가
   * 온보딩 큐를 고치고(3.4초 컷 제거) 진입 시연을 붙였는데 **효과를 판정할 수단이 없었다.**
   * `game_started/skipped/cleared` 셋은 "손을 댔는가"를 못 본다 — 바로 위 상한 타이머 때문에
   * **아무것도 안 하고 있던 판도 `clear`로 들어오기** 때문이다. 그 둘을 가르는 것이 이 지표다.
   * 편집장 피드백("뭘 해야 할지 몰라 당황")이 실제로 줄었는지는 이것으로만 보인다.
   *
   * ## 왜 캡처 단계인가
   * 실제 조작은 각 게임 컴포넌트의 `onPointerDown`이 받고, 일부는 `stopPropagation`을 한다.
   * 버블 단계로는 셸까지 안 올라온다. 캡처는 그보다 **먼저** 지나가므로 게임의 규칙을 하나도
   * 건드리지 않고 관측만 할 수 있다(passive observer — preventDefault·stopPropagation 없음).
   *
   * ⚠️ **이 블록은 상한 타이머 effect보다 뒤에 있어야 한다.** `gamePlayTimeout.test.ts`가
   *    `if (phase !== "play") return;`의 **첫 등장**을 상한 타이머로 보고 검사한다 —
   *    위로 올리면 그 가드가 이 effect를 집어 "타이머가 없다"로 실패한다(2026-08-13 실제 실패).
   */
  const playStartRef = useRef<number | null>(null);
  const firstInputRef = useRef(false);
  useEffect(() => {
    if (phase !== "play") return;
    // "한 번 더"로 다시 시작해도 첫 입력은 세션 1회만 집계된다(trackFunnel의 세션 가드).
    playStartRef.current = performance.now();
  }, [phase, runId]);

  const noteFirstInput = useCallback(
    (e: React.PointerEvent) => {
      if (!countTelemetry || firstInputRef.current) return;
      // 시연 구간의 탭은 **조작이 아니라 시연 종료**다. phase가 play가 된 뒤만 본다.
      if (phase !== "play" || playStartRef.current === null) return;
      // 건너뛰기는 "이 게임을 안 하겠다"이지 조작이 아니다(SkipButton의 data-skip 주석).
      if (e.target instanceof Element && e.target.closest("[data-skip]")) return;
      firstInputRef.current = true;
      trackFunnel("game_first_input");
      if (performance.now() - playStartRef.current > FIRST_INPUT_LATE_MS) trackFunnel("game_input_late");
    },
    [countTelemetry, phase],
  );

  // ── 피날레: 환호(톤별) → 홀드 → 닫는 괄호 소리 + 자동 복귀 ──
  // ⚠️ 클리어 차임은 게임 내부가 이미 울린다(7게임 전부) — 셸이 또 울리면 중복.
  useEffect(() => {
    if (phase !== "clear") return;
    if (!gentle) burst();
    // 축하가 먼저(REPLAY_REVEAL_MS), 그다음 "한 번 더" — 보상을 가리지 않는다
    const reveal = window.setTimeout(() => setReplayShown(true), REPLAY_REVEAL_MS);
    const t = window.setTimeout(() => {
      sfxPortalClose();
      onContinue?.();
    }, CLEAR_HOLD_MS);
    return () => {
      window.clearTimeout(reveal);
      window.clearTimeout(t);
    };
  }, [phase, gentle, onContinue]);

  return (
    // ⚠️ 박1(삼킴) 동안에는 셸 배경이 **투명해야** 한다 — 불투명하면 그 한 프레임에 이야기 화면이
    //    통째로 잘려, 카드에서 빛이 번져 덮는 연출이 아무것도 덮을 게 없어진다(하드컷 재발).
    //
    // ## 왜 --background가 아니라 --peach인가 (편집장 판정 2026-08-13 "배경색이 너무 연해")
    // 이 무대의 바닥은 앱 공용 `--background`(40 30% **97%** — 거의 흰 크림)였다. 그런데 바로 위에
    // 덮이는 포털 덮개는 `paper → peach` 그라데이션이다(아래 :599·:622). 둘의 **온도가 안 맞아**,
    // 게임 청크가 아직 안 붙은 로딩 구간에 창백한 크림 바닥이 그대로 드러났다 — 따뜻한 문을 열었는데
    // 그 너머가 하얗다. 바닥을 덮개가 **착지하는 색**(peach)으로 맞추면 로딩 구간도 같은 세계가 된다.
    // ⚠️ 토큰만 쓴다(하드코딩 hex 금지 — DESIGN.md). 더 진하게 가려면 `--peach` → `--primary`.
    <div
      // [계측] 첫 조작 관측 — 캡처 단계라 게임의 stopPropagation을 우회한다. 규칙은 안 건드린다.
      onPointerDownCapture={noteFirstInput}
      /**
       * [발견 2-3 · 편집장 채택 2026-08-14] 시연 구간 표식.
       *
       * 시연은 세상을 `DEMO_DIM`(0.46) + 블러로 눌러 시선을 붙드는데, 「건너뛰기」 배지는
       * `z-40`이고 시연 오버레이는 `z-30`이라 **출구만 안 눌렸다** — 어두운 동굴 실측에서
       * 화면 최고 명도 요소가 우상단 흰 배지였다(2026-08-14). 스포트라이트를 만들어 놓고
       * 그 안에서 제일 밝은 것이 나가는 문이면 시연이 자기 목적을 스스로 깬다.
       *
       * 배지를 또렷하게 유지한 판정(실사용자는 아이가 아니라 부모 — `SkipButton` 주석)은
       * **플레이 구간**의 것이라 그대로 산다. 여기서 표식만 내리고, 어떻게 눌릴지는
       * `SkipButton`이 자기 파일에서 정한다(배지 마감은 그 파일이 단일 소유).
       */
      data-demo={phase === "demo" ? "on" : "off"}
      className={`flex h-full w-full flex-col${swallowed || reduced ? " bg-[hsl(var(--peach))]" : ""}`}
    >
      <div className="relative flex-1">
        {/* 게임은 포털 아래에 먼저 마운트 — 파문이 걷히면 이미 돌아가는 세계가 드러나야 한다.
            로드 중 빈 화면이 아니라 대기 문구를 주고, 실패는 GameErrorBoundary가 받는다. */}
        {/* ── [숨 쉬는 세계] 포털 동안 드러나는 세계가 정지 화면으로 읽히지 않게 한다.
             엔진은 그대로 멈춰 있다(active=false — 407ms 사고 방지). 움직이는 것은 **보여지는 방식**이다:
             파문 원점을 축으로 살짝 부풀어 있던 세계가 도착까지 제자리로 내려앉는다.
             원점이 축이라 "그 점에서 세상이 피어난다"는 파문의 서사와 같은 방향으로 움직인다.

             ⚠️ transform은 조상에 걸리면 자손의 getBoundingClientRect를 바꾼다. 게임들은 그 값을
                **탭 핸들러 안에서** 읽는데(sparkle·catch·echo·leaf·lure·slide), 포털 중에는 덮개가
                포인터를 가져가므로 탭이 게임에 닿지 않는다. 그리고 이 래퍼는 phase가 play가 되는
                바로 그 커밋에서 transform: none이 된다 — 첫 탭 시점엔 변형이 없다.
                (이 불변식은 gameStageSource.test.ts가 지킨다.) ── */}
        <m.div
          data-fx="world-settle"
          className="absolute inset-0"
          // 박1 동안 게임은 마운트되어 있되 **보이지 않는다** — 삼킴 덮개 바깥은 아직 투명해서
          //   여기가 보이면 이야기 대신 게임이 비친다(원점에서 세계가 드러난다는 순서가 깨진다).
          //   visibility가 아니라 opacity: 레이아웃·디코딩을 그대로 두고 화면에만 안 낸다.
          style={{ transformOrigin: at, opacity: swallowed || reduced ? 1 : 0 }}
          initial={reduced ? false : { scale: 1.055 }}
          animate={{ scale: 1 }}
          transition={reduced ? { duration: 0 } : { duration: PORTAL_MS / 1000, ease: [0.22, 0.61, 0.36, 1] }}
        >
        <Suspense
          fallback={
            <div className="flex h-full items-center justify-center">
              {/* --ink-soft는 어디에도 정의된 적 없는 유령 토큰이었다(hsl(var()) 무효 → 부모 색 상속).
                  보조 상태 문구의 정식 토큰인 muted-foreground로 교체 (배경은 :308 --background). */}
              <p className="text-lg font-bold text-muted-foreground">준비 중…</p>
            </div>
          }
        >
          {/* key=runId — "한 번 더"(A3)가 게임을 통째로 다시 태어나게 한다.
              엔진에 reset API를 새로 뚫지 않고, 각 게임이 이미 가진 마운트 초기화를 그대로 쓴다. */}
          {/* active — 포털이 걷혀 화면이 아이 것이 될 때까지 시뮬레이션을 멈춘다.
              게임은 여전히 **먼저 마운트**된다(파문이 드러낼 세계가 있어야 하고, lazy 청크·
              스프라이트 컷아웃도 이 2초가 흡수한다). 도는 것만 미룬다. 근거는 GameComponentProps.active
              ⚠️ `demo`도 정지 구간이다 — 시연 동안 판이 돌면 **AI가 대신 플레이한 꼴**이 된다
                 (2026-07-23 폐기 판정). 세상은 보이되 아무것도 진행되지 않는다. */}
          <Game key={runId} active={phase !== "portal" && phase !== "demo"} onClear={handleClear} onSkip={handleSkip} characterSrc={characterSrc} obstacleArt={obstacleArt} lureArt={lureArt} sparkleArt={sparkleArt} rhythmArt={rhythmArt} echoArt={echoArt} catchArt={catchArt} leafArt={leafArt} slideArt={slideArt} variantParams={variantParams} />
        </Suspense>
        </m.div>

        {/* ── [빛의 파문] 덮개에 마스크로 구멍을 내 게임을 원점에서 드러내고,
             그 가장자리를 밝은 띠가 타고 퍼진다. 화면이 하얘지는 순간이 없다.
             ⚠️ clip-path는 요소를 원 **안에만** 보이게 할 뿐 구멍을 뚫지 못한다 —
                그 구성은 게임을 덮어버려 폐기됐다(2026-07-25 브라우저 확증). ── */}
        {/* ── [삼킴] 박1 — 덮개가 카드 자리에서 자라나 이야기를 덮는다. 파문의 정확한 역방향.
             이 층이 생기기 전엔 카드 탭 **한 프레임**에 이야기가 잘렸다(오버레이가 불투명 z-50).
             도착의 흰 플래시는 진작 없앴는데 출발의 하드컷은 남아 있었다.
             바깥이 투명이라 아직 덮이지 않은 곳으로 이야기 화면이 그대로 보인다. ── */}
        {phase === "portal" && !reduced && !swallowed && (
          <m.div
            data-fx="ripple-swallow"
            aria-hidden
            className="absolute inset-0 z-40"
            style={{
              background: `radial-gradient(circle at ${at}, hsl(var(--paper)) 0%, hsl(var(--peach)) 100%)`,
              WebkitMaskImage: swallowMask,
              maskImage: swallowMask,
            }}
          />
        )}

        {phase === "portal" && !reduced && swallowed && (
          <>
            <m.div
              data-fx="ripple-cover"
              aria-hidden
              // [문은 아이가 연다] 덮개가 곧 문이다 — 어디를 눌러도 열린다(조준 없음).
              //   대기 창 전이면 `snapSpreadStart`가 가장 이른 합법 시각(박3)으로 올려주므로
              //   성급한 탭도 무시되지 않고 "가능한 가장 빨리" 열린다.
              //   누르지 않아도 자동으로 열리므로(위 effect) 이 핸들러 없이도 기능은 온전하다 —
              //   그래서 button이 아니라 장식 레이어로 둔다(스크린리더에 문턱을 만들지 않는다).
              onPointerDown={pushDoor}
              className="absolute inset-0 z-40"
              style={{
                // 덮개는 **불투명**이어야 한다 — 반투명이면 파문 전에 게임이 비쳐
                //   "원점에서 세계가 드러난다"가 성립하지 않는다(구 3층의 glow 알파를
                //   덮개로 잘못 옮겨 0.55였다, 2026-07-25 렌더 확인).
                background: `radial-gradient(circle at ${at}, hsl(var(--paper)) 0%, hsl(var(--peach)) 100%)`,
                WebkitMaskImage: coverMask,
                maskImage: coverMask,
              }}
            />
            {/* 🔴 종이 판은 빛 띠를 걷는다 — 이 시안의 전제가 "빛이 아니라 물건이 화면을
                바꾼다"이므로, 종이와 빛이 같이 나면 두 문법이 겹쳐 둘 다 죽는다.
                덮개 마스크(위)는 남는다 — 세계를 드러내는 것은 여전히 그 구멍이고,
                종이가 그 위를 쓸고 지나가며 "넘겨서 열렸다"로 읽히게 한다. */}
            {portalVariant !== "paper" && (
              <m.div
                data-fx="ripple-ring"
                aria-hidden
                className="pointer-events-none absolute inset-0 z-[45]"
                style={{ background: ringBg }}
              />
            )}
          </>
        )}

        {/* ── [문은 아이가 연다] 고인 빛 — 카드가 사라진 자리에서 맥동하며 손을 기다린다.
             맥동 주기는 1박(2×8분음표)이라 전주의 G 페달과 같은 시계 위에 있다.
             누르면 즉시, 안 누르면 박4 끝에 자동으로 열린다 — 기다림은 벌하지 않는다(ADR-0015).
             글자·아이콘 없음: 프리리더에게 읽히는 지시는 문턱이다. ── */}
        {phase === "portal" && !reduced && portalVariant !== "paper" && poolLit && spreadAt === null && (
          <m.div
            data-fx="portal-gate"
            aria-hidden
            className="pointer-events-none absolute inset-0 z-[46]"
            initial={{ opacity: 0.45 }}
            animate={{ opacity: [0.45, 1, 0.45] }}
            transition={{ duration: (PORTAL_SNAP_MS * 2) / 1000, repeat: Infinity, ease: "easeInOut" }}
            // 맥동(opacity)은 1박 주기로 "기다리는 중"을, 성장(반지름)은 "쌓이는 중"을 말한다.
            // 둘이 같이 있어야 대기가 정지가 아니라 축적으로 읽힌다.
            style={{ background: poolBg }}
          />
        )}

        {/* ── [시안 레이어] `/lab`에서만 켜진다. `current`면 컴포넌트가 즉시 null을 돌려주므로
             라이브 경로에는 노드도, 애니메이션도 추가되지 않는다. ── */}
        {phase === "portal" && (
          <PortalVariantFx
            variant={portalVariant}
            origin={o}
            cardRect={portalCard?.from}
            characterSrc={characterSrc}
            // [종이가 아이를 따라간다 2026-08-24] 파문이 아이의 탭에서 시작하므로 종이도 같은
            //   시각에 넘어가야 한다. 고정 2000ms였을 때는 일찍 민 아이가 자기가 연 세계를
            //   800ms 동안 종이에 가려 못 봤다("멈춘 것처럼 느리다"). 자동 경로면 2000ms로 온다.
            releaseAtMs={spreadAt}
          />
        )}

        {/* ── [불티] 상행 음 하나 = 알갱이 하나. 그 음이 울리는 순간, 그 순간 밝은 띠가 있는 자리에.
             파문이 균일하게 자라기만 하고 **사건이 없던** 자리를 채운다 — 소리와 그림이 같은
             8분음표 격자·같은 반지름을 공유한다(신호=판정). 결정론이라 매번 같은 그림이다. ── */}
        {phase === "portal" && !reduced && portalVariant !== "paper" && motes.map((mt) => (
          <m.span
            key={mt.i}
            data-fx="portal-mote"
            aria-hidden
            className="pointer-events-none absolute z-[46] rounded-full"
            style={{
              left: mt.x,
              top: mt.y,
              width: mt.size,
              height: mt.size,
              // ⚠️ `--sun`은 **정의된 적 없는 유령 토큰**이다. 쓰면 `hsl( / 0.55)`가 되어
              //    gradient 선언 **전체가 무효**가 되고 backgroundImage가 none이 된다 —
              //    실측으로 불티가 통째로 투명하게 렌더됐다(2026-08-02). `--ink-soft` 사고와 같은 계열.
              //    덮개(paper→peach)도 밝으므로 대비는 명도가 아니라 **채도**로 낸다: gold → primary.
              background:
                "radial-gradient(circle, hsl(var(--paper)) 0%, hsl(var(--gold)) 28%, hsl(var(--primary) / 0.42) 56%, transparent 72%)",
            }}
            initial={{ opacity: 0, scale: 0.25 }}
            animate={{ opacity: [0, 1, 0], scale: [0.25, 1.5, 2.3] }}
            transition={{ duration: 0.44, delay: mt.delayMs / 1000, ease: "easeOut", times: [0, 0.25, 1] }}
          />
        ))}

        {/* ── [뜸] 탭한 카드 자리에서 빛이 고이고 숨을 들이켠다. **확대하지 않는다** —
             원래 크기를 살짝 넘겼다 다시 움츠러드는 예비동작만. ── */}
        {phase === "portal" && !reduced && portalCard?.from && (
          <m.img
            data-fx="portal-pool"
            src={portalCard.src}
            alt=""
            aria-hidden
            draggable={false}
            // pointer-events-none — 카드가 남아 있는 동안의 탭도 문(덮개)으로 흘려보낸다
            className="pointer-events-none absolute z-[47] rounded-xl object-cover"
            // [겹침 제거 2026-07-26] 카드는 **구멍이 열리기 전에** 완전히 사라진다(CARD_EXIT).
            //   불투명도·크기·빛 번짐을 전부 **모션 값**으로 돌린다 — `animate` prop이면 리렌더마다
            //   재시작해 카드가 되살아난다(실측: 391ms 0.07 → 1591ms 0.88).
            style={{
              left: portalCard.from.x,
              top: portalCard.from.y,
              width: portalCard.from.w,
              height: portalCard.from.h,
              transformOrigin: "center center",
              opacity: cardOpacity,
              scale: cardScale,
              boxShadow: cardShadow,
            }}
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
          />
        )}

        {/* ── reduced-motion — 연출 없이 게임을 가리다 phase 전환에 즉시 걷힌다 ── */}
        {phase === "portal" && reduced && (
          <div
            data-fx="portal-reduced"
            aria-hidden
            className="absolute inset-0 z-40"
            style={{ background: "hsl(var(--paper))" }}
          />
        )}

        {/* ── [진입 시연] 게임 세상 위에 조작을 한 번 보여준다(편집장 지시 2026-08-13) ──
             판은 정지해 있고(active=false) 여기는 순수 렌더다 — AI가 대신 플레이하지 않는다.
             아이가 만지면 즉시 걷히고 그 순간이 아이 차례다. 계약은 introDemo.ts. ── */}
        {phase === "demo" && introGesture && (
          // 스프라이트를 게임과 **같은 것**으로 넘긴다 — 시연에서 본 그림과 곧이어 할 그림이
          // 다르면 배움이 옮겨가지 않는다(편집장 판정 2026-08-13 "이건 이해 불가").
          <GameIntroDemo
            gesture={introGesture}
            characterSrc={characterSrc}
            obstacleArt={obstacleArt}
            /**
             * 이 게임이 아이에게 **만지라고 내미는 것**의 그림.
             * 셸은 `GameId`를 모르므로(컴포넌트만 받는다) **어떤 아트 채널이 왔는지**로 고른다 —
             * 슬롯은 자기 게임의 채널 하나만 채우므로 이 순서에 모호함이 없다.
             * ⚠️ sparkle·slide는 목표물을 스프라이트가 아니라 그려서 낸다 → 빈 배열이 정답이다
             *    (시연도 같은 방식으로 그린다 — GameIntroDemo.GLOW_ORB).
             */
            targetSprites={
              leafArt?.leaves?.length
                ? leafArt.leaves
                : catchArt?.items?.length
                  ? catchArt.items
                  : echoArt?.stone
                    ? [echoArt.stone]
                    : lureArt?.food
                      ? [lureArt.food]
                      : rhythmArt?.pad
                        ? [rhythmArt.pad]
                        : DEFAULT_TARGET_SPRITES[introGesture]
            }
            onDone={() => setPhase("play")}
          />
        )}

        {/* ── 피날레 환호 — 세상 변화가 계속 비치도록 스크림은 옅게 ── */}
        {phase === "clear" && (
          <m.div
            data-fx="stage-clear"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            // [감사 P1 A-3] 축하 화면 아무 데나 탭 = 조기 복귀(기본은 그대로 자동 복귀).
            // "한 번 더" 버튼은 자기 onClick에서 stopPropagation으로 이 핸들러를 막는다 —
            // 다시 놀고 싶어 누른 탭이 이야기로 나가버리면 정반대 결과가 된다.
            onClick={handleClearTapContinue}
            className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-8"
            // ⚠️ Tailwind 임의값은 공백을 못 넣는다 — `bg-[hsl(var(--paper) / 0.28)]`는 클래스가
            //    아예 생성되지 않아 구 셸의 0.75 스크림도 사실 죽어 있었다(2026-07-24 계측 발견).
            //    인라인 스타일이 확실하다. 옅게 유지 — 세상 변화 피날레가 비쳐야 한다(ADR-0016).
            style={{ backgroundColor: gentle ? "hsl(var(--paper) / 0.30)" : "hsl(var(--paper) / 0.28)" }}
          >
            <m.p
              initial={reduced ? false : gentle ? { opacity: 0, scale: 0.94 } : { scale: 0.6 }}
              animate={gentle ? { opacity: 1, scale: 1 } : { scale: 1 }}
              transition={gentle ? { duration: 0.5, ease: "easeOut" } : { type: "spring", stiffness: 220, damping: 14 }}
              // px-4 — px-8이면 폰에서 하트 글리프 폭까지 더해 **두 줄**로 넘친다(실측: 1rem=1줄 / 1.5rem=2줄).
              className="px-4 text-center font-extrabold text-[hsl(var(--ink))]"
              style={{
                // ⚠️ 고정 text-4xl(36px)이었는데 **폰에서 너무 컸다**(사용자 실검수 2026-07-26).
                //    390px에서 이 문구가 화면 폭을 100% 채우고 두 줄로 넘쳐, 세상 변화 피날레를 가렸다
                //    — 보상의 본체는 문구가 아니라 아이가 바꾼 세상인데(이 파일 상단 주석) 주객이 뒤집혔다.
                //    폭에 비례시키되 상·하한을 둔다: 390px → 25px, 데스크탑 → 36px(옛 크기 유지).
                fontSize: "clamp(1.25rem, 6.4vw, 2.25rem)",
                lineHeight: 1.25,
                textWrap: "balance",
                textShadow: "0 2px 14px hsl(var(--paper)), 0 0 34px hsl(var(--paper))",
              }}
            >
              {/* gentle: 게임 내부 문구를 없앴으므로(R4 중복 해소) 여기가 유일한 성공 문구 —
                  "모였다"+"해냈다"를 한 번에.
                  💛는 하트 **글리프**로 갈았다(Phase 7 — DESIGN.md §9 시스템 피드백에 이모지 금지).
                  ⚠️ 크기를 `h-5`(20px 고정)로 두면 글자만 반응형이라 폰에서 하트가 상대적으로 커진다 —
                     `1em`으로 글자를 따라가게 한다(위 fontSize clamp와 한 몸). */}
              {gentle ? (
                <span className="inline-flex items-center gap-[0.3em]">
                  다 모여서 친구가 됐어! 해냈어!
                  <GameGlyph name="heart" className="h-[1em] w-[1em] shrink-0" />
                </span>
              ) : "해냈다!"}
            </m.p>

            {/* ── [A3] 한 번 더 — 글자 없이, 밝게. 안 누르면 예전처럼 자동 복귀한다.
                 화면에서 제일 밝은 것이 "나가는 문"이 아니라 "다시 노는 문"이 되게 한다
                 (건너뛰기는 SkipButton에서 반대로 옅게 물렸다). ── */}
            {replayShown && (
              <m.button
                type="button"
                data-fx="stage-replay"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  handleReplay();
                }}
                // [감사 P1 A-3] 부모(축하 화면)의 탭=조기복귀가 이 버튼에서는 발화하면 안 된다.
                // pointerdown의 stopPropagation은 뒤이어 오는 **click까지 막지는 못한다**(별개 이벤트).
                // 다시 놀려고 누른 탭이 이야기로 나가버리면 정반대 결과라 여기서도 막는다.
                onClick={(e) => e.stopPropagation()}
                aria-label="한 번 더 놀기"
                initial={reduced ? false : { opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 16 }}
                // 아동 터치 타깃 — 물리 ≥2cm(game-design 수치 기준). 76px ≈ 20mm
                className="grid h-[76px] w-[76px] place-items-center rounded-full
                           text-[hsl(var(--primary-foreground))]"
                style={{
                  backgroundColor: "hsl(var(--primary))",
                  // DESIGN.md §5 — 아이 대상 컬러 CTA는 컬러 그림자 허용
                  boxShadow: "0 6px 16px hsl(12 80% 60% / 0.4)",
                }}
              >
                {/* DESIGN.md §9 — 시스템 아이콘은 lucide 단일 세트 */}
                <RotateCcw size={34} strokeWidth={2.5} aria-hidden />
              </m.button>
            )}
          </m.div>
        )}
      </div>
    </div>
  );
};
