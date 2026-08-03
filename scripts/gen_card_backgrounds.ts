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

// 🔴 파일럿 1차 실패 원인(2026-08-03): day 앵커에 검은 테두리 사각형이 생겼고, Stage B가 그 테두리까지
//    복사해 그 구역 8장 전부에 액자가 박혔다. 앵커에 프레임이 생기면 카드 전량이 오염된다.
const NO_FRAME =
  `The artwork must bleed all the way to all four edges. Do NOT draw a border, a frame, an outline, ` +
  `a rounded card shape, or any margin around the edge of the image.`;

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
    crisisB: "a forest path cut off by a swollen rushing stream after a sudden shower, wet dark tree trunks, rain-slick pebbles, a grey drizzly sky above the leaves",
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
    crisisB: "a wizard's tower window with heavy dark storm clouds pressing outside, the round room dim and blue-grey, no sunbeam coming through the arch",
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

// ── Stage A: 앵커 ─────────────────────────────────────────────────────────────
async function genAnchor(theme: string, seed: number, zone: Zone, force: boolean): Promise<string> {
  const key = `${theme}.${seed}`;
  const out = resolve(ANCHORS, `${key}.${zone}.webp`);
  if (!force && existsSync(out)) return "skip";
  const world = WORLDS[key];
  if (!world) throw new Error(`${key}: WORLDS에 항목 없음`);
  const prompt =
    `${STYLE_ONLY}\n\n` +
    `This is an EMPTY BACKGROUND PLATE for a children's story card. ` +
    `Draw ONLY the setting — absolutely no people, no children, no adults, no animals, no creatures, ` +
    `no characters of any kind, and nothing holding or wearing anything. The scene must be completely empty of living things.\n` +
    `${NO_HILL}\n${NO_FRAME}\n\n` +
    `Scene: ${world[zone]}.`;
  const png = await callGemini([{ text: prompt }], `${key}.${zone}`);
  mkdirSync(ANCHORS, { recursive: true });
  writeWebp(png, out, 0.04);
  return `${Math.round(png.length / 1024)}KB`;
}

