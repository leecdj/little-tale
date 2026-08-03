/**
 * gen_card_backgrounds.ts — 힌트 카드 576장의 배경을 "기본 언덕"에서 상황 배경으로 교체한다.
 *
 * 왜 새 스크립트인가: `gen_choice_cards.ts`는 **카드 한 장씩 손으로 장면을 저작**하는 도구다
 *   (TARGETS 표 = id → 영어 장면 설명). 576장에는 쓸 수 없다. 이 스크립트는 그 도구의 두 교훈을
 *   그대로 물려받되 규모를 바꾼다.
 *
 * 물려받은 교훈 (gen_choice_cards.ts BG_FIX 주석 · docs/DEV-LESSONS.md:180):
 *   ① 배경을 **말로 묘사하면** 모델이 매번 새로 그려서 형제 카드와 또 어긋난다
 *      → 배경은 **참조 이미지**로 준다. 말로 그리는 건 세계당 4번뿐.
 *   ② `gemini-2.5-flash-image`는 프롬프트 샷 지시를 무시하고 **참조의 프레이밍을 복사**한다
 *      → 그 성질을 역이용한다. 배경 참조를 붙이면 배경이 복사된다.
 *   ③ 기존 STYLE 상수에는 "파스텔 그라데이션 + 흰 구름"(= 언덕 배경)이 박혀 있다
 *      → 배경 교체 경로에서는 절대 쓰면 안 된다. 화풍 문장만 분리(STYLE_ONLY).
 *   ④ 배경을 맞추면 **구도까지 같아져** 선택지 구분을 잃는 함정이 있다(편집장 3차 판정)
 *      → 앵커를 **인물 없는 빈 배경 판**으로 굽는다. 베낄 인물이 없으면 구도가 오염되지 않는다.
 *
 * 2단계:
 *   Stage A — 앵커 96장. 세계(테마×시드) 하나당 4구역: day / crisisA / crisisB / dusk.
 *             유일하게 배경을 말로 그리는 지점. 인물·동물 0.
 *   Stage B — 카드 576장. 참조 2장 = ①원본 카드(캐릭터·동작·소품) ②앵커(배경).
 *             동작은 말로 다시 쓰지 않는다 — 원본에서 멀어진다(BG_FIX 2회 확인).
 *
 * 안전: 결과는 원본을 덮지 않고 `{id}.new.webp`로 낸다 → 세계 단위 시트 검수 후 교체.
 *
 * 사용:
 *   node scripts/gen_card_backgrounds.ts --world adventure:0        # 파일럿(앵커4 + 카드24)
 *   node scripts/gen_card_backgrounds.ts --all                      # 24세계 전부
 *   node scripts/gen_card_backgrounds.ts --world nature:2 --anchors-only
 *   node scripts/gen_card_backgrounds.ts --sheet adventure:0        # 검수 시트 HTML
 *   node scripts/gen_card_backgrounds.ts --world adventure:0 --force  # 이미 만든 것도 다시
 *   node scripts/gen_card_backgrounds.ts --apply adventure:0        # .new.webp → 원본 교체
 *
 * GEMINI_API_KEY 필요(.env — 메인 repo 또는 워크트리 상위).
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, renameSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const CARDS = resolve(ROOT, "public/assets/choice-cards");
const ANCHORS = resolve(ROOT, ".card-anchors");

const ENV_PATH = [resolve(ROOT, ".env"), resolve(ROOT, "../../.env")].find(existsSync);
if (!ENV_PATH) throw new Error(".env를 찾지 못함 (repo 루트 또는 ../../)");
const env = Object.fromEntries(
  readFileSync(ENV_PATH, "utf8").split("\n")
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
const API_KEY = env.GEMINI_API_KEY;
if (!API_KEY) throw new Error(`GEMINI_API_KEY 없음 (${ENV_PATH})`);
const MODEL = "gemini-2.5-flash-image";
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

/** 카드 최종 크기 — 기존 772장이 768px이라 재생성분(1024)을 여기에 맞춘다. */
const CARD_PX = 768;
/** 동시 생성 수. 올리면 429가 는다(선불 지갑 — docs 참조). */
const CONCURRENCY = 4;
const RETRIES = 3;

// ── 화풍 ─────────────────────────────────────────────────────────────────────
// ⚠️ gen_choice_cards.ts의 STYLE을 재사용하지 않는다 — 그 안에 언덕 배경이 박혀 있다(교훈 ③).
const STYLE_ONLY =
  `Soft rounded children's-book cartoon illustration with thick clean rounded outlines and flat gentle cel shading. ` +
  `Warm pastel palette. Square 1:1 framing. Cheerful, cozy, for ages 4-8. ` +
  `Absolutely no text, no letters, no words, no captions anywhere in the image.`;

const NO_HILL =
  `Do NOT draw a plain pastel gradient sky, a green grassy hill, or a small white cloud in the corner.`;

const NO_FRAME =
  `The artwork must bleed all the way to all four edges. Do NOT draw a border, a frame, an outline, ` +
  `a rounded card shape, or any margin around the edge of the image.`;

/**
 * 🔴 편집장 반려(2026-08-04) — 카드가 "배경 위에 스티커를 붙인 것"으로 읽혀 기존 언덕만 못했다.
 *
 * 무엇이 틀렸나: 1차는 배경 판(앵커)을 따로 굽고 원본 카드를 그 위에 합성했다. 그러면서
 *   "인물을 그대로 두고 흰 스티커 테두리를 유지하라"고 못 박았는데, 그 한 줄이 인물과 공간의
 *   분리를 고정시켰다. 조명이 공유되지 않고 인물이 공간 안에 있지 않다.
 *
 * 기준선: 랜딩 시연 3세트(`src/lib/choiceDemoSets.ts`)의 카드들. 그중 동굴 2장은 재생성분이
 *   아니라 **823장 원본 배치**에서 나왔다 — 처음부터 인물과 공간을 한 프롬프트로 함께 그린 것이다.
 *   크리스탈 빛이 동굴 벽에 광선으로 뻗고 바닥에 빛 웅덩이가 생긴다. 합성으로는 도달할 수 없다.
 *
 * 그래서 2차는 앵커를 버린다. 장소는 **말로** 주고(a/b가 조금 달라도 된다 — 편집장 확정),
 *   동작은 **참조 이미지**가 준다(동작을 말로 다시 쓰면 원본에서 멀어진다 — BG_FIX 2회 확인).
 *   한 번의 생성으로 인물과 공간을 함께 그린다.
 */
