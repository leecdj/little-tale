/**
 * [게임화 1단계] 장면 진행 규칙 — 스펙 §3.4·§3.5
 * SCENES_SPROUT 계약: 10문항 = 5장면×2턴 → 짝수 질문 답변 = 장면 완성.
 */

/** 방금 답한 질문이 장면을 완성했으면 sceneIndex(1~5), 아니면 null */
export function completedSceneIndex(answeredQuestion: number): number | null {
  if (answeredQuestion < 2 || answeredQuestion > 10 || answeredQuestion % 2 !== 0) return null;
  return answeredQuestion / 2;
}

/**
 * [보상 순간] 조각 하나가 날아가는 «계획» — 순수.
 *
 * 🔴 이 함수가 따로 있는 이유가 사고 하나다(검수 FAIL 2026-09-30, 두 번).
 *    무대(매 질문 모드)에서 조각 번호를 `ceil(질문/2)` 로 올렸더니 **Q9 과 Q10 이 둘 다 5** 가 됐다.
 *    그런데 「책 탄생」이 «조각 번호가 5인가»에 걸려 있어서 **Q9 에서 피날레가 터질 뻔했다.**
 *    한 번 고쳤다고 믿었는데 내가 고친 것은 `interstitialOpenRef`(완료멘트 지연용)였고,
 *    인터스티셜을 실제로 여는 `landPiece` 의 `landed >= 5` 는 그대로였다 —
 *    **증상은 맞게 진단하고 엉뚱한 곳을 고쳤다.**
 *    그래서 「몇 번째 조각인가」와 「이게 마지막인가」를 **다른 값으로 갈라** 여기 못박는다.
 *    페이지 컴포넌트 안에 두면 다음에도 타입체크·기존 테스트가 멀쩡해 보인다.
 */
export interface MomentPlan {
  /** 색·화려함을 정하는 조각 번호 1~5. 매 질문 모드에서는 Q9·Q10 이 둘 다 5다. */
  sceneIndex: number;
  /** 착지 칸 0~9 — 무대 보드. null 이면 옛 보석 5개 트래커 자리. */
  slotIndex: number | null;
  /** 🔴 «이 착지가 마지막인가» — 책 탄생이 여기 걸린다. sceneIndex===5 와 다르다. */
  finale: boolean;
}

/**
 * 답한 질문 → 조각 계획. `everyTurn`(살아 있는 무대)이면 매 질문, 아니면 짝수 질문만.
 * null = 이번 질문엔 조각이 안 난다.
 */
export function planMoment(answeredQuestion: number, everyTurn: boolean): MomentPlan | null {
  if (everyTurn) {
    if (answeredQuestion < 1 || answeredQuestion > 10) return null;
    return {
      sceneIndex: Math.min(5, Math.ceil(answeredQuestion / 2)),
      slotIndex: answeredQuestion - 1,
      /* 🔴 질문 번호로 잠근다 — 조각 번호로 잠그면 Q9 이 통과한다. */
      finale: answeredQuestion === 10,
    };
  }
  const sc = completedSceneIndex(answeredQuestion);
  if (sc == null) return null;
  return { sceneIndex: sc, slotIndex: null, finale: sc === 5 };
}

/** 풀스크린 인터스티셜은 피날레(5번째 장면)만 — 중간 장면은 리액션만 (수집음은 2aee8d9에서 제거, 사용자 확정) */
export function postAnswerPresentation(answeredQuestion: number): "reaction" | "interstitial" {
  return completedSceneIndex(answeredQuestion) === 5 ? "interstitial" : "reaction";
}

/** 진행 중 장면(1~5) — 무대 배경·플립 키. completedSceneIndex(완성 판정)와 별개. */
export function currentSceneIndex(question: number): number {
  return Math.min(5, Math.max(1, Math.ceil(question / 2)));
}

/**
 * [Stage 0 · 시드 매칭 배경] 시드 → 매칭 씬 인덱스 룩업 (6테마 씬 육안 감사, 2026-07-20).
 * 대부분 테마의 씬2~5가 이미 팔레트 4개 시드 장소를 그리고 있다 — 그래서 질문-순환(모든 장소를 훑음) 대신
 * 시드로 고정하면 배경이 그 이야기의 실제 장소와 어긋나지 않는다. 균일 공식이 아니라 감사 기반 룩업이다.
 * 결손 보강(2026-07-21): adventure 초록언덕·growth 4곳을 씬 6+ 신규 파일로 저작(`scripts/bg-pipeline/bg_base_scenes.mjs`
 * 콘티 단일소스) — 6테마 전량 매핑. 씬 6+는 질문-순환(1~5 클램프) 밖이라 시드 경로(문자열 키)로만 나온다.
 */
