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
const KITCHEN_NIGHT =
  "the cozy home kitchen at night — warm cream walls and light-wood cabinets sunk in shadow, " +
  "the window above the counter gone dark, only one small light still on";
// 부엌은 방 하나뿐이라 **장소가 아니라 보는 자리**가 무대를 바꾼다 — 조리대·오븐 벽·냉장고 앞·식탁.
const KITCHEN_COUNTER =
  "close in at the kitchen counter — the light-wood worktop filling the lower frame, " +
  "cabinet doors and the herb-pot window right behind, the rest of the room out of view";
const KITCHEN_COUNTER_FLOURY =
  "close in at the kitchen counter with flour spilled underfoot — the light-wood worktop above, " +
  "a dusting of white powder across the floorboards catching the light";
const KITCHEN_SHELF =
  "looking up at the open kitchen shelf — light-wood shelving high on the warm cream wall, " +
  "the ceiling close above and the counter far below";
const KITCHEN_OVEN_WALL =
  "down at the oven wall of the kitchen — the built-in oven under the light-wood counter filling the frame, " +
  "warm cream cabinet doors either side, the floor close and shining";
const KITCHEN_OVEN_SMOKE =
  "down at the oven wall of the kitchen with thin grey smoke curling out — the built-in oven glowing orange " +
  "behind its round glass, the air above it hazy and the cabinets dimmed";
const KITCHEN_FRIDGE_UP =
  "looking steeply up the front of the tall refrigerator — the cream ceiling close above it, " +
  "the top of the fridge in deep shadow, the kitchen floor far below";
const KITCHEN_FRIDGE_TOP =
  "up level with the top of the refrigerator — the dusty flat top edge-on in the foreground, " +
  "the kitchen counter and floor small and far below, the ceiling very close";
const KITCHEN_TABLE =
  "at the kitchen table — a round light-wood table filling the frame, " +
  "cream walls and cabinets soft and out of focus behind it";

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
const FLOUR = "the flour bag — a white paper flour bag with a simple blue stripe across the middle";
const OVEN = "the oven — a built-in oven under the counter with a round glass window and one red knob";
const MITTS = "the oven mitts — a pair of plain yellow quilted oven mitts";
const COOKIES = "the star cookies — golden-brown star-shaped cookies";
const CHAIR = "the cushion chair — a small child-size chair with a soft peach cushion";

// ── family 시드1 A분기(별 쿠키 굽기 — 위기: 오븐이 탄다) ──
// 부엌 한 방이라 **보는 자리**로 무대를 나눈다: 식탁(p1-2) → 선반·냉장고 올려다봄(p3-5) →
// 조리대 반죽(p6-7) → 오븐 벽·연기(p8-10) → 식탁 접시(p11-12) → 저녁·밤(p13-15).
// ⚠️ 오븐 타이머와 %SOL1_ACT% 아이템은 챗 선택 변수라 정적 고정 불가 — cast/action이 담당.
const FAMILY_S1_A_COLS: EpisodeSceneColumns = {
  1: { scenery: KITCHEN_DAY, props: [FRIDGE, CUTTERS, OVEN] },
  2: { scenery: KITCHEN_DAY, props: [BOWL, FLOUR, FRIDGE] },
  3: { scenery: KITCHEN_SHELF, props: [CUTTERS] },
  4: { scenery: KITCHEN_FRIDGE_UP, props: [FRIDGE, TIGER_ON_FRIDGE] },
  5: { scenery: KITCHEN_FRIDGE_UP, props: [FRIDGE, TIGER_ON_FRIDGE] },
  6: { scenery: KITCHEN_FRIDGE_UP, props: [FRIDGE, TIGER_ON_FRIDGE] },
  7: { scenery: KITCHEN_COUNTER, props: [BOWL, FLOUR] },
  8: { scenery: KITCHEN_COUNTER_FLOURY, props: [BOWL, FLOUR] },
  9: { scenery: KITCHEN_COUNTER_FLOURY, props: [BOWL, FLOUR] },
  10: { scenery: KITCHEN_OVEN_WALL, props: [OVEN, CUTTERS] },
  11: { scenery: KITCHEN_OVEN_SMOKE, props: [OVEN] },
  12: { scenery: KITCHEN_OVEN_SMOKE, props: [OVEN] },
  13: { scenery: KITCHEN_OVEN_SMOKE, props: [OVEN] },
  14: { scenery: KITCHEN_OVEN_SMOKE, props: [OVEN] },
  15: { scenery: KITCHEN_OVEN_WALL, props: [OVEN, MITTS, COOKIES] },
  16: { scenery: KITCHEN_TABLE, props: [COOKIES] },
  17: { scenery: KITCHEN_TABLE, props: [COOKIES] },
  18: { scenery: KITCHEN_DUSK, props: [COOKIES, TIGER, FRIDGE] },
  19: { scenery: KITCHEN_DUSK, props: [COOKIES, TIGER, FRIDGE] },
  20: { scenery: KITCHEN_NIGHT, props: [COOKIES] },
};

// ── family 시드1 B분기(호랑이 인형 구출 — 위기: 의자가 기우뚱) ──
// 무대 4단계: 식탁(p1-2) → 냉장고 올려다봄(p3-5) → 의자·미끄러운 바닥(p6-7) →
// 냉장고 꼭대기 눈높이(p8-10) → 식탁(p11-12) → 저녁·밤(p13-15). 높이가 곧 긴장이다.
// 호랑이 인형 = helpee(cast·초상 락) → props 제외. 위치·낙하는 action이 담당.
const FAMILY_S1_B_COLS: EpisodeSceneColumns = {
  1: { scenery: KITCHEN_DAY, props: [FRIDGE, CUTTERS, OVEN] },
  2: { scenery: KITCHEN_DAY, props: [BOWL, FLOUR, FRIDGE] },
  3: { scenery: KITCHEN_FRIDGE_UP, props: [FRIDGE] },
  4: { scenery: KITCHEN_FRIDGE_UP, props: [FRIDGE] },
  5: { scenery: KITCHEN_FRIDGE_UP, props: [FRIDGE] },
  6: { scenery: KITCHEN_FRIDGE_UP, props: [FRIDGE] },
  7: { scenery: KITCHEN_COUNTER, props: [CHAIR, FRIDGE] },
  8: { scenery: KITCHEN_COUNTER_FLOURY, props: [CHAIR, FLOUR] },
  9: { scenery: KITCHEN_COUNTER_FLOURY, props: [CHAIR, FLOUR] },
  10: { scenery: KITCHEN_FRIDGE_TOP, props: [FRIDGE, CHAIR] },
  11: { scenery: KITCHEN_FRIDGE_TOP, props: [FRIDGE, CHAIR] },
  12: { scenery: KITCHEN_FRIDGE_TOP, props: [FRIDGE, CHAIR] },
  13: { scenery: KITCHEN_FRIDGE_TOP, props: [FRIDGE, CHAIR] },
  14: { scenery: KITCHEN_FRIDGE_TOP, props: [FRIDGE, CHAIR] },
  15: { scenery: KITCHEN_FRIDGE_TOP, props: [FRIDGE, CHAIR] },
  16: { scenery: KITCHEN_TABLE, props: [CHAIR] },
  17: { scenery: KITCHEN_TABLE, props: [CHAIR] },
  18: { scenery: KITCHEN_DUSK, props: [COOKIES, FRIDGE] },
  19: { scenery: KITCHEN_DUSK, props: [COOKIES, FRIDGE] },
  20: { scenery: KITCHEN_NIGHT, props: [COOKIES] },
};

// ═══ [adventure 초안 통합 — T7 S2] ═══
// ═══════════════════════════════════════════════════════════════════
// adventure 시드0(숲속 산책길) — 공용 무대·소품 상수
// 무대: 지형(조약돌 점점이)·빛·날씨만. 소품 디자인 금지(props가 단일 진실).
// ═══════════════════════════════════════════════════════════════════
const ADV0_TRAIL_DAY =
  "a sunny forest walking trail — tall leafy green trees on both sides, a winding dirt path " +
  "dotted with small pale sparkling pebbles, warm daylight filtering through the leaves";
const ADV0_TRAIL_DARKENING = `${ADV0_TRAIL_DAY}, dark storm clouds gathering in the sky far ahead`;
const ADV0_TRAIL_RAIN =
  "a forest walking trail in a sudden rain shower — grey sky, rain streaking down between the trees, " +
  "the pebble-dotted dirt path wet and glistening";
const ADV0_TRAIL_AFTER_RAIN =
  "a forest walking trail right after rain — clearing sky, raindrops sparkling on wet leaves, " +
  "the pebble-dotted dirt path glistening";
const ADV0_TRAIL_DUSK =
  "a forest walking trail at sunset — warm orange light slanting between the trees, " +
  "the sky glowing peach above the treetops, the pebble-dotted path catching the last light";

const ADV0_LEAF_PILE = "the leaf pile — one big fluffy mound of golden-brown fallen leaves beside the path";
const ADV0_TREASURE_TREE =
  "the treasure tree — a huge old tree with a wide mossy trunk and a small round hollow near its base";
const ADV0_CHEST =
  "the treasure chest — a small wooden chest with a rounded lid, brass corner caps and a round brass clasp";
const ADV0_ACORN_CROWN = "the acorn crown — a small golden crown shaped like a ring of acorns and oak leaves";
const ADV0_STREAM =
  "the swollen stream — a fast brown-green stream churning across the path, swollen with rainwater";
const ADV0_CLOVER_HOME =
  "the rabbit family's home — a cozy burrow-house with a roof thatched in green clover leaves " +
  "and a small round wooden door";

// ── adventure 시드0 A분기(보물 찾기 — 위기: 곰 낮잠) ──
// helpee 없음(아기 토끼는 프로즈에만 등장 — cast 밖 + 생물이라 pin 불가, 액션 텍스트 담당). 곰도 생물 = pin 금지.
// ⚠️ p13 이끼 길 = %SOL1_ACT% 변수라 pin 금지. 왕관은 dry 액션 기준 p18 개봉부터.
const ADVENTURE_S0_A_COLS: EpisodeSceneColumns = {
  1: { scenery: ADV0_TRAIL_DAY },
  2: { scenery: ADV0_TRAIL_DAY },
  3: { scenery: ADV0_TRAIL_DAY },
  4: { scenery: ADV0_TRAIL_DAY },
  5: { scenery: ADV0_TRAIL_DAY },
  6: { scenery: ADV0_TRAIL_DAY },
  7: { scenery: ADV0_TRAIL_DAY },
  8: { scenery: ADV0_TRAIL_DAY, props: [ADV0_LEAF_PILE] },
  9: { scenery: ADV0_TRAIL_DAY },
  10: { scenery: ADV0_TRAIL_DAY },
  11: { scenery: ADV0_TRAIL_DAY, props: [ADV0_TREASURE_TREE] },
  12: { scenery: ADV0_TRAIL_DAY, props: [ADV0_TREASURE_TREE] },
  13: { scenery: ADV0_TRAIL_DAY, props: [ADV0_TREASURE_TREE] },
  14: { scenery: ADV0_TRAIL_DAY, props: [ADV0_TREASURE_TREE] },
  15: { scenery: ADV0_TRAIL_DAY, props: [ADV0_TREASURE_TREE] },
  16: { scenery: ADV0_TRAIL_DAY, props: [ADV0_TREASURE_TREE, ADV0_CHEST] },
  17: { scenery: ADV0_TRAIL_DAY, props: [ADV0_CHEST] },
  18: { scenery: ADV0_TRAIL_DAY, props: [ADV0_CHEST, ADV0_ACORN_CROWN] },
  19: { scenery: ADV0_TRAIL_DUSK, props: [ADV0_CHEST, ADV0_ACORN_CROWN] },
  20: { scenery: ADV0_TRAIL_DUSK, props: [ADV0_CHEST, ADV0_ACORN_CROWN] },
};

// ── adventure 시드0 B분기(토끼 집 찾아 주기 — 위기: 소나기 개울) ──
// helpee=아기 토끼(cast·초상 락) → pin 금지. ⚠️ p13 통나무 다리 = %SOL1_ACT% 변수라 pin 금지.
// 날씨: p10 먹구름 → p11-13 소나기 → p14 갬(프로즈 근거) → p19-20 노을.
const ADVENTURE_S0_B_COLS: EpisodeSceneColumns = {
  1: { scenery: ADV0_TRAIL_DAY },
  2: { scenery: ADV0_TRAIL_DAY },
  3: { scenery: ADV0_TRAIL_DAY },
  4: { scenery: ADV0_TRAIL_DAY },
  5: { scenery: ADV0_TRAIL_DAY },
  6: { scenery: ADV0_TRAIL_DAY },
  7: { scenery: ADV0_TRAIL_DAY },
  8: { scenery: ADV0_TRAIL_DAY, props: [ADV0_LEAF_PILE] },
  9: { scenery: ADV0_TRAIL_DAY },
  10: { scenery: ADV0_TRAIL_DARKENING },
  11: { scenery: ADV0_TRAIL_RAIN, props: [ADV0_STREAM] },
  12: { scenery: ADV0_TRAIL_RAIN, props: [ADV0_STREAM] },
  13: { scenery: ADV0_TRAIL_RAIN, props: [ADV0_STREAM] },
  14: { scenery: ADV0_TRAIL_AFTER_RAIN, props: [ADV0_STREAM] },
  15: { scenery: ADV0_TRAIL_DAY },
  16: { scenery: ADV0_TRAIL_DAY, props: [ADV0_CLOVER_HOME] },
  17: { scenery: ADV0_TRAIL_DAY, props: [ADV0_CLOVER_HOME] },
  18: { scenery: ADV0_TRAIL_DAY, props: [ADV0_CLOVER_HOME] },
  19: { scenery: ADV0_TRAIL_DUSK },
  20: { scenery: ADV0_TRAIL_DUSK, props: [ADV0_CLOVER_HOME] },
};

// ═══════════════════════════════════════════════════════════════════
// adventure 시드1(시냇가) — 공용 무대·소품 상수
// ═══════════════════════════════════════════════════════════════════
const ADV1_STREAM_DAY =
  "a clear sunny brook winding between grassy banks and leafy trees — smooth round pebbles along " +
  "the water's edge, sunlight sparkling on the rippling water";
const ADV1_STREAM_MISTING = `${ADV1_STREAM_DAY}, thin wisps of white mist drifting down from upstream`;
const ADV1_STREAM_FOG =
  "the brookside path wrapped in thick white fog — trees and water fading into soft milky whiteness, " +
  "only the nearest stones visible";
const ADV1_STREAM_DUSK =
  "the brookside at sunset — warm orange light glowing on the water, the sky washed peach above the trees";
const ADV1_FALLS_GROTTO =
  "a hidden grotto behind the waterfall — dark wet rock walls, a shimmering curtain of falling water " +
  "closing the entrance, soft watery light";

const ADV1_LEAF_BOAT = "the leaf boat — one big curled green leaf shaped like a little boat";
const ADV1_LEAF_BOAT_AFLOAT = `${ADV1_LEAF_BOAT} (afloat on the stream)`;
const ADV1_FALLS =
  "the waterfall — a tall white waterfall tumbling over dark rocks into a round pool, " +
  "fine mist drifting at its base";
const ADV1_RABBIT_HOME =
  "the rabbit family's cottage — a small round cottage with a grass-tufted roof and a little arched " +
  "wooden door, standing beside the waterfall";
const ADV1_WET_ROCKS =
  "the slippery rocks — dark wet stepping rocks streaked with green moss, leading toward the waterfall's edge";
const ADV1_RAINBOW_ORB = "the rainbow orb — a glass-smooth orb glowing softly with seven rainbow colors";
const ADV1_ORB_IN_SPRAY = `${ADV1_RAINBOW_ORB} (glinting inside the waterfall's spray)`;

// ── adventure 시드1 A분기(토끼 집 데려다주기 — 위기: 안개) ──
// helpee=아기 토끼(cast) → pin 금지. ⚠️ p13 파랑새 하늘길 = %SOL1_ACT% 변수. 장난꾸러기 물고기(p8)=생물 pin 금지.
// 안개: p10 스밈 → p11-13 자욱(폭포 안 보임 — FALLS 미탑재) → p14 갬+폭포 도착.
const ADVENTURE_S1_A_COLS: EpisodeSceneColumns = {
  1: { scenery: ADV1_STREAM_DAY },
  2: { scenery: ADV1_STREAM_DAY },
  3: { scenery: ADV1_STREAM_DAY, props: [ADV1_LEAF_BOAT_AFLOAT] },
  4: { scenery: ADV1_STREAM_DAY, props: [ADV1_LEAF_BOAT_AFLOAT] },
  5: { scenery: ADV1_STREAM_DAY },
  6: { scenery: ADV1_STREAM_DAY },
  7: { scenery: ADV1_STREAM_DAY },
  8: { scenery: ADV1_STREAM_DAY },
  9: { scenery: ADV1_STREAM_DAY },
  10: { scenery: ADV1_STREAM_MISTING },
  11: { scenery: ADV1_STREAM_FOG },
  12: { scenery: ADV1_STREAM_FOG },
  13: { scenery: ADV1_STREAM_FOG },
  14: { scenery: ADV1_STREAM_DAY, props: [ADV1_FALLS] },
  15: { scenery: ADV1_STREAM_DAY, props: [ADV1_FALLS] },
  16: { scenery: ADV1_STREAM_DAY, props: [ADV1_FALLS, ADV1_RABBIT_HOME] },
  17: { scenery: ADV1_STREAM_DAY, props: [ADV1_FALLS, ADV1_RABBIT_HOME] },
  18: { scenery: ADV1_STREAM_DAY, props: [ADV1_FALLS, ADV1_RABBIT_HOME, ADV1_ORB_IN_SPRAY] },
  19: { scenery: ADV1_STREAM_DUSK },
  20: { scenery: ADV1_STREAM_DUSK, props: [ADV1_FALLS, ADV1_RABBIT_HOME, ADV1_LEAF_BOAT] },
};

// ── adventure 시드1 B분기(무지개 구슬 찾기 — 위기: 미끌 바위) ──
// helpee 없음(아기 토끼는 프로즈에만 — 생물 pin 금지). ⚠️ p13 바위 사이 비밀 길 = %SOL1_ACT% 변수.
// p16만 폭포 뒤 그로토(물커튼 통과), p17부터 다시 폭포 바깥.
const ADVENTURE_S1_B_COLS: EpisodeSceneColumns = {
  1: { scenery: ADV1_STREAM_DAY },
  2: { scenery: ADV1_STREAM_DAY },
  3: { scenery: ADV1_STREAM_DAY, props: [ADV1_LEAF_BOAT_AFLOAT] },
  4: { scenery: ADV1_STREAM_DAY, props: [ADV1_LEAF_BOAT_AFLOAT] },
  5: { scenery: ADV1_STREAM_DAY },
  6: { scenery: ADV1_STREAM_DAY },
  7: { scenery: ADV1_STREAM_DAY },
  8: { scenery: ADV1_STREAM_DAY },
  9: { scenery: ADV1_STREAM_DAY },
  10: { scenery: ADV1_STREAM_DAY },
  11: { scenery: ADV1_STREAM_DAY, props: [ADV1_FALLS, ADV1_WET_ROCKS] },
  12: { scenery: ADV1_STREAM_DAY, props: [ADV1_FALLS, ADV1_WET_ROCKS] },
  13: { scenery: ADV1_STREAM_DAY, props: [ADV1_FALLS, ADV1_WET_ROCKS] },
  14: { scenery: ADV1_STREAM_DAY, props: [ADV1_FALLS, ADV1_WET_ROCKS] },
  15: { scenery: ADV1_STREAM_DAY, props: [ADV1_FALLS] },
  16: { scenery: ADV1_FALLS_GROTTO, props: [ADV1_RAINBOW_ORB] },
  17: { scenery: ADV1_STREAM_DAY, props: [ADV1_FALLS, ADV1_RAINBOW_ORB] },
  18: { scenery: ADV1_STREAM_DAY, props: [ADV1_FALLS, ADV1_RAINBOW_ORB] },
  19: { scenery: ADV1_STREAM_DUSK, props: [ADV1_RAINBOW_ORB] },
  20: { scenery: ADV1_STREAM_DUSK, props: [ADV1_RAINBOW_ORB] },
};

// ═══════════════════════════════════════════════════════════════════
// adventure 시드2(초록 언덕) — 공용 무대·소품 상수
// ⚠️ 지도 = NO TEXT 계약: 글자 없는 그림 지도로만 서술.
// ═══════════════════════════════════════════════════════════════════
const ADV2_HILL_DAY =
  "a wide rolling green hill under a bright blue sky — soft grass rippling in the breeze, " +
  "a few white clouds drifting, small wildflowers dotting the slope";
const ADV2_HILL_DUSK =
  "the green hill at sunset — the grass glowing warm gold, the sky washed in orange and pink above the ridge";

const ADV2_MAP_PIECES =
  "the treasure-map pieces — torn pieces of cream parchment with ragged edges, showing a simple " +
  "picture-map of green hills and a red star mark, drawn only in little pictures";
const ADV2_MAP_WHOLE =
  "the completed treasure map — the torn parchment pieces fitted together into one whole picture-map " +
  "with a red star mark";
const ADV2_RED_KITE =
  "the red kite — a diamond-shaped bright red kite with a long white string and a tail of small yellow bows";
const ADV2_KITE_FAR = `${ADV2_RED_KITE} (drifting far away, high in the sky)`;
const ADV2_MAGPIE_NEST = "the magpie nest — a round woven twig nest perched at the very top of a tall tree";
const ADV2_THORN_BUSH = "the thorn bush — a tangled dark-green bush bristling with long sharp thorns";
const ADV2_GOLDEN_KEY = "the golden key — an old-fashioned shiny golden key with a star-shaped handle";