// ── Stage B: 카드 배경 이식 ───────────────────────────────────────────────────
async function genCard(theme: string, seed: number, id: string, zone: Zone, force: boolean): Promise<string> {
  const out = resolve(CARDS, `${id}.new.webp`);
  if (!force && existsSync(out)) return "skip";
  const selfPath = resolve(CARDS, `${id}.webp`);
  const anchorPath = resolve(ANCHORS, `${theme}.${seed}.${zone}.webp`);
  if (!existsSync(selfPath)) throw new Error(`원본 없음: ${id}.webp`);
  if (!existsSync(anchorPath)) throw new Error(`앵커 없음: ${theme}.${seed}.${zone}.webp — 먼저 --anchors-only`);
  // 동작을 말로 다시 쓰지 않는다(BG_FIX 교훈) — 배경만 갈아끼운다.
  const prompt =
    `${STYLE_ONLY}\n\n` +
    `TWO reference images are attached.\n` +
    `IMAGE 1 = the card being redrawn.\n` +
    `IMAGE 2 = the background plate for this scene.\n\n` +
    `Redraw IMAGE 1 with ONLY its background replaced by the setting of IMAGE 2.\n` +
    `Keep from IMAGE 1, unchanged: the child character and their outfit, the pose, the facial expression, ` +
    `the action they are doing, every prop they hold, and every companion animal or person beside them. ` +
    `Keep them the same size and in the same place in the frame, seen from the same camera angle. ` +
    `Keep the thin white die-cut sticker outline around the subject.\n` +
    `Copy from IMAGE 2, exactly: the place, the background colors, the props and scenery, and the lighting. ` +
    `The new background must fill the whole image behind the subject, all the way to all four edges.\n` +
    `Erase completely every trace of IMAGE 1's old background — the green grassy mound the subject stands on, ` +
    `the pale blue sky gradient, and the small white cloud must all be gone. The subject now stands on the ` +
    `ground of IMAGE 2.\n` +
    `${NO_HILL}\n${NO_FRAME}`;
  const png = await callGemini([
    { inlineData: { mimeType: "image/webp", data: readFileSync(selfPath).toString("base64") } },
    { inlineData: { mimeType: "image/webp", data: readFileSync(anchorPath).toString("base64") } },
    { text: prompt },
  ], id);
  // 카드도 2% 절단 — 앵커에 액자가 없어도 모델이 가끔 옅은 흰 라운드 테두리를 남긴다(파일럿 24장 중 2장).
  // 앱은 카드 크롬(테두리)을 CSS로 그리므로 이미지 안의 테두리는 이중이 된다. 2%면 피사체는 안 잘린다.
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

async function runWorld(theme: string, seed: number, opts: { anchorsOnly: boolean; force: boolean; zone?: Zone }) {
  const key = `${theme}.${seed}`;
  console.log(`\n▶ ${key}`);
  const zones = opts.zone ? [opts.zone] : ZONES;
  await pool(zones, 2, async (z) => {
    try { console.log(`  ⚓ ${z} ${await genAnchor(theme, seed, z, opts.force)}`); }
    catch (e) { failures.push(`${key}.${z}`); console.log(`  ❌ ${z}: ${(e as Error).message}`); }
  });
  if (opts.anchorsOnly) return;
  const cards = cardsOf(theme, seed).filter((c) => !opts.zone || c.zone === opts.zone);
  let done = 0;
  await pool(cards, CONCURRENCY, async (c) => {
    try { const n = await genCard(theme, seed, c.id, c.zone, opts.force); done++; console.log(`  ✅ ${c.id} (${n}) ${done}/${cards.length}`); }
    catch (e) { failures.push(c.id); console.log(`  ❌ ${c.id}: ${(e as Error).message}`); }
  });
}

// ── 검수 시트 ─────────────────────────────────────────────────────────────────
function sheet(theme: string, seed: number): string {
  const cards = cardsOf(theme, seed);
  const key = `${theme}.${seed}`;
  const uri = (p: string) => existsSync(p) ? `data:image/webp;base64,${readFileSync(p).toString("base64")}` : "";
  const anchorRow = ZONES.map((z) => {
    const src = uri(resolve(ANCHORS, `${key}.${z}.webp`));
    return `<figure><img src="${src}" alt="${z}"><figcaption>⚓ ${z}</figcaption></figure>`;
  }).join("");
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
  <p class="sub">위 = 앵커 4구역 · 아래 = 카드 24장 (왼쪽 지금 / 오른쪽 새로). 캐릭터·동작·소품이 그대로인지, 배경이 앵커와 같은지 본다.</p>
  <div class="anchors">${anchorRow}</div>${rows}`;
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
const ALL: Array<[string, number]> = Object.keys(WORLDS).map((k) => {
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
  const targets = worldArg ? [parseWorld(worldArg)] : flag("all") ? ALL : [];
  if (!targets.length) {
    console.log("사용법: --world <theme:seed> | --all | --sheet <theme:seed> | --apply <theme:seed|all>");
    console.log(`세계 ${ALL.length}개 · 앵커 ${ALL.length * 4}장 · 카드 ${ALL.length * 24}장`);
    process.exit(1);
  }
  const zoneArg = val("zone") as Zone | undefined;
  if (zoneArg && !ZONES.includes(zoneArg)) throw new Error(`--zone은 ${ZONES.join("|")} 중 하나`);
  const opts = { anchorsOnly: flag("anchors-only"), force: flag("force"), zone: zoneArg };
  const t0 = Date.now();
  for (const [t, s] of targets) await runWorld(t, s, opts);
  console.log(`\n── ${Math.round((Date.now() - t0) / 1000)}초 · 실패 ${failures.length}건`);
  if (failures.length) {
    const f = resolve(ANCHORS, "failures.txt");
    mkdirSync(ANCHORS, { recursive: true });
    writeFileSync(f, failures.join("\n"));
    console.log(`실패 목록: ${f} (같은 명령 재실행하면 성공분은 건너뛰고 실패분만 다시 굽는다)`);
  }
}
