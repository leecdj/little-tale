/**
 * [선택 반영 배경] 아이가 Q3에 고른 **목표**가 배경으로 보이게 하는 프런트 배선.
 * 설계: 2026-07-21 "선택 반영 배경 — 시스템 설계안 (A 풀)". gameSlots.ts 미러+가드 선례.
 *
 * ## 4축과 이 파일의 몫
 * 배경 = theme × seed(에피소드) × goal(아이가 Q3에 고름) × act(진행 3막). seed와 goal은 **다른 축**이다
 * (gameSlots.ts:8-10 — `family.goal.2`의 2는 goal 인덱스지 seed가 아니다). 이 파일은 프런트가
 * "어느 목표 분기(0/1)를 아이가 골랐나"를 **결정론적으로** 알아 배경 키를 만드는 일만 한다.
 *
 * ## 왜 프런트 미러인가 (D1)
 * 백엔드 `resolveGoalIndex`는 프런트에 없다. 엣지 배포 0·기존 gameSlots 선례를 따라 **프런트 미러
 * 테이블(GOAL_PAIR) + 가드 테스트**로 백엔드 `GOAL_PAIR_INDEX`와의 드리프트를 CI에서 막는다(SC4/R1).
 *
 * ## 절대 안 깨진다 (SC3)
 * goal 미정(Q3 전)·자유입력·리줌으로 optionId 소실·미매핑 시드 → 전부 base 씬으로 폴백. 최악이어도
 * "그 장소 배경"은 나온다(Stage 0 수준). 옵트인(SEEDS_WITH_GOAL_BG) 안 한 시드는 null → 호출부가
 * 기존 sceneKeyForActSeed 경로를 그대로 탄다(R5 하위호환).
 */
import {
  sceneIndexForSeed,
  actForQuestion,
  sceneKeyForActSeed,
  currentSceneIndex,
} from "./sceneProgress.ts";

type Answer = { question: string; answer: string; source?: string; optionId?: string };

/**
 * 목표쌍 미러 — key=`${theme}.${seed}`, 값=[g0 optionId, g1 optionId].
 * ⚠️ 백엔드 `GOAL_PAIR_INDEX`(companionPalette.ts)의 미러다. 불일치는 SC4 드리프트 가드가 CI에서 잡는다.
 * family.1 = 백엔드 GOAL_PAIR_INDEX.family[1]=[4,2] → goal.4(별 쿠키=g0)·goal.2(호랑이 인형=g1).
 */
