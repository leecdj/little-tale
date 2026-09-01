/**
 * [게임 여정] 무대 전환 셸 — 아이리스 → (시연) → 플레이 → 피날레 → 자동 복귀 (ADR-0016·0042)
 *
 * ## 왜 intro/outro 화면이 없는가 (2026-07-23 구조 개편)
 * 초기 셸은 데모 시절 "챗 연결을 정적으로 모사"하려고 intro/outro 말풍선 화면을 가졌다.
 * 실제 챗(companion)이 배선된 지금, 그 대역이 남아 **같은 사건을 두 화자가 두 번** 말했다:
 * 위기는 챗 위기 버블이 이미 말했고(음성 포함), 해결은 복귀 직후 챗 result가 말한다.
 * 그래서 셸은 서사를 말하지 않는다 — **말은 챗이, 행동은 게임이** (ADR-0016).
 * 제안은 챗의 한마디가, 승낙은 [게임하기] 버튼이 받는다(ADR-0042) — 셸은 열릴 뿐이다.
 *
 * ## 진입 — 중앙 아이리스 (ADR-0042, 2026-08-28)
 * 챗에서 [게임하기]를 누르면 화면 한가운데 점에서 원이 커지며 게임(시연 또는 플레이)이 드러난다.
 * 450ms(GAME_OPEN_MS), 열림 효과음 없음 — 도착의 소리는 게임 BGM 첫 마디다. 복귀는 sfxGameClose가 닫는다.
 * 옛 포털(카드 소멸·빛 고임·파문·종이 4초)은 편집장 결정으로 전부 걷었다. 카드는 더 이상 문이 아니다 —
 * 게임은 마운트 즉시 아이의 것이다(active는 demo에서만 false). 프리페치는 StoryStudio가 슬롯 턴 시작 때 끝낸다.
 * clip-path로 **게임 자체를 원 안에** 보이게 한다 — 옛 "clip-path 불가"(2026-07-25)는 덮개에 구멍을
 * 뚫는 그림에 한정된 말이었다. 여기는 덮개가 없다.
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
import { m, useReducedMotion } from "motion/react";
import { RotateCcw } from "lucide-react";
import confetti from "canvas-confetti";
import { sfxGameClose, unlockGameAudio } from "./gameAudio";
import { gameStageCopy } from "./gameStageCopy.ts";
import { confettiColors } from "@/lib/confettiColors";
import { glyphConfettiShapes } from "@/lib/confettiShapes";
import type { ObstacleArt, LureArt, SparkleArt, RhythmArt, EchoArt, CatchArt, LeafArt, SlideArt, GameVariantParams, GameSpriteKey } from "./gameAssets";
import { GAME_OPEN_MS, DEMO_START_DELAY_MS } from "./gameStageTiming";
import { GameIntroDemo } from "./GameIntroDemo";
import { shouldShowIntroDemo, type DemoGesture } from "./introDemo";


/**
 * `demo` — 마운트 직후, 아이 차례 직전에 조작을 한 번 보여주는 구간(1.8초).
 *   게임 세상은 이미 보이지만 **아직 돌지 않는다**(`active=false` 유지) — AI가 판을 대신
 *   플레이하지 않으므로 아이의 진행은 언제나 0에서 시작한다(2026-07-23 폐기 판정 준수).
 *   `introGesture`가 없으면 이 단계는 통째로 건너뛴다. 계약은 `introDemo.ts`.
 *   포털 phase는 ADR-0042로 사라졌다 — 진입 연출(아이리스)은 phase가 아니라 루트의 마운트 애니다.
 */
export type GameStagePhase = "demo" | "play" | "clear";

/**
 * 게임 컴포넌트가 지켜야 할 계약. 어떤 게임이든 이것만 지키면 무대에 올라간다.
 * ⚠️ 최소로 유지한다 — 2종째를 만들 때 실제로 필요한 것만 넓힌다(프레임 감사 권고).
 */