const SCENE_RULES =
  `Draw the child INSIDE this place, as one single illustration:\n` +
  `- the child stands on the actual ground of the place and casts a real shadow onto it\n` +
  `- the light and color of the place fall on the child and on everything they hold\n` +
  `- the place continues behind and around them with real depth, not as a flat backdrop\n` +
  `- ABSOLUTELY NO white sticker outline and NO cut-out edge around the child or the props. ` +
  `The child is painted into the scene, never pasted on top of it.\n` +
  `- no green grassy mound under their feet, no plain pastel sky gradient, no small white cloud\n` +
  // 🔴 편집장 반려(검수 1차) — "물이 중복되잖아". 원본 카드는 배경이 없어서 인물이 딛는 물·흙·낙엽을
  //    **인물과 한 덩어리로** 그려 넣었다. 그걸 소품으로 알고 보존하면 새 배경의 강물 위에
  //    또 하나의 물결 덩어리가 얹혀 물이 두 겹이 된다(adventure.cs5.*·cs11.*에서 전수 발생).
  `- CRITICAL: in the reference, whatever the child is standing on or in — a patch of water, a puddle, ` +
  `a wave, a mound of soil, a pile of leaves, a slab of ground — is NOT a prop. It is leftover from the old ` +
  `blank background. Delete it completely. The child must stand directly on, or wade directly in, the real ` +
  `ground and water that already belong to this place. Never draw a second patch of water, ground or leaves ` +
  `on top of the one the place already has.\n` +
  // 🔴 편집장 반려 — "캐릭터가 우리 캐릭터가 아니야"(magic.cs6.s1에서 머리색이 갈색으로 바뀌고
  //    없던 마법 지팡이가 생겼다). 캐릭터 일관성은 이 제품의 핵심 차별점이다(CLAUDE.md 절대룰 8).
  `- the child is ALWAYS the same character: bright orange-red curly hair, a yellow raincoat, red rubber ` +
  `boots. Never change the hair color, and never add an object the child was not already holding`;