export const GOAL_PAIR: Readonly<Record<string, readonly [string, string]>> = {
  // family — 백엔드 GOAL_PAIR_INDEX.family=[[0,1],[4,2],[5,3],[6,7]] 미러 (SC4 드리프트 가드가 강제).
  "family.0": ["family.goal.0", "family.goal.1"], // g0 깜짝 파티, g1 곰인형 구하기
  "family.1": ["family.goal.4", "family.goal.2"], // g0 별 쿠키, g1 호랑이 인형
  "family.2": ["family.goal.5", "family.goal.3"], // g0 무당벌레 구하기, g1 간식 배달
  "family.3": ["family.goal.6", "family.goal.7"], // g0 별님 소원, g1 별 조각 비밀
  // magic — GOAL_PAIR_INDEX 미등재(로테이션) → goalPairForSeed 실측 미러 (드리프트 가드가 강제).
  "magic.0": ["magic.goal.0", "magic.goal.1"], // g0 아기 별, g1 요정
  "magic.1": ["magic.goal.1", "magic.goal.2"], // g0 요정, g1 소원 꽃
  "magic.2": ["magic.goal.2", "magic.goal.3"], // g0 소원 꽃, g1 커다란 문
  "magic.3": ["magic.goal.3", "magic.goal.0"], // g0 커다란 문, g1 아기 별
  // friendship — 백엔드 GOAL_PAIR_INDEX.friendship=[[0,1],[2,4],[5,3],[6,7]] 미러. 배경은 사람 친구를 상징·사물로.
  "friendship.0": ["friendship.goal.0", "friendship.goal.1"], // g0 손잡기, g1 친구 웃게
  "friendship.1": ["friendship.goal.2", "friendship.goal.4"], // g0 모래성, g1 세 번째 친구
  "friendship.2": ["friendship.goal.5", "friendship.goal.3"], // g0 팀에 껴 주기, g1 간식 나누기
  "friendship.3": ["friendship.goal.6", "friendship.goal.7"], // g0 다친 새, g1 돗자리 주인
  // nature — 백엔드 GOAL_PAIR_INDEX.nature=[[0,1],[4,2],[3,5],[6,7]] 미러. 목표 전부 동물·식물·사물.
  "nature.0": ["nature.goal.0", "nature.goal.1"], // g0 네잎클로버, g1 아기 새 둥지
  "nature.1": ["nature.goal.4", "nature.goal.2"], // g0 소원 꽃 깨우기, g1 반딧불이
  "nature.2": ["nature.goal.3", "nature.goal.5"], // g0 단풍잎 왕관, g1 아기 부엉이
  "nature.3": ["nature.goal.6", "nature.goal.7"], // g0 고슴도치, g1 황금빛 나무
  // adventure — 백엔드 GOAL_PAIR_INDEX.adventure=[[0,1],[1,2],[3,4],[5,6]] 미러 (s0·s1이 goal.1 공유 = 체호프 연쇄).
  "adventure.0": ["adventure.goal.0", "adventure.goal.1"], // g0 보물 찾기, g1 아기 토끼 구출
  "adventure.1": ["adventure.goal.1", "adventure.goal.2"], // g0 토끼 집 데려다주기, g1 무지개 폭포
  "adventure.2": ["adventure.goal.3", "adventure.goal.4"], // g0 지도 조각 모으기, g1 연 되찾기
  "adventure.3": ["adventure.goal.5", "adventure.goal.6"], // g0 수정 방 찾기, g1 반짝돌 찾기
  // growth — GOAL_PAIR_INDEX 미등재, goalPairs(시드순 [0,1]·[2,3]·[4,5]·[6,7]) 미러. 자기성취형 = 사물·흔적으로 표현.
  "growth.0": ["growth.goal.0", "growth.goal.1"], // g0 책 읽기, g1 이야기 만들기
  "growth.1": ["growth.goal.2", "growth.goal.3"], // g0 노래하기, g1 춤추기
  "growth.2": ["growth.goal.4", "growth.goal.5"], // g0 찰흙 인형, g1 그림 그리기
  "growth.3": ["growth.goal.6", "growth.goal.7"], // g0 두발자전거, g1 언덕 끝까지
};

/**
 * 목표별 배경 자산이 **저작·배포된** 시드만. 여기 있는 시드만 목표 배경(`s{seed}-g{branch}-a{act}`)을
 * 쓰고, 나머지는 bgKeyFor가 null → 기존 경로(무변경). GOAL_PAIR는 매핑 정보(미러), 이 Set은 자산 게이트 —
 * 롤아웃 중 둘이 잠시 벌어질 수 있어 분리한다(자산 결손 시 미배포 시드를 안 켠다). Phase 2에서 자산이
 * 붙는 대로 확장. 일관성(이 Set ⊆ GOAL_PAIR 키)은 가드 테스트가 강제한다.
 */
export const SEEDS_WITH_GOAL_BG: ReadonlySet<string> = new Set<string>([
  "family.0", "family.1", "family.2", "family.3", // family 테마 전 시드 목표 배경 배포됨
  "magic.0", "magic.1", "magic.2", "magic.3", // magic 테마 전 시드
  "friendship.0", "friendship.1", "friendship.2", "friendship.3", // friendship 테마 전 시드
  "nature.0", "nature.1", "nature.2", "nature.3", // nature 테마 전 시드
  "adventure.0", "adventure.1", "adventure.2", "adventure.3", // adventure — base 씬 결손 해소 후 저작(2026-07-21)
  "growth.0", "growth.1", "growth.2", "growth.3", // growth — 6테마×4시드 전량 완성
]);