const SEED_SCENE_MAP: Record<string, readonly [number, number, number, number]> = {
  adventure: [1, 5, 6, 3], // 시드: 산책길, 시냇가, 초록 언덕(신규 6), 깜깜 동굴
  magic: [5, 3, 2, 4],
  family: [2, 3, 4, 5],
  friendship: [1, 2, 3, 4],
  nature: [1, 2, 3, 4],
  growth: [6, 7, 8, 9], // 시드: 도서관, 작은 무대, 미술 교실, 자전거 동산 (전부 신규 저작)
};

/**
 * 그 테마의 시드 배경 전부(= 그 테마에서 이야기가 시작될 수 있는 «곳»의 목록).
 * 랜딩이 "테마마다 배경 몇 곳"을 **세기 위해** 쓴다 — 숫자를 랜딩에 적어 두면 배경을
 * 늘렸을 때 랜딩만 옛 숫자로 남는다. 미매핑 테마는 빈 배열.
 */
export function seedScenesForTheme(theme: string): readonly number[] {
  return SEED_SCENE_MAP[theme] ?? [];
}

/** theme + variationSeed(0~3, 범위 밖은 ((s%4)+4)%4로 정규화) → 매칭 씬(1~5). 미매핑 테마는 null. */
export function sceneIndexForSeed(theme: string, variationSeed: number): number | null {
  const map = SEED_SCENE_MAP[theme];
  if (!map) return null;
  const idx = ((Math.trunc(variationSeed) % 4) + 4) % 4;
  return map[idx];
}

/**
 * [Stage 1 · 3막 진행] 질문 → 3막(1~3). 전환점 Q1/Q4/Q8 (비트: 도입 / 목표 정해진 뒤 / 절정).
 * act2가 기존 씬(감사 매칭)이고, act1(도입)·act3(절정)은 같은 장소의 다른 순간.
 */
export function actForQuestion(question: number): 1 | 2 | 3 {
  if (question <= 3) return 1;
  if (question <= 7) return 2;
  return 3;
}

/**
 * 3막 시간대 변형(`-a{act}`)이 저작된 `{theme}-{scene}` 집합. **현재 비어 있음.**
 * family-3의 시간대 변형(`family-3-a1/a3`)은 자산이 저작된 적 없고, "선택 반영 배경"(2026-07-21)이
 * 축을 시간대→목표로 바꿔 폐기했다 — family.1은 backgroundSlots.ts의 goal 배경(`s1-g{0,1}-a{2,3}`)이
 * 담당한다. 문자열 키 메커니즘(sceneBgSrcForScene·actForQuestion)만 승계했다. 미래에 순수 시간대
 * 변형을 저작하면 여기 등록하면 다시 켜진다.
 */
const SCENES_WITH_ACTS = new Set<string>();

/**
 * seed-매칭 씬의 3막 "씬 키"(sceneBgSrcForScene에 그대로 넣는 문자열):
 * - act2 또는 act 미저작 씬 → base 숫자 문자열(예: "3") = 기존 씬 재사용
 * - act 저작 씬의 act1/act3 → `{base}-a{act}`(예: "3-a1")
 * - 미매핑 테마(adventure/growth) → null → 호출부가 currentSceneIndex 순환으로 폴백
 */
export function sceneKeyForActSeed(
  theme: string,
  variationSeed: number,
  question: number,
): string | null {
  const base = sceneIndexForSeed(theme, variationSeed);
  if (base == null) return null;
  const act = actForQuestion(question);
  if (act === 2 || !SCENES_WITH_ACTS.has(`${theme}-${base}`)) return String(base);
  return `${base}-a${act}`;
}

/** 테마 단위 배경 벽지: /assets/scenes/{theme}.webp — 씬별 파일이 없을 때의 폴백 (ADR-0008) */
export function sceneBgSrc(theme: string): string {
  return `/assets/scenes/${theme || "adventure"}.webp`;
}

/**
 * 씬별 배경 벽지: /assets/scenes/{theme}-{sceneIndex}.webp (ADR-0008 — 2026-07-13 폐기를 재오픈, 2026-07-14 사용자 확정).
 * 원칙: 장소·사물 묘사가 아니라 같은 테마 세계의 **분위기 진행**(아침→출발→어스름→절정→노을)만 —
 * 시드·선택에 따라 이야기 장소가 달라도 어긋나지 않는다. 파일 없으면 StageBackdrop이 테마 1장으로 폴백.
 */