// ── adventure 시드2 A분기(지도 조각 모으기 — 위기: 까치 둥지) ──
// helpee 없음(아기 토끼는 프로즈에만 — 생물 pin 금지). 까치도 생물 = 둥지(사물)만 pin.
// ⚠️ p13 다람쥐가 까치에게 부탁 = %SOL1_ACT% 변수. p8 민들레 홀씨 = 1페이지 일과성(액션 담당).
const ADVENTURE_S2_A_COLS: EpisodeSceneColumns = {
  1: { scenery: ADV2_HILL_DAY },
  2: { scenery: ADV2_HILL_DAY },
  3: { scenery: ADV2_HILL_DAY, props: [ADV2_MAP_PIECES, ADV2_KITE_FAR] },
  4: { scenery: ADV2_HILL_DAY, props: [ADV2_MAP_PIECES, ADV2_KITE_FAR] },
  5: { scenery: ADV2_HILL_DAY, props: [ADV2_MAP_PIECES] },
  6: { scenery: ADV2_HILL_DAY },
  7: { scenery: ADV2_HILL_DAY },
  8: { scenery: ADV2_HILL_DAY },
  9: { scenery: ADV2_HILL_DAY },
  10: { scenery: ADV2_HILL_DAY, props: [ADV2_MAP_PIECES] },
  11: { scenery: ADV2_HILL_DAY, props: [ADV2_MAGPIE_NEST] },
  12: { scenery: ADV2_HILL_DAY, props: [ADV2_MAGPIE_NEST] },
  13: { scenery: ADV2_HILL_DAY, props: [ADV2_MAGPIE_NEST, ADV2_MAP_PIECES] },
  14: { scenery: ADV2_HILL_DAY, props: [ADV2_MAP_PIECES] },
  15: { scenery: ADV2_HILL_DAY, props: [ADV2_MAP_PIECES] },
  16: { scenery: ADV2_HILL_DAY, props: [ADV2_MAP_WHOLE, ADV2_GOLDEN_KEY] },
  17: { scenery: ADV2_HILL_DAY, props: [ADV2_GOLDEN_KEY] },
  18: { scenery: ADV2_HILL_DAY, props: [ADV2_GOLDEN_KEY, ADV2_RED_KITE] },
  19: { scenery: ADV2_HILL_DUSK, props: [ADV2_GOLDEN_KEY] },
  20: { scenery: ADV2_HILL_DUSK, props: [ADV2_GOLDEN_KEY] },
};

// ── adventure 시드2 B분기(빨간 연 되찾기 — 위기: 가시나무) ──
// helpee=아기 토끼(cast) → pin 금지. ⚠️ p13 다람쥐 매듭 풀기 = %SOL1_ACT% 변수.
const ADVENTURE_S2_B_COLS: EpisodeSceneColumns = {
  1: { scenery: ADV2_HILL_DAY },
  2: { scenery: ADV2_HILL_DAY },
  3: { scenery: ADV2_HILL_DAY, props: [ADV2_MAP_PIECES, ADV2_KITE_FAR] },
  4: { scenery: ADV2_HILL_DAY, props: [ADV2_MAP_PIECES, ADV2_KITE_FAR] },
  5: { scenery: ADV2_HILL_DAY, props: [ADV2_KITE_FAR] },
  6: { scenery: ADV2_HILL_DAY },
  7: { scenery: ADV2_HILL_DAY, props: [ADV2_KITE_FAR] },
  8: { scenery: ADV2_HILL_DAY },
  9: { scenery: ADV2_HILL_DAY },
  10: { scenery: ADV2_HILL_DAY, props: [ADV2_RED_KITE] },
  11: { scenery: ADV2_HILL_DAY, props: [ADV2_RED_KITE, ADV2_THORN_BUSH] },
  12: { scenery: ADV2_HILL_DAY, props: [ADV2_RED_KITE, ADV2_THORN_BUSH] },
  13: { scenery: ADV2_HILL_DAY, props: [ADV2_RED_KITE, ADV2_THORN_BUSH] },
  14: { scenery: ADV2_HILL_DAY, props: [ADV2_RED_KITE, ADV2_THORN_BUSH] },
  15: { scenery: ADV2_HILL_DAY, props: [ADV2_RED_KITE] },
  16: { scenery: ADV2_HILL_DAY, props: [ADV2_RED_KITE] },
  17: { scenery: ADV2_HILL_DAY, props: [ADV2_RED_KITE] },
  18: { scenery: ADV2_HILL_DAY, props: [ADV2_RED_KITE, ADV2_MAP_PIECES] },
  19: { scenery: ADV2_HILL_DUSK },
  20: { scenery: ADV2_HILL_DUSK, props: [ADV2_KITE_FAR, ADV2_MAP_PIECES] },
};

// ═══════════════════════════════════════════════════════════════════
// adventure 시드3(깜깜 동굴) — 공용 무대·소품 상수
// 동굴은 낮/노을 대신 구간 변형: 입구(햇살) → 어둑 내부 → (A)암흑/수정 방 · (B)별밤 반짝 → 출구(햇살).
// ═══════════════════════════════════════════════════════════════════
const ADV3_CAVE_DIM =
  "inside a dark rocky cave — rough blue-grey stone walls and stalactites, a faint cool glow " +
  "from deeper in, water drops glistening on the rock";
const ADV3_CAVE_ENTRANCE = `${ADV3_CAVE_DIM}, soft daylight spilling in from the cave mouth`;
const ADV3_CAVE_DARK =
  "the cave in near-total darkness — only the faintest blue outlines of rocks in deep shadow";
const ADV3_CRYSTAL_ROOM =
  "a wide crystal chamber deep in the cave — walls and ceiling covered in glowing pale-blue and " +
  "violet crystals, sparkling like a starry palace";
const ADV3_CAVE_LIT =
  "the dark cave now glowing like a starry night sky — countless tiny golden sparkles of light " +
  "drifting over the stone walls and ceiling";
const ADV3_CAVE_MOUTH =
  "at the cave mouth — bright warm daylight pouring in from outside, the dark rocky cave falling away behind";

const ADV3_WALL_ART =
  "the wall painting — a faded old drawing on the cave wall showing a sparkling crystal room, " +
  "made of simple pale lines and dots";
const ADV3_LANTERN =
  "the lantern — a small round brass lantern with a glass window and a curved carrying handle";
const ADV3_ROCK_POOL = "the rock pool — a small deep pool of dark clear water set into the cave floor";
const ADV3_SPARKLE_STONE =
  "the sparkle stone — a small acorn-sized round stone glowing warm golden-white, hung on a thin cord";
const ADV3_STONE_IN_POOL = `${ADV3_SPARKLE_STONE} (glowing at the bottom of the rock pool)`;
const ADV3_STONE_SHARD =
  "the sparkle-stone shard — a tiny chip of the sparkle stone, glowing the same warm golden-white";
const ADV3_CRYSTAL_PIECE = "the crystal piece — a thumb-sized clear crystal shard glowing pale blue";

// ── adventure 시드3 A분기(수정 방 찾기 — 위기: 랜턴 꺼짐) ──
// helpee 없음(아기 토끼는 프로즈에만 — 생물 pin 불가). helper(모험가 친구)의 배낭·물통 = cast 초상 소관, pin 금지.
// ⚠️ p13 배낭 속 등불 = %SOL1_ACT% 변수라 pin 금지(p10-12의 꺼진 랜턴과 별개). 랜턴 켬/꺼짐 상태는 액션 담당.
const ADVENTURE_S3_A_COLS: EpisodeSceneColumns = {
  1: { scenery: ADV3_CAVE_ENTRANCE },
  2: { scenery: ADV3_CAVE_ENTRANCE },
  3: { scenery: ADV3_CAVE_DIM },
  4: { scenery: ADV3_CAVE_DIM, props: [ADV3_WALL_ART] },
  5: { scenery: ADV3_CAVE_DIM, props: [ADV3_WALL_ART] },
  6: { scenery: ADV3_CAVE_DIM },
  7: { scenery: ADV3_CAVE_DIM, props: [ADV3_WALL_ART] },
  8: { scenery: ADV3_CAVE_DIM },
  9: { scenery: ADV3_CAVE_DIM },
  10: { scenery: ADV3_CAVE_DIM, props: [ADV3_LANTERN] },
  11: { scenery: ADV3_CAVE_DARK, props: [ADV3_LANTERN] },
  12: { scenery: ADV3_CAVE_DARK, props: [ADV3_LANTERN] },
  13: { scenery: ADV3_CAVE_DIM },
  14: { scenery: ADV3_CAVE_DIM },
  15: { scenery: ADV3_CAVE_DIM },
  16: { scenery: ADV3_CRYSTAL_ROOM },
  17: { scenery: ADV3_CRYSTAL_ROOM },
  18: { scenery: ADV3_CRYSTAL_ROOM, props: [ADV3_CRYSTAL_PIECE, `${ADV3_SPARKLE_STONE} (lying on the chamber floor)`] },
  19: { scenery: ADV3_CRYSTAL_ROOM, props: [ADV3_CRYSTAL_PIECE] },
  20: { scenery: ADV3_CAVE_MOUTH, props: [ADV3_CRYSTAL_PIECE] },
};

// ── adventure 시드3 B분기(반짝돌 찾아 주기 — 위기: 깊은 웅덩이) ──
// helpee=아기 토끼(cast) → pin 금지. 반짝돌은 cast가 아니라 사물 = pin 대상.
// ⚠️ p13 낚싯대 = %SOL1_ACT% 변수라 pin 금지. p16 목에 걸어 주는 동작·위치는 액션 담당(위치 꼬리표 생략).
const ADVENTURE_S3_B_COLS: EpisodeSceneColumns = {
  1: { scenery: ADV3_CAVE_ENTRANCE },
  2: { scenery: ADV3_CAVE_ENTRANCE },
  3: { scenery: ADV3_CAVE_DIM },
  4: { scenery: ADV3_CAVE_DIM, props: [ADV3_WALL_ART] },
  5: { scenery: ADV3_CAVE_DIM },
  6: { scenery: ADV3_CAVE_DIM },
  7: { scenery: ADV3_CAVE_DIM },
  8: { scenery: ADV3_CAVE_DIM },
  9: { scenery: ADV3_CAVE_DIM },
  10: { scenery: ADV3_CAVE_DIM },
  11: { scenery: ADV3_CAVE_DIM, props: [ADV3_ROCK_POOL, ADV3_STONE_IN_POOL] },
  12: { scenery: ADV3_CAVE_DIM, props: [ADV3_ROCK_POOL, ADV3_STONE_IN_POOL] },
  13: { scenery: ADV3_CAVE_DIM, props: [ADV3_ROCK_POOL, ADV3_SPARKLE_STONE] },
  14: { scenery: ADV3_CAVE_DIM, props: [ADV3_ROCK_POOL, ADV3_SPARKLE_STONE] },
  15: { scenery: ADV3_CAVE_DIM, props: [ADV3_SPARKLE_STONE] },
  16: { scenery: ADV3_CAVE_LIT, props: [ADV3_SPARKLE_STONE] },
  17: { scenery: ADV3_CAVE_LIT, props: [ADV3_SPARKLE_STONE] },
  18: { scenery: ADV3_CAVE_LIT, props: [ADV3_SPARKLE_STONE, ADV3_STONE_SHARD] },
  19: { scenery: ADV3_CAVE_LIT, props: [ADV3_STONE_SHARD] },
  20: { scenery: ADV3_CAVE_MOUTH, props: [ADV3_STONE_SHARD] },
};

// ═══ [magic 초안 통합 — T7 S2] ═══
// ═══════════════════════════════════════════════════════════════════
// magic — 시드 0~3 × A/B
// ═══════════════════════════════════════════════════════════════════

// ── magic 시드0(마법 숲) 공용 무대·소품 상수 ──
// 프로즈 광원 전이: p1–9 아침 → p10 "하늘이/숲이 점점…"(분기별 상이) → p16 "캄캄하던 밤하늘이 환하게"(밤).
const MAG0_FOREST_DAY =
  "a sparkling magic forest in soft morning light — tall friendly trees with tiny warm lights glowing along their branches, " +
  "golden light-dust drifting in the air, a mossy winding path between the trunks";
const MAG0_FOREST_DIM = // A분기 p10–15: 아기 별 부재로 하늘이 어두워짐
  "the sparkling magic forest under a darkening sky — daylight fading into deep dusky blue, " +
  "the tiny lights on the tree branches glowing brighter against the gloom, long soft shadows on the mossy path";
const MAG0_FOREST_GREY = // B분기 p10–15: 요정 울음으로 숲이 잿빛
  "the sparkling magic forest drained of color — leaves and moss faded to hushed ash-grey, " +
  "the tiny lights on the tree branches dimmed to a faint glow, a still and quiet hush over the path";
const MAG0_FOREST_NIGHT = // 양분기 p16–20: 별빛 밤(프로즈 명시)
  "the magic forest at night under a wide starry sky — deep-blue darkness filled with bright twinkling stars, " +
  "the tiny lights on the tree branches glowing warmly, silver starlight washing the mossy path";

const MAG0_MUSHROOM = // p4 "버섯 뒤에는 꼬마 요정" — 발견 장소 고정물
  "the big mushroom — one large knee-high mushroom with a rounded red cap, white dots, and a thick cream stem";
const MAG0_JUMP_MUSHROOMS = // p8 걸림돌 세계(프로즈 고정 — 아이 선택은 대응 행동뿐)
  "the jump mushrooms — a cluster of springy round mushrooms with puffy pink-and-white striped caps crowding the path";
const MAG0_TEAR_PUDDLE = // B p10 "눈물이 뚝뚝 떨어져 작은 웅덩이" — 프로즈 고정
  "the tear puddle — a small clear puddle of fairy tears shimmering pale blue on the mossy ground";

// ── magic 시드0 A분기(아기 별 켜기 — 위기: 하늘이 너무 높음) ──
// helpee=아기 별(cast) → props 제외. ⚠️ 꼬마 요정(p3–5·18)은 프로즈 등장하지만 uncast 생물 → 핀 불가(드리프트 잔존).
// p13 무지개 다리 = %SOL1_ACT% 변수 → 핀 금지.
const MAGIC_S0_A_COLS: EpisodeSceneColumns = {
  1: { scenery: MAG0_FOREST_DAY },
  2: { scenery: MAG0_FOREST_DAY },
  3: { scenery: MAG0_FOREST_DAY, props: [MAG0_MUSHROOM] },
  4: { scenery: MAG0_FOREST_DAY, props: [MAG0_MUSHROOM] },
  5: { scenery: MAG0_FOREST_DAY, props: [MAG0_MUSHROOM] },
  6: { scenery: MAG0_FOREST_DAY, props: [MAG0_MUSHROOM] },
  7: { scenery: MAG0_FOREST_DAY },
  8: { scenery: MAG0_FOREST_DAY, props: [MAG0_JUMP_MUSHROOMS] },
  9: { scenery: MAG0_FOREST_DAY },
  10: { scenery: MAG0_FOREST_DIM },
  11: { scenery: MAG0_FOREST_DIM },
  12: { scenery: MAG0_FOREST_DIM },
  13: { scenery: MAG0_FOREST_DIM },
  14: { scenery: MAG0_FOREST_DIM },
  15: { scenery: MAG0_FOREST_DIM },
  16: { scenery: MAG0_FOREST_NIGHT },
  17: { scenery: MAG0_FOREST_NIGHT },
  18: { scenery: MAG0_FOREST_NIGHT },
  19: { scenery: MAG0_FOREST_NIGHT },
  20: { scenery: MAG0_FOREST_NIGHT },
};

// ── magic 시드0 B분기(요정 웃게 하기 — 위기: 엉엉 울음·숲 잿빛) ──
// helpee=꼬마 요정(cast) → props 제외. ⚠️ 아기 별(p18·20) uncast 생물 → 핀 불가.
// p13 눈물 웅덩이 무지개 = %SOL1_ACT% 변수 → 무지개는 핀 금지(웅덩이 자체는 p10 프로즈 고정이라 핀).
const MAGIC_S0_B_COLS: EpisodeSceneColumns = {
  1: { scenery: MAG0_FOREST_DAY },
  2: { scenery: MAG0_FOREST_DAY },
  3: { scenery: MAG0_FOREST_DAY, props: [MAG0_MUSHROOM] },
  4: { scenery: MAG0_FOREST_DAY, props: [MAG0_MUSHROOM] },
  5: { scenery: MAG0_FOREST_DAY, props: [MAG0_MUSHROOM] },
  6: { scenery: MAG0_FOREST_DAY, props: [MAG0_MUSHROOM] },
  7: { scenery: MAG0_FOREST_DAY },
  8: { scenery: MAG0_FOREST_DAY, props: [MAG0_JUMP_MUSHROOMS] },
  9: { scenery: MAG0_FOREST_DAY },
  10: { scenery: MAG0_FOREST_GREY, props: [MAG0_TEAR_PUDDLE] },
  11: { scenery: MAG0_FOREST_GREY, props: [MAG0_TEAR_PUDDLE] },
  12: { scenery: MAG0_FOREST_GREY, props: [MAG0_TEAR_PUDDLE] },
  13: { scenery: MAG0_FOREST_GREY, props: [MAG0_TEAR_PUDDLE] },
  14: { scenery: MAG0_FOREST_GREY },
  15: { scenery: MAG0_FOREST_GREY },
  16: { scenery: MAG0_FOREST_NIGHT },
  17: { scenery: MAG0_FOREST_NIGHT },
  18: { scenery: MAG0_FOREST_NIGHT },
  19: { scenery: MAG0_FOREST_NIGHT },
  20: { scenery: MAG0_FOREST_NIGHT },
};

// ── magic 시드1(마법사 탑) 공용 무대·소품 상수 ──
// 광원: p20 "탑 창문으로 노을"(양분기) / B p10–13 먹구름으로 실내 어둑 → p14 "구름 사이로 햇살" 복귀.
const MAG1_TOWER_DAY =
  "inside a tall wizard's tower in soft morning light — warm grey stone walls, a spiral staircase winding upward, " +
  "round windows letting in gentle sunbeams, small candles flickering on the steps, one wide stone windowsill under a round window";
const MAG1_TOWER_DIM = // B p10–13: 먹구름이 해를 가림
  "inside the tall wizard's tower gone dim — heavy dark clouds outside the round windows, " +
  "the stone walls washed in grey-blue shadow, the small candles on the steps glowing brighter";
const MAG1_TOWER_DUSK = // 양분기 p20
  "inside the tall wizard's tower at sunset — warm orange evening light pouring through the round windows, " +
  "the stone walls glowing amber, the small candles twinkling on the steps";

// 떠다니는 책·찻잔 = 무대 정체성 앵커(p1 place·p7 프로즈 고정). NO TEXT 계약 → 표지는 무지(blank).
const MAG1_BOOKS =
  "the floating books — a few small hardcover books with blank pastel covers (dusty blue, cream, sage), hovering in mid-air";
const MAG1_TEACUPS =
  "the floating teacups — round white teacups with gold rims on little saucers, hovering in mid-air";
const MAG1_BOOKS_CHAOS = `${MAG1_BOOKS} (whirling wildly around the room)`; // A p11–13 딸꾹 반짝가루 난장
const MAG1_TEACUPS_CHAOS = `${MAG1_TEACUPS} (tumbling and swooping through the air)`;

// 소원 꽃 — A분기에서만 소품(helpee=요정). 디자인은 팔레트 trait(주먹만 한 분홍 꽃·겹겹 둥근 꽃잎·
// 연둣빛 줄기 잎 두 장·가운데 동그란 얼굴)과 정렬 — B분기 helpee(초상 락)와 같은 개체로 보이게(family 호랑이 전례).
const MAG1_WISHFLOWER_CORE =
  "a fist-sized pink flower in a small terracotta pot, layered round petals, a light-green stem with two leaves";
const MAG1_WISHFLOWER_ASLEEP =
  `the wish-flower — ${MAG1_WISHFLOWER_CORE}, its petals folded shut into a drowsy nodding bud (on the stone windowsill)`;
const MAG1_WISHFLOWER_BLOOM =
  `the wish-flower — ${MAG1_WISHFLOWER_CORE}, its petals open wide around a tiny round smiling face (on the stone windowsill)`;

// ── magic 시드1 A분기(요정 웃게 하기 — 위기: 딸꾹질 반짝가루) ──
// helpee=꼬마 요정(cast) → props 제외. p8 계단→미끄럼틀 변형은 action이 담당(scenery 상수 유지).
const MAGIC_S1_A_COLS: EpisodeSceneColumns = {
  1: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  2: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  3: { scenery: MAG1_TOWER_DAY, props: [MAG1_WISHFLOWER_ASLEEP, MAG1_BOOKS, MAG1_TEACUPS] },
  4: { scenery: MAG1_TOWER_DAY, props: [MAG1_WISHFLOWER_ASLEEP, MAG1_BOOKS, MAG1_TEACUPS] },
  5: { scenery: MAG1_TOWER_DAY, props: [MAG1_WISHFLOWER_ASLEEP, MAG1_BOOKS, MAG1_TEACUPS] },
  6: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  7: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  8: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  9: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  10: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  11: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS_CHAOS, MAG1_TEACUPS_CHAOS] },
  12: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS_CHAOS, MAG1_TEACUPS_CHAOS] },
  13: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS_CHAOS, MAG1_TEACUPS_CHAOS] },
  14: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  15: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  16: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  17: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  18: { scenery: MAG1_TOWER_DAY, props: [MAG1_WISHFLOWER_BLOOM, MAG1_BOOKS, MAG1_TEACUPS] },
  19: { scenery: MAG1_TOWER_DAY, props: [MAG1_WISHFLOWER_BLOOM, MAG1_BOOKS, MAG1_TEACUPS] },
  20: { scenery: MAG1_TOWER_DUSK, props: [MAG1_WISHFLOWER_BLOOM, MAG1_BOOKS, MAG1_TEACUPS] },
};