// ── 세계 앵커 (24세계 × 4구역) ────────────────────────────────────────────────
// 배경을 말로 그리는 유일한 지점. 팔레트 backgrounds/sense/crisis를 근거로 저작.
//   day     = Q2 탐색 · Q5 걸림돌 · Q6 전진  (8장)
//   crisisA = Q7 A분기 위기 (4장) · crisisB = Q7 B분기 위기 (4장)
//   dusk    = Q9 여운 · Q10 작별 (8장) — 해질녘. 팔레트 farewellSignal("창밖이 노을빛")과 정합.
type World = { day: string; crisisA: string; crisisB: string; dusk: string };
const WORLDS: Record<string, World> = {
  // ── adventure ──
  "adventure.0": {
    day: "a sunny forest walking path, tall friendly trees on both sides, a winding trail of round smooth pebbles, leafy bushes and ferns, dappled sunlight through the leaves",
    crisisA: "a forest clearing in front of one huge old treasure tree with a dark round hollow in its trunk, soft moss and fallen leaves on the ground, warm afternoon light",
    // [검수 반려] "바닥이 징검돌이 필요한 곳이 아니잖아, 지금 흙이잖아" — 위기가 "불어난 개울이
    //   길을 막음"인데 좁은 실개천에 흙바닥이 넓게 그려져 징검돌·얕은 곳 찾기가 성립하지 않았다.
    //   장소 문장이 물의 **양**을 안 정해 준 게 원인. 길을 완전히 끊을 만큼으로 못 박는다.
    crisisB: "a forest path completely cut off by a wide swollen stream after a sudden shower — the water fills the whole width of the frame from bank to bank and is clearly too wide and deep to simply walk across, only a few wet stepping stones break its surface, wet dark tree trunks on both banks, rain falling, a grey drizzly sky",
    dusk: "the same forest walking path at sunset, warm orange light between the tree trunks, long soft shadows across the pebble trail, a few fireflies starting to glow",
  },
  "adventure.1": {
    day: "a bright stream bank, clear water running over smooth stones, reeds and small wildflowers along the edge, a fallen log crossing the water, sunny sky above distant trees",
    crisisA: "a stream bank swallowed in thick white morning fog, the water fading into pale mist, dim tree silhouettes, only a few steps of the bank visible",
    crisisB: "big wet mossy boulders behind a small waterfall, water spray in the air, slick dark green rock surfaces, a narrow ledge along the stream",
    dusk: "the same stream bank at sunset, the water gold and pink with reflected sky, warm light on the reeds, soft long shadows on the stones",
  },
  "adventure.2": {
    day: "a wide breezy green hilltop with a big open sky, tall grass bending in the wind, a few scattered rocks and one lone tree, distant rolling hills",
    crisisA: "the top branches of one tall tree on a hill seen from below, a messy magpie nest wedged high in the fork, leaves and sky all around",
    crisisB: "a thicket of thorny brambles on a windy hillside, tangled dark branches with sharp thorns, dry grass around the base, open sky behind",
    dusk: "the same green hilltop at sunset, the whole sky orange and rose, grass glowing warm, long shadows running down the slope",
  },
  "adventure.3": {
    day: "the mouth of a dark cave, cool grey-blue rock walls, scattered boulders, a pool of daylight at the entrance fading into darkness deeper in",
    crisisA: "the inside of a pitch dark cave, almost black rock walls with only the faintest blue glimmer, deep shadow filling the whole scene",
    crisisB: "a deep still water pool on a cave floor, dark blue water, wet rock ledges around it, faint glimmers reflecting off the surface",
    dusk: "a glittering crystal chamber deep in the cave, walls covered in soft glowing violet and pink crystals, gentle sparkling light everywhere",
  },
  // ── magic ──
  "magic.0": {
    day: "an enchanted forest of singing trees, curling violet and teal trunks, glowing round leaves, floating sparkles drifting in the air, soft lilac light",
    crisisA: "an enchanted forest clearing looking straight up at a very high night sky, tall dark trees framing the edges, a wide expanse of deep blue sky and stars far above",
    crisisB: "an enchanted forest gone sad and grey, drooping leaves, muted dim colors, the sparkles faded and falling, soft blue gloom between the trunks",
    dusk: "the same enchanted forest at nightfall, deep indigo sky above the canopy, the trees and leaves gently glowing, warm stars scattered overhead",
  },
  "magic.1": {
    day: "the round stone room of a wizard's tower, a spiral staircase, arched windows, shelves of potion bottles and old books, a flowerpot on the windowsill, warm candlelight",
    crisisA: "the inside of a wizard's tower filled with bursts of glittering pink and gold dust popping in the air, stone walls and shelves half hidden behind the sparkle clouds",
    // [검수 1차 반려] 위기가 "먹구름이 해를 가림"이고 카드가 전부 구름을 밀어내는 동작이라
    //   탑 안이 아니라 **탑 꼭대기 야외**여야 한다. 1차 저작이 실내로 잡은 게 오류였다.
    crisisB: "the open stone balcony at the very top of a wizard's tower, high above the clouds, a low carved parapet, heavy grey storm clouds crowding in all around and overhead with the sun hidden behind them, a few gaps of blue sky",
    dusk: "the same wizard's tower room at sunset, deep orange light pouring through the arched window across the stone floor, candles lit, cozy warm shadows",
  },
  "magic.2": {
    day: "a sparkling magic pond, round lily pads on still bright water, glowing water droplets floating above the surface, mossy stones and a big mossy door at the far bank",
    crisisA: "a wide magic pond seen from the near bank, one lily pad far out in the very middle of the water, unreachable open water between, sparkling surface",
    crisisB: "a huge old stone door at a pond edge, thick green moss packed into its keyhole and seams, damp stone, water lapping at its base",
    dusk: "the same magic pond at sunset, the water glowing rose and gold, lily pads dark against the light, gentle sparkles rising from the surface",
  },
  "magic.3": {
    day: "a candy castle floating in the sky, pink and mint candy towers, lollipop spires, a big closed candy gate, fluffy clouds far below, bright blue sky",
    crisisA: "the front gate of a sky candy castle, tall striped candy doors shut tight, a wide candy drawbridge in front, clouds drifting past the edges",
    crisisB: "a steep glossy candy wall of a sky castle seen from below, slick shiny sugar surface with no handholds, the star-topped tower far above, clouds around",
    dusk: "the same sky candy castle at sunset, the candy towers glowing amber and rose, the clouds below turned pink, first stars in a deepening sky",
  },
  // ── family ──
  "family.0": {
    day: "a cozy living room, a soft fabric sofa, a low wooden table, a rug, a wall calendar with a red star sticker, warm daylight from a window",
    crisisA: "a cozy living room ceiling and upper wall, a balloon drifting up near the ceiling light, the sofa and shelves seen from below, warm indoor light",
    crisisB: "the underside of a living room sofa, wooden sofa legs and a narrow shadowy gap above the rug, dust-soft floor, warm dim indoor light",
    dusk: "the same living room in the evening, a warm lamp on, deep orange sunset light through the window, soft shadows across the sofa and rug",
  },
  "family.1": {
    day: "a warm home kitchen, light wooden cabinets and countertop, a mixing bowl and a wooden spoon, a fridge, jars on an open shelf, sunny window light",
    crisisA: "a kitchen counter close to the oven, the oven door glass glowing warm, mitts and a bare spot where a timer should be, wooden cabinets around",
    crisisB: "the top of a kitchen fridge and the floor below it, wooden cabinets to the sides, a bit of empty air between the fridge top and the tiled floor",
    dusk: "the same home kitchen in the evening, warm amber light over the counter, sunset glow in the window, cozy shadows on the wooden cabinets",
  },
  "family.2": {
    day: "a sunny backyard with a wooden swing hanging from a tree, green grass, a low flower bed, a fence, big leafy plants, bright blue sky",
    crisisA: "a backyard flower bed close up, broad green leaves and soil, a thin line of tiny ants marching along a stem, grass blades all around",
    crisisB: "a backyard fence with the neighbour's yard just beyond, a wooden gate slightly ajar, grass and shrubs, warm afternoon light",
    dusk: "the same backyard at sunset, the swing still, orange light across the grass, long tree shadows, warm glowing sky over the fence",
  },
  "family.3": {
    day: "a cozy bedroom at night, a soft bed with a thick quilt and pillows, a small nightstand, a window full of bright stars, gentle blue moonlight",
    crisisA: "a bedroom window at night with thick grey clouds sliding across and covering the stars, the room dim and shadowy blue, the quilt barely lit",
    crisisB: "a dim bedroom at night lit by one small warm lamp, an open book on the quilt, the rest of the room sinking into soft sleepy shadow",
    dusk: "the same bedroom deep at night, bright starlight and moonlight pouring across the quilt, the window glowing soft blue and silver, very peaceful",
  },
  // ── friendship ──
  "friendship.0": {
    day: "a sunny playground, a sandpit, a swing set swaying empty, a jungle gym, a slide, short grass and a low fence, bright cheerful sky",
    crisisA: "a playground jungle gym seen close, colorful metal bars crossing at angles, sand ground below, the sky between the bars",
    crisisB: "a quiet corner of a playground sandpit, sand with small footprints, the empty swing set a little way behind, soft afternoon light",
    dusk: "the same playground at sunset, orange light across the sand, long shadows from the swing set, the sky pink above the fence",
  },
  "friendship.1": {
    day: "a wooden treehouse hideout in a big tree, plank walls and a rope ladder, carved words on a board, leaves all around, warm dappled light",
    crisisA: "a sandy beach shore beside the hideout tree, a half-built sandcastle with a small flag, waves rolling closer, wet sand and sky",
    crisisB: "the leafy upper branches of the big hideout tree, thick green foliage, a broken line of footprints ending at the trunk below, sunlight through leaves",
    dusk: "the same treehouse hideout at sunset, warm orange light through the leaves, the plank walls glowing amber, long shadows on the branches",
  },
  "friendship.2": {
    day: "a wide green grass field, painted white line markings, a goal at the far end, a picnic snack basket set on the grass at the side, bright open sky",
    crisisA: "the middle of a green grass sports field, open trampled grass, the goal small in the distance, wide bright sky, nothing else around",
    crisisB: "a picnic snack basket on the grass at the edge of a field, a checked cloth, a few snacks left inside, green grass all around",
    dusk: "the same grass field at sunset, the whole field washed gold and orange, long shadows stretching from the goal, glowing sky",
  },
  "friendship.3": {
    day: "a grassy picnic hill, a checked picnic blanket spread flat on the grass, a basket, wildflowers, a wide sunny sky over rolling green",
    crisisA: "a grassy hill slope seen from partway up, the grass running steeply down away from the viewer, small bushes below, wide bright sky",
    crisisB: "a windy picnic hilltop, grass and wildflowers bent hard sideways, small things tumbling through the air, wide breezy sky",
    dusk: "the same picnic hill at sunset, the blanket and basket glowing warm, orange sky over the rolling grass, long soft shadows",
  },
  // ── growth ──
  "growth.0": {
    day: "a warm library, tall wooden bookshelves packed with colorful books, a reading table with an open notebook, a rolling book cart, soft window light",
    crisisA: "a library reading table close up, one thick open book with very dense small print, a lamp, wooden table surface, shelves blurred behind",
    crisisB: "a library reading table with one completely blank open notebook and a pencil beside it, warm wood, bookshelves out of focus behind",
    dusk: "the same library in the evening, golden sunset light slanting between the shelves, warm lamps on, long shadows down the aisles",
  },
  "growth.1": {
    day: "a small wooden stage with a red curtain, one warm spotlight on the boards, a microphone stand, a few empty seats in front, cozy hall",
    crisisA: "a small stage lit by one very bright dazzling spotlight, the boards washed white with light, the hall behind sunk in darkness",
    crisisB: "the bare wooden boards of a small stage seen close, scuffed planks, the red curtain to one side, dim warm side light",
    dusk: "the same small stage after the show, house lights warm and low, the red curtain glowing, empty seats in gentle amber light",
  },
  "growth.2": {
    day: "a bright art classroom, a wooden worktable, shelves of clay blocks and colorful paint pots, brushes in jars, an easel, big sunny windows",
    crisisA: "an art classroom worktable close up, lumps of soft clay and modelling tools spread on newspaper, shelves blurred behind",
    crisisB: "an art classroom worktable with a spilled water jar, a wet spreading puddle across paper, paint pots and brushes nearby",
    dusk: "the same art classroom at sunset, warm orange light across the worktable, the paint pots glowing, long shadows from the easel",
  },
  "growth.3": {
    day: "a grassy bike hill with a smooth paved path curving over it, a small red flag at the top, low bushes at the sides, wide bright sky",
    crisisA: "a paved bike path across a grassy hill seen close to the ground, the path curving ahead, grass on both sides, open sky",
    crisisB: "a steep uphill stretch of a paved bike path, the slope rising away from the viewer, grass banks either side, the flag small at the crest",
    dusk: "the same bike hill at sunset, the paved path glowing warm, the flag lit orange at the top, long shadows down the grass slope",
  },
  // ── nature ──
  "nature.0": {
    day: "a gentle stream bank, clear shallow water over pebbles, clover and grass along the edge, a leafy tree leaning over the water with a nest in its branches",
    crisisA: "a very dense tall grass thicket at a stream edge, thick green stalks crowding close on every side, only slivers of sky and water visible",
    crisisB: "the upper branches of a leafy tree over a stream, a small twig nest tipped at an angle on a branch, leaves shaking in the wind, sky beyond",
    dusk: "the same stream bank at sunset, the water gold and rose, clover glowing warm, long shadows under the leaning tree",
  },
  "nature.1": {
    day: "a wide flower meadow in full bloom, waves of pink, yellow and white blossoms, tall grass between, soft green hills and a bright open sky",
    crisisA: "a flower meadow close up on one large tightly closed bud, its petals sealed shut, surrounded by other open blossoms and green stems",
    crisisB: "a shadowy grass thicket at the edge of a flower meadow, dim green stalks and leaves, a few faint yellow glimmers hidden deep inside",
    dusk: "the same flower meadow at sunset, the blossoms glowing orange and rose, warm light across the grass, first fireflies rising",
  },
  "nature.2": {
    day: "the foot of one enormous old tree in an autumn forest, a round dark hollow in the trunk, deep piles of red and gold fallen leaves, warm amber light",
    crisisA: "an autumn forest floor with a scattered drift of red and gold leaves blown apart across the ground, bare earth showing between, wind lines in the air",
    crisisB: "a dark round hollow in a huge tree trunk seen close, rough bark around the opening, soft shadow inside, autumn leaves at the base",
    dusk: "the same great autumn tree at sunset, the canopy burning orange and gold, warm light through the leaves, long shadows over the leaf piles",
  },
  "nature.3": {
    day: "an autumn hillside covered in deep drifts of red, orange and gold leaves, bare branches above, one bright shimmering tree at the crest, crisp sky",
    crisisA: "a deep pile of autumn leaves on a hillside seen close, layers of red and gold leaves heaped high, a few leaves lifting in the air",
    crisisB: "a soft sunken hollow of loose autumn leaves on a slope, the surface dipping and uneven, more leaves drifting down, hillside beyond",
    dusk: "the same autumn hillside at sunset, the whole slope glowing red and amber, the shimmering tree lit gold at the crest, long blue shadows",
  },
};