export function sceneBgSrcForScene(theme: string, scene: number | string): string {
  // 숫자면 1~5 클램프(기존 동작), 문자열 키(예: "3-a1")면 그대로 — Stage 1 3막 변형.
  const key = typeof scene === "number" ? Math.min(5, Math.max(1, scene)) : scene;
  return `/assets/scenes/${theme || "adventure"}-${key}.webp`;
}

/**
 * 씬별 배경 «영상» — /assets/scenes/{theme}-{sceneIndex}.mp4.
 *
 * 그림과 **같은 이름, 확장자만 다르다** — 조회가 그대로 되고, 영상이 없는 씬은 자연히 그림으로 남는다.
 * 🔴 모든 씬에 영상이 있지는 않다(2026-09-27 기준 nature-1·adventure-1·magic-5 셋뿐).
 *    그래서 호출부는 «있으면 쓰고 없으면 그림»이어야 하며, 없는 것을 에러로 보지 않는다.
 */
export function sceneBgVideoForScene(
  theme: string,
  scene: number | string,
  /**
   * 🔴 데스크탑(가로) 변형을 달라는 것. 그림이 `-wide.webp` 로 갈리는 것과 **같은 축**이다.
   *    이게 없으면 데스크탑에서 «가로 그림 위에 세로 영상»이 얹힌다 — 3:4 영상을 16:9 칸에
   *    object-cover 로 채우면 **세로의 41%만** 보여서, 아래 가로 그림 대비 2.4배 확대된
   *    가운데 띠가 된다(구도가 아예 다르다). 실측 비율: 세로 864×1184 / 가로 2752×1536.
   */
  wide = false,
): string {
  const key = typeof scene === "number" ? Math.min(5, Math.max(1, scene)) : scene;
  return `/assets/scenes/${theme || "adventure"}-${key}${wide ? "-wide" : ""}.mp4`;
}

/**
 * 씬별 배경 — 데스크탑(가로 16:9) 변형: /assets/scenes/{theme}-{sceneIndex}-wide.webp.
 * 기본 {theme}-{n}.webp는 모바일(세로 3:4). StageBackdrop의 <picture>가 화면폭으로 서빙.
 * 한 장으론 모바일·데스크탑 세로/가로 요구가 정반대라 둘 다 최대 선명 불가 → 화면별 에셋 분리.
 */
export function sceneBgSrcForSceneWide(theme: string, scene: number | string): string {
  const key = typeof scene === "number" ? Math.min(5, Math.max(1, scene)) : scene;
  return `/assets/scenes/${theme || "adventure"}-${key}-wide.webp`;
}

/** 다음 씬 배경 프리로드 경로 — 전환 순간 팝/공백 방지용. 마지막 씬이면 null. */
export function nextSceneBgSrc(theme: string, sceneIndex: number): string | null {
  if (sceneIndex >= 5) return null;
  return sceneBgSrcForScene(theme, sceneIndex + 1);
}

/**
 * 배경 src 선택 — **씬-우선**(에셋 배포 완료 후 정책, 2026-07-15).
 * 씬 파일이 로드 실패가 아니면 곧장 씬을 쓴다 → 초기 렌더에서 옛 테마 1장을 먼저 보였다가
 * 씬으로 크로스페이드하는 "테마-플래시"가 사라진다(사용자 발견). 씬 실패 시에만 테마 1장,
 * 테마마저 실패면 null(루트 그라데이션).
 */
export function pickBackdropSrc(
  sceneSrc: string,
  themeSrc: string,
  sceneFailed: boolean,
  themeFailed: boolean,
): string | null {
  if (!sceneFailed) return sceneSrc;
  return themeFailed ? null : themeSrc;
}

const ORDINALS = ["첫", "두", "세", "네", "다섯"] as const;
/** 영어 서수 — 어휘 목록 안에 있는 말만 쓴다(first~fifth는 명세 5항 «서수» 제외 대상). */
const ORDINALS_EN = ["first", "second", "third", "fourth", "fifth"] as const;

/**
 * 조각을 모았을 때의 한 줄. `language`가 `en`이면 영어, 나머지는 한국어.
 * ⚠️ 언어는 **서버가 정한 값**(`chatLanguage`)이지 아이가 고른 값이 아니다 — 플래그를 프런트가 모른다.
 */
export function fragmentMessage(sceneIndex: number, language?: string): string {
  if (language === "en") return `You got the ${ORDINALS_EN[sceneIndex - 1]} story piece!`;
  return `${ORDINALS[sceneIndex - 1]} 번째 이야기 조각을 모았어!`;
}
