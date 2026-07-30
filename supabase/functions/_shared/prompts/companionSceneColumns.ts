/**
 * companionSceneColumns.ts — [T7 이미지 결정론] 페이지별 고정 배경(scenery)·소품(props) 컬럼.
 *
 * 왜: 페이지 이미지는 매 호출 독립 생성이라, 프롬프트가 무대 *이름*("고소한 부엌")만 앵커하면
 *   소품(냉장고 등)의 시각 디자인을 Gemini가 페이지마다 재창작한다 — CEO 실관측(2026-07-30):
 *   "냉장고에 호랑이" 에피소드에서 냉장고가 페이지마다 바뀜. 캐릭터 락과 같은 원리로,
 *   **매 페이지 동일한 고정 디스크립션 문자열**을 주입하는 것이 페이지 간 일관성의 유일한 수단이다.
 *
 * 계약:
 *   - 키·구조는 companionBookProse.BOOK_BODY와 동일: [theme][seed][branch(bi)] — 단, 페이지는 1..20 전체.
 *   - 값은 EN(이미지 프롬프트 소비 전용 — 산문·챗에 노출 안 됨).
 *   - scenery = 무대의 벽·빛·분위기(소품 디자인은 여기 쓰지 않는다 — 이중 서술 충돌 방지).
 *   - props  = "이름 — 공식 디자인" 줄. 디자인은 상수로 한 번 정의해 전 페이지 동일 문자열 재사용
 *     (드리프트의 반대 = 문자열 동일성). 페이지별로는 등장 여부·위치 꼬리표만 달라진다.
 *   - 미저작 에피소드는 null → SceneSpec에 컬럼 미탑재 → 프롬프트 현행 유지(무회귀).
 *
 * 확장(S2): 6테마 × 시드 4 × 분기 2 = 48 에피소드 전수 저작 + CEO 검수 표 — 이 파일에 누적한다.
 */

export type SceneColumnsRow = { scenery?: string; props?: string[] };
/** 페이지 1..20 → 고정 컬럼. 저작 에피소드는 전 페이지 채우는 것이 원칙(빈 페이지 = 그 페이지만 현행). */
export type EpisodeSceneColumns = Partial<Record<number, SceneColumnsRow>>;

// ── family 시드1(고소한 부엌) 공용 무대·소품 상수 ──
// 무대: 빛·벽·가구 톤만 — 소품 디자인 금지(props가 단일 진실).
const KITCHEN_DAY =
  "a cozy home kitchen in soft morning daylight — warm cream walls, light-wood cabinets and counter, " +
  "a window above the counter with a small potted herb on the sill";
const KITCHEN_DUSK =
  "a cozy home kitchen at dusk — warm cream walls, light-wood cabinets and counter, " +
  "soft orange evening light glowing through the window above the counter";

// 소품 공식 디자인 — 문자열 동일성이 곧 일관성. 수정 시 전 페이지에 동시 반영된다.
const FRIDGE =
  "the refrigerator — one tall mint-green refrigerator with rounded corners, two vertical silver handles, " +
  "and a small red heart-shaped magnet on the upper door, standing against the back wall";
// ⚠️ 규칙: cast(초상 락)가 소유한 대상은 props에 넣지 않는다 — 이중 서술 충돌 + "cast 외 무단 등장 금지"
//   계약 위반. family s1 B분기의 호랑이 인형은 helpee(초상 참조+사이드 락)라 B 테이블엔 없다.
//   A분기는 helpee 미배정이라 인형이 순수 소품 — 디자인 표현은 팔레트 trait(주황 바탕·까만 줄무늬·
//   크림색 배와 볼·통통·단추 눈)와 동일하게 맞춰 두 분기의 인형이 같은 개체로 보이게 한다.
const TIGER =
  "the tiger plush doll — small and soft, orange fur with black stripes, cream belly and cheeks, " +
  "a chubby round body, black button eyes, and a gentle stitched smile";
const TIGER_ON_FRIDGE = `${TIGER} (perched on top of the refrigerator)`;
const CUTTERS = "the cookie cutters — shiny silver star-shaped cookie cutters lined up on an open wooden shelf";
const BOWL = "the mixing bowl — one big cream ceramic bowl holding pale-yellow dough";
const FLOUR = "the flour bag — a white paper flour bag with a simple blue label";
const OVEN = "the oven — a built-in oven under the counter with a round glass window and one red knob";
const MITTS = "the oven mitts — a pair of plain yellow quilted oven mitts";
const COOKIES = "the star cookies — golden-brown star-shaped cookies";
const CHAIR = "the cushion chair — a small child-size chair with a soft peach cushion";