// ── magic 시드1 B분기(소원 꽃 깨우기 — 위기: 먹구름) ──
// helpee=소원 꽃(cast·초상 락) → props 전면 제외. ⚠️ 꼬마 요정(p3–5·18) uncast 생물 → 핀 불가.
// p13 햇살 길 = %SOL1_ACT% 변수 → 핀 금지(p14+ 햇살 복귀는 프로즈 고정이라 scenery=DAY로 처리).
const MAGIC_S1_B_COLS: EpisodeSceneColumns = {
  1: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  2: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  3: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  4: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  5: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  6: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  7: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  8: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  9: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  10: { scenery: MAG1_TOWER_DIM, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  11: { scenery: MAG1_TOWER_DIM, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  12: { scenery: MAG1_TOWER_DIM, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  13: { scenery: MAG1_TOWER_DIM, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  14: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  15: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  16: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  17: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  18: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  19: { scenery: MAG1_TOWER_DAY, props: [MAG1_BOOKS, MAG1_TEACUPS] },
  20: { scenery: MAG1_TOWER_DUSK, props: [MAG1_BOOKS, MAG1_TEACUPS] },
};

// ── magic 시드2(반짝 연못) 공용 무대·소품 상수 ──
// 말하는 물방울들은 uncast 생물 → 소품 금지, 연못 정체성(공중의 반짝 물방울)으로만 scenery에 흡수.
const MAG2_POND_DAY =
  "a clear sparkling pond in soft morning light — silvery ripples on the water, tiny glittering droplets leaping above the surface, " +
  "faint little rainbows shimmering in the spray, grassy banks dotted with smooth pebbles";
const MAG2_POND_DUSK = // 양분기 p20 "연못에 노을이 어릴 때"
  "the sparkling pond at sunset — the water glowing warm orange and pink, glittering droplets catching the last light, " +
  "the grassy banks resting in soft evening shadow";

const MAG2_LILYPAD = // 양분기 공통 무대 고정물(문자열 동일 = 분기 간 같은 개체)
  "the great lily pad — one broad round green lily pad with a gently upturned rim, floating near the middle of the pond";
const MAG2_DOOR_CORE =
  "one huge arched stone door on the far bank, thickly covered in soft green moss, " +
  "a big round keyhole at its center, framed by old grey stones";
const MAG2_DOOR = `the mossy door — ${MAG2_DOOR_CORE}, firmly shut`;
const MAG2_DOOR_AJAR = `the mossy door — ${MAG2_DOOR_CORE}, opened just a crack with warm golden light spilling out`; // A p18–20
const MAG2_DOOR_OPEN = `the mossy door — ${MAG2_DOOR_CORE}, standing wide open with warm golden light pouring out`; // B p16–20
const MAG2_BUBBLES = // p8 걸림돌 세계(프로즈 고정)
  "the rainbow bubbles — a crowd of big glossy bubbles shimmering with soft rainbow colors, blocking the path along the bank";
const MAG2_SLIDE = // B p16 "하늘 사탕성까지 무지개 미끄럼틀"
  "the rainbow slide — a smooth glossy slide striped in rainbow colors, arcing from the open door up into the sky";
// B분기 전용: helpee 미배정이라 잠든 소원 꽃 = 순수 소품. 디자인은 팔레트 trait 정렬(A분기 helpee와 동일 개체).
const MAG2_FLOWER_ASLEEP =
  "the sleeping wish-flower — a fist-sized pink flower with layered round petals folded shut into a drowsy nodding bud, " +
  "on a light-green stem with two leaves (asleep on the great lily pad)";
const MAG2_SEED = // B p18 "문 안쪽 선반에서 소원 꽃 씨앗이 반짝"
  "the wish-flower seed — one acorn-sized pale-pink seed glowing softly on a small stone shelf just inside the doorway";

// ── magic 시드2 A분기(소원 꽃 깨우기 — 위기: 연못 한가운데) ──
// helpee=소원 꽃(cast) → 꽃은 props 금지, 연잎만 핀. p13 용 태워 주기 = %SOL1_ACT% 변수 → 핀 금지.
const MAGIC_S2_A_COLS: EpisodeSceneColumns = {
  1: { scenery: MAG2_POND_DAY, props: [MAG2_LILYPAD, MAG2_DOOR] },
  2: { scenery: MAG2_POND_DAY, props: [MAG2_LILYPAD, MAG2_DOOR] },
  3: { scenery: MAG2_POND_DAY, props: [MAG2_LILYPAD, MAG2_DOOR] },
  4: { scenery: MAG2_POND_DAY, props: [MAG2_LILYPAD, MAG2_DOOR] },
  5: { scenery: MAG2_POND_DAY, props: [MAG2_LILYPAD, MAG2_DOOR] },
  6: { scenery: MAG2_POND_DAY, props: [MAG2_LILYPAD, MAG2_DOOR] },
  7: { scenery: MAG2_POND_DAY, props: [MAG2_LILYPAD, MAG2_DOOR] },
  8: { scenery: MAG2_POND_DAY, props: [MAG2_BUBBLES, MAG2_LILYPAD] },
  9: { scenery: MAG2_POND_DAY, props: [MAG2_LILYPAD, MAG2_DOOR] },
  10: { scenery: MAG2_POND_DAY, props: [MAG2_LILYPAD] },
  11: { scenery: MAG2_POND_DAY, props: [MAG2_LILYPAD] },
  12: { scenery: MAG2_POND_DAY, props: [MAG2_LILYPAD] },
  13: { scenery: MAG2_POND_DAY, props: [MAG2_LILYPAD] },
  14: { scenery: MAG2_POND_DAY, props: [MAG2_LILYPAD] },
  15: { scenery: MAG2_POND_DAY, props: [MAG2_LILYPAD] },
  16: { scenery: MAG2_POND_DAY, props: [MAG2_LILYPAD] },
  17: { scenery: MAG2_POND_DAY, props: [MAG2_LILYPAD, MAG2_DOOR] },
  18: { scenery: MAG2_POND_DAY, props: [MAG2_DOOR_AJAR, MAG2_LILYPAD] },
  19: { scenery: MAG2_POND_DAY, props: [MAG2_DOOR_AJAR, MAG2_LILYPAD] },
  20: { scenery: MAG2_POND_DUSK, props: [MAG2_DOOR_AJAR, MAG2_LILYPAD] },
};

// ── magic 시드2 B분기(커다란 문 열기 — 위기: 이끼 낀 자물쇠) ──
// helpee 없음 → 잠든 소원 꽃 = 순수 소품으로 핀(family A분기 호랑이 전례).
// p13 꼬리로 문 밀기 = %SOL1_ACT% 변수. ⚠️ 문지기 물방울들(p18) uncast 생물 → 핀 불가.
const MAGIC_S2_B_COLS: EpisodeSceneColumns = {
  1: { scenery: MAG2_POND_DAY, props: [MAG2_LILYPAD, MAG2_FLOWER_ASLEEP, MAG2_DOOR] },
  2: { scenery: MAG2_POND_DAY, props: [MAG2_LILYPAD, MAG2_FLOWER_ASLEEP, MAG2_DOOR] },
  3: { scenery: MAG2_POND_DAY, props: [MAG2_LILYPAD, MAG2_FLOWER_ASLEEP, MAG2_DOOR] },
  4: { scenery: MAG2_POND_DAY, props: [MAG2_DOOR, MAG2_LILYPAD, MAG2_FLOWER_ASLEEP] },
  5: { scenery: MAG2_POND_DAY, props: [MAG2_DOOR, MAG2_LILYPAD, MAG2_FLOWER_ASLEEP] },
  6: { scenery: MAG2_POND_DAY, props: [MAG2_DOOR, MAG2_LILYPAD, MAG2_FLOWER_ASLEEP] },
  7: { scenery: MAG2_POND_DAY, props: [MAG2_DOOR, MAG2_LILYPAD, MAG2_FLOWER_ASLEEP] },
  8: { scenery: MAG2_POND_DAY, props: [MAG2_BUBBLES, MAG2_LILYPAD, MAG2_FLOWER_ASLEEP] },
  9: { scenery: MAG2_POND_DAY, props: [MAG2_DOOR, MAG2_LILYPAD, MAG2_FLOWER_ASLEEP] },
  10: { scenery: MAG2_POND_DAY, props: [MAG2_DOOR] },
  11: { scenery: MAG2_POND_DAY, props: [MAG2_DOOR] },
  12: { scenery: MAG2_POND_DAY, props: [MAG2_DOOR] },
  13: { scenery: MAG2_POND_DAY, props: [MAG2_DOOR] },
  14: { scenery: MAG2_POND_DAY, props: [MAG2_DOOR] },
  15: { scenery: MAG2_POND_DAY, props: [MAG2_DOOR] },
  16: { scenery: MAG2_POND_DAY, props: [MAG2_DOOR_OPEN, MAG2_SLIDE] },
  17: { scenery: MAG2_POND_DAY, props: [MAG2_DOOR_OPEN, MAG2_SLIDE] },
  18: { scenery: MAG2_POND_DAY, props: [MAG2_DOOR_OPEN, MAG2_SEED, MAG2_LILYPAD, MAG2_FLOWER_ASLEEP] },
  19: { scenery: MAG2_POND_DAY, props: [MAG2_DOOR_OPEN, MAG2_SLIDE] },
  20: { scenery: MAG2_POND_DUSK, props: [MAG2_DOOR_OPEN, MAG2_SLIDE] },
};

// ── magic 시드3(하늘 사탕성) 공용 무대·소품 상수 ──
const MAG3_CASTLE_DAY =
  "the sky candy castle on puffy cotton-candy clouds in soft daylight — glossy candy-striped walls in pink and white, " +
  "one tall round tower with a swirled icing roof, chocolate-brown paths winding between white cloud banks, a clear pastel sky";
const MAG3_CASTLE_DUSK = // 양분기 p20 "사탕성에 노을이 어릴 때"
  "the sky candy castle at sunset — the candy walls and cotton-candy clouds glowing warm orange and pink in the low evening light";

const MAG3_GATE_CORE =
  "one huge arched castle gate with double doors of golden cookie, white icing trim along the arch, and round peppermint-swirl studs";
const MAG3_GATE = `the castle gate — ${MAG3_GATE_CORE}, firmly shut`;
const MAG3_GATE_OPEN = `the castle gate — ${MAG3_GATE_CORE}, standing wide open with a bright glittering candy land shining beyond`;
const MAG3_JELLY_ROAD = // p8 걸림돌 세계(프로즈 고정 "바닥이 온통 젤리")
  "the jelly road — a stretch of the path paved with wobbly translucent fruit-jelly blocks in red, orange and green";
const MAG3_SCARF = // B p15 "솜사탕을 뭉쳐 목도리를 만들었어요" — 프로즈 고정
  "the cotton-candy scarf — one fluffy pale-pink cotton-candy scarf, soft and cloud-like";

// ── magic 시드3 A분기(성문 열기 — 위기: 배고픈 젤리곰) ──
// helpee 없음. ⚠️ 아기 별(p3–4·18·20)과 젤리곰(p11–18, 위기 중심)은 uncast 생물 → 핀 불가 = 본 에피소드 최대 드리프트 잔존.
// p13 지팡이 솜사탕 구름 = %SOL1_ACT% 변수 → 핀 금지.
const MAGIC_S3_A_COLS: EpisodeSceneColumns = {
  1: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  2: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  3: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  4: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  5: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  6: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  7: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  8: { scenery: MAG3_CASTLE_DAY, props: [MAG3_JELLY_ROAD, MAG3_GATE] },
  9: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  10: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  11: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  12: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  13: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  14: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  15: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  16: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE_OPEN] },
  17: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE_OPEN] },
  18: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE_OPEN] },
  19: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE_OPEN] },
  20: { scenery: MAG3_CASTLE_DUSK, props: [MAG3_GATE_OPEN] },
};

// ── magic 시드3 B분기(아기 별 켜기 — 위기: 미끌미끌 사탕 벽) ──
// helpee=아기 별(cast) → props 제외. p13 지팡이 사다리 = %SOL1_ACT% 변수 → 핀 금지.
// 목도리는 p15(주인공 제작)만 핀 — p16부터 cast(아기 별) 착용 = cast 소유물 → 제외.
const MAGIC_S3_B_COLS: EpisodeSceneColumns = {
  1: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  2: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  3: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  4: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  5: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  6: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  7: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  8: { scenery: MAG3_CASTLE_DAY, props: [MAG3_JELLY_ROAD] },
  9: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  10: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  11: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  12: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  13: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  14: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE] },
  15: { scenery: MAG3_CASTLE_DAY, props: [MAG3_SCARF] },
  16: { scenery: MAG3_CASTLE_DAY },
  17: { scenery: MAG3_CASTLE_DAY },
  18: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE_OPEN] },
  19: { scenery: MAG3_CASTLE_DAY, props: [MAG3_GATE_OPEN] },
  20: { scenery: MAG3_CASTLE_DUSK, props: [MAG3_GATE_OPEN] },
};

// ═══ [friendship 초안 통합 — T7 S2] ═══
// ── friendship 시드0(놀이터) 공용 무대·소품 상수 ──
// 무대: 지형·빛·분위기만 — 소품 디자인 금지(props가 단일 진실). 놀이기구는 전부 props.
const FRI0_PLAYGROUND_DAY =
  "a cheerful neighborhood playground in bright morning light — soft pale sand ground, " +
  "a low green hedge and leafy trees around the edge, clear blue sky";
const FRI0_PLAYGROUND_DUSK =
  "a cheerful neighborhood playground at sunset — soft pale sand ground, a low green hedge " +
  "around the edge, warm orange evening light and a pink-orange sky";

// 소품 공식 디자인 — 문자열 동일성이 곧 일관성.
const FRI0_SLIDE =
  "the slide — one playground slide with a glossy coral-red chute, sunny-yellow side rails, " +
  "and a small sky-blue ladder";
const FRI0_SWING =
  "the swing set — a swing set with a sky-blue A-shaped frame and two flat honey-brown " +
  "wooden seats hanging on ropes";
// 텅 빈 그네 = 우정 훅 복선(p3-4) — 위치·상태 꼬리표가 서사상 중요.
const FRI0_SWING_FAR = `${FRI0_SWING} (empty, swaying gently at a distance)`;
const FRI0_SEESAW =
  "the seesaw — one long mint-green wooden seesaw plank on a low red metal base, " +
  "with a round handle at each end";
const FRI0_JUNGLEGYM =
  "the jungle gym — a climbing frame of smooth sky-blue and sunny-yellow metal bars " +
  "with evenly spaced rungs to cross";

// ── friendship 시드0 A분기(새 친구랑 손잡기 — 위기: 정글짐에서 발 미끄러짐) ──
// ⚠️ helpee=새 친구(cast·초상 락) → props 금지. p8 시소·p10-16 정글짐은 프로즈 고정 문자열이라 pin.
//    %PLAY_ACT%(p2)·%APPROACH_ACT%(p3)·%OBSTACLE_ACT%(p8)·%MID_ACT%(p9)·%SOL1_ACT%(p13)·%CELEBRATE_ACT%(p17)의 사물은 pin 안 함.
const FRIENDSHIP_S0_A_COLS: EpisodeSceneColumns = {
  1: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SLIDE, FRI0_SWING] },
  2: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SLIDE, FRI0_SWING] },
  3: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SWING_FAR, FRI0_SLIDE] },
  4: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SWING_FAR, FRI0_SLIDE] },
  5: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SWING_FAR, FRI0_SLIDE] },
  6: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SLIDE, FRI0_SWING] },
  7: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SLIDE, FRI0_SWING] },
  8: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SEESAW, FRI0_SLIDE] },
  9: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SEESAW, FRI0_SWING] },
  10: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_JUNGLEGYM, FRI0_SWING_FAR] },
  11: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_JUNGLEGYM, FRI0_SLIDE] },
  12: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_JUNGLEGYM, FRI0_SLIDE] },
  13: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_JUNGLEGYM, FRI0_SLIDE] },
  14: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_JUNGLEGYM, FRI0_SLIDE] },
  15: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_JUNGLEGYM, FRI0_SLIDE] },
  16: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_JUNGLEGYM, FRI0_SLIDE] },
  17: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_JUNGLEGYM, FRI0_SLIDE] },
  18: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SWING, FRI0_JUNGLEGYM] },
  19: { scenery: FRI0_PLAYGROUND_DUSK, props: [FRI0_SWING, FRI0_SLIDE] },
  20: { scenery: FRI0_PLAYGROUND_DUSK, props: [FRI0_SWING, FRI0_JUNGLEGYM] },
};

// ── friendship 시드0 B분기(속상한 친구 웃게 하기 — 위기: 더 시무룩해짐→속마음) ──
// ⚠️ helpee=속상한 친구(cast) → props 금지. 위기(p10-13)는 감정 위기라 고정 사물 없음 —
//    그네(p15-16 절정·p18 회수)가 프로즈 고정. %SOL1_ACT%(무릎 안기기 등)는 cast 행동이라 pin 없음.
const FRIENDSHIP_S0_B_COLS: EpisodeSceneColumns = {
  1: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SLIDE, FRI0_SWING] },
  2: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SLIDE, FRI0_SWING] },
  3: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SWING_FAR, FRI0_SLIDE] },
  4: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SWING_FAR, FRI0_SLIDE] },
  5: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SWING_FAR, FRI0_SLIDE] },
  6: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SLIDE, FRI0_SWING] },
  7: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SLIDE, FRI0_SWING] },
  8: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SEESAW, FRI0_SWING] },
  9: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SEESAW, FRI0_SWING] },
  10: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SWING_FAR, FRI0_SLIDE] },
  11: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SWING_FAR, FRI0_SLIDE] },
  12: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SWING_FAR, FRI0_SLIDE] },
  13: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SWING_FAR, FRI0_SLIDE] },
  14: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SWING_FAR, FRI0_SLIDE] },
  15: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SWING, FRI0_SLIDE] },
  16: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SWING, FRI0_SLIDE] },
  17: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SWING, FRI0_SLIDE] },
  18: { scenery: FRI0_PLAYGROUND_DAY, props: [FRI0_SWING, FRI0_SLIDE] },
  19: { scenery: FRI0_PLAYGROUND_DUSK, props: [FRI0_SWING, FRI0_SLIDE] },
  20: { scenery: FRI0_PLAYGROUND_DUSK, props: [FRI0_SWING, FRI0_SLIDE] },
};

// ── friendship 시드1(나무 아지트) 공용 무대·소품 상수 ──
// 무대가 3곳(아지트 위/나무 밑/모래 해안)으로 이동하는 에피소드 — scenery 상수를 장면대로 전환.
// ⚠️ "우리 셋이 만든 곳" 낙서 판자·깃발 글씨·이름표류 = 글자 소품이라 pin 금지(NO TEXT 계약).
// ⚠️ p8 다람쥐 가족 = 생물이라 pin 금지(cast 계약 충돌) — action이 담당.
const FRI1_HIDEOUT_DAY =
  "a cozy wooden hideout platform high in a big leafy tree — dappled daylight through green leaves, " +
  "peeks of blue sky between the branches";
const FRI1_HIDEOUT_DUSK =
  "the wooden hideout platform in the big leafy tree at dusk — warm orange sunset light " +
  "washing softly through the leaves";
const FRI1_GROVE_DAY =
  "the grassy foot of the big hideout tree — thick roots, soft soil and low ferns, " +
  "warm daylight filtering down through the canopy";
const FRI1_SHORE_DAY =
  "a bright sandy shore just below the hideout tree — soft pale sand, gentle foamy waves " +
  "rolling in under a clear blue sky";
const FRI1_SHORE_DUSK =
  "the sandy shore at sunset — soft pale sand and calm foamy waves glowing " +
  "in warm orange evening light";

const FRI1_LADDER =
  "the ladder — a simple wooden ladder with two long rails and rounded rungs, " +
  "leaning against the hideout tree trunk";
const FRI1_SHELLS =
  "the seashells — small fan-shaped seashells, soft pink with white ridges, lined up side by side";
const FRI1_LEAF_CURTAIN =
  "the leaf curtain — a hanging curtain of leafy green vines draped across the path";
const FRI1_CASTLE =
  "the sandcastle — a pale golden sandcastle with one wide round base and a taller round " +
  "middle tower with smooth patted walls";
const FRI1_CASTLE_BELOW = `${FRI1_CASTLE} (seen small and far below on the shore)`;
const FRI1_FLAG =
  "the castle flag — one small triangular coral-red flag on a thin wooden stick " +
  "at the top of the sandcastle";
const FRI1_FOOTPRINTS =
  "the footprints — a trail of small footprints pressed into the soft sandy soil";

// ── friendship 시드1 A분기(모래성 완성 — 위기: 파도가 성·깃발 덮침) ──
// helpee 없음. 모래성 상태(짓다 만→완성)는 action이 담당 — 디자인만 고정.
// p9 dry의 "조개껍데기 벽"은 아이 선택 해결책(%SOL1_ACT% 계열)이라 성 디자인에 굽지 않는다.
const FRIENDSHIP_S1_A_COLS: EpisodeSceneColumns = {
  1: { scenery: FRI1_HIDEOUT_DAY, props: [FRI1_LADDER] },
  2: { scenery: FRI1_HIDEOUT_DAY, props: [FRI1_LADDER] },
  3: { scenery: FRI1_HIDEOUT_DAY, props: [FRI1_SHELLS, FRI1_LADDER] },
  4: { scenery: FRI1_HIDEOUT_DAY, props: [FRI1_SHELLS, FRI1_LADDER] },
  5: { scenery: FRI1_HIDEOUT_DAY, props: [FRI1_CASTLE_BELOW, FRI1_SHELLS] },
  6: { scenery: FRI1_HIDEOUT_DAY, props: [FRI1_LADDER, FRI1_SHELLS] },
  7: { scenery: FRI1_HIDEOUT_DAY, props: [FRI1_LADDER] },
  8: { scenery: FRI1_GROVE_DAY, props: [FRI1_LEAF_CURTAIN, FRI1_LADDER] },
  9: { scenery: FRI1_SHORE_DAY, props: [FRI1_CASTLE, FRI1_FLAG] },
  10: { scenery: FRI1_SHORE_DAY, props: [FRI1_CASTLE, FRI1_FLAG] },
  11: { scenery: FRI1_SHORE_DAY, props: [FRI1_CASTLE, FRI1_FLAG] },
  12: { scenery: FRI1_SHORE_DAY, props: [FRI1_CASTLE, FRI1_FLAG] },
  13: { scenery: FRI1_SHORE_DAY, props: [FRI1_CASTLE, FRI1_FLAG] },
  14: { scenery: FRI1_SHORE_DAY, props: [FRI1_CASTLE, FRI1_FLAG] },
  15: { scenery: FRI1_SHORE_DAY, props: [FRI1_CASTLE, FRI1_FLAG] },
  16: { scenery: FRI1_SHORE_DAY, props: [FRI1_CASTLE, FRI1_FLAG] },
  17: { scenery: FRI1_SHORE_DAY, props: [FRI1_CASTLE, FRI1_FLAG] },
  18: { scenery: FRI1_SHORE_DAY, props: [FRI1_CASTLE, FRI1_FLAG] },
  19: { scenery: FRI1_SHORE_DUSK, props: [FRI1_CASTLE, FRI1_FLAG] },
  20: { scenery: FRI1_SHORE_DUSK, props: [FRI1_CASTLE, FRI1_FLAG, FRI1_SHELLS] },
};