/** 세계별 Q7 위기 세트 인덱스 [A분기, B분기] — companionPalette.ts의 crisisSingle에서 추출. */
const CRISIS: Record<string, [number, number]> = {
  "adventure.0": [4, 5], "adventure.1": [7, 6], "adventure.2": [8, 9], "adventure.3": [10, 11],
  "magic.0": [4, 5], "magic.1": [6, 7], "magic.2": [8, 9], "magic.3": [10, 11],
  "family.0": [4, 5], "family.1": [6, 7], "family.2": [8, 9], "family.3": [10, 11],
  "friendship.0": [5, 4], "friendship.1": [6, 7], "friendship.2": [8, 9], "friendship.3": [10, 11],
  "growth.0": [16, 17], "growth.1": [18, 19], "growth.2": [20, 21], "growth.3": [22, 23],
  "nature.0": [4, 5], "nature.1": [6, 7], "nature.2": [8, 9], "nature.3": [10, 11],
};

/**
 * 배경을 넣을 12세계 (편집장 확정 2026-08-04 — 576장 전량이 아니라 절반).
 *
 * 세계 단위로 고른 이유: 한 판 안에서 배경↔언덕이 번갈아 나오면 혼란이 커진다. 고른 세계는
 *   Q2부터 Q10까지 전부 배경을 갖고, 나머지 12세계는 통째로 언덕을 유지한다.
 *   덤으로 "배경이 완주율을 올리나"를 12 대 12로 실측할 수 있다.
 *
 * 뺀 세계의 공통점: **배경 자체가 이미 초록 언덕**이라 바꿔도 얻는 게 없다 —
 *   adventure.2 초록 언덕 · friendship.3 소풍 언덕 · growth.3 자전거 동산 · family.2 마당 그네.
 *   나머지는 고른 세계와 장소가 겹쳐서 뺐다(magic.0 마법 숲 ↔ adventure.0 숲 등).
 */