// ── family 시드1 A분기(별 쿠키 굽기 — 위기: 오븐 타이머 실종) ──
// ⚠️ p10-13의 오븐 타이머와 %SOL1_ACT% 아이템은 챗 선택 변수라 정적 고정 불가 — cast/action이 담당.
const FAMILY_S1_A_COLS: EpisodeSceneColumns = {
  1: { scenery: KITCHEN_DAY, props: [FRIDGE, CUTTERS, OVEN] },
  2: { scenery: KITCHEN_DAY, props: [BOWL, FLOUR, FRIDGE] },
  3: { scenery: KITCHEN_DAY, props: [FRIDGE, TIGER_ON_FRIDGE, CUTTERS] },
  4: { scenery: KITCHEN_DAY, props: [FRIDGE, TIGER_ON_FRIDGE] },
  5: { scenery: KITCHEN_DAY, props: [CUTTERS, FRIDGE, TIGER_ON_FRIDGE] },
  6: { scenery: KITCHEN_DAY, props: [FRIDGE, TIGER_ON_FRIDGE] },
  7: { scenery: KITCHEN_DAY, props: [BOWL, FLOUR, FRIDGE, TIGER_ON_FRIDGE] },
  8: { scenery: KITCHEN_DAY, props: [FLOUR, FRIDGE, TIGER_ON_FRIDGE] },
  9: { scenery: KITCHEN_DAY, props: [BOWL, CUTTERS, FRIDGE, TIGER_ON_FRIDGE] },
  10: { scenery: KITCHEN_DAY, props: [OVEN, FRIDGE, TIGER_ON_FRIDGE] },
  11: { scenery: KITCHEN_DAY, props: [OVEN, FRIDGE, TIGER_ON_FRIDGE] },
  12: { scenery: KITCHEN_DAY, props: [OVEN, FRIDGE, TIGER_ON_FRIDGE] },
  13: { scenery: KITCHEN_DAY, props: [OVEN, FRIDGE, TIGER_ON_FRIDGE] },
  14: { scenery: KITCHEN_DAY, props: [OVEN, FRIDGE, TIGER_ON_FRIDGE] },
  15: { scenery: KITCHEN_DAY, props: [OVEN, MITTS, FRIDGE, TIGER_ON_FRIDGE] },
  16: { scenery: KITCHEN_DAY, props: [OVEN, COOKIES, MITTS] },
  17: { scenery: KITCHEN_DAY, props: [COOKIES, FRIDGE, TIGER_ON_FRIDGE] },
  18: { scenery: KITCHEN_DUSK, props: [COOKIES, TIGER, FRIDGE] },
  19: { scenery: KITCHEN_DUSK, props: [COOKIES, TIGER, FRIDGE] },
  20: { scenery: KITCHEN_DUSK, props: [COOKIES, TIGER, FRIDGE] },
};

// ── family 시드1 B분기(호랑이 인형 구출 — 위기: 냉장고 위에서 낙하) ──
// 호랑이 인형 = helpee(cast·초상 락 소유) → props에서 제외(위 규칙). 위치·낙하는 action이 담당.
const FAMILY_S1_B_COLS: EpisodeSceneColumns = {
  1: { scenery: KITCHEN_DAY, props: [FRIDGE, CUTTERS, OVEN] },
  2: { scenery: KITCHEN_DAY, props: [BOWL, FLOUR, FRIDGE] },
  3: { scenery: KITCHEN_DAY, props: [FRIDGE, CUTTERS] },
  4: { scenery: KITCHEN_DAY, props: [FRIDGE] },
  5: { scenery: KITCHEN_DAY, props: [FRIDGE] },
  6: { scenery: KITCHEN_DAY, props: [FRIDGE] },
  7: { scenery: KITCHEN_DAY, props: [FRIDGE] },
  8: { scenery: KITCHEN_DAY, props: [FLOUR, FRIDGE] },
  9: { scenery: KITCHEN_DAY, props: [FRIDGE] },
  10: { scenery: KITCHEN_DAY, props: [FRIDGE] },
  11: { scenery: KITCHEN_DAY, props: [FRIDGE] },
  12: { scenery: KITCHEN_DAY, props: [FRIDGE] },
  13: { scenery: KITCHEN_DAY, props: [FRIDGE] },
  14: { scenery: KITCHEN_DAY, props: [FRIDGE] },
  15: { scenery: KITCHEN_DAY, props: [CHAIR, FRIDGE] },
  16: { scenery: KITCHEN_DAY, props: [CHAIR, FRIDGE] },
  17: { scenery: KITCHEN_DAY, props: [CHAIR, FRIDGE] },
  18: { scenery: KITCHEN_DUSK, props: [OVEN, COOKIES] },
  19: { scenery: KITCHEN_DUSK, props: [COOKIES, FRIDGE] },
  20: { scenery: KITCHEN_DUSK, props: [FRIDGE] },
};

// [theme][seed] → [bi0, bi1] — bookBodyProseFor와 동일 키잉
const SCENE_COLUMNS: Record<string, Record<number, Array<EpisodeSceneColumns | null>>> = {
  family: {
    1: [FAMILY_S1_A_COLS, FAMILY_S1_B_COLS],
  },
};

/** 저작된 에피소드의 페이지 컬럼 테이블 — 미저작이면 null(현행 프롬프트 유지). */
export function sceneColumnsFor(theme: string, seed: number, branch: number): EpisodeSceneColumns | null {
  return SCENE_COLUMNS[theme]?.[seed]?.[branch] ?? null;
}