// ── friendship 시드1 B분기(세 번째 친구 찾기 — 위기: 발자국 끊김·나무 위 부스럭) ──
// helpee 없음. p16의 새 친구는 cast 밖 인물 — props 금지(사람), action이 담당.
// 발자국은 프로즈 p10 고정 문자열이라 pin(주인 디자인은 담지 않는다).
const FRIENDSHIP_S1_B_COLS: EpisodeSceneColumns = {
  1: { scenery: FRI1_HIDEOUT_DAY, props: [FRI1_LADDER] },
  2: { scenery: FRI1_HIDEOUT_DAY, props: [FRI1_LADDER] },
  3: { scenery: FRI1_HIDEOUT_DAY, props: [FRI1_SHELLS, FRI1_LADDER] },
  4: { scenery: FRI1_HIDEOUT_DAY, props: [FRI1_SHELLS, FRI1_LADDER] },
  5: { scenery: FRI1_HIDEOUT_DAY, props: [FRI1_SHELLS, FRI1_LADDER] },
  6: { scenery: FRI1_HIDEOUT_DAY, props: [FRI1_LADDER, FRI1_SHELLS] },
  7: { scenery: FRI1_HIDEOUT_DAY, props: [FRI1_LADDER] },
  8: { scenery: FRI1_GROVE_DAY, props: [FRI1_LEAF_CURTAIN, FRI1_LADDER] },
  9: { scenery: FRI1_GROVE_DAY, props: [FRI1_FOOTPRINTS, FRI1_LADDER] },
  10: { scenery: FRI1_GROVE_DAY, props: [FRI1_FOOTPRINTS, FRI1_LADDER] },
  11: { scenery: FRI1_GROVE_DAY, props: [FRI1_FOOTPRINTS, FRI1_LADDER] },
  12: { scenery: FRI1_GROVE_DAY, props: [FRI1_FOOTPRINTS, FRI1_LADDER] },
  13: { scenery: FRI1_GROVE_DAY, props: [FRI1_FOOTPRINTS, FRI1_LADDER] },
  14: { scenery: FRI1_GROVE_DAY, props: [FRI1_FOOTPRINTS, FRI1_LADDER] },
  15: { scenery: FRI1_GROVE_DAY, props: [FRI1_FOOTPRINTS, FRI1_LADDER] },
  16: { scenery: FRI1_GROVE_DAY, props: [FRI1_FOOTPRINTS, FRI1_LADDER] },
  17: { scenery: FRI1_GROVE_DAY, props: [FRI1_LADDER, FRI1_FOOTPRINTS] },
  18: { scenery: FRI1_HIDEOUT_DAY, props: [FRI1_SHELLS, FRI1_LADDER] },
  19: { scenery: FRI1_HIDEOUT_DUSK, props: [FRI1_SHELLS, FRI1_LADDER] },
  20: { scenery: FRI1_HIDEOUT_DUSK, props: [FRI1_SHELLS, FRI1_LADDER] },
};

// ── friendship 시드2(잔디 운동장) 공용 무대·소품 상수 ──
// 소품이 적은 에피소드 — 공·바구니 두 앵커 중심(마지막에 남는 친구·팀원들은 전부 사람이라 pin 불가).
const FRI2_FIELD_DAY =
  "a wide grass sports field in bright daylight — soft mown green lawn, a distant line of " +
  "leafy trees, white clouds in a clear blue sky";
const FRI2_FIELD_DUSK =
  "the grass sports field at sunset — the green lawn glowing under warm orange light, " +
  "long soft shadows, a pink-orange sky";

const FRI2_BALL = "the ball — one white soccer ball with sky-blue pentagon patches";
const FRI2_BASKET =
  "the snack basket — a round woven wicker basket with two curved handles and " +
  "a red-and-white checked cloth tucked inside";
const FRI2_BASKET_EDGE = `${FRI2_BASKET} (set at the edge of the field)`;
const FRI2_SPRINKLER =
  "the sprinkler — a small silver garden sprinkler on the grass, shooting tall arcs of clear water";

// ── friendship 시드2 A분기(팀에 껴 주기 — 위기: 친구가 굳고 다들 실망) ──
// helpee 없음. 간식 바구니는 p3-4 복선용 고정(B 목표 훅) — 이후는 가장자리 앵커로만.
// p16 공 뻥 참 = 프로즈 고정이라 공 pin. %SOL1_ACT%(응원가 등)는 pin 없음.
const FRIENDSHIP_S2_A_COLS: EpisodeSceneColumns = {
  1: { scenery: FRI2_FIELD_DAY, props: [FRI2_BALL] },
  2: { scenery: FRI2_FIELD_DAY, props: [FRI2_BALL] },
  3: { scenery: FRI2_FIELD_DAY, props: [FRI2_BASKET_EDGE, FRI2_BALL] },
  4: { scenery: FRI2_FIELD_DAY, props: [FRI2_BASKET_EDGE, FRI2_BALL] },
  5: { scenery: FRI2_FIELD_DAY, props: [FRI2_BALL, FRI2_BASKET_EDGE] },
  6: { scenery: FRI2_FIELD_DAY, props: [FRI2_BALL, FRI2_BASKET_EDGE] },
  7: { scenery: FRI2_FIELD_DAY, props: [FRI2_BALL] },
  8: { scenery: FRI2_FIELD_DAY, props: [FRI2_SPRINKLER, FRI2_BALL] },
  9: { scenery: FRI2_FIELD_DAY, props: [FRI2_BALL] },
  10: { scenery: FRI2_FIELD_DAY, props: [FRI2_BALL] },
  11: { scenery: FRI2_FIELD_DAY, props: [FRI2_BALL] },
  12: { scenery: FRI2_FIELD_DAY, props: [FRI2_BALL] },
  13: { scenery: FRI2_FIELD_DAY, props: [FRI2_BALL] },
  14: { scenery: FRI2_FIELD_DAY, props: [FRI2_BALL] },
  15: { scenery: FRI2_FIELD_DAY, props: [FRI2_BALL] },
  16: { scenery: FRI2_FIELD_DAY, props: [FRI2_BALL] },
  17: { scenery: FRI2_FIELD_DAY, props: [FRI2_BALL] },
  18: { scenery: FRI2_FIELD_DAY, props: [FRI2_BALL] },
  19: { scenery: FRI2_FIELD_DUSK, props: [FRI2_BALL] },
  20: { scenery: FRI2_FIELD_DUSK, props: [FRI2_BALL] },
};

// ── friendship 시드2 B분기(간식 나누기 — 위기: 간식 딱 하나 모자람) ──
// helpee 없음. 바구니가 주역 소품 — 내용물 수량(소복→텅)은 상태라 action이 담당, 디자인만 고정.
// p13 "풀숲에서 간식 한 톨" = %SOL1_ACT% 치환분 → pin 금지.
const FRIENDSHIP_S2_B_COLS: EpisodeSceneColumns = {
  1: { scenery: FRI2_FIELD_DAY, props: [FRI2_BALL] },
  2: { scenery: FRI2_FIELD_DAY, props: [FRI2_BALL] },
  3: { scenery: FRI2_FIELD_DAY, props: [FRI2_BASKET_EDGE, FRI2_BALL] },
  4: { scenery: FRI2_FIELD_DAY, props: [FRI2_BASKET, FRI2_BALL] },
  5: { scenery: FRI2_FIELD_DAY, props: [FRI2_BASKET, FRI2_BALL] },
  6: { scenery: FRI2_FIELD_DAY, props: [FRI2_BASKET] },
  7: { scenery: FRI2_FIELD_DAY, props: [FRI2_BASKET] },
  8: { scenery: FRI2_FIELD_DAY, props: [FRI2_SPRINKLER, FRI2_BASKET] },
  9: { scenery: FRI2_FIELD_DAY, props: [FRI2_BASKET] },
  10: { scenery: FRI2_FIELD_DAY, props: [FRI2_BASKET] },
  11: { scenery: FRI2_FIELD_DAY, props: [FRI2_BASKET] },
  12: { scenery: FRI2_FIELD_DAY, props: [FRI2_BASKET] },
  13: { scenery: FRI2_FIELD_DAY, props: [FRI2_BASKET] },
  14: { scenery: FRI2_FIELD_DAY, props: [FRI2_BASKET] },
  15: { scenery: FRI2_FIELD_DAY, props: [FRI2_BASKET] },
  16: { scenery: FRI2_FIELD_DAY, props: [FRI2_BASKET] },
  17: { scenery: FRI2_FIELD_DAY, props: [FRI2_BASKET] },
  18: { scenery: FRI2_FIELD_DAY, props: [FRI2_BASKET] },
  19: { scenery: FRI2_FIELD_DUSK, props: [FRI2_BASKET] },
  20: { scenery: FRI2_FIELD_DUSK, props: [FRI2_BASKET, FRI2_BALL] },
};

// ── friendship 시드3(소풍 언덕) 공용 무대·소품 상수 ──
// ⚠️ 다친 새 = 생물(그리고 cast 아님·초상 락 없음) → pin 금지, 페이지 간 드리프트는 알려진 한계.
// ⚠️ p2 나비 = 생물 → pin 금지. p10 이름표 = 글자 소품 → pin 금지(NO TEXT).
const FRI3_HILL_DAY =
  "a gentle grassy picnic hill in warm daylight — soft green slopes, grass swaying " +
  "in a light breeze, small white clouds in a blue sky";
const FRI3_HILL_DUSK =
  "the grassy picnic hill at sunset — green slopes washed in warm orange light " +
  "under a pink-orange sky";

const FRI3_MATS =
  "the picnic mats — a few small colorful picnic mats (yellow, green, red) spread " +
  "here and there on the grass";
const FRI3_EMPTY_MAT =
  "the empty picnic mat — one sky-blue and white checked picnic mat lying flat on the grass";
const FRI3_LUNCHBOX =
  "the lunchbox — a pale-yellow two-tier lunchbox with rounded corners and a white lid, " +
  "sitting on the empty picnic mat";
const FRI3_BASKET =
  "the bird basket — a small round woven basket lined with a soft cream cloth";

// ── friendship 시드3 A분기(다친 새 도와주기 — 위기: 새가 언덕 아래로 굴러 도망) ──
// helpee 없음(dry keyCharacters에 helpee 부재 — 다친 새는 cast 밖 생물, 수의사 선생님은 사람 → 둘 다 pin 불가).
// 폭신한 바구니(p15-16)는 프로즈 고정이라 pin. p9 "빵 조각" = 아이 선택 변수 → pin 금지.
const FRIENDSHIP_S3_A_COLS: EpisodeSceneColumns = {
  1: { scenery: FRI3_HILL_DAY, props: [FRI3_MATS] },
  2: { scenery: FRI3_HILL_DAY, props: [FRI3_MATS] },
  3: { scenery: FRI3_HILL_DAY, props: [FRI3_EMPTY_MAT, FRI3_MATS] },
  4: { scenery: FRI3_HILL_DAY, props: [FRI3_EMPTY_MAT, FRI3_LUNCHBOX, FRI3_MATS] },
  5: { scenery: FRI3_HILL_DAY, props: [FRI3_EMPTY_MAT, FRI3_LUNCHBOX, FRI3_MATS] },
  6: { scenery: FRI3_HILL_DAY, props: [FRI3_MATS, FRI3_EMPTY_MAT] },
  7: { scenery: FRI3_HILL_DAY, props: [FRI3_MATS, FRI3_EMPTY_MAT] },
  8: { scenery: FRI3_HILL_DAY, props: [FRI3_EMPTY_MAT, FRI3_LUNCHBOX, FRI3_MATS] },
  9: { scenery: FRI3_HILL_DAY, props: [FRI3_MATS, FRI3_EMPTY_MAT] },
  10: { scenery: FRI3_HILL_DAY, props: [FRI3_MATS] },
  11: { scenery: FRI3_HILL_DAY, props: [FRI3_MATS] },
  12: { scenery: FRI3_HILL_DAY, props: [FRI3_MATS] },
  13: { scenery: FRI3_HILL_DAY, props: [FRI3_MATS] },
  14: { scenery: FRI3_HILL_DAY, props: [FRI3_MATS] },
  15: { scenery: FRI3_HILL_DAY, props: [FRI3_BASKET, FRI3_MATS] },
  16: { scenery: FRI3_HILL_DAY, props: [FRI3_BASKET, FRI3_MATS] },
  17: { scenery: FRI3_HILL_DAY, props: [FRI3_BASKET, FRI3_MATS] },
  18: { scenery: FRI3_HILL_DAY, props: [FRI3_EMPTY_MAT, FRI3_LUNCHBOX, FRI3_BASKET] },
  19: { scenery: FRI3_HILL_DUSK, props: [FRI3_MATS, FRI3_BASKET] },
  20: { scenery: FRI3_HILL_DUSK, props: [FRI3_MATS, FRI3_BASKET] },
};

// ── friendship 시드3 B분기(돗자리 주인 찾기 — 위기: 이름표까지 날아감) ──
// helpee 없음. 이름표(p10-13)는 글자 소품 → pin 금지(디자인 드리프트는 알려진 한계).
// 도시락은 p4·p18·p20 프로즈 고정 — 회수·작별 장면 앵커.
const FRIENDSHIP_S3_B_COLS: EpisodeSceneColumns = {
  1: { scenery: FRI3_HILL_DAY, props: [FRI3_MATS] },
  2: { scenery: FRI3_HILL_DAY, props: [FRI3_MATS] },
  3: { scenery: FRI3_HILL_DAY, props: [FRI3_EMPTY_MAT, FRI3_MATS] },
  4: { scenery: FRI3_HILL_DAY, props: [FRI3_EMPTY_MAT, FRI3_LUNCHBOX, FRI3_MATS] },
  5: { scenery: FRI3_HILL_DAY, props: [FRI3_EMPTY_MAT, FRI3_LUNCHBOX] },
  6: { scenery: FRI3_HILL_DAY, props: [FRI3_EMPTY_MAT, FRI3_MATS] },
  7: { scenery: FRI3_HILL_DAY, props: [FRI3_EMPTY_MAT, FRI3_LUNCHBOX] },
  8: { scenery: FRI3_HILL_DAY, props: [FRI3_EMPTY_MAT, FRI3_LUNCHBOX, FRI3_MATS] },
  9: { scenery: FRI3_HILL_DAY, props: [FRI3_EMPTY_MAT, FRI3_LUNCHBOX] },
  10: { scenery: FRI3_HILL_DAY, props: [FRI3_EMPTY_MAT, FRI3_LUNCHBOX] },
  11: { scenery: FRI3_HILL_DAY, props: [FRI3_EMPTY_MAT, FRI3_LUNCHBOX] },
  12: { scenery: FRI3_HILL_DAY, props: [FRI3_EMPTY_MAT, FRI3_LUNCHBOX] },
  13: { scenery: FRI3_HILL_DAY, props: [FRI3_EMPTY_MAT, FRI3_LUNCHBOX] },
  14: { scenery: FRI3_HILL_DAY, props: [FRI3_EMPTY_MAT, FRI3_LUNCHBOX] },
  15: { scenery: FRI3_HILL_DAY, props: [FRI3_EMPTY_MAT, FRI3_LUNCHBOX] },
  16: { scenery: FRI3_HILL_DAY, props: [FRI3_MATS, FRI3_EMPTY_MAT] },
  17: { scenery: FRI3_HILL_DAY, props: [FRI3_MATS, FRI3_EMPTY_MAT] },
  18: { scenery: FRI3_HILL_DAY, props: [FRI3_EMPTY_MAT, FRI3_LUNCHBOX, FRI3_MATS] },
  19: { scenery: FRI3_HILL_DUSK, props: [FRI3_EMPTY_MAT, FRI3_LUNCHBOX] },
  20: { scenery: FRI3_HILL_DUSK, props: [FRI3_EMPTY_MAT, FRI3_LUNCHBOX, FRI3_MATS] },
};

// ═══ [growth 초안 통합 — T7 S2] ═══
// ── growth 시드0(도서관) 공용 무대·소품 상수 ──
// 무대: 벽·창·빛·정적 분위기만 — 책장은 props(단일 진실, NO TEXT 가드 필요).
const GRO0_LIB_DAY =
  "a quiet cozy library hall in soft morning daylight — warm cream walls and a light-wood floor, " +
  "tall windows letting gentle sunbeams in, a hushed peaceful mood";
const GRO0_LIB_DUSK =
  "the vast library hall at dusk — bookshelves climbing out of sight into the dark ceiling, a light-wood floor "
  "stretching far in every direction, " +
  "soft orange evening light glowing through the tall windows, a hushed sleepy mood";

// 소품 공식 디자인 — 문자열 동일성이 곧 일관성. 책·책장류는 전부 무문자(NO TEXT 계약).
// ⚠️ 무문자를 **부정문으로 쓰지 말 것**("no readable letters"). 부정문은 프롬프트에 `letters`라는
//   단어를 집어넣고, 이미지 모델은 부정을 무시하고 명사만 집는다 — 달력(33%)·책장(8%)이 그렇게 뚫렸다.
//   대신 사물을 **긍정으로 서술**한다: "every spine smooth and blank". 실측 = `littletale-evals/R5-TEXT-IN-IMAGE.md`
const GRO0_SHELF =
  "the bookshelves — tall honey-wood bookshelves filled with colorful book spines, every spine smooth and blank";
const GRO0_DESK = "the reading desk — a small light-wood reading table with two child-size wooden chairs";
const GRO0_BOOK =
  "the thick book — one thick storybook with a warm red cover and a plain gold border, its cover smooth and blank";
const GRO0_NOTEBOOK =
  "the blank notebook — an open cream notebook with clean empty white pages and a small yellow pencil";
// B p16+ 완성태 — 표지의 '이름 글씨'(프로즈)는 NO TEXT와 충돌하므로 무문자 크레용 낙서로 대체.
const GRO0_STORYBOOK =
  "the handmade storybook — the cream notebook closed like a little book, its cover decorated with " +
  "bright crayon doodles, the cover otherwise smooth and blank";
const GRO0_STORYBOOK_SHELVED = `${GRO0_STORYBOOK} (standing at the front of the bookshelf)`;
const GRO0_CART =
  "the book cart — a honey-wood library cart on four small wheels, stacked with colorful books, every cover smooth and blank";
// p2 한정(팝업 책·종이 사자는 프로즈 고정) — 생물이 아니라 납작한 종이 공작물로 서술해 cast 계약 회피.
const GRO0_POPUP =
  "the pop-up book — a big open pop-up book with a flat paper lion cut-out springing up from its pages, " +
  "its pages smooth and blank";
const GRO0_STICKER = "the shiny sticker — one small sparkly gold star sticker (stuck on the thick book's cover)";

// ── growth 시드0 A분기(두꺼운 책 완독 — 위기: 글씨 빽빽·지침) ──
// 자기성취형: helpee 없음. helper(친구)=cast — props 금지. p8 책수레는 프로즈 고정(넘는 방법만 %OBSTACLE_ACT%).
// [V2 공간 확장 2026-08-05] 실내 무대는 **비현실적으로 크게** 쓴다. 도서관이 재미없는 건
// '현실 그대로'라서다(편집장 지적) — 스케일 하나만 과장해도 마법 같은 곳이 된다.
// 아이는 작게, 세계는 크게. 실외 무대는 이미 하늘·들판이 넓어 그대로 둔다.
// ── 무대 4단계 (2026-08-05) ─────────────────────────────────────────────
// 같은 배경 안에서 **자리를 옮긴다.** 산문은 이미 옮겨 놓았는데(창가 자리·무대 한가운데·
// 넓은 책상·평평한 길) 그림 지시가 안 따라가, 15장이 한 곳에서만 벌어졌다.
// 배치는 p1-5 ①출발 자리 · p6-7 ②가는 길 · p8-12 ③본 무대 · p13-15 ④저녁으로 돌아옴.
// ⚠️ 무문자 계약 유지 — 글자를 부정문으로 막지 말고 사물을 긍정으로 서술한다.
const GRO0_AISLE =
  "a narrow aisle between impossibly tall library bookshelves in soft morning daylight — honey-wood shelves rising "
  "on both sides far higher than any room should allow, their tops fading into soft shadow overhead, " +
  "a light-wood floor, a thin sunbeam slanting down the aisle, a hushed enclosed mood";
const GRO0_PASSAGE =
  "the open passage where the towering library shelves end — a wide light-wood floor opening toward windows "
  "three times a child height, " +
  "a low wooden book cart standing in the middle, warm daylight spilling across the boards";
const GRO0_WINDOW_SEAT =
  "the window reading nook of the library — a small light-wood table dwarfed by one enormous sunlit window "
  "that fills the whole wall, " +
  "two child-size chairs, warm daylight pouring over the tabletop, green treetops visible outside";

const GRO1_AISLE =
  "the aisle between the audience rows — rows of empty wooden seats sweeping away on both sides farther than "
  "seems possible, " +
  "a dim hall, one warm spotlight glowing far ahead on the stage, a hushed expectant mood";
const GRO1_STAGE_EDGE =
  "the front edge of the small stage seen from beside it — three shallow wooden steps leading up, " +
  "the polished stage floor beginning above, the dim seats behind, one warm light spilling from above";
const GRO1_STAGE_CENTER =
  "the very centre of the stage — one bright round pool of warm spotlight on a polished floor that stretches "
  "away into total darkness on every side, the child small in the middle of it, " +
  "the dark hall and rows of seats falling away into shadow beyond, a single strong beam from above";

const GRO2_SHELF_CORNER =
  "the supply corner of the art classroom — a wooden shelf of art materials towering up past the top of the frame, " +
  "colourful paint jars and lumps of clay lined up, afternoon light from a side window, a busy cheerful mood";
const GRO2_AISLE =
  "the open floor between the art classroom shelves and the work tables — a wide wooden floor, " +
  "stools pushed aside, afternoon light stretching across the boards toward the big table";
const GRO2_BIG_DESK =
  "the work table by the art classroom window — a table so wide it runs off both sides of the frame, " +
  "a water jar and brushes set at one corner, bright afternoon light flooding the tabletop";

const GRO3_HILL_FOOT =
  "the foot of the bicycle hill — a gravel path starting between low grassy banks, " +
  "the green slope rising ahead, morning light, a wooden bicycle rack at the side";
const GRO3_FLAT_PATH =
  "the flat stretch of the bicycle park path — a smooth wide dirt path running level between mown grass, " +
  "gentle open sky above, the hill rising in the distance behind";
const GRO3_SLOPE =
  "the middle of the uphill slope — the dirt path tilting steeply upward between grassy banks, " +
  "the summit still far above, wide open sky, long morning shadows down the slope";
const GRO3_OPEN_RUN =
  "the far open stretch of the bicycle park path — the dirt path running straight across a wide mown meadow, "
  "low grass on both sides, nothing but open sky ahead, bright midday light";
const GRO3_SUMMIT =
  "the summit of the bicycle hill — a small flat grassy top with the whole neighbourhood spread out far below, " +
  "rooftops and treetops in the distance, wide bright sky all around";