export type GameComponentProps = {
  onClear: () => void;
  onSkip: () => void;
  characterSrc?: string;
  /**
   * [영어 챗 P5] 이 판의 언어 — 셸이 그대로 내려 준다. 게임 대부분은 안 읽는다(무언극).
   * 읽는 것은 화면에 글자가 있는 게임뿐이다(미끄럼틀 플레어). 기본 없음 = 한국어.
   */
  language?: string;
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
   * [영어 챗 P5] 이 판을 어느 언어로 보여 줄까 — **서버가 정한 값**(`chatLanguage`)이 온다.
   *
   * 🔴 아이가 고른 `storyLanguage`를 넘기면 안 된다. `EN_CHAT`은 Edge 시크릿이라 프런트가
   *    모르고, 플래그 OFF일 때 챗은 한국어인데 게임 축하만 영어가 된다.
   * 없으면 한국어 — 데모 화면(`GameDemo.tsx`)·테스트는 옛 동작 그대로다.
   */
  language?: string;
  /**
   * 피날레 홀드가 끝나 이야기로 돌아가는 시점에 호출된다(자동 — 버튼 없음).
   * 스킵 시에도 호출된다. StoryStudio의 finishGame은 1회성 가드(D8)로 재발화에 안전하다.
   */
  onContinue?: () => void;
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

export const GameStage = ({ characterSrc, game: Game, obstacleArt, lureArt, sparkleArt, rhythmArt,
  echoArt, catchArt, leafArt, slideArt, variantParams, clearTone = "celebrate", language, onContinue,
  countTelemetry = true, introGesture = null }: GameStageProps) => {
  const reduced = useReducedMotion();
  // [ADR-0042] 문턱이 없다 — 마운트 순간 시연(있으면) 또는 플레이. 타이머로 기다리지 않는다.
  //   ⚠️ runId는 여기서 항상 0이다 — "한 번 더"는 handleReplay가 phase를 직접 play로 되돌리므로 시연이 두 번 뜨지 않는다.
  const [phase, setPhase] = useState<GameStagePhase>(() =>
    introGesture && shouldShowIntroDemo({ runId: 0, reduced }) ? "demo" : "play",
  );
  /** 다시 하기 세대 — 바뀌면 게임이 remount돼 처음부터 시작한다(A3) */
  const [runId, setRunId] = useState(0);
  /** "한 번 더"가 화면에 떴나 — 축하 뒤에 등장(REPLAY_REVEAL_MS) */
  const [replayShown, setReplayShown] = useState(false);
  const gentle = clearTone === "gentle";
  /** 이 화면의 글자 다섯 개 — 표는 `gameStageCopy.ts` 한 곳이다. */
  const copy = gameStageCopy(language);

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
    sfxGameClose();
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
    sfxGameClose();
    onContinue?.();
  }, [phase, onContinue]);

  // [ADR-0042] 문턱이 없다 — 마운트에서 하는 일은 오디오 언락뿐. 게임 BGM 지연도 없다(도착의 소리 = 첫 마디).
  useEffect(() => {
    unlockGameAudio();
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
      sfxGameClose();
      onContinue?.();
    }, CLEAR_HOLD_MS);
    return () => {
      window.clearTimeout(reveal);
      window.clearTimeout(t);
    };
  }, [phase, gentle, onContinue]);

  return (
    <m.div
      data-fx="iris-open"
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
      /**
       * 무대의 현재 국면을 **밖에서 읽을 수 있게** 내놓는다(`demo` · `play` · `clear`).
       * 🔴 이름에 `stage-`가 붙은 이유: `LureGame`·`RhythmGame`이 **자기 내부 값**을 `data-phase`로
       *    내놓고 있다(reviewer 경고 2026-08-30). 오늘은 조상이 먼저 잡혀 안전하지만, DOM이 한 번
       *    재배치되면 조용히 다른 값을 읽게 된다 — 이름을 갈라 그 사고를 원천에서 없앤다.
       * 소비자는 지금 `scripts/capture_game.mjs` 하나다 — 랜딩 시연은 «게임하는 부분만» 담아야 하는데
       * (편집장 2026-08-30 "게임 끝나는 부분도 짤려 있던데 … 게임하는 부분만"), 촬영이 이 값을 못 보면
       * 게임이 클리어된 뒤의 피날레까지 계속 찍는다. 실제로 «가을 큰 나무»가 그랬다.
       * 🔴 UI가 아니라 **표식**이다 — 위 `data-demo`·`data-fx`와 같은 계열이고, 스타일을 걸지 말 것.
       *    (클래스명으로 잡으면 마감을 고칠 때마다 촬영이 조용히 깨진다 — 그게 이 표식들의 존재 이유다.)
       */
      data-stage-phase={phase}
      // [ADR-0042] 아이리스 — 화면 한가운데 점에서 원이 커지며 게임이 드러난다. 끝 원 78%는 CSS circle()
      //   백분율 기준(대각선/√2)에서 모서리까지 70.7%를 덮는 최소값 + 여유. 애니 뒤 clip-path는 그대로 둔다 —
      //   화면 전체를 덮는 정적 원이라 비용이 없고, 값을 없애는 전환(none)은 보간이 안 된다.
      //   바닥은 무대와 같은 peach — 청크가 늦게 붙는 기기에서 원 안이 흰 크림으로 비치지 않게(2026-08-13 판정 유지).
      className="flex h-full w-full flex-col bg-[hsl(var(--peach))]"
      initial={reduced ? false : { clipPath: "circle(0% at 50% 50%)" }}
      animate={{ clipPath: "circle(78% at 50% 50%)" }}
      transition={reduced ? { duration: 0 } : { duration: GAME_OPEN_MS / 1000, ease: "easeOut" }}
    >
      <div className="relative flex-1">
        {/* 게임은 마운트 즉시 아이의 것이다(ADR-0042) — 로드 중 빈 화면이 아니라 대기 문구를 주고,
            실패는 GameErrorBoundary가 받는다. 이 래퍼에 transform을 걸지 않는다: 게임들이 탭 핸들러 안에서
            getBoundingClientRect를 읽으므로 조상 transform은 첫 탭 좌표를 어긋나게 한다. */}
        <div className="absolute inset-0">
        <Suspense
          fallback={
            <div className="flex h-full items-center justify-center">
              {/* --ink-soft는 어디에도 정의된 적 없는 유령 토큰이었다(hsl(var()) 무효 → 부모 색 상속).
                  보조 상태 문구의 정식 토큰인 muted-foreground로 교체 (배경은 :308 --background). */}
              <p className="text-lg font-bold text-muted-foreground">{copy.loading}</p>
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
          <Game key={runId} active={phase !== "demo"} onClear={handleClear} onSkip={handleSkip} characterSrc={characterSrc} obstacleArt={obstacleArt} lureArt={lureArt} sparkleArt={sparkleArt} rhythmArt={rhythmArt} echoArt={echoArt} catchArt={catchArt} leafArt={leafArt} slideArt={slideArt} variantParams={variantParams} language={language} />
        </Suspense>
        </div>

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
            language={language}
            /* [2026-08-28] 연기는 **아이리스가 다 열린 뒤**에 시작한다 — 450ms 열림 중에
               시연이 돌아 "들어가자마자 끝나는" 판이 있었다(편집장 관찰). reduced는 즉시. */
            startDelayMs={reduced ? 0 : DEMO_START_DELAY_MS}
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
                  {copy.clearGentle}
                  <GameGlyph name="heart" className="h-[1em] w-[1em] shrink-0" />
                </span>
              ) : copy.clear}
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
    </m.div>
  );
};