const SELECTED = new Set([
  "adventure.0", "adventure.3",   // 숲속 산책길 · 깜깜 동굴(랜딩 시연 세계)
  "magic.1", "magic.3",           // 마법사 탑(실내) · 하늘 사탕성
  "family.1", "family.3",         // 고소한 부엌(낮 실내) · 포근한 침대(밤 실내)
  "friendship.0", "friendship.1", // 놀이터 · 나무 아지트
  "growth.0", "growth.1",         // 도서관(랜딩 시연 세계) · 작은 무대
  "nature.1", "nature.3",         // 꽃밭 · 단풍 언덕(랜딩 시연 세계)
]);

/**
 * 손대지 않는 카드 — 랜딩 "선택 시연" 3세트(`src/lib/choiceDemoSets.ts`).
 * 이미 목표 품질이고, 다시 구우면 랜딩이 함께 흔들린다.
 */
const KEEP = new Set([
  "adventure.ep3.rest0.a", "adventure.ep3.rest0.b",
  "nature.ep3.obstacle.a", "nature.ep3.obstacle.b",
  "growth.ep0.obstacle.a", "growth.ep0.obstacle.b",
]);

/**
 * 테마별 동료 4인 — `companionPalette.ts`의 `helpers[]` 순서와 label이 진실.
 *
 * 왜 필요한가: Q7 위기 카드의 문구는 동료를 지목하는데("🦉 부엉이랑 구름 틈 찾자")
 *   **원본 그림에 그 동료가 없는 경우가 있다**(magic.cs7.s1·s2·s3 전수). 원본 카드 자체의
 *   문구↔그림 불일치다. 편집장 확정(2026-08-04): **팔레트가 진실이고 그림을 팔레트에 맞춘다.**
 *
 * 누가 나와야 하는지는 텍스트를 읽을 필요가 없다 — 슬롯 인덱스가 정한다.
 *   `solutionsForHelper`가 s0·s2를 동료A에, s1·s3을 동료B에 배정하고,
 *   동료쌍은 `helperPairForSeed` = `rotatedPairV2(helpers, seed)` = [helpers[seed%4], helpers[(seed+1)%4]].
 */
const HELPERS: Record<string, string[]> = {
  adventure: [
    "a small brown-and-white puppy wearing a red bandana",
    "a little round blue bird with a yellow scarf",
    "a small red squirrel with a green satchel",
    "a child explorer friend in a khaki safari hat with binoculars",
  ],
  magic: [
    "a small white baby unicorn with a pastel mane",
    "a round little owl with big eyes",
    "a small round green baby dragon with tiny blue wings and a red scarf",
    "a kindly old wizard grandmother in a pointed hat",
  ],
  family: [
    "the child's mother", "the child's father",
    "a small brown-and-white puppy", "the grandmother with grey hair in a bun and a floral cardigan",
  ],
  friendship: [
    "a small brown-and-white puppy",
    "a small grey kitten with a pale blue bow",
    "a little brown sparrow",
    "a small yellow duckling",
  ],
  growth: [
    "a child friend the same age", "a kind teacher",
    "a best-friend classmate the same age", "a dependable older brother",
  ],
  nature: [
    "a small red squirrel", "a swallowtail butterfly",
    "a little green frog", "a white rabbit with a green scarf",
  ],
};

/** 이 cs 카드에 반드시 나와야 하는 동료. cs가 아니면 undefined. */
function requiredHelper(theme: string, id: string): string | undefined {
  const m = id.match(/\.cs(\d+)\.s(\d)$/);
  if (!m) return undefined;
  const set = Number(m[1]), slot = Number(m[2]);
  const list = HELPERS[theme];
  if (!list) return undefined;
  for (let seed = 0; seed < 4; seed++) {
    const pair = CRISIS[`${theme}.${seed}`];
    if (!pair || (pair[0] !== set && pair[1] !== set)) continue;
    const [a, b] = [list[seed % 4], list[(seed + 1) % 4]];
    return slot === 0 || slot === 2 ? a : b;
  }
  return undefined;
}

/**
 * 카드별 보정 지시 — 검수에서 "동작이 틀렸다"고 반려된 장만 여기 쌓인다.
 *
 * 왜 필요한가: 평소엔 참조 이미지가 동작을 준다(동작을 말로 다시 쓰면 원본에서 멀어진다).
 *   그런데 **원본 카드부터 그 순간을 잘못 그린 경우**가 있다 — 그때만 말로 덮어쓴다.
 *   예: magic.ep1.obstacle.b는 문구가 "손 번쩍 들고 슝 내려가자"인데 원본은 내려가지 않는다.
 *
 * 검수 아티팩트에서 복사해 온 반려 사유를 이 표로 옮긴 뒤 그 id만 --ids로 다시 굽는다.
 */