const GROWTH_S0_A_COLS: EpisodeSceneColumns = {
  1: { scenery: GRO0_AISLE, props: [GRO0_SHELF] },
  2: { scenery: GRO0_AISLE, props: [GRO0_SHELF, GRO0_POPUP] },
  3: { scenery: GRO0_AISLE, props: [GRO0_SHELF, GRO0_BOOK, GRO0_NOTEBOOK, GRO0_DESK] },
  4: { scenery: GRO0_AISLE, props: [GRO0_BOOK, GRO0_NOTEBOOK, GRO0_DESK, GRO0_SHELF] },
  5: { scenery: GRO0_AISLE, props: [GRO0_BOOK, GRO0_SHELF] },
  6: { scenery: GRO0_AISLE, props: [GRO0_BOOK, GRO0_SHELF] },
  7: { scenery: GRO0_PASSAGE, props: [GRO0_BOOK, GRO0_SHELF] },
  8: { scenery: GRO0_PASSAGE, props: [GRO0_CART, GRO0_BOOK, GRO0_SHELF] },
  9: { scenery: GRO0_PASSAGE, props: [GRO0_DESK, GRO0_BOOK, GRO0_SHELF] },
  10: { scenery: GRO0_WINDOW_SEAT, props: [GRO0_DESK, GRO0_BOOK, GRO0_SHELF] },
  11: { scenery: GRO0_WINDOW_SEAT, props: [GRO0_DESK, GRO0_BOOK, GRO0_SHELF] },
  12: { scenery: GRO0_WINDOW_SEAT, props: [GRO0_DESK, GRO0_BOOK, GRO0_SHELF] },
  13: { scenery: GRO0_WINDOW_SEAT, props: [GRO0_DESK, GRO0_BOOK, GRO0_SHELF] },
  14: { scenery: GRO0_WINDOW_SEAT, props: [GRO0_DESK, GRO0_BOOK, GRO0_SHELF] },
  15: { scenery: GRO0_WINDOW_SEAT, props: [GRO0_DESK, GRO0_BOOK, GRO0_SHELF] },
  16: { scenery: GRO0_WINDOW_SEAT, props: [GRO0_DESK, GRO0_BOOK, GRO0_SHELF] },
  17: { scenery: GRO0_WINDOW_SEAT, props: [GRO0_BOOK, GRO0_DESK, GRO0_SHELF] },
  18: { scenery: GRO0_LIB_DUSK, props: [GRO0_BOOK, GRO0_STICKER, GRO0_NOTEBOOK, GRO0_DESK] },
  19: { scenery: GRO0_LIB_DUSK, props: [GRO0_BOOK, GRO0_STICKER, GRO0_DESK] },
  20: { scenery: GRO0_LIB_DUSK, props: [GRO0_BOOK, GRO0_STICKER, GRO0_SHELF] },
};

// ── growth 시드0 B분기(나만의 이야기 만들기 — 위기: 머릿속 하얘짐) ──
// p16부터 공책→완성 이야기책(STORYBOOK)으로 상수 교체. p18은 형제 목표(두꺼운 책) 미러.
const GROWTH_S0_B_COLS: EpisodeSceneColumns = {
  1: { scenery: GRO0_AISLE, props: [GRO0_SHELF] },
  2: { scenery: GRO0_AISLE, props: [GRO0_SHELF, GRO0_POPUP] },
  3: { scenery: GRO0_AISLE, props: [GRO0_SHELF, GRO0_NOTEBOOK, GRO0_BOOK, GRO0_DESK] },
  4: { scenery: GRO0_AISLE, props: [GRO0_NOTEBOOK, GRO0_BOOK, GRO0_DESK, GRO0_SHELF] },
  5: { scenery: GRO0_AISLE, props: [GRO0_NOTEBOOK, GRO0_SHELF] },
  6: { scenery: GRO0_AISLE, props: [GRO0_NOTEBOOK, GRO0_SHELF] },
  7: { scenery: GRO0_PASSAGE, props: [GRO0_NOTEBOOK, GRO0_SHELF] },
  8: { scenery: GRO0_PASSAGE, props: [GRO0_CART, GRO0_NOTEBOOK, GRO0_SHELF] },
  9: { scenery: GRO0_PASSAGE, props: [GRO0_DESK, GRO0_NOTEBOOK, GRO0_SHELF] },
  10: { scenery: GRO0_WINDOW_SEAT, props: [GRO0_DESK, GRO0_NOTEBOOK, GRO0_SHELF] },
  11: { scenery: GRO0_WINDOW_SEAT, props: [GRO0_DESK, GRO0_NOTEBOOK, GRO0_SHELF] },
  12: { scenery: GRO0_WINDOW_SEAT, props: [GRO0_DESK, GRO0_NOTEBOOK, GRO0_SHELF] },
  13: { scenery: GRO0_WINDOW_SEAT, props: [GRO0_DESK, GRO0_NOTEBOOK, GRO0_SHELF] },
  14: { scenery: GRO0_WINDOW_SEAT, props: [GRO0_DESK, GRO0_NOTEBOOK, GRO0_SHELF] },
  15: { scenery: GRO0_WINDOW_SEAT, props: [GRO0_DESK, GRO0_NOTEBOOK, GRO0_SHELF] },
  16: { scenery: GRO0_WINDOW_SEAT, props: [GRO0_DESK, GRO0_STORYBOOK, GRO0_SHELF] },
  17: { scenery: GRO0_WINDOW_SEAT, props: [GRO0_STORYBOOK, GRO0_DESK, GRO0_SHELF] },
  18: { scenery: GRO0_LIB_DUSK, props: [GRO0_STORYBOOK_SHELVED, GRO0_BOOK, GRO0_DESK, GRO0_SHELF] },
  19: { scenery: GRO0_LIB_DUSK, props: [GRO0_STORYBOOK, GRO0_DESK, GRO0_SHELF] },
  20: { scenery: GRO0_LIB_DUSK, props: [GRO0_STORYBOOK, GRO0_SHELF] },
};

// ── growth 시드1(작은 무대) 공용 무대·소품 상수 ──
// 실내 무대라 낮/노을 대신 공연중/공연후 조명 변형(p19–20: 프로즈 "조명을 끄고"·"하루 마무리").
const GRO1_STAGE_SHOW =
  "a small indoor theater stage — warm honey-wood stage floor, colorful spotlights glowing from above, " +
  "a soft dark-blue shadowy backdrop, festive cozy mood";
const GRO1_STAGE_AFTER =
  "a small indoor theater stage after the show — warm honey-wood stage floor, most lights dimmed, " +
  "one soft golden spotlight glowing gently, calm sleepy mood";

const GRO1_CURTAIN =
  "the stage curtain — a deep-red velvet stage curtain with soft gold trim, draped at both sides of the stage";
const GRO1_CURTAIN_DOWN = `${GRO1_CURTAIN} (one long curtain fold hanging down across the way to center stage)`;
// 마이크는 p5에서 두 손으로 쥐므로 스탠드 미고정(들림/놓임은 action 몫).
const GRO1_MIC = "the microphone — a small child-size silver microphone with a soft round head";
const GRO1_RIBBON = "the ribbon wand — a short white wand with long flowing rainbow ribbon streamers";
// 관객 '사람'은 crowd/cast 계약 몫 — 좌석 열만 고정.
const GRO1_SEATS = "the audience seats — neat rows of small red cushioned seats facing the stage below";

// ── growth 시드1 A분기(끝까지 노래 — 위기: 조명 눈부셔 가사 잊음) ──
// helper(선생님)=cast. p8 커튼 자락은 프로즈 고정 장애물(넘는 방법만 %OBSTACLE_ACT%).
const GROWTH_S1_A_COLS: EpisodeSceneColumns = {
  1: { scenery: GRO1_AISLE, props: [GRO1_CURTAIN] },
  2: { scenery: GRO1_AISLE, props: [GRO1_CURTAIN] },
  3: { scenery: GRO1_AISLE, props: [GRO1_MIC, GRO1_CURTAIN] },
  4: { scenery: GRO1_AISLE, props: [GRO1_MIC, GRO1_CURTAIN, GRO1_SEATS] },
  5: { scenery: GRO1_AISLE, props: [GRO1_MIC, GRO1_CURTAIN] },
  6: { scenery: GRO1_AISLE, props: [GRO1_MIC, GRO1_CURTAIN] },
  7: { scenery: GRO1_STAGE_EDGE, props: [GRO1_MIC, GRO1_CURTAIN] },
  8: { scenery: GRO1_STAGE_EDGE, props: [GRO1_CURTAIN_DOWN, GRO1_MIC] },
  9: { scenery: GRO1_STAGE_EDGE, props: [GRO1_MIC, GRO1_CURTAIN] },
  10: { scenery: GRO1_STAGE_CENTER, props: [GRO1_MIC, GRO1_CURTAIN] },
  11: { scenery: GRO1_STAGE_CENTER, props: [GRO1_MIC, GRO1_CURTAIN] },
  12: { scenery: GRO1_STAGE_CENTER, props: [GRO1_MIC, GRO1_CURTAIN] },
  13: { scenery: GRO1_STAGE_CENTER, props: [GRO1_MIC, GRO1_CURTAIN] },
  14: { scenery: GRO1_STAGE_CENTER, props: [GRO1_MIC, GRO1_CURTAIN] },
  15: { scenery: GRO1_STAGE_CENTER, props: [GRO1_MIC, GRO1_CURTAIN] },
  16: { scenery: GRO1_STAGE_CENTER, props: [GRO1_MIC, GRO1_CURTAIN, GRO1_SEATS] },
  17: { scenery: GRO1_STAGE_CENTER, props: [GRO1_MIC, GRO1_CURTAIN, GRO1_SEATS] },
  18: { scenery: GRO1_STAGE_AFTER, props: [GRO1_CURTAIN, GRO1_SEATS] },
  19: { scenery: GRO1_STAGE_AFTER, props: [GRO1_MIC, GRO1_CURTAIN] },
  20: { scenery: GRO1_STAGE_AFTER, props: [GRO1_MIC, GRO1_CURTAIN] },
};

// ── growth 시드1 B분기(끝까지 춤 — 위기: 스텝 꼬여 휘청) ──
// p18은 형제 목표(노래) 미러 — 다른 친구가 마이크를 잡으므로 MIC 재등장.
const GROWTH_S1_B_COLS: EpisodeSceneColumns = {
  1: { scenery: GRO1_AISLE, props: [GRO1_CURTAIN] },
  2: { scenery: GRO1_AISLE, props: [GRO1_CURTAIN] },
  3: { scenery: GRO1_AISLE, props: [GRO1_RIBBON, GRO1_CURTAIN] },
  4: { scenery: GRO1_AISLE, props: [GRO1_RIBBON, GRO1_CURTAIN, GRO1_SEATS] },
  5: { scenery: GRO1_AISLE, props: [GRO1_RIBBON, GRO1_CURTAIN] },
  6: { scenery: GRO1_AISLE, props: [GRO1_RIBBON, GRO1_CURTAIN] },
  7: { scenery: GRO1_STAGE_EDGE, props: [GRO1_RIBBON, GRO1_CURTAIN] },
  8: { scenery: GRO1_STAGE_EDGE, props: [GRO1_CURTAIN_DOWN, GRO1_RIBBON] },
  9: { scenery: GRO1_STAGE_EDGE, props: [GRO1_RIBBON, GRO1_CURTAIN] },
  10: { scenery: GRO1_STAGE_CENTER, props: [GRO1_RIBBON, GRO1_CURTAIN] },
  11: { scenery: GRO1_STAGE_CENTER, props: [GRO1_RIBBON, GRO1_CURTAIN] },
  12: { scenery: GRO1_STAGE_CENTER, props: [GRO1_RIBBON, GRO1_CURTAIN] },
  13: { scenery: GRO1_STAGE_CENTER, props: [GRO1_RIBBON, GRO1_CURTAIN] },
  14: { scenery: GRO1_STAGE_CENTER, props: [GRO1_RIBBON, GRO1_CURTAIN] },
  15: { scenery: GRO1_STAGE_CENTER, props: [GRO1_RIBBON, GRO1_CURTAIN] },
  16: { scenery: GRO1_STAGE_CENTER, props: [GRO1_RIBBON, GRO1_CURTAIN, GRO1_SEATS] },
  17: { scenery: GRO1_STAGE_CENTER, props: [GRO1_RIBBON, GRO1_CURTAIN, GRO1_SEATS] },
  18: { scenery: GRO1_STAGE_AFTER, props: [GRO1_CURTAIN, GRO1_SEATS, GRO1_MIC] },
  19: { scenery: GRO1_STAGE_AFTER, props: [GRO1_RIBBON, GRO1_CURTAIN] },
  20: { scenery: GRO1_STAGE_AFTER, props: [GRO1_RIBBON, GRO1_CURTAIN] },
};

// ── growth 시드2(미술 교실) 공용 무대·소품 상수 ──
const GRO2_ART_DAY =
  "a bright cheerful art classroom in soft morning light — warm white walls, big windows, " +
  "a light-wood floor, sunny colorful mood";
const GRO2_ART_DUSK =
  "a bright art classroom at dusk — warm white walls, soft orange evening light through the big windows, " +
  "a light-wood floor, calm quiet mood";

const GRO2_DESK = "the worktable — a broad light-wood art worktable with two small round stools";
const GRO2_SHELF = "the display shelf — a low light-wood display shelf along the classroom wall";
const GRO2_PAINTS = "the paint pots — a neat row of small round paint pots in bright rainbow colors";
const GRO2_BRUSH = "the paintbrush — a child-size wooden paintbrush with a round soft tip";
// 도화지·찰흙은 상태(칠해짐·빚어짐)가 페이지마다 진행되므로 재질·정체성만 고정(상태는 action 몫).
const GRO2_PAPER = "the drawing paper — one large rectangular sheet of drawing paper";
const GRO2_CLAY = "the clay — soft pale-terracotta modeling clay";
const GRO2_JAR = "the water jar — a clear round glass jar half-filled with pale grey water";
// p8 물감 웅덩이는 프로즈 고정 장애물(건너는 방법만 %OBSTACLE_ACT%).
const GRO2_PUDDLE = "the spilled paint puddle — a wide shiny puddle of swirled rainbow paint on the classroom floor";
// p16+ 완성태 — A: 찰흙 인형(웃는 얼굴), B: 무지개 하늘 그림(무문자).
const GRO2_FIGURE =
  "the clay figure — a small pale-terracotta clay doll with a round body, stubby arms and legs, " +
  "and a simple poked smiling face";
const GRO2_FIGURE_SHELVED = `${GRO2_FIGURE} (displayed proudly at the front of the display shelf)`;
const GRO2_RAINBOW =
  "the rainbow painting — a child's painting of a bright rainbow sky with round white clouds " +
  "on the large drawing paper, the paper otherwise smooth and blank";
const GRO2_RAINBOW_ON_WALL = `${GRO2_RAINBOW} (hung on the classroom wall)`;

// ── growth 시드2 A분기(찰흙 인형 만들기 — 위기: 팔다리 자꾸 떨어짐) ──
// helper(단짝 짝꿍)=cast. p2는 배경 공용 놀이(도화지+붓 그림) — 분기와 무관하게 고정 프로즈.
const GROWTH_S2_A_COLS: EpisodeSceneColumns = {
  1: { scenery: GRO2_SHELF_CORNER, props: [GRO2_PAINTS, GRO2_PAPER, GRO2_DESK] },
  2: { scenery: GRO2_SHELF_CORNER, props: [GRO2_PAPER, GRO2_BRUSH, GRO2_DESK] },
  3: { scenery: GRO2_SHELF_CORNER, props: [GRO2_SHELF, GRO2_CLAY, GRO2_PAINTS] },
  4: { scenery: GRO2_SHELF_CORNER, props: [GRO2_CLAY, GRO2_PAINTS, GRO2_SHELF] },
  5: { scenery: GRO2_SHELF_CORNER, props: [GRO2_CLAY, GRO2_PAINTS, GRO2_SHELF] },
  6: { scenery: GRO2_SHELF_CORNER, props: [GRO2_CLAY, GRO2_DESK, GRO2_SHELF] },
  7: { scenery: GRO2_AISLE, props: [GRO2_CLAY, GRO2_DESK] },
  8: { scenery: GRO2_AISLE, props: [GRO2_PUDDLE, GRO2_CLAY] },
  9: { scenery: GRO2_AISLE, props: [GRO2_DESK, GRO2_CLAY] },
  10: { scenery: GRO2_BIG_DESK, props: [GRO2_DESK, GRO2_CLAY] },
  11: { scenery: GRO2_BIG_DESK, props: [GRO2_DESK, GRO2_CLAY] },
  12: { scenery: GRO2_BIG_DESK, props: [GRO2_DESK, GRO2_CLAY] },
  13: { scenery: GRO2_BIG_DESK, props: [GRO2_DESK, GRO2_CLAY] },
  14: { scenery: GRO2_BIG_DESK, props: [GRO2_DESK, GRO2_CLAY] },
  15: { scenery: GRO2_BIG_DESK, props: [GRO2_DESK, GRO2_CLAY] },
  16: { scenery: GRO2_BIG_DESK, props: [GRO2_DESK, GRO2_FIGURE] },
  17: { scenery: GRO2_BIG_DESK, props: [GRO2_DESK, GRO2_FIGURE] },
  18: { scenery: GRO2_ART_DUSK, props: [GRO2_FIGURE_SHELVED, GRO2_SHELF, GRO2_PAPER, GRO2_BRUSH] },
  19: { scenery: GRO2_ART_DUSK, props: [GRO2_FIGURE, GRO2_DESK] },
  20: { scenery: GRO2_ART_DUSK, props: [GRO2_FIGURE, GRO2_DESK] },
};

// ── growth 시드2 B분기(그림 그리기 — 위기: 물 쏟아져 번짐) ──
// 물통(JAR)은 p10–11만(엎기 전·엎는 순간). p16부터 완성 그림 상수. p18은 형제 목표(찰흙) 미러.
const GROWTH_S2_B_COLS: EpisodeSceneColumns = {
  1: { scenery: GRO2_SHELF_CORNER, props: [GRO2_PAINTS, GRO2_PAPER, GRO2_DESK] },
  2: { scenery: GRO2_SHELF_CORNER, props: [GRO2_PAPER, GRO2_BRUSH, GRO2_DESK] },
  3: { scenery: GRO2_SHELF_CORNER, props: [GRO2_SHELF, GRO2_CLAY, GRO2_PAINTS, GRO2_PAPER] },
  4: { scenery: GRO2_SHELF_CORNER, props: [GRO2_PAINTS, GRO2_PAPER, GRO2_SHELF] },
  5: { scenery: GRO2_SHELF_CORNER, props: [GRO2_BRUSH, GRO2_PAPER, GRO2_DESK] },
  6: { scenery: GRO2_SHELF_CORNER, props: [GRO2_BRUSH, GRO2_PAPER, GRO2_DESK] },
  7: { scenery: GRO2_AISLE, props: [GRO2_PAPER, GRO2_BRUSH, GRO2_DESK] },
  8: { scenery: GRO2_AISLE, props: [GRO2_PUDDLE, GRO2_PAPER] },
  9: { scenery: GRO2_AISLE, props: [GRO2_DESK, GRO2_PAPER, GRO2_BRUSH, GRO2_PAINTS] },
  10: { scenery: GRO2_BIG_DESK, props: [GRO2_DESK, GRO2_PAPER, GRO2_BRUSH, GRO2_JAR] },
  11: { scenery: GRO2_BIG_DESK, props: [GRO2_DESK, GRO2_PAPER, GRO2_JAR] },
  12: { scenery: GRO2_BIG_DESK, props: [GRO2_DESK, GRO2_PAPER, GRO2_BRUSH] },
  13: { scenery: GRO2_BIG_DESK, props: [GRO2_DESK, GRO2_PAPER, GRO2_BRUSH] },
  14: { scenery: GRO2_BIG_DESK, props: [GRO2_DESK, GRO2_PAPER, GRO2_BRUSH] },
  15: { scenery: GRO2_BIG_DESK, props: [GRO2_DESK, GRO2_PAPER, GRO2_BRUSH, GRO2_PAINTS] },
  16: { scenery: GRO2_BIG_DESK, props: [GRO2_DESK, GRO2_RAINBOW, GRO2_BRUSH] },
  17: { scenery: GRO2_BIG_DESK, props: [GRO2_DESK, GRO2_RAINBOW] },
  18: { scenery: GRO2_ART_DUSK, props: [GRO2_RAINBOW_ON_WALL, GRO2_CLAY, GRO2_DESK] },
  19: { scenery: GRO2_ART_DUSK, props: [GRO2_RAINBOW, GRO2_DESK] },
  20: { scenery: GRO2_ART_DUSK, props: [GRO2_RAINBOW, GRO2_DESK] },
};

// ── growth 시드3(자전거 동산) 공용 무대·소품 상수 ──
// 언덕·길은 지형=scenery. B는 p16부터 프로즈가 무대를 꼭대기로 옮기므로 꼭대기 변형 2종 추가.
const GRO3_PARK_DAY =
  "a green bicycle park on a breezy morning — grassy rolling hills, a smooth winding bike path, " +
  "blue sky with small white clouds";
const GRO3_PARK_DUSK =
  "a green bicycle park at sunset — grassy rolling hills, a smooth winding bike path, " +
  "a warm orange-pink sunset sky";
const GRO3_TOP_DAY =
  "the grassy top of the tallest hill in the bicycle park — a wide open view of the little town far below, " +
  "blue sky with small white clouds";
const GRO3_TOP_DUSK =
  "the grassy top of the tallest hill in the bicycle park — a wide open view of the little town far below, " +
  "glowing under a warm orange-pink sunset sky";

// 두발자전거 = 보조바퀴 없음이 서사 핵심. 벨은 p18(A)의 딸랑딸랑 회수 지점이라 디자인에 포함.
const GRO3_BIKE =
  "the bicycle — one small two-wheel bicycle with a cherry-red frame, cream-white tires, " +
  "a small silver bell on the handlebar, and no training wheels";
const GRO3_RACK = "the bike rack — a low wooden bike rack with a few pastel-colored bicycles parked in a row";
// p8 자갈밭은 프로즈 고정 장애물(지나는 방법만 %OBSTACLE_ACT%).
const GRO3_GRAVEL = "the gravel patch — a wide patch of round grey pebbles covering the bike path";