/** seed 정규화 — sceneIndexForSeed·백엔드 GOAL_PAIR_INDEX와 동일하게 ((s%4)+4)%4로 0-3에 매핑. */
function normSeed(seed: number): number {
  return ((Math.trunc(seed) % 4) + 4) % 4;
}

/** seed의 도입 씬 키(문자열) — 없으면 null(미매핑 테마). base = sceneIndexForSeed. */
function baseSceneKey(theme: string, seed: number): string | null {
  const base = sceneIndexForSeed(theme, seed);
  return base == null ? null : String(base);
}

/**
 * 아이가 고른 목표 optionId를 이 시드의 목표쌍과 대조 → 분기 0|1, 판정 불가면 null.
 * answers 어디에 있든(질문 인덱스에 의존 안 함) 목표쌍 id와 일치하는 optionId 하나를 찾는다.
 */
export function goalBranch(theme: string, seed: number, answers: Answer[]): 0 | 1 | null {
  const pair = GOAL_PAIR[`${theme}.${normSeed(seed)}`];
  if (!pair) return null;
  for (const a of answers) {
    if (a.optionId === pair[0]) return 0;
    if (a.optionId === pair[1]) return 1;
  }
  return null;
}

/**
 * 이 theme·seed·질문에서 보여줄 배경 씬 키(sceneBgSrcForScene에 그대로 넣는 문자열), 또는 null.
 * - 옵트인 안 한 시드 → null (호출부가 sceneKeyForActSeed ?? currentSceneIndex 기존 경로).
 * - act1(도입) → base 씬(목표-중립, D2). family.1은 옛 시간대 변형(`3-a1`)이 아니라 base(`3`)로 덮는다.
 * - act2/act3 → 고른 목표면 `s{seed}-g{branch}-a{act}`, 판정 불가면 base(SC3 폴백).
 */
export function bgKeyFor(
  theme: string,
  seed: number,
  answers: Answer[],
  question: number,
): string | null {
  const s = normSeed(seed);
  if (!SEEDS_WITH_GOAL_BG.has(`${theme}.${s}`)) return null;
  const base = baseSceneKey(theme, s);
  if (base == null) return null; // 미매핑 방어 (실무상 옵트인 시드는 매핑돼 있음)
  const act = actForQuestion(question);
  if (act === 1) return base; // 도입 = base 재사용 (목표 미정)
  const branch = goalBranch(theme, s, answers);
  if (branch === null) return base; // SC3: 판정 불가 = 안전 폴백
  return `s${s}-g${branch}-a${act}`;
}

/**
 * 지금 **무대에 깔려 있어야 할 배경 키** — 3단 폴백의 단일 소스.
 *
 * ## 왜 함수로 뽑았나 (2026-08-01)
 * 이 3단 식은 채팅 무대(StageBackdrop)에만 있었고, 피날레 풀스크린은 `sceneIndex`(=5)를
 * 그대로 배경 키로 썼다. 그 결과 아이가 Q3에 고른 목표로 갈린 무대에서 이야기를 끝냈는데
 * **피날레만 테마 기본 씬5로 튕겨** 다른 장소에서 책이 태어났다("무대 진행과 이어짐"이라는
 * SceneInterstitial 주석의 약속이 실제로는 지켜지지 않았다 — CEO 실사용 2026-08-01).
 *
 * 두 화면이 같은 함수를 읽으면 배경이 구조적으로 어긋날 수 없다.
 *
 * 폴백 순서(기존 동작 그대로):
 *   ① bgKeyFor — 옵트인 시드의 **목표 반영** 배경
 *   ② sceneKeyForActSeed — 시드 매칭 씬(3막)
 *   ③ currentSceneIndex — 질문 순환(R5 하위호환)
 */
export function stageSceneKey(input: {
  theme: string;
  seed: number;
  answers: Answer[];
  question: number;
}): number | string {
  const theme = input.theme || "adventure";
  return (
    bgKeyFor(theme, input.seed, input.answers, input.question) ??
    sceneKeyForActSeed(theme, input.seed, input.question) ??
    currentSceneIndex(input.question)
  );
}