const NOTES: Record<string, string> = {
  // [검수 1차 2026-08-04] 마법사 탑 계단이 미끄럼틀로 변한 순간 — b가 내려가지 않는다.
  "magic.ep1.obstacle.b":
    "the child is SLIDING DOWN a long spiral slide inside the wizard tower, already partway down it, " +
    "both arms thrown high above their head, whooshing downward with a delighted open-mouthed laugh, " +
    "speed lines trailing behind. They must clearly be in motion going DOWN the slide, not standing beside it",
  // 하늘 사탕성 바닥이 온통 젤리 — b가 구르지 않는다.
  "magic.ep3.obstacle.b":
    "the child is ROLLING sideways across the wobbly jelly floor, body tipped over mid-roll with arms tucked in, " +
    "curved motion arcs and little bounce marks around them showing they are tumbling along. " +
    "They must clearly be mid-roll on their side, not standing or walking",
  // 나무 아지트 가는 길 — 다람쥐 가족이 길을 막고 마주친 순간. 아지트 안이 아니라 길 위여야 한다.
  "friendship.ep1.obstacle.a":
    "this happens ON THE FOREST PATH leading up to the treehouse, not inside it: a family of squirrels sits " +
    "blocking the narrow path ahead, and the child crouches down on the path and holds out a flower petal " +
    "toward them. Show the path continuing past the squirrels toward the tree",
  // [검수 1차 2026-08-04] 물 중복 — 아이가 옛 배경의 물결 덩어리에 얹혀 있었다. 진짜 개울 위여야 한다.
  // 1차 보정으로도 안 빠져서 "파란 물결 도형"을 이름으로 지목해 금지한다.
  "adventure.cs5.s1":
    "the child rides on the back of the blue bird, and the bird is FLYING high in the air well above the " +
    "stream, wings spread wide, clear open air beneath them. " +
    "There must be NO blue wave shape, NO curling water crest and NO splash drawn underneath the bird — " +
    "the only water in the whole picture is the flat stream far below on the ground",
  // [검수 반려] "물통 같은 게 필요없잖아, 진짜 물만 필요하지" — 원본의 대야가 웅덩이 위에 남았다.
  "adventure.cs11.s0":
    "the child kneels on the rock ledge at the edge of the real cave pool and dips a fishing rod straight into " +
    "that pool, the line going down into its dark water. There must be NO tub, NO basin, NO wooden rim and no " +
    "second pool of any kind — only the one cave pool that already belongs to this place",
  "adventure.cs11.s1":
    "the dog paddles and swims INSIDE the real cave pool that already exists in this place, only its head and " +
    "shoulders above the dark water, ripples spreading around it, while the child crouches on the rock ledge at " +
    "the pool's edge. Only ONE body of water — the cave pool itself",
  "adventure.cs11.s2":
    "the child and the explorer friend crouch at the edge of the real cave pool and scoop water straight out of " +
    "it with a wooden bowl, tipping it onto the rocks. Only ONE body of water — the cave pool itself. " +
    "No basin, tub or second puddle anywhere",
  "friendship.ep1.obstacle.b":
    "this happens ON THE FOREST PATH leading up to the treehouse, not inside it: a family of squirrels sits " +
    "blocking the narrow path ahead, and the child crouches down and sets an acorn on the ground in front of " +
    "them. Show the path continuing past the squirrels toward the tree",
};

type Zone = "day" | "crisisA" | "crisisB" | "dusk";

/** 세계 하나가 가진 카드 24장 + 각 카드가 쓸 앵커 구역. */
function cardsOf(theme: string, seed: number): Array<{ id: string; zone: Zone }> {
  const [csA, csB] = CRISIS[`${theme}.${seed}`];
  const out: Array<{ id: string; zone: Zone }> = [];
  const push = (zone: Zone, ...ids: string[]) => ids.forEach((id) => out.push({ id, zone }));
  push("day", `${theme}.explore.${seed}.a`, `${theme}.explore.${seed}.b`);
  push("day", `${theme}.ep${seed}.obstacle.a`, `${theme}.ep${seed}.obstacle.b`);
  push("day", `${theme}.ep${seed}.mid0.a`, `${theme}.ep${seed}.mid0.b`,
    `${theme}.ep${seed}.mid1.a`, `${theme}.ep${seed}.mid1.b`);
  // Q7: 한 세트의 4장이 같은 위기 = 같은 구역. 화면 짝은 s0↔s2 · s1↔s3 (solutionsForHelper).
  push("crisisA", ...[0, 1, 2, 3].map((j) => `${theme}.cs${csA}.s${j}`));
  push("crisisB", ...[0, 1, 2, 3].map((j) => `${theme}.cs${csB}.s${j}`));
  push("dusk", `${theme}.ep${seed}.rest0.a`, `${theme}.ep${seed}.rest0.b`,
    `${theme}.ep${seed}.rest1.a`, `${theme}.ep${seed}.rest1.b`);
  push("dusk", `${theme}.ep${seed}.bye0.a`, `${theme}.ep${seed}.bye0.b`,
    `${theme}.ep${seed}.bye1.a`, `${theme}.ep${seed}.bye1.b`);
  return out;
}

// ── Gemini 호출 ───────────────────────────────────────────────────────────────
type Part = { inlineData: { mimeType: string; data: string } } | { text: string };

async function callGemini(parts: Part[], label: string): Promise<Buffer> {
  let lastErr = "";
  for (let attempt = 1; attempt <= RETRIES; attempt++) {
    let res: Response;
    try {
      res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEY },
        body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseModalities: ["IMAGE"] } }),
      });
    } catch (e) {
      lastErr = `network ${(e as Error).message}`;
      await sleep(1500 * attempt); continue;
    }
    if (res.status === 429 || res.status >= 500) {
      lastErr = `HTTP ${res.status}`;
      // 429는 선불 지갑 소진일 수도 있다 — 본문을 남겨 원인을 구분할 수 있게 한다.
      if (attempt === 1) lastErr += ` ${(await res.text()).slice(0, 160)}`;
      await sleep(2000 * attempt * attempt); continue;
    }
    if (!res.ok) throw new Error(`${label}: HTTP ${res.status} ${(await res.text()).slice(0, 180)}`);
    const json = await res.json() as {
      candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { data?: string }; inline_data?: { data?: string } }> } }>;
    };
    const p = json?.candidates?.[0]?.content?.parts ?? [];
    const b64 = p.find((x) => x?.inlineData?.data || x?.inline_data?.data);
    const data = b64?.inlineData?.data || b64?.inline_data?.data;
    if (!data) { lastErr = `이미지 파트 없음 ${JSON.stringify(json).slice(0, 160)}`; await sleep(1200 * attempt); continue; }
    return Buffer.from(data, "base64");
  }
  throw new Error(`${label}: ${RETRIES}회 실패 — ${lastErr}`);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * PNG 버퍼 → 768px webp. cwebp가 crop·resize까지 한다(ImageMagick 불필요).
 *
 * ⚠️ cropPct: 앵커 전용 4% 가장자리 절단. 모델이 "테두리 그리지 마"를 무시하고 액자를 그리는 경우가
 *    있는데(2026-08-03 day 앵커 2회 연속), 앵커에 액자가 생기면 그 구역 카드 전량이 오염된다.
 *    프롬프트 부정이 안 먹으므로 결정론적으로 잘라낸다. 배경 판이라 4% 손실은 무해하다.
 */