// ── growth 시드3 A분기(혼자 두발자전거 타기 — 위기: 잡아 주던 손 떨어짐) ──
// helper(든든한 형)=cast. p3의 "언덕 위 지나가는 자전거들"·p18의 "언덕 오르는 친구들"은 crowd/cast 몫 — 미pin.
const GROWTH_S3_A_COLS: EpisodeSceneColumns = {
  1: { scenery: GRO3_HILL_FOOT, props: [GRO3_BIKE, GRO3_RACK] },
  2: { scenery: GRO3_HILL_FOOT, props: [GRO3_BIKE] },
  3: { scenery: GRO3_HILL_FOOT, props: [GRO3_BIKE] },
  4: { scenery: GRO3_HILL_FOOT, props: [GRO3_BIKE] },
  5: { scenery: GRO3_HILL_FOOT, props: [GRO3_BIKE] },
  6: { scenery: GRO3_HILL_FOOT, props: [GRO3_BIKE] },
  7: { scenery: GRO3_FLAT_PATH, props: [GRO3_BIKE] },
  8: { scenery: GRO3_FLAT_PATH, props: [GRO3_GRAVEL, GRO3_BIKE] },
  9: { scenery: GRO3_FLAT_PATH, props: [GRO3_BIKE] },
  10: { scenery: GRO3_OPEN_RUN, props: [GRO3_BIKE] },
  11: { scenery: GRO3_OPEN_RUN, props: [GRO3_BIKE] },
  12: { scenery: GRO3_OPEN_RUN, props: [GRO3_BIKE] },
  13: { scenery: GRO3_OPEN_RUN, props: [GRO3_BIKE] },
  14: { scenery: GRO3_OPEN_RUN, props: [GRO3_BIKE] },
  15: { scenery: GRO3_OPEN_RUN, props: [GRO3_BIKE] },
  16: { scenery: GRO3_OPEN_RUN, props: [GRO3_BIKE] },
  17: { scenery: GRO3_OPEN_RUN, props: [GRO3_BIKE] },
  18: { scenery: GRO3_PARK_DUSK, props: [GRO3_BIKE] },
  19: { scenery: GRO3_PARK_DUSK, props: [GRO3_BIKE] },
  20: { scenery: GRO3_PARK_DUSK, props: [GRO3_BIKE] },
};

// ── growth 시드3 B분기(언덕 끝까지 오르기 — 위기: 다리 힘 빠짐) ──
// p16–18=꼭대기(낮), p19–20=꼭대기(노을 — p20 프로즈 "꼭대기 위로 노을"). p18 미러(자전거 탄 친구)는 crowd 몫.
const GROWTH_S3_B_COLS: EpisodeSceneColumns = {
  1: { scenery: GRO3_HILL_FOOT, props: [GRO3_BIKE, GRO3_RACK] },
  2: { scenery: GRO3_HILL_FOOT, props: [GRO3_BIKE] },
  3: { scenery: GRO3_HILL_FOOT, props: [GRO3_BIKE] },
  4: { scenery: GRO3_HILL_FOOT, props: [GRO3_BIKE] },
  5: { scenery: GRO3_HILL_FOOT, props: [GRO3_BIKE] },
  6: { scenery: GRO3_HILL_FOOT, props: [GRO3_BIKE] },
  7: { scenery: GRO3_SLOPE, props: [GRO3_BIKE] },
  8: { scenery: GRO3_SLOPE, props: [GRO3_GRAVEL, GRO3_BIKE] },
  9: { scenery: GRO3_SLOPE, props: [GRO3_BIKE] },
  10: { scenery: GRO3_SUMMIT, props: [GRO3_BIKE] },
  11: { scenery: GRO3_SUMMIT, props: [GRO3_BIKE] },
  12: { scenery: GRO3_SUMMIT, props: [GRO3_BIKE] },
  13: { scenery: GRO3_SUMMIT, props: [GRO3_BIKE] },
  14: { scenery: GRO3_SUMMIT, props: [GRO3_BIKE] },
  15: { scenery: GRO3_SUMMIT, props: [GRO3_BIKE] },
  16: { scenery: GRO3_SUMMIT, props: [GRO3_BIKE] },
  17: { scenery: GRO3_SUMMIT, props: [GRO3_BIKE] },
  18: { scenery: GRO3_TOP_DUSK, props: [GRO3_BIKE] },
  19: { scenery: GRO3_TOP_DUSK, props: [GRO3_BIKE] },
  20: { scenery: GRO3_TOP_DUSK, props: [GRO3_BIKE, GRO3_RACK] },
};

// ═══ [nature 초안 통합 — T7 S2] ═══
// ══ nature — 시드별 접두 NAT<seed>_. [정정 2026-07-30 uncast 승격 2차] 저작 당시 "전 8편 helpee 없음"
//    이었으나 이후 4건 승격됨(s0B 아기 새·s1B 반딧불이·s2B 아기 부엉이·s3A 고슴도치 — companionPalette
//    nature.goal.1/2/5/6). 승격된 생물은 cast(초상 락) 소유라 props 금지 원칙이 그대로 적용된다.
//    잔여 uncast 생물(꼬물이·어미 새·엄마 부엉이·형제 분기 카메오)은 여전히 action 텍스트 담당. ══

// ── nature 시드0(시냇가) 공용 무대·소품 ──
// ── [L2 무대 4단계 2026-08-04] nature 시드0 — 글의 4단계와 같은 단계 ──
// 옛 정의는 DAY/DUSK 2단계였고 20장 중 17장이 같은 문자열이었다(그림이 닮는 직접 원인).
// 이제 ①출발 ②첫 시도 장소 ③본 무대 ④귀로로 나누고, **단계마다 빛도 함께** 바꾼다.
// ⚠️ 팔레트 5색은 고정이다 — 빛의 방향·세기만 바뀐다(편집장 확정: 색을 갈지 않고 각도를 갈아 끼움).
const NAT0_S1_STREAM_MORNING =
  "the near bank of a woodland stream in early morning light — shallow sparkling water over smooth grey pebbles, " +
  "a row of flat stepping stones crossing to the far side, soft grassy bank dotted with tiny wildflowers, " +
  "low golden light coming from the left, long soft shadows";
const NAT0_S2_GRASS_PATCH =
  "a small patch of clover growing in tall grass beside the stream bank, seen close to the ground — " +
  "dense green clover leaves filling the lower half, tall grass blades leaning in from the sides, " +
  "the stream visible as a bright ribbon behind, bright mid-morning light from above";
const NAT0_S3_CLOVER_FIELD =
  "a wide open clover field on the far side of the stream — a broad sweep of green clover reaching to a low ridge, " +
  "one large pale boulder standing near the middle, tall grass walls at the edges, " +
  "high midday light, short shadows, the stream no longer in view";
const NAT0_S4_STREAM_EVENING =
  "the near bank of the same woodland stream at evening — the same stepping stones now catching warm orange light, " +
  "the water dark and calm, grass in soft shadow, low warm light coming from the right, long shadows the other way";
const NAT0_STONES =
  "the stepping stones — a line of five flat, round grey stones crossing the shallow stream";
const NAT0_NEST =
  "the bird's nest — a small round nest woven of brown twigs and dry grass, resting in a fork of the tall streamside tree";
const NAT0_MUD = "the mud patch — a wide squishy brown mud puddle stretching across the grassy path";
const NAT0_CLOVER_FIELD =
  "the clover patch — a soft low carpet of bright-green three-leaf clovers filling the meadow floor";
const NAT0_TALL_GRASS =
  "the tall-grass thicket — dense blades of green grass taller than a child, swaying close together";
const NAT0_ROCK = "the big rock — one wide, smooth grey boulder sitting at the meadow's edge";
const NAT0_FOURLEAF =
  "the four-leaf clover — a single bright-green clover with four heart-shaped leaves on a slender stem";
const NAT0_BRANCH = "the support branch — one sturdy forked brown branch propped under the nest";
const NAT0_FEATHER = "the gift feather — one small soft cream-white feather";

// ── nature 시드0 A분기(네잎클로버 찾기 — 위기: 풀숲 빽빽·길 잃을 뻔) ──
// ⚠️ p2 물놀이(%PLAY_ACT%)·p8 대응(%OBSTACLE_ACT%)·p9 한 잎씩 보기(%MID_ACT%)·p13(%SOL1_ACT%)·p17(%CELEBRATE_ACT%)은 선택 변수 — 고정 불가.
// ── 무대 4단계 · 자연 (2026-08-05) ───────────────────────────────────────
// s0A(NAT0_S1~S4)가 이미 4단계였고 나머지 7경로가 2단계였다. 같은 배치로 맞춘다.
// p1-5 ①출발 자리 · p6-7 ②건너가는 길 · p8-12 ③본 무대 · p13-15 ④저녁으로 돌아옴.
const NAT0_S2_STONES =
  "the line of flat stepping stones crossing the shallow woodland stream — smooth grey stones just above " +
  "sparkling water, the near bank behind and the far grassy bank ahead, bright morning light on the ripples";
const NAT0_S3_BIG_TREE =
  "the foot of a big old tree on the far side of the stream — a broad rough trunk rising out of soft grass, " +
  "low branches spreading overhead, dappled sunlight falling through the leaves";

const NAT1_PATH =
  "a narrow path winding between tall flower stalks — blossoms rising higher than a child on both sides, " +
  "a thin strip of soft earth underfoot, warm sunlight filtering down between the stems";
const NAT1_INNER =
  "the open heart of the flower field — a small sunlit clearing ringed by tall blossoms, " +
  "soft grass in the middle, bright light pouring straight down, drifting petals in the air";
const NAT1_SHADE =
  "the shaded inner corner of the flower field — tall blossoms leaning together overhead, " +
  "cool green shadow beneath, a few thin sunbeams slipping through, damp soft earth";

const NAT2_ROOTS =
  "the tangle of thick tree roots at the base of the big tree — broad roots arching over soft earth, " +
  "gaps and hollows between them, dappled afternoon light across the bark";
const NAT2_LEAF_MOUND =
  "a deep drift of fallen leaves banked against the big tree — a wide mound of red and gold leaves, " +
  "the trunk rising behind, warm afternoon light glowing through the leaf edges";
const NAT2_BACK_HOLLOW =
  "the shaded back of the big tree — the far side of the trunk with a round dark hollow low in the bark, " +
  "cool green shade, moss along the roots, quiet filtered light";

const NAT3_SLOPE =
  "the middle of the maple hill slope — a winding path of packed earth running down between red and gold trees, " +
  "fallen leaves drifted along both sides, low afternoon sun through the branches";
const NAT3_DEEP_PILE =
  "a deep hollow of piled autumn leaves at the bottom of the hill — a wide soft pool of red and gold leaves, " +
  "bare branches arching above, warm slanting light";
const NAT3_NEAR_TOP =
  "the rocky shoulder just below the hilltop — flat stones stepping upward between low bushes, " +
  "the golden crown of the hilltop tree glowing just above, wide bright sky beyond";

const NATURE_S0_A_COLS: EpisodeSceneColumns = {
  1: { scenery: NAT0_S1_STREAM_MORNING, props: [NAT0_STONES, NAT0_NEST] },
  2: { scenery: NAT0_S1_STREAM_MORNING, props: [NAT0_STONES, NAT0_NEST] },
  3: { scenery: NAT0_S1_STREAM_MORNING, props: [NAT0_NEST, NAT0_STONES] },
  4: { scenery: NAT0_S1_STREAM_MORNING, props: [NAT0_NEST, NAT0_STONES] },
  5: { scenery: NAT0_S1_STREAM_MORNING, props: [NAT0_NEST, NAT0_STONES] },
  6: { scenery: NAT0_S1_STREAM_MORNING, props: [NAT0_STONES, NAT0_NEST] },
  7: { scenery: NAT0_S2_GRASS_PATCH, props: [NAT0_STONES] },
  8: { scenery: NAT0_S2_GRASS_PATCH, props: [NAT0_MUD] },
  9: { scenery: NAT0_S2_GRASS_PATCH, props: [NAT0_CLOVER_FIELD] },
  10: { scenery: NAT0_S3_CLOVER_FIELD, props: [NAT0_CLOVER_FIELD] },
  11: { scenery: NAT0_S3_CLOVER_FIELD, props: [NAT0_TALL_GRASS, NAT0_CLOVER_FIELD] },
  12: { scenery: NAT0_S3_CLOVER_FIELD, props: [NAT0_TALL_GRASS] },
  13: { scenery: NAT0_S3_CLOVER_FIELD, props: [NAT0_TALL_GRASS] },
  14: { scenery: NAT0_S3_CLOVER_FIELD, props: [NAT0_ROCK, NAT0_CLOVER_FIELD] },
  15: { scenery: NAT0_S3_CLOVER_FIELD, props: [NAT0_ROCK, NAT0_CLOVER_FIELD] },
  16: { scenery: NAT0_S3_CLOVER_FIELD, props: [NAT0_FOURLEAF, NAT0_ROCK, NAT0_CLOVER_FIELD] },
  17: { scenery: NAT0_S3_CLOVER_FIELD, props: [NAT0_FOURLEAF, NAT0_ROCK] },
  18: { scenery: NAT0_S4_STREAM_EVENING, props: [NAT0_FOURLEAF, NAT0_NEST] },
  19: { scenery: NAT0_S4_STREAM_EVENING, props: [NAT0_FOURLEAF, NAT0_NEST, NAT0_STONES] },
  20: { scenery: NAT0_S4_STREAM_EVENING, props: [NAT0_FOURLEAF, NAT0_STONES] },
};

// ── nature 시드0 B분기(둥지 지키기 — 위기: 바람에 둥지 기울어짐) ──
// 아기 새·어미 새 = 생물이라 props 금지(둥지·받침 가지·깃털만 pin). 기울기·낙하는 action이 담당.
// p15–16 나뭇가지 받침은 프로즈 고정(%MID_ACT% 디폴트 "나뭇가지로 받치기"와 별개 — 선택과 무관하게 안전).
const NATURE_S0_B_COLS: EpisodeSceneColumns = {
  1: { scenery: NAT0_S1_STREAM_MORNING, props: [NAT0_STONES, NAT0_NEST] },
  2: { scenery: NAT0_S1_STREAM_MORNING, props: [NAT0_STONES, NAT0_NEST] },
  3: { scenery: NAT0_S1_STREAM_MORNING, props: [NAT0_NEST, NAT0_STONES] },
  4: { scenery: NAT0_S1_STREAM_MORNING, props: [NAT0_NEST] },
  5: { scenery: NAT0_S1_STREAM_MORNING, props: [NAT0_NEST] },
  6: { scenery: NAT0_S1_STREAM_MORNING, props: [NAT0_NEST, NAT0_STONES] },
  7: { scenery: NAT0_S2_STONES, props: [NAT0_STONES] },
  8: { scenery: NAT0_S2_STONES, props: [NAT0_MUD] },
  9: { scenery: NAT0_S2_STONES, props: [NAT0_NEST] },
  10: { scenery: NAT0_S3_BIG_TREE, props: [NAT0_NEST] },
  11: { scenery: NAT0_S3_BIG_TREE, props: [NAT0_NEST] },
  12: { scenery: NAT0_S3_BIG_TREE, props: [NAT0_NEST] },
  13: { scenery: NAT0_S3_BIG_TREE, props: [NAT0_NEST] },
  14: { scenery: NAT0_S3_BIG_TREE, props: [NAT0_NEST] },
  15: { scenery: NAT0_S3_BIG_TREE, props: [NAT0_NEST, NAT0_BRANCH] },
  16: { scenery: NAT0_S3_BIG_TREE, props: [NAT0_NEST, NAT0_BRANCH] },
  17: { scenery: NAT0_S3_BIG_TREE, props: [NAT0_NEST, NAT0_BRANCH] },
  18: { scenery: NAT0_S4_STREAM_EVENING, props: [NAT0_NEST, NAT0_BRANCH, NAT0_FEATHER, NAT0_FOURLEAF] },
  19: { scenery: NAT0_S4_STREAM_EVENING, props: [NAT0_NEST, NAT0_BRANCH, NAT0_FEATHER] },
  20: { scenery: NAT0_S4_STREAM_EVENING, props: [NAT0_NEST, NAT0_BRANCH, NAT0_FEATHER] },
};

// ── nature 시드1(꽃밭) 공용 무대·소품 ──
const NAT1_FIELD_DAY =
  "a wide flower field in soft daylight — rolling drifts of pink, yellow, and blue blossoms, " +
  "narrow grassy paths winding between the flower beds, petals drifting on a light breeze";
const NAT1_FIELD_DUSK =
  "a wide flower field at sunset-twilight — rolling drifts of pink, yellow, and blue blossoms turning to " +
  "soft colorful silhouettes under a warm orange glow fading into violet, the sky still holding a pale light";

// 소원 꽃 = 프로즈 고정 목표 사물 — 상태(봉오리→반개→만개)만 페이지가 소유, 코어 디자인은 공유(호랑이 인형 패턴).
const NAT1_WISH_CORE =
  "the wish flower — one tall flower on a slender green stem, a little taller than the blossoms around it";
const NAT1_WISH_BUD = `${NAT1_WISH_CORE}, its pearl-white petals closed tight in a round bud that glows with a faint starry shimmer`;
const NAT1_WISH_HALF = `${NAT1_WISH_CORE}, its pearl-white petals just beginning to part, a soft golden glow peeking from inside`;
const NAT1_WISH_BLOOM = `${NAT1_WISH_CORE}, its pearl-white petals open wide around a softly glowing golden heart`;
const NAT1_WISH_BUD_FAR = `${NAT1_WISH_BUD} (a little way off among the blossoms)`;
const NAT1_WISH_BLOOM_FAR = `${NAT1_WISH_BLOOM} (far across the field)`;
const NAT1_SEED_DRIFT =
  "the dandelion seed drift — a thick floating cloud of white dandelion seeds hanging over the path";
const NAT1_BUSH =
  "the firefly bush — one low rounded bush with deep-green leaves at the edge of the flower field";

// ── nature 시드1 A분기(소원 꽃 깨우기 — 위기: 꽃잎 안 열림) ──
// ⚠️ p9 이슬 톡(%MID_ACT%)은 선택 변수 — 이슬 pin 금지. 반딧불이(p18)는 생물 — action 담당.
const NATURE_S1_A_COLS: EpisodeSceneColumns = {
  1: { scenery: NAT1_FIELD_DAY, props: [NAT1_WISH_BUD_FAR] },
  2: { scenery: NAT1_FIELD_DAY, props: [NAT1_WISH_BUD_FAR] },
  3: { scenery: NAT1_FIELD_DAY, props: [NAT1_WISH_BUD_FAR, NAT1_BUSH] },
  4: { scenery: NAT1_FIELD_DAY, props: [NAT1_WISH_BUD] },
  5: { scenery: NAT1_FIELD_DAY, props: [NAT1_WISH_BUD] },
  6: { scenery: NAT1_FIELD_DAY, props: [NAT1_WISH_BUD] },
  7: { scenery: NAT1_PATH, props: [NAT1_WISH_BUD_FAR] },
  8: { scenery: NAT1_PATH, props: [NAT1_SEED_DRIFT] },
  9: { scenery: NAT1_PATH, props: [NAT1_WISH_BUD] },
  10: { scenery: NAT1_INNER, props: [NAT1_WISH_BUD] },
  11: { scenery: NAT1_INNER, props: [NAT1_WISH_BUD] },
  12: { scenery: NAT1_INNER, props: [NAT1_WISH_BUD] },
  13: { scenery: NAT1_INNER, props: [NAT1_WISH_BUD] },
  14: { scenery: NAT1_INNER, props: [NAT1_WISH_HALF] },
  15: { scenery: NAT1_INNER, props: [NAT1_WISH_HALF] },
  16: { scenery: NAT1_INNER, props: [NAT1_WISH_BLOOM] },
  17: { scenery: NAT1_INNER, props: [NAT1_WISH_BLOOM] },
  18: { scenery: NAT1_FIELD_DUSK, props: [NAT1_WISH_BLOOM] },
  19: { scenery: NAT1_FIELD_DUSK, props: [NAT1_WISH_BLOOM] },
  20: { scenery: NAT1_FIELD_DUSK, props: [NAT1_WISH_BLOOM] },
};

// ── nature 시드1 B분기(반딧불이 만나기 — 위기: 자꾸 숨음) ──
// 반딧불이 = 생물 props 금지 — 서식처(덤불)만 pin. 프로즈 p7 "어스름"부터 dusk(p10 "아직 환해"와
// 양립하도록 dusk 상수가 '아직 옅은 빛이 남은 하늘'을 명시).
const NATURE_S1_B_COLS: EpisodeSceneColumns = {
  1: { scenery: NAT1_FIELD_DAY, props: [NAT1_WISH_BUD_FAR] },
  2: { scenery: NAT1_FIELD_DAY, props: [NAT1_WISH_BUD_FAR] },
  3: { scenery: NAT1_FIELD_DAY, props: [NAT1_BUSH, NAT1_WISH_BUD_FAR] },
  4: { scenery: NAT1_FIELD_DAY, props: [NAT1_BUSH] },
  5: { scenery: NAT1_FIELD_DAY, props: [NAT1_BUSH] },
  6: { scenery: NAT1_FIELD_DAY, props: [NAT1_BUSH] },
  7: { scenery: NAT1_PATH, props: [NAT1_BUSH] },
  8: { scenery: NAT1_PATH, props: [NAT1_SEED_DRIFT] },
  9: { scenery: NAT1_PATH, props: [NAT1_BUSH] },
  10: { scenery: NAT1_SHADE, props: [NAT1_BUSH] },
  11: { scenery: NAT1_SHADE, props: [NAT1_BUSH] },
  12: { scenery: NAT1_SHADE, props: [NAT1_BUSH] },
  13: { scenery: NAT1_SHADE, props: [NAT1_BUSH] },
  14: { scenery: NAT1_SHADE, props: [NAT1_BUSH] },
  15: { scenery: NAT1_SHADE, props: [NAT1_BUSH] },
  16: { scenery: NAT1_SHADE, props: [NAT1_BUSH] },
  17: { scenery: NAT1_SHADE, props: [NAT1_BUSH] },
  18: { scenery: NAT1_FIELD_DUSK, props: [NAT1_WISH_BLOOM_FAR, NAT1_BUSH] },
  19: { scenery: NAT1_FIELD_DUSK, props: [NAT1_BUSH] },
  20: { scenery: NAT1_FIELD_DUSK, props: [NAT1_BUSH] },
};

// ── nature 시드2(큰 나무) 공용 무대·소품 ──
const NAT2_TREE_DAY =
  "beneath one giant old tree in daylight — a thick ridged brown trunk, wide branches of orange-and-gold " +
  "autumn leaves, sunlight falling in bright patches through the canopy, mossy roots curling over soft earth";
const NAT2_TREE_DUSK =
  "beneath one giant old tree at dusk — a thick ridged brown trunk, wide branches of orange-and-gold " +
  "autumn leaves, low warm evening light slanting through the canopy";
const NAT2_HOLLOW =
  "the tree hollow — one round, dark knothole opening in the great tree's trunk at child height, rimmed with soft green moss";
const NAT2_LEAF_DRIFTS =
  "the fallen-leaf drifts — loose drifts of red, orange, and yellow maple leaves scattered across the ground";
// ⚠️ 왕관을 '엮는 재료'는 %MID_ACT% 선택 변수(풀줄기/…) — 디자인에 밴드 재질을 박지 않는다.
const NAT2_CROWN =
  "the maple-leaf crown — a round crown woven from overlapping red, orange, and yellow maple leaves";
const NAT2_ACORNS = "the acorn pair — two small shiny brown acorns with rough tan caps";

// ── nature 시드2 A분기(단풍잎 왕관 — 위기: 바람에 잎 흩어짐) ──
// ⚠️ p8 낙엽 산(%OBSTACLE_ACT% 대응)·p9 엮기(%MID_ACT%)·p13 개구리 혀(%SOL1_ACT%)는 변수. 꼬물이(p18)=생물.
const NATURE_S2_A_COLS: EpisodeSceneColumns = {
  1: { scenery: NAT2_TREE_DAY, props: [NAT2_HOLLOW, NAT2_LEAF_DRIFTS] },
  2: { scenery: NAT2_TREE_DAY, props: [NAT2_LEAF_DRIFTS, NAT2_HOLLOW] },
  3: { scenery: NAT2_TREE_DAY, props: [NAT2_HOLLOW, NAT2_LEAF_DRIFTS] },
  4: { scenery: NAT2_TREE_DAY, props: [NAT2_LEAF_DRIFTS, NAT2_HOLLOW] },
  5: { scenery: NAT2_TREE_DAY, props: [NAT2_LEAF_DRIFTS] },
  6: { scenery: NAT2_TREE_DAY, props: [NAT2_LEAF_DRIFTS, NAT2_HOLLOW] },
  7: { scenery: NAT2_ROOTS, props: [NAT2_LEAF_DRIFTS] },
  8: { scenery: NAT2_ROOTS, props: [NAT2_LEAF_DRIFTS] },
  9: { scenery: NAT2_ROOTS, props: [NAT2_LEAF_DRIFTS] },
  10: { scenery: NAT2_LEAF_MOUND, props: [NAT2_LEAF_DRIFTS] },
  11: { scenery: NAT2_LEAF_MOUND, props: [NAT2_LEAF_DRIFTS] },
  12: { scenery: NAT2_LEAF_MOUND, props: [NAT2_LEAF_DRIFTS] },
  13: { scenery: NAT2_LEAF_MOUND, props: [NAT2_LEAF_DRIFTS] },
  14: { scenery: NAT2_LEAF_MOUND, props: [NAT2_LEAF_DRIFTS] },
  15: { scenery: NAT2_LEAF_MOUND, props: [NAT2_LEAF_DRIFTS] },
  16: { scenery: NAT2_LEAF_MOUND, props: [NAT2_CROWN, NAT2_LEAF_DRIFTS] },
  17: { scenery: NAT2_LEAF_MOUND, props: [NAT2_CROWN, NAT2_LEAF_DRIFTS] },
  18: { scenery: NAT2_TREE_DUSK, props: [NAT2_CROWN, NAT2_HOLLOW] },
  19: { scenery: NAT2_TREE_DUSK, props: [NAT2_CROWN, NAT2_LEAF_DRIFTS] },
  20: { scenery: NAT2_TREE_DUSK, props: [NAT2_CROWN, NAT2_LEAF_DRIFTS] },
};

// ── nature 시드2 B분기(아기 부엉이 — 위기: 엄마 잃고 울음) ──
// 아기·엄마 부엉이 = 생물 props 금지. ⚠️ p9 손전등(%MID_ACT% 디폴트) = 선택 사물 — pin 금지.
const NATURE_S2_B_COLS: EpisodeSceneColumns = {
  1: { scenery: NAT2_TREE_DAY, props: [NAT2_HOLLOW, NAT2_LEAF_DRIFTS] },
  2: { scenery: NAT2_TREE_DAY, props: [NAT2_LEAF_DRIFTS, NAT2_HOLLOW] },
  3: { scenery: NAT2_TREE_DAY, props: [NAT2_HOLLOW, NAT2_LEAF_DRIFTS] },
  4: { scenery: NAT2_TREE_DAY, props: [NAT2_HOLLOW] },
  5: { scenery: NAT2_TREE_DAY, props: [NAT2_HOLLOW] },
  6: { scenery: NAT2_TREE_DAY, props: [NAT2_HOLLOW, NAT2_LEAF_DRIFTS] },
  7: { scenery: NAT2_ROOTS, props: [NAT2_LEAF_DRIFTS, NAT2_HOLLOW] },
  8: { scenery: NAT2_ROOTS, props: [NAT2_LEAF_DRIFTS] },
  9: { scenery: NAT2_ROOTS, props: [NAT2_HOLLOW] },
  10: { scenery: NAT2_BACK_HOLLOW, props: [NAT2_HOLLOW] },
  11: { scenery: NAT2_BACK_HOLLOW, props: [NAT2_HOLLOW] },
  12: { scenery: NAT2_BACK_HOLLOW, props: [NAT2_HOLLOW] },
  13: { scenery: NAT2_BACK_HOLLOW, props: [NAT2_HOLLOW] },
  14: { scenery: NAT2_BACK_HOLLOW, props: [NAT2_HOLLOW] },
  15: { scenery: NAT2_BACK_HOLLOW, props: [NAT2_LEAF_DRIFTS] },
  16: { scenery: NAT2_BACK_HOLLOW, props: [NAT2_LEAF_DRIFTS] },
  17: { scenery: NAT2_BACK_HOLLOW, props: [NAT2_LEAF_DRIFTS] },
  18: { scenery: NAT2_TREE_DUSK, props: [NAT2_ACORNS, NAT2_LEAF_DRIFTS] },
  19: { scenery: NAT2_TREE_DUSK, props: [NAT2_ACORNS, NAT2_LEAF_DRIFTS] },
  20: { scenery: NAT2_TREE_DUSK, props: [NAT2_ACORNS, NAT2_LEAF_DRIFTS] },
};

// ── nature 시드3(단풍 언덕) 공용 무대·소품 ──
const NAT3_HILL_DAY =
  "a rolling autumn hillside in crisp daylight — slopes of red and yellow maple trees, a gentle path " +
  "climbing toward the crest, single leaves drifting down in the breeze";
const NAT3_HILL_DUSK =
  "a rolling autumn hillside at sunset — slopes of red and yellow maple trees glowing under a warm " +
  "orange evening sky, single leaves drifting down in the breeze";
const NAT3_LEAF_PILES =
  "the leaf piles — deep soft mounds of fallen brown and red leaves heaped along the hillside path";
const NAT3_GOLD_TREE =
  "the golden tree — one tall broad tree at the hill's crest whose leaves all shine a pale glittering gold";
const NAT3_GOLD_TREE_FAR = `${NAT3_GOLD_TREE} (small and far away at the top of the hill)`;
const NAT3_LEAF_POOL =
  "the leaf pool — a wide shallow hollow in the ground brimming with loose brown leaves, right in front of the golden tree";
const NAT3_ACORN = "the gift acorn — one small shiny brown acorn with a rough tan cap";
const NAT3_GOLD_LEAF = "the golden leaf — one shiny pale-gold maple leaf";

// ── nature 시드3 A분기(낙엽 속 고슴도치 — 위기: 파묻혀 꼼짝 못함) ──
// 고슴도치 = 생물 props 금지. ⚠️ p9 소리 듣기(%MID_ACT%)·p13 토끼 앞발(%SOL1_ACT%)은 변수.
const NATURE_S3_A_COLS: EpisodeSceneColumns = {
  1: { scenery: NAT3_HILL_DAY, props: [NAT3_LEAF_PILES, NAT3_GOLD_TREE_FAR] },
  2: { scenery: NAT3_HILL_DAY, props: [NAT3_LEAF_PILES, NAT3_GOLD_TREE_FAR] },
  3: { scenery: NAT3_HILL_DAY, props: [NAT3_LEAF_PILES, NAT3_GOLD_TREE_FAR] },
  4: { scenery: NAT3_HILL_DAY, props: [NAT3_LEAF_PILES, NAT3_GOLD_TREE_FAR] },
  5: { scenery: NAT3_HILL_DAY, props: [NAT3_LEAF_PILES] },
  6: { scenery: NAT3_HILL_DAY, props: [NAT3_LEAF_PILES] },
  7: { scenery: NAT3_SLOPE, props: [NAT3_LEAF_PILES, NAT3_GOLD_TREE_FAR] },
  8: { scenery: NAT3_SLOPE, props: [NAT3_LEAF_PILES] },
  9: { scenery: NAT3_SLOPE, props: [NAT3_LEAF_PILES] },
  10: { scenery: NAT3_DEEP_PILE, props: [NAT3_LEAF_PILES] },
  11: { scenery: NAT3_DEEP_PILE, props: [NAT3_LEAF_PILES] },
  12: { scenery: NAT3_DEEP_PILE, props: [NAT3_LEAF_PILES] },
  13: { scenery: NAT3_DEEP_PILE, props: [NAT3_LEAF_PILES] },
  14: { scenery: NAT3_DEEP_PILE, props: [NAT3_LEAF_PILES] },
  15: { scenery: NAT3_DEEP_PILE, props: [NAT3_LEAF_PILES] },
  16: { scenery: NAT3_DEEP_PILE, props: [NAT3_LEAF_PILES] },
  17: { scenery: NAT3_DEEP_PILE, props: [NAT3_LEAF_PILES] },
  18: { scenery: NAT3_HILL_DUSK, props: [NAT3_ACORN, NAT3_GOLD_TREE_FAR, NAT3_LEAF_PILES] },
  19: { scenery: NAT3_HILL_DUSK, props: [NAT3_ACORN, NAT3_LEAF_PILES] },
  20: { scenery: NAT3_HILL_DUSK, props: [NAT3_ACORN, NAT3_LEAF_PILES] },
};

// ── nature 시드3 B분기(황금빛 나무 — 위기: 낙엽 웅덩이 푹푹 꺼짐) ──
// ⚠️ p9 낙엽 다리(%MID_ACT% 디폴트) = 선택 사물 — pin 금지. p13 폴짝 건너기(%SOL1_ACT%)도 변수.
const NATURE_S3_B_COLS: EpisodeSceneColumns = {
  1: { scenery: NAT3_HILL_DAY, props: [NAT3_LEAF_PILES, NAT3_GOLD_TREE_FAR] },
  2: { scenery: NAT3_HILL_DAY, props: [NAT3_LEAF_PILES, NAT3_GOLD_TREE_FAR] },
  3: { scenery: NAT3_HILL_DAY, props: [NAT3_LEAF_PILES, NAT3_GOLD_TREE_FAR] },
  4: { scenery: NAT3_HILL_DAY, props: [NAT3_GOLD_TREE_FAR, NAT3_LEAF_PILES] },
  5: { scenery: NAT3_HILL_DAY, props: [NAT3_GOLD_TREE_FAR] },
  6: { scenery: NAT3_HILL_DAY, props: [NAT3_GOLD_TREE_FAR, NAT3_LEAF_PILES] },
  7: { scenery: NAT3_SLOPE, props: [NAT3_GOLD_TREE_FAR, NAT3_LEAF_PILES] },
  8: { scenery: NAT3_SLOPE, props: [NAT3_LEAF_PILES, NAT3_GOLD_TREE_FAR] },
  9: { scenery: NAT3_SLOPE, props: [NAT3_GOLD_TREE_FAR, NAT3_LEAF_PILES] },
  10: { scenery: NAT3_NEAR_TOP, props: [NAT3_LEAF_POOL, NAT3_GOLD_TREE] },
  11: { scenery: NAT3_NEAR_TOP, props: [NAT3_LEAF_POOL, NAT3_GOLD_TREE] },
  12: { scenery: NAT3_NEAR_TOP, props: [NAT3_LEAF_POOL, NAT3_GOLD_TREE] },
  13: { scenery: NAT3_NEAR_TOP, props: [NAT3_LEAF_POOL, NAT3_GOLD_TREE] },
  14: { scenery: NAT3_NEAR_TOP, props: [NAT3_GOLD_TREE, NAT3_LEAF_POOL] },
  15: { scenery: NAT3_NEAR_TOP, props: [NAT3_GOLD_TREE] },
  16: { scenery: NAT3_NEAR_TOP, props: [NAT3_GOLD_TREE] },
  17: { scenery: NAT3_NEAR_TOP, props: [NAT3_GOLD_TREE] },
  18: { scenery: NAT3_HILL_DUSK, props: [NAT3_GOLD_LEAF, NAT3_GOLD_TREE, NAT3_LEAF_PILES] },
  19: { scenery: NAT3_HILL_DUSK, props: [NAT3_GOLD_LEAF, NAT3_GOLD_TREE] },
  20: { scenery: NAT3_HILL_DUSK, props: [NAT3_GOLD_LEAF, NAT3_GOLD_TREE] },
};

// ═══ [family2 초안 통합 — T7 S2] ═══
// ── family 시드0(거실 소파) 공용 무대·소품 상수 ──
// 무대: 빛·벽·바닥만(마룻바닥은 p8 걸림돌이라 무대에 명시). 소파 디자인은 props가 단일 진실.
const FAM0_LIVING_DAY =
  "a cozy home living room in soft morning daylight — warm cream walls, a polished honey-wood floor, " +
  "and a wide window with sheer white curtains letting in gentle light";
const FAM0_LIVING_DUSK =
  "a cozy home living room at dusk — warm cream walls, a polished honey-wood floor, " +
  "soft orange evening light glowing through the wide window";
// 산문은 거실에 머물지 않는다 — **복도를 건너 창고까지 갔다가 돌아온다**(p6 "마룻바닥을 살금살금
// 건너갔어요" · p8 "창고 문 앞에 닿았어요" · p9 "창고가 캄캄해졌답니다"). 무대가 전 쪽 "거실"이면
// 그림이 글과 어긋난다(2026-08-05 실측). 아래 4개가 그 여정이다.
const FAM0_HALL =
  "the home hallway just off the living room — the same polished honey-wood floorboards running away " +
  "into shadow, plain cream walls, two closed doors, dim now that the evening light no longer reaches";
const FAM0_STORE =
  "the home storeroom — a small windowless room lined floor to ceiling with plain wooden shelves, " +
  "stacked cardboard boxes and folded blankets, dusty and dim";
const FAM0_STORE_DARK =
  "the home storeroom gone dark — the plain wooden shelves and stacked boxes now only dim blue-grey shapes, " +
  "everything unlit except the small patch one beam happens to touch";
const FAM0_LIVING_LAMP =
  "the cozy home living room at night with the lamps lit — warm cream walls, a polished honey-wood floor, " +
  "pools of soft yellow lamplight, and the wide window gone deep blue";
const FAM0_BEDROOM =
  "a small cozy child's bedroom at night — warm cream walls, a low bed with a soft thick quilt, " +
  "one small bedside glow, and the doorway opening onto the darkened living room beyond";

const FAM0_SOFA =
  "the sofa — one big butter-yellow fabric sofa with rounded armrests and two cream cushions, " +
  "standing on short wooden legs with a shadowy gap underneath, on a round pale-blue rug";
// ⚠️ 벽걸이 달력은 제거됐다(2026-08-02). 달력은 **숫자 그리드가 곧 그 사물의 정의**라
//   "달력을 그리되 숫자는 쓰지 마라"가 모순 지시다 — 여기 있던 `no readable letters or numbers`
//   문구가 실제로 무시됐고, 반복 렌더 실측에서 **3장 중 1장**이 달력 숫자를 그렸다
//   ("S M T W T F S 1 2 3 … 31", "JUL 2024"). 프롬프트 처방 2종(전역 가드 문구·가드 위치)이
//   모두 실패했다 — 근거 = `littletale-evals/R5-TEXT-IN-IMAGE.md`.
//   같은 이유로 **신문·간판·표지판·메뉴판**도 소품에 넣지 말 것. 반면 책은 `blank cover`가
//   시각적으로 성립해 억제 문구가 부분적으로 먹는다(8%).
// ⚠️ 곰인형: B분기 helpee(초상 락) → B 테이블엔 없다(시드1 호랑이와 동일 규칙).
//   A분기는 helpee 미배정이라 순수 소품 — 디자인은 B의 helpee traitByWorld 폴백(갈색·둥근 귀·크림
//   주둥이/발바닥·빨간 리본·단추 눈)과 동일하게 맞춰 두 분기의 곰인형이 같은 개체로 보이게 한다.
const FAM0_BEAR =
  "the teddy bear plush — a soft brown teddy bear with round ears, a cream muzzle and paw pads, " +
  "a red ribbon around its neck, and black button eyes";
const FAM0_BEAR_UNDER = `${FAM0_BEAR} (stuck under the sofa, only its feet peeking out)`;
// 풍선·색종이·상자는 이 분기(A) 프로즈 리터럴(p9–11) — 선택 치환 아님. B 프로즈엔 등장하지 않는다.
const FAM0_BALLOONS =
  "the party balloons — round party balloons in soft pink, pale yellow, and sky blue, tied with thin white strings";
const FAM0_PAPER =
  "the paper decorations — hand-cut colored-paper circles, triangles, and hearts strung on a thin thread";
const FAM0_BOX = "the cardboard box — a plain light-brown cardboard box with open flaps";
const FAM0_LIGHT = "the flashlight — a small rounded yellow flashlight casting a soft round beam";

// ── family 시드0 A분기(강아지 댕댕이 깜짝 생일 파티) ──
// 무대 4단계: 거실 저녁(p1-5) → 복도(p6-7) → 창고·캄캄(p8-9) → 복도 귀로(p10) → 램프 켠 거실(p11-14) → 침실(p15).
// ⚠️ 댕댕이(강아지)는 cast도 아니고 생물이라 props 금지 — 드리프트는 cast/action 몫.
const FAMILY_S0_A_COLS: EpisodeSceneColumns = {
  1: { scenery: FAM0_LIVING_DUSK, props: [FAM0_SOFA] },
  2: { scenery: FAM0_LIVING_DUSK, props: [FAM0_SOFA] },
  3: { scenery: FAM0_LIVING_DUSK, props: [FAM0_SOFA, FAM0_BEAR_UNDER] },
  4: { scenery: FAM0_LIVING_DUSK, props: [FAM0_SOFA, FAM0_BEAR_UNDER] },
  5: { scenery: FAM0_LIVING_DUSK, props: [FAM0_SOFA, FAM0_BEAR_UNDER] },
  6: { scenery: FAM0_LIVING_DUSK, props: [FAM0_SOFA, FAM0_BEAR_UNDER] },
  7: { scenery: FAM0_HALL, props: [] },
  8: { scenery: FAM0_HALL, props: [] },
  9: { scenery: FAM0_HALL, props: [] },
  10: { scenery: FAM0_STORE, props: [FAM0_BOX, FAM0_LIGHT] },
  11: { scenery: FAM0_STORE_DARK, props: [FAM0_LIGHT] },
  12: { scenery: FAM0_STORE_DARK, props: [FAM0_LIGHT] },
  13: { scenery: FAM0_HALL, props: [FAM0_BOX] },
  14: { scenery: FAM0_HALL, props: [FAM0_BOX] },
  15: { scenery: FAM0_HALL, props: [FAM0_BOX] },
  16: { scenery: FAM0_LIVING_LAMP, props: [FAM0_BALLOONS, FAM0_PAPER, FAM0_SOFA] },
  17: { scenery: FAM0_LIVING_LAMP, props: [FAM0_BALLOONS, FAM0_PAPER, FAM0_SOFA] },
  18: { scenery: FAM0_LIVING_LAMP, props: [FAM0_BALLOONS, FAM0_PAPER, FAM0_SOFA, FAM0_BEAR] },
  19: { scenery: FAM0_LIVING_LAMP, props: [FAM0_BALLOONS, FAM0_PAPER, FAM0_SOFA, FAM0_BEAR] },
  20: { scenery: FAM0_BEDROOM, props: [FAM0_BEAR] },
};

// ── family 시드0 B분기(곰인형 구출 — 창고 손전등을 가지러 간다) ──
// 무대 4단계: 거실 저녁(p1-5) → 복도(p6-7) → 창고·캄캄(p8-9) → 램프 켠 거실(p10-14) → 침실(p15).
// 곰인형 = helpee(cast·초상 락) → props 제외. 손전등은 프로즈 리터럴이라 pin.
const FAMILY_S0_B_COLS: EpisodeSceneColumns = {
  1: { scenery: FAM0_LIVING_DUSK, props: [FAM0_SOFA] },
  2: { scenery: FAM0_LIVING_DUSK, props: [FAM0_SOFA] },
  3: { scenery: FAM0_LIVING_DUSK, props: [FAM0_SOFA] },
  4: { scenery: FAM0_LIVING_DUSK, props: [FAM0_SOFA] },
  5: { scenery: FAM0_LIVING_DUSK, props: [FAM0_SOFA] },
  6: { scenery: FAM0_LIVING_DUSK, props: [FAM0_SOFA] },
  7: { scenery: FAM0_HALL, props: [] },
  8: { scenery: FAM0_HALL, props: [] },
  9: { scenery: FAM0_HALL, props: [] },
  10: { scenery: FAM0_STORE, props: [] },
  11: { scenery: FAM0_STORE_DARK, props: [FAM0_LIGHT] },
  12: { scenery: FAM0_STORE_DARK, props: [FAM0_LIGHT] },
  13: { scenery: FAM0_LIVING_LAMP, props: [FAM0_SOFA, FAM0_LIGHT] },
  14: { scenery: FAM0_LIVING_LAMP, props: [FAM0_SOFA, FAM0_LIGHT] },
  15: { scenery: FAM0_LIVING_LAMP, props: [FAM0_SOFA, FAM0_LIGHT] },
  16: { scenery: FAM0_LIVING_LAMP, props: [FAM0_SOFA, FAM0_LIGHT] },
  17: { scenery: FAM0_LIVING_LAMP, props: [FAM0_SOFA, FAM0_LIGHT] },
  18: { scenery: FAM0_LIVING_LAMP, props: [FAM0_SOFA] },
  19: { scenery: FAM0_LIVING_LAMP, props: [FAM0_SOFA] },
  20: { scenery: FAM0_BEDROOM, props: [] },
};

// ── family 시드2(마당 그네) 공용 무대·소품 상수 ──
const FAM2_YARD_DAY =
  "a sunny home backyard — soft green lawn, a big leafy tree, a low wooden fence, " +
  "and warm daylight with a gentle breeze";
const FAM2_YARD_DUSK =
  "the home backyard at sunset — soft green lawn, a big leafy tree, a low wooden fence, " +
  "the sky glowing orange-pink, and one warm-lit window on the house in the background";