function writeWebp(png: Buffer, outPath: string, cropPct = 0) {
  const tmp = `${outPath}.tmp.png`;
  writeFileSync(tmp, png);
  const args = ["-quiet", "-q", "82"];
  if (cropPct > 0) {
    // PNG IHDR: 8바이트 시그니처 + 4길이 + 4타입 → 폭@16 높이@20 (big-endian)
    const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
    const dx = Math.round(w * cropPct), dy = Math.round(h * cropPct);
    args.push("-crop", String(dx), String(dy), String(w - dx * 2), String(h - dy * 2));
  }
  args.push("-resize", String(CARD_PX), String(CARD_PX), tmp, "-o", outPath);
  execFileSync("cwebp", args);
  execFileSync("rm", ["-f", tmp]);
}

// ── 카드 = 한 장면으로 다시 그리기 ────────────────────────────────────────────
// 장소는 말로(WORLDS), 동작은 참조 이미지로. 한 번의 생성으로 인물과 공간을 함께 그린다.
async function genCard(theme: string, seed: number, id: string, zone: Zone, force: boolean): Promise<string> {
  const out = resolve(CARDS, `${id}.new.webp`);
  if (!force && existsSync(out)) return "skip";
  const selfPath = resolve(CARDS, `${id}.webp`);
  if (!existsSync(selfPath)) throw new Error(`원본 없음: ${id}.webp`);
  const place = WORLDS[`${theme}.${seed}`]?.[zone];
  if (!place) throw new Error(`${theme}.${seed}.${zone}: WORLDS에 장소 없음`);
  const prompt =
    `${STYLE_ONLY}\n\n` +
    `One reference image is attached. It shows a child, sometimes with a companion animal or person, ` +
    `doing something with some props.\n\n` +
    `Redraw it as a single new illustration set in this place:\n${place}.\n\n` +
    `Keep from the reference, unchanged: the child's face and hair, their yellow raincoat and red boots, ` +
    `every companion character, every prop, and exactly what they are all doing.\n\n` +
    // 팔레트가 진실 — 문구가 지목한 동료가 원본에 없으면 그려 넣는다(편집장 확정 2026-08-04).
    (requiredHelper(theme, id)
      ? `The companion in this scene must be ${requiredHelper(theme, id)}, helping the child with this action. ` +
        `If the reference does not show them, add them; if it shows a different companion, replace it with this one.\n\n`
      : "") +
    (NOTES[id]
      // 원본 카드가 그 순간을 잘못 그린 경우에만 동작을 말로 덮어쓴다.
      ? `IMPORTANT — the reference image gets this moment wrong. Keep the same characters and art style, ` +
        `but draw this action instead: ${NOTES[id]}.\n\n`
      : "") +
    `${SCENE_RULES}\n${NO_FRAME}`;
  const png = await callGemini([
    { inlineData: { mimeType: "image/webp", data: readFileSync(selfPath).toString("base64") } },
    { text: prompt },
  ], id);
  // 2% 절단 — 모델이 가끔 옅은 흰 라운드 테두리를 남긴다. 앱은 카드 테두리를 CSS로 그리므로 이중이 된다.
  writeWebp(png, out, 0.02);
  return `${Math.round(png.length / 1024)}KB`;
}

// ── 실행기 ────────────────────────────────────────────────────────────────────
async function pool<T>(items: T[], n: number, fn: (t: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; await fn(items[k]); }
  }));
}

const ZONES: Zone[] = ["day", "crisisA", "crisisB", "dusk"];
const failures: string[] = [];

/** 어떤 카드든 그 카드가 속한 세계·구역을 찾는다 (--ids로 낱장을 지정할 때 필요). */
function findCard(id: string): { theme: string; seed: number; zone: Zone } | null {
  const theme = id.split(".")[0];
  for (let seed = 0; seed < 4; seed++) {
    const hit = cardsOf(theme, seed).find((c) => c.id === id);
    if (hit) return { theme, seed, zone: hit.zone };
  }
  return null;
}

async function runCards(list: Array<{ theme: string; seed: number; id: string; zone: Zone }>, force: boolean) {
  let done = 0;
  await pool(list, CONCURRENCY, async (c) => {
    try {
      const n = await genCard(c.theme, c.seed, c.id, c.zone, force);
      done++; console.log(`  ✅ ${c.id} (${n}) ${done}/${list.length}`);
    } catch (e) { failures.push(c.id); console.log(`  ❌ ${c.id}: ${(e as Error).message}`); }
  });
}

async function runWorld(theme: string, seed: number, opts: { force: boolean; zone?: Zone }) {
  const key = `${theme}.${seed}`;
  if (!SELECTED.has(key)) { console.log(`\n▶ ${key} — 배경 대상 12세계가 아님, 건너뜀`); return; }
  console.log(`\n▶ ${key}`);
  const cards = cardsOf(theme, seed)
    .filter((c) => !opts.zone || c.zone === opts.zone)
    .filter((c) => !KEEP.has(c.id))
    .map((c) => ({ theme, seed, id: c.id, zone: c.zone }));
  await runCards(cards, opts.force);
}