// B p9–17 무대 이동(옆집 대문 앞) — 대문 디자인은 props(FAM2_GATE)가 단일 진실이라 무대엔 쓰지 않는다.
const FAM2_LANE_DAY =
  "the lane in front of the neighbor's house in warm daylight — green hedges, a low stone wall, soft sunlight";
const FAM2_LANE_DUSK =
  "the lane back home at sunset — green hedges and low wooden fences glowing in orange-pink light";

// 산문은 마당에 서 있지 않고 **텃밭 이랑으로 들어갔다가 바람을 맞는다**(p6 "텃밭을 살폈지요" ·
// p7 "비 온 뒤라 푹푹 꺼졌지요" · p9 "바람이 점점 거세졌어요"). 그 셋을 무대로 분리한다.
const FAM2_PATCH_CLOSE =
  "down among the rows of the vegetable patch — broad green leaves filling most of the frame, " +
  "dark crumbly soil below, the lawn and fence small and far behind";
const FAM2_PATCH_MUD =
  "down among the rows of the vegetable patch after rain — the soil dark, soft and pitted with footprints, " +
  "leaves heavy and glossy, stacked clay pots leaning at the row's end";
const FAM2_PATCH_WIND =
  "down among the rows of the vegetable patch in a gust — every leaf blown over and showing its pale " +
  "underside, loose petals and grit streaking sideways through the air";
const FAM2_YARD_KITCHEN_WIN =
  "the sunny home backyard beside the house wall — soft green lawn, the big leafy tree, and the kitchen " +
  "window close by with warm steam curling out of it";
const FAM2_SWING =
  "the swing — a wooden-plank swing hanging on two sturdy ropes from a thick branch of the big tree";
const FAM2_PATCH =
  "the vegetable patch — a small vegetable patch with neat rows of leafy green plants inside a low wooden border";
const FAM2_LEAF = "the leaf — one broad bright-green leaf at the edge of the vegetable patch";
const FAM2_SPRINKLER =
  "the sprinkler — a small round silver garden sprinkler spraying fan-shaped arcs of water";
// 바구니는 두 분기 공용 개체(B 본선 · A p18 회수) — 같은 문자열로 분기 간 동일하게.
const FAM2_BASKET =
  "the snack basket — a round woven wicker basket with a folded red-and-white checked cloth";
const FAM2_BASKET_EMPTY = `${FAM2_BASKET} (empty, resting beside the vegetable patch)`;
const FAM2_SNACKS = "the snacks — plump golden-brown cookies piled on a round white plate";
const FAM2_GATE =
  "the neighbor's gate — a tall dark-green wooden gate with a round white doorbell button set high on one post";
const FAM2_CANDY = "the candies — a few small round candies in shiny colorful wrappers, every wrapper smooth and blank";

// ── family 시드2 A분기(무당벌레 구출 — 위기: 바람) ──
// 무대 4단계: 마당 그네(p1-2) → 텃밭 이랑 근접(p3-6) → 비 온 뒤 진흙(p7) → 바람 부는 이랑(p8-10) →
// 마당·부엌 창(p11-12) → 저녁 마당(p13-15). 산문이 텃밭 안으로 들어가므로 눈높이도 따라 내려간다.
// 무당벌레 = helpee(cast) → props 제외. 조력자 강아지도 cast — props 금지.
const FAMILY_S2_A_COLS: EpisodeSceneColumns = {
  1: { scenery: FAM2_YARD_DAY, props: [FAM2_SWING, FAM2_PATCH] },
  2: { scenery: FAM2_YARD_DAY, props: [FAM2_SWING] },
  3: { scenery: FAM2_PATCH_CLOSE, props: [FAM2_LEAF] },
  4: { scenery: FAM2_PATCH_CLOSE, props: [FAM2_LEAF] },
  5: { scenery: FAM2_PATCH_CLOSE, props: [FAM2_LEAF] },
  6: { scenery: FAM2_PATCH_CLOSE, props: [FAM2_LEAF] },
  7: { scenery: FAM2_PATCH_CLOSE, props: [FAM2_LEAF, FAM2_PATCH] },
  8: { scenery: FAM2_PATCH_MUD, props: [FAM2_PATCH] },
  9: { scenery: FAM2_PATCH_MUD, props: [FAM2_PATCH] },
  10: { scenery: FAM2_PATCH_CLOSE, props: [FAM2_LEAF] },
  11: { scenery: FAM2_PATCH_WIND, props: [FAM2_LEAF] },
  12: { scenery: FAM2_PATCH_WIND, props: [FAM2_LEAF] },
  13: { scenery: FAM2_PATCH_WIND, props: [FAM2_LEAF] },
  14: { scenery: FAM2_PATCH_WIND, props: [FAM2_LEAF] },
  15: { scenery: FAM2_PATCH_WIND, props: [FAM2_LEAF] },
  16: { scenery: FAM2_YARD_DAY, props: [FAM2_SWING, FAM2_PATCH] },
  17: { scenery: FAM2_YARD_KITCHEN_WIN, props: [FAM2_BASKET_EMPTY] },
  18: { scenery: FAM2_YARD_DUSK, props: [FAM2_LEAF, FAM2_PATCH] },
  19: { scenery: FAM2_YARD_DUSK, props: [FAM2_LEAF, FAM2_PATCH] },
  20: { scenery: FAM2_YARD_DUSK, props: [FAM2_SWING, FAM2_PATCH] },
};

// ── family 시드2 B분기(옆집 간식 배달 — 위기: 옆집 바둑이) ──
// helpee 없음. 무당벌레(p3·p18)·옆집 바둑이·조력자 강아지·할머니/할아버지 = 생물/사람 — props 금지.
// p10 %MID_ACT%(디폴트 '발판 딛기') 발판은 선택 변수 — pin 금지. 쿠키는 p11 프로즈 리터럴이라 pin.
const FAMILY_S2_B_COLS: EpisodeSceneColumns = {
  1: { scenery: FAM2_YARD_DAY, props: [FAM2_SWING, FAM2_PATCH] },
  2: { scenery: FAM2_YARD_DAY, props: [FAM2_SWING] },
  3: { scenery: FAM2_YARD_DAY, props: [FAM2_SWING, FAM2_PATCH, FAM2_LEAF] },
  4: { scenery: FAM2_YARD_DAY, props: [FAM2_SNACKS, FAM2_PATCH] },
  5: { scenery: FAM2_YARD_DAY, props: [FAM2_SNACKS] },
  6: { scenery: FAM2_YARD_DAY, props: [FAM2_SNACKS, FAM2_SWING] },
  7: { scenery: FAM2_YARD_DAY, props: [FAM2_BASKET, FAM2_SNACKS] },
  8: { scenery: FAM2_YARD_DAY, props: [FAM2_SPRINKLER, FAM2_BASKET, FAM2_PATCH] },
  9: { scenery: FAM2_LANE_DAY, props: [FAM2_GATE, FAM2_BASKET] },
  10: { scenery: FAM2_LANE_DAY, props: [FAM2_GATE, FAM2_BASKET] },
  11: { scenery: FAM2_LANE_DAY, props: [FAM2_GATE, FAM2_BASKET] },
  12: { scenery: FAM2_LANE_DAY, props: [FAM2_GATE, FAM2_BASKET] },
  13: { scenery: FAM2_LANE_DAY, props: [FAM2_GATE, FAM2_BASKET] },
  14: { scenery: FAM2_LANE_DAY, props: [FAM2_GATE, FAM2_BASKET] },
  15: { scenery: FAM2_LANE_DAY, props: [FAM2_GATE, FAM2_BASKET] },
  16: { scenery: FAM2_LANE_DAY, props: [FAM2_GATE, FAM2_BASKET] },
  17: { scenery: FAM2_LANE_DAY, props: [FAM2_GATE] },
  18: { scenery: FAM2_LANE_DUSK, props: [FAM2_CANDY] },
  19: { scenery: FAM2_YARD_DUSK, props: [FAM2_SWING, FAM2_PATCH] },
  20: { scenery: FAM2_YARD_DUSK, props: [FAM2_SWING, FAM2_CANDY] },
};

// ── family 시드3(포근한 침대 — 저녁~밤 무대) 공용 무대·소품 상수 ──
// 도입부터 저녁(INTRO_PROSE 개정: 잠자리 이야기) — 낮 상수 없음. 밤하늘 상태만 페이지별로 갈린다.
const FAM3_ROOM_EVE =
  "a cozy child's bedroom in soft evening light — warm cream walls, a wide window with the sky " +
  "fading to dusk outside, gentle warm lamplight inside";
const FAM3_ROOM_NIGHT =
  "the cozy bedroom at night — warm cream walls, a wide window showing a star-sprinkled deep-blue " +
  "night sky, soft warm lamplight inside";
const FAM3_ROOM_CLOUDY =
  "the cozy bedroom at night — warm cream walls, the window showing a deep-blue night sky dimmed " +
  "by one drifting cloud, soft warm lamplight inside";
const FAM3_ROOM_STARLIT =
  "the cozy bedroom at night — warm cream walls, brilliant starlight streaming through the wide " +
  "window and pooling on the bed, a deep-blue starry sky outside";

// 방 하나짜리 밤 이야기 — **하늘과 이불이** 무대를 바꾼다(p2 이불 동굴 · p8 창틀 · p9 눈보라 · p10 바닥).
const FAM3_BLANKET_CAVE =
  "inside a cave made of bedding — the puffy white duvet arched close overhead glowing faintly from the " +
  "light passing through it, the mattress soft and shadowed below, the room only a bright slit at the edge";
const FAM3_SILL =
  "close in at the bedroom windowsill — the pale wooden sill running across the frame, the wide dark " +
  "window above it full of sharp stars, the room behind warm and out of focus";
const FAM3_SILL_BLIZZARD =
  "close in at the bedroom windowsill during a snowstorm — the window beyond gone flat white with " +
  "driving snow, the sill and glass cold and colourless, the warm room behind almost lost";
const FAM3_FLOOR_DARK =
  "down on the bedroom floor in the dark — honey-wood boards close and shining faintly, the bed frame " +
  "looming above at the edge of the frame, everything beyond in deep blue shadow";
const FAM3_SILL_BIGSTAR =
  "close in at the bedroom windowsill with one enormous star outside — the window filled by a single " +
  "brilliant star, its cool light laid in a hard bright bar across the sill and into the room";
const FAM3_BED = "the bed — a low honey-wood bed with a puffy cloud-white duvet";
const FAM3_PILLOWS = "the pillows — plump white pillows with soft rounded corners";
// 별 조각 = 두 분기 공용 개체(A 회수·B 본선) — 같은 문자열. B의 '작은 글씨'는 NO TEXT 계약과
//   충돌하지 않게 '읽을 수 없는 미세 무늬'로 고정(서사는 유지, 판독 가능한 글자는 금지).
const FAM3_STAR =
  "the star piece — a small palm-sized five-pointed pale-gold star, glowing with a soft warm light, " +
  "its face carrying a few faint dot-like sparkle marks, its surface otherwise smooth and blank";
const FAM3_STAR_UNDER = `${FAM3_STAR} (peeking out from under the pillow)`;
const FAM3_STAR_SILL = `${FAM3_STAR} (resting on the windowsill)`;
const FAM3_FEATHERS = "the feathers — small white downy feathers drifting in the air";

// ── family 시드3 A분기(별님 소원 빌기 — 위기: 구름이 별을 가림) ──
// helpee 없음. p13 %SOL1_ACT%(디폴트 '손전등 비추기')의 손전등은 선택 변수 — pin 금지(시드0 B와 다름).
// 별 조각은 p5–17 베개 밑에 숨어 보이지 않으므로 그 구간 props에서 뺀다(안 보이는 소품 주입 금지).
const FAMILY_S3_A_COLS: EpisodeSceneColumns = {
  1: { scenery: FAM3_ROOM_EVE, props: [FAM3_BED, FAM3_PILLOWS] },
  2: { scenery: FAM3_ROOM_EVE, props: [FAM3_BED, FAM3_PILLOWS] },
  3: { scenery: FAM3_ROOM_NIGHT, props: [FAM3_BED, FAM3_PILLOWS, FAM3_STAR_UNDER] },
  4: { scenery: FAM3_ROOM_NIGHT, props: [FAM3_BED, FAM3_PILLOWS, FAM3_STAR_UNDER] },
  5: { scenery: FAM3_ROOM_NIGHT, props: [FAM3_BED, FAM3_PILLOWS] },
  6: { scenery: FAM3_ROOM_NIGHT, props: [FAM3_BED, FAM3_PILLOWS] },
  7: { scenery: FAM3_ROOM_NIGHT, props: [FAM3_BED, FAM3_PILLOWS] },
  8: { scenery: FAM3_ROOM_NIGHT, props: [FAM3_BED, FAM3_FEATHERS, FAM3_PILLOWS] },
  9: { scenery: FAM3_ROOM_NIGHT, props: [FAM3_BED, FAM3_PILLOWS] },
  10: { scenery: FAM3_ROOM_CLOUDY, props: [FAM3_BED] },
  11: { scenery: FAM3_ROOM_CLOUDY, props: [FAM3_BED] },
  12: { scenery: FAM3_ROOM_CLOUDY, props: [FAM3_BED] },
  13: { scenery: FAM3_ROOM_CLOUDY, props: [FAM3_BED] },
  14: { scenery: FAM3_ROOM_STARLIT, props: [FAM3_BED] },
  15: { scenery: FAM3_ROOM_STARLIT, props: [FAM3_BED] },
  16: { scenery: FAM3_ROOM_STARLIT, props: [FAM3_BED, FAM3_PILLOWS] },
  17: { scenery: FAM3_ROOM_STARLIT, props: [FAM3_BED, FAM3_PILLOWS] },
  18: { scenery: FAM3_ROOM_STARLIT, props: [FAM3_BED, FAM3_PILLOWS, FAM3_STAR_UNDER] },
  19: { scenery: FAM3_ROOM_STARLIT, props: [FAM3_BED, FAM3_PILLOWS] },
  20: { scenery: FAM3_ROOM_STARLIT, props: [FAM3_BED, FAM3_STAR_SILL, FAM3_PILLOWS] },
};

// ── family 시드3 B분기(별 조각의 비밀 — 위기: 눈보라) ──
// 방 하나뿐인 밤 이야기라 **하늘과 이불이** 무대를 바꾼다: 침실 밤(p1) → 이불 동굴(p2) →
// 베개 앞(p3-5) → 창틀(p6·p8) → 눈보라(p9) → 캄캄한 바닥(p10) → 큰 별·별빛 방(p11-14) → 잠자리(p15).
// 별 조각 = 소품(helpee 없음). 눈보라 두 쪽은 소품 0 — 하얗게 지워지는 것이 그 쪽의 사건이다.
const FAMILY_S3_B_COLS: EpisodeSceneColumns = {
  1: { scenery: FAM3_ROOM_NIGHT, props: [FAM3_BED, FAM3_PILLOWS] },
  2: { scenery: FAM3_BLANKET_CAVE, props: [] },
  3: { scenery: FAM3_ROOM_NIGHT, props: [FAM3_BED, FAM3_PILLOWS, FAM3_STAR] },
  4: { scenery: FAM3_ROOM_NIGHT, props: [FAM3_BED, FAM3_PILLOWS, FAM3_STAR] },
  5: { scenery: FAM3_ROOM_NIGHT, props: [FAM3_BED, FAM3_PILLOWS, FAM3_STAR] },
  6: { scenery: FAM3_ROOM_NIGHT, props: [FAM3_BED, FAM3_PILLOWS, FAM3_STAR] },
  7: { scenery: FAM3_SILL, props: [FAM3_STAR] },
  8: { scenery: FAM3_SILL, props: [FAM3_FEATHERS] },
  9: { scenery: FAM3_SILL, props: [FAM3_FEATHERS] },
  10: { scenery: FAM3_SILL, props: [FAM3_STAR_SILL] },
  11: { scenery: FAM3_SILL_BLIZZARD, props: [] },
  12: { scenery: FAM3_SILL_BLIZZARD, props: [] },
  13: { scenery: FAM3_FLOOR_DARK, props: [FAM3_STAR] },
  14: { scenery: FAM3_FLOOR_DARK, props: [FAM3_STAR] },
  15: { scenery: FAM3_FLOOR_DARK, props: [FAM3_STAR] },
  16: { scenery: FAM3_SILL_BIGSTAR, props: [FAM3_STAR_SILL] },
  17: { scenery: FAM3_ROOM_STARLIT, props: [FAM3_BED, FAM3_STAR_SILL] },
  18: { scenery: FAM3_ROOM_STARLIT, props: [FAM3_BED, FAM3_PILLOWS, FAM3_STAR_SILL] },
  19: { scenery: FAM3_ROOM_STARLIT, props: [FAM3_BED, FAM3_PILLOWS, FAM3_STAR_SILL] },
  20: { scenery: FAM3_ROOM_NIGHT, props: [FAM3_BED, FAM3_PILLOWS, FAM3_STAR] },
};

// [theme][seed] → [bi0, bi1] — bookBodyProseFor와 동일 키잉
const SCENE_COLUMNS: Record<string, Record<number, Array<EpisodeSceneColumns | null>>> = {
  adventure: {
    0: [ADVENTURE_S0_A_COLS, ADVENTURE_S0_B_COLS],
    1: [ADVENTURE_S1_A_COLS, ADVENTURE_S1_B_COLS],
    2: [ADVENTURE_S2_A_COLS, ADVENTURE_S2_B_COLS],
    3: [ADVENTURE_S3_A_COLS, ADVENTURE_S3_B_COLS],
  },
  magic: {
    0: [MAGIC_S0_A_COLS, MAGIC_S0_B_COLS],
    1: [MAGIC_S1_A_COLS, MAGIC_S1_B_COLS],
    2: [MAGIC_S2_A_COLS, MAGIC_S2_B_COLS],
    3: [MAGIC_S3_A_COLS, MAGIC_S3_B_COLS],
  },
  family: {
    0: [FAMILY_S0_A_COLS, FAMILY_S0_B_COLS],
    1: [FAMILY_S1_A_COLS, FAMILY_S1_B_COLS],
    2: [FAMILY_S2_A_COLS, FAMILY_S2_B_COLS],
    3: [FAMILY_S3_A_COLS, FAMILY_S3_B_COLS],
  },
  friendship: {
    0: [FRIENDSHIP_S0_A_COLS, FRIENDSHIP_S0_B_COLS],
    1: [FRIENDSHIP_S1_A_COLS, FRIENDSHIP_S1_B_COLS],
    2: [FRIENDSHIP_S2_A_COLS, FRIENDSHIP_S2_B_COLS],
    3: [FRIENDSHIP_S3_A_COLS, FRIENDSHIP_S3_B_COLS],
  },
  growth: {
    0: [GROWTH_S0_A_COLS, GROWTH_S0_B_COLS],
    1: [GROWTH_S1_A_COLS, GROWTH_S1_B_COLS],
    2: [GROWTH_S2_A_COLS, GROWTH_S2_B_COLS],
    3: [GROWTH_S3_A_COLS, GROWTH_S3_B_COLS],
  },
  nature: {
    0: [NATURE_S0_A_COLS, NATURE_S0_B_COLS],
    1: [NATURE_S1_A_COLS, NATURE_S1_B_COLS],
    2: [NATURE_S2_A_COLS, NATURE_S2_B_COLS],
    3: [NATURE_S3_A_COLS, NATURE_S3_B_COLS],
  },
};

/** 저작된 에피소드의 페이지 컬럼 테이블 — 미저작이면 null(현행 프롬프트 유지). */

/**
 * 곁가지 생물 (2026-08-05) — V1.
 *
 * ## 왜
 * 실내 테마는 무대·빛·카메라를 다 고쳐도 조용하다. 특히 성장은 **위기 4개가 전부 내면**이라
 * (낱말에 막힘·순서가 엉킴) 그릴 사건이 없다. 그래서 **사건과 무관하게 살아 있는 것**을 배경에 둔다.
 *
 * 시드마다 작은 존재 하나가 15장 내내 어딘가에 있다. 아이가 매 쪽 찾는다 —
 * 4~8세가 가장 좋아하는 장치이고, 읽을 이유가 하나 더 생긴다.
 *
 * ## 규칙
 * · 사건에 **관여하지 않는다** — 도우러 오지도, 방해하지도 않는다(그러면 조연이 된다)
 * · 캐스트가 아니다 — 참조 초상이 없고, 표정·행동 지시를 받지 않는다
 * · 조력자·조연과 **종이 겹치지 않게** 골랐다(다람쥐·토끼·무당벌레 등은 이미 배역이다)
 */
const CRITTER: Record<string, readonly string[]> = {
  nature: [
    "a single small blue dragonfly",
    "one tiny white butterfly",
    "a small round beetle with a glossy shell",
    "one little brown songbird",
  ],
  adventure: [
    "a small garden snail with a swirled shell",
    "one tiny green frog",
    "a small green grasshopper",
    "a single firefly with a soft green glow",
  ],
  magic: [
    "a thumb-sized glowing light sprite",
    "a small wind-up mouse with a brass key on its back",
    "one tiny fish made of clear water-light",
    "a line of small ants carrying candy crumbs",
  ],
  family: [
    "a small cloth doll tucked between the sofa cushions",
    "one sparrow perched outside on the window ledge",
    "a garden snail among the flower pots",
    "a small stuffed toy peeking out from under the bed",
  ],
  friendship: [
    "a small tabby cat resting under the slide",
    "a tiny woodpecker on a nearby branch",
    "one small cricket in the grass",
    "a line of tiny ants near the picnic spot",
  ],
  growth: [
    "a small grey mouse peeking out from between the books",
    "a small black cat hiding behind the stage curtain",
    "one pale moth resting near the window",
    "a small wild rabbit at the edge of the path",
  ],
};

/** 그 시드의 곁가지 생물. 없으면 null(현행 동작 — 블록 미탑재). */
export function critterFor(theme: string, seed: number): string | null {
  return CRITTER[theme]?.[seed] ?? null;
}

export function sceneColumnsFor(theme: string, seed: number, branch: number): EpisodeSceneColumns | null {
  const legacy = SCENE_COLUMNS[theme]?.[seed]?.[branch];
  if (!legacy) return null;
  const out: EpisodeSceneColumns = {};
  for (let p = 1; p <= PAGE_COUNT_15; p++) {
    const col = legacy[legacyPageOf(p)];
    if (col) out[p] = col;
  }
  return out;
}import { PAGE_COUNT_15, legacyPageOf } from "../pageMap15.ts";