// ── 검수 시트 ─────────────────────────────────────────────────────────────────
function sheet(theme: string, seed: number): string {
  const cards = cardsOf(theme, seed);
  const key = `${theme}.${seed}`;
  const uri = (p: string) => existsSync(p) ? `data:image/webp;base64,${readFileSync(p).toString("base64")}` : "";
  const rows = cards.map((c) => {
    const before = uri(resolve(CARDS, `${c.id}.webp`));
    const after = uri(resolve(CARDS, `${c.id}.new.webp`));
    return `<div class="row"><div class="id">${c.id}<span class="z">${c.zone}</span></div>
      <div class="pair"><figure><img src="${before}" alt="before"><figcaption>지금</figcaption></figure>
      <figure><img src="${after || before}" alt="after" class="${after ? "" : "missing"}"><figcaption>${after ? "새로" : "미생성"}</figcaption></figure></div></div>`;
  }).join("");
  return `<!doctype html><meta charset="utf-8"><title>${key} 검수</title><style>
    body{font:14px/1.5 -apple-system,"Apple SD Gothic Neo",sans-serif;background:#f5f6f3;color:#23272b;margin:0;padding:24px}
    h1{font-size:19px;margin:0 0 4px} .sub{color:#6a7178;margin:0 0 20px;font-size:13px}
    .anchors{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:26px}
    .anchors img{width:150px;border-radius:9px;display:block}
    .row{background:#fff;border:1px solid #e3e6e0;border-radius:11px;padding:11px 13px;margin-bottom:10px}
    .id{font:12px ui-monospace,monospace;color:#666;margin-bottom:8px}
    .z{margin-left:8px;padding:1px 7px;border-radius:10px;background:#eef0ec;color:#555;font-size:10.5px}
    .pair{display:flex;gap:12px} .pair img{width:200px;border-radius:9px;display:block;background:#eee}
    figure{margin:0} figcaption{font-size:11px;color:#8a9098;margin-top:4px;text-align:center}
    img.missing{opacity:.25;filter:grayscale(1)}
  </style><h1>${key} — 배경 교체 검수</h1>
  <p class="sub">왼쪽 지금 / 오른쪽 새로. 인물이 공간 안에 있는지(조명·그림자 공유), 동작·소품이 그대로인지 본다.</p>
  ${rows}`;
}

/**
 * 이미 만든 `.new.webp`를 다시 굽지 않고 가장자리만 잘라낸다(dwebp→cwebp).
 * 생성 시 crop 규칙을 바꿨을 때 앞서 만든 분량을 재생성 없이 맞추는 용도 — 주사위를 다시 굴리지 않는다.
 */
function recrop(theme: string, seed: number, pct: number): number {
  let n = 0;
  for (const c of cardsOf(theme, seed)) {
    const f = resolve(CARDS, `${c.id}.new.webp`);
    if (!existsSync(f)) continue;
    const tmp = `${f}.rc.png`;
    execFileSync("dwebp", ["-quiet", f, "-o", tmp]);
    const png = readFileSync(tmp);
    const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
    const dx = Math.round(w * pct), dy = Math.round(h * pct);
    execFileSync("cwebp", ["-quiet", "-q", "82",
      "-crop", String(dx), String(dy), String(w - dx * 2), String(h - dy * 2),
      "-resize", String(CARD_PX), String(CARD_PX), tmp, "-o", f]);
    execFileSync("rm", ["-f", tmp]);
    n++;
  }
  return n;
}

// ── .new.webp → 원본 교체 ─────────────────────────────────────────────────────
function apply(theme: string, seed: number): number {
  let n = 0;
  for (const c of cardsOf(theme, seed)) {
    const nw = resolve(CARDS, `${c.id}.new.webp`);
    if (!existsSync(nw)) continue;
    renameSync(nw, resolve(CARDS, `${c.id}.webp`));
    n++;
  }
  return n;
}

// ── CLI ───────────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
const flag = (name: string) => argv.includes(`--${name}`);
const val = (name: string) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };
const parseWorld = (s: string): [string, number] => {
  const [t, n] = s.split(":");
  if (!WORLDS[`${t}.${n}`]) throw new Error(`알 수 없는 세계: ${s} (예: adventure:0)`);
  return [t, Number(n)];
};
/** --all = 배경 대상 12세계만. 나머지 12세계는 기본 언덕 유지(편집장 확정). */
const ALL: Array<[string, number]> = [...SELECTED].map((k) => {
  const i = k.lastIndexOf(".");
  return [k.slice(0, i), Number(k.slice(i + 1))];
});

const sheetArg = val("sheet");
const applyArg = val("apply");
const worldArg = val("world");
const recropArg = val("recrop");

if (recropArg) {
  const [t, s] = parseWorld(recropArg);
  console.log(`재절단 ${recrop(t, s, Number(val("pct") ?? 0.02))}장`);
} else if (sheetArg) {
  const [t, s] = parseWorld(sheetArg);
  const out = resolve(ROOT, `.card-anchors/sheet-${t}.${s}.html`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, sheet(t, s));
  console.log(`시트: ${out}`);
} else if (applyArg) {
  if (applyArg === "all") {
    let n = 0; for (const [t, s] of ALL) n += apply(t, s);
    console.log(`교체 ${n}장`);
  } else { const [t, s] = parseWorld(applyArg); console.log(`교체 ${apply(t, s)}장`); }
} else {
  const idsArg = val("ids");
  const targets = worldArg ? [parseWorld(worldArg)] : flag("all") ? ALL : [];
  if (!targets.length && !idsArg) {
    console.log("사용법: --world <theme:seed> | --all | --ids <파일> | --sheet <theme:seed> | --apply <theme:seed|all>");
    console.log(`배경 대상 ${ALL.length}세계 · 카드 ${ALL.length * 24 - KEEP.size}장 (랜딩 시연 ${KEEP.size}장 제외)`);
    process.exit(1);
  }
  const zoneArg = val("zone") as Zone | undefined;
  if (zoneArg && !ZONES.includes(zoneArg)) throw new Error(`--zone은 ${ZONES.join("|")} 중 하나`);
  const opts = { force: flag("force"), zone: zoneArg };
  const t0 = Date.now();
  if (idsArg) {
    const ids = readFileSync(idsArg, "utf8").split("\n").map((s) => s.trim()).filter(Boolean);
    const list = ids.map((id) => {
      const loc = findCard(id);
      if (!loc) { failures.push(id); console.log(`  ❌ ${id}: 세계를 찾지 못함`); return null; }
      return { ...loc, id };
    }).filter(Boolean) as Array<{ theme: string; seed: number; id: string; zone: Zone }>;
    console.log(`\n▶ 지정 ${list.length}장`);
    await runCards(list, opts.force);
  }
  for (const [t, s] of targets) await runWorld(t, s, opts);
  console.log(`\n── ${Math.round((Date.now() - t0) / 1000)}초 · 실패 ${failures.length}건`);
  if (failures.length) {
    const f = resolve(ANCHORS, "failures.txt");
    mkdirSync(ANCHORS, { recursive: true });
    writeFileSync(f, failures.join("\n"));
    console.log(`실패 목록: ${f} (같은 명령 재실행하면 성공분은 건너뛰고 실패분만 다시 굽는다)`);
  }
}
