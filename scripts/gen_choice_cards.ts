/**
 * gen_choice_cards.ts — 힌트(선택지) 카드 아트 재생성 파이프라인.
 *
 * 왜: 팔레트 라벨을 바꾸면 미리 구운 카드 이미지(public/assets/choice-cards/{id}.webp)와
 *    어긋난다. 이 스크립트는 **바뀐 카드만 id로 재생성**한다.
 * 화풍 일관성: 새로 그리지 않고 **현재 같은 id의 webp를 참조로 첨부**(Gemini 멀티모달)해
 *    화풍·주인공·배경을 유지하고 "무엇을 하는 장면인가"만 바꾼다 (poc B+ 참조 패턴).
 * 안전: 결과는 원본을 덮지 않고 `{id}.new.webp`로 낸다 → 육안 승인 후 교체(로드맵 원칙4).
 *
 * 사용: node scripts/gen_choice_cards.ts [id ...]   (인자 없으면 TARGETS 전부)
 *       GEMINI_API_KEY 필요(.env — 메인 repo 또는 워크트리 상위).
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const CARDS = resolve(ROOT, "public/assets/choice-cards");

// .env — 워크트리엔 없을 수 있어 메인 repo(../../.env)까지 탐색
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

// 기존 823장 화풍 역설계 — 부드러운 카툰·파스텔·흰 스티커 테두리·1:1 (배경은 참조 이미지가 앵커).
const STYLE =
  `Soft rounded children's-book cartoon illustration with thick clean rounded outlines and flat gentle cel shading. ` +
  `Warm pastel palette. The subject sits on a soft pastel gradient background with one small fluffy white cloud in the upper right, ` +
  `and has a clean thin white sticker outline around the whole subject like a die-cut sticker. Square 1:1 framing, subject in the ` +
  `lower center. Cheerful, cozy, for ages 4-8. Absolutely no text, no letters, no words, no captions anywhere in the image.`;

// 재생성 대상 (누적): id → 새 장면 영어 설명. 참조 = 현재 같은 id webp.
const TARGETS: Record<string, string> = {
  // [카드 동사↔조작 정합 2026-07-24] growth.3 "피해/천천히"→"점프", nature.3 "풍덩/날리기"→"쓸어모으기/풍덩", family.3 B "쓸어내기"→"톡"
  "growth.ep3.obstacle.a":
    "the same red-haired child in a yellow raincoat and red boots running on foot and leaping HIGH and BIG over a patch of round grey pebbles on a bright green grassy hill, BOTH FEET off the ground mid big powerful jump, arms up with energy, a small red flag on the hill in the background; bold energetic mood. ABSOLUTELY NO bicycle, no bike, the child is on foot jumping",
  "growth.ep3.obstacle.b":
    "the same red-haired child in a yellow raincoat and red boots on foot doing small light gentle hops over a patch of round grey pebbles on a bright green grassy hill, feet in a little bounce, a careful cheerful expression, tiny bounce motion lines, a small red flag on the hill in the background; gentle careful mood. ABSOLUTELY NO bicycle, no bike, the child is on foot hopping",
  // [v7 카피 채택 2026-07-31] display "반대편에서 다가가자"→"바람이 멈출 때까지 기다리자" — 행동이 바뀌어 그림 동기화
  "family.ep2.mid0.b":
    "the same child from the reference image crouching low and waiting very still and quietly in a sunny backyard, one finger raised to lips in a hush gesture, patiently watching a big green leaf trembling in the wind with a tiny red ladybug holding on, soft curved wind motion lines around the leaf, warm patient gentle mood. The child is NOT walking and NOT sneaking, just calmly waiting in place",
  "nature.ep3.obstacle.a":
    "the same red-haired child happily sweeping colorful autumn leaves (red, orange, gold) with both open hands into one big growing leaf pile, under a big tree in a cozy autumn forest, a few leaves drifting toward the pile with soft motion lines; cheerful busy mood, NOT stuck in the leaves, NOT jumping",
  "nature.ep3.obstacle.b":
    "the same red-haired child joyfully leaping into a big fluffy pile of colorful autumn leaves (red, orange, gold), arms spread wide mid-jump, leaves splashing up softly around, under a big tree in a cozy autumn forest; gleeful mood, diving INTO the pile",
  "family.ep3.obstacle.b":
    "the same red-haired child in a yellow hooded top standing upright, eyes wide open, big playful grin, ONE ARM STRETCHED HIGH UP with the index finger pointing and poking a single white feather floating high in the air above their head, a little sparkle at the fingertip where it touches the feather, other white feathers bursting and scattering outward in mid-air, a cozy bedroom at night in the background, NO pile of feathers on the floor, NO hugging, NO closed eyes, NO sweeping — the child is actively poking a floating feather up high with one finger",
  // [정합 감사 2026-07-24] nature.2 "빠졌어→나오자"→"쓸어 모아 산 쌓기/풍덩" (leaf 게임 화면과 1:1)
  "nature.ep2.obstacle.a":
    "the same red-haired child happily sweeping colorful autumn leaves (red, orange, gold) with both open hands, " +
    "gathering them into one big growing leaf pile in the middle, under a big tree in a cozy autumn forest, " +
    "a few leaves drifting toward the pile with soft motion lines; cheerful busy mood, the child is NOT stuck " +
    "inside the leaves and NOT jumping out of them",
  "nature.ep2.obstacle.b":
    "the same red-haired child joyfully leaping into a big fluffy pile of colorful autumn leaves (red, orange, gold), " +
    "arms spread wide mid-jump, leaves splashing up softly around like a gentle burst, under a big tree in a cozy " +
    "autumn forest; gleeful playful mood, the child is diving INTO the pile, NOT climbing out of it",
  // [정합 감사 2026-07-24] friendship.3 "돗자리 잡기"→"떠오른 소풍 물건 잡기" (catch 게임 화면과 1:1)
  "friendship.ep3.obstacle.a":
    "the same red-haired child joyfully hopping up with one arm stretched high, tapping and catching cute picnic items " +
    "(a sandwich, a red apple, a small juice cup) that float and drift upward in the air, on a sunny green picnic hill; " +
    "a checkered picnic blanket LIES FLAT on the grass below and stays on the ground; light playful mood, " +
    "the child is NOT chasing or grabbing the blanket",
  "friendship.ep3.obstacle.b":
    "the same red-haired child holding a woven picnic basket up with both hands, happily catching cute picnic items " +
    "(a sandwich, a red apple, a small juice cup) as they drift down into the basket, on a sunny green picnic hill; " +
    "a checkered picnic blanket LIES FLAT on the grass below and stays on the ground; cheerful helpful mood, " +
    "the child is NOT pressing a lunchbox onto the blanket",
  // [T8] family.ep1 리듬→catch 재분배 — "밀가루 눈밭 건너기"→"떠오른 밀가루 톡 잡기"(게임 동사 정합)
  "family.ep1.obstacle.a": "the same red-haired child joyfully reaching up and tapping fluffy white flour puffs that float up in the air from a burst flour bag, catching the drifting flour clouds into a mixing bowl held in one hand, tiny white flour wisps billowing upward all around, inside a cozy warm kitchen; cheerful playful mood, the child is NOT walking or crossing on the ground",
  "family.ep1.obstacle.b": "the same red-haired child WEARING A YELLOW RAINCOAT AND RED RUBBER BOOTS, standing on the flat kitchen floor (no stool, no chair) and waving both arms up in the air like a playful little ghost to sweep and catch fluffy white flour puffs that float up around them, swirls of white flour drifting upward, a big silly grin, inside a cozy warm indoor kitchen with wooden cabinets (no grass, no outdoor sky); giggly silly mood, the child is NOT walking or crossing",
  // ST-B 배치3 재저작 (2026-07-22) — 게임 동사 정합
  "growth.ep0.obstacle.b": "the same red-haired child in a yellow hooded top caught mid-hop, both feet off the floor, quietly bouncing PAST a tall library book cart full of colorful books, BOTH HANDS held up in the air away from the cart and clearly NOT touching or pushing it, small motion lines under the feet, inside a cozy library with bookshelves; quiet sneaky-fun mood",
  "nature.ep1.obstacle.b": "the same red-haired child in a yellow raincoat joyfully tapping and popping fluffy white dandelion seed puffs floating all around in a green flower meadow, tiny white wisps bursting from a popped puff at the fingertip; light airy delight, NOT rolling on the ground",
  // ⚠️ family.ep3.obstacle.b 옛 프롬프트(쓸어내기)는 삭제 — 2026-07-24 "톡톡 날리자"로 재저작한
  //    항목이 위(family.ep3.obstacle.b 상단)에 있다. 중복 키를 두면 뒤 값이 앞을 덮어 옛 프롬프트가
  //    조용히 이긴다(JS 객체 리터럴 — reviewer 2026-07-24 발견). 중복 금지.
  // ST-B 배정표 A.2 재저작 (2026-07-22) — "메롱 빠져나가기"→"물방울 팡팡 튀기기"(게임 동사 정합)
  "adventure.ep1.obstacle.b": "the same red-haired child in a yellow raincoat and red boots joyfully splashing bright blue water droplets up with both hands beside a sparkling stream, round water drops bursting in the air around like playful pops, one or two cute fish peeking from the water; energetic and delighted, NOT sticking out tongue",
  "family.ep1.rest1.a": "the same red-haired child in a yellow hooded top gently draping a soft cozy blanket over a small orange tiger plush doll on a cushioned chair; caring and warm",
  "family.ep1.rest1.b": "the same red-haired child in a yellow hooded top kneeling and gently examining a small orange tiger plush doll, turning it to check it is not hurt; caring expression",
  "adventure.cs6.s2": "the same red-haired child in a yellow raincoat and red boots gliding and flying joyfully through the air with a small blue bird, above mossy stepping stones beside a waterfall",
  // magic 엄격분리 재저작 (2026-07-22)
  "magic.ep1.rest0.a": "the same child singing together with a tiny cute fairy inside a cozy magic tower room; both joyful, a few soft music notes and sparkles floating",
  "magic.ep1.rest0.b": "the same child leaning in with wide-eyed wonder to admire a tiny cute fairy's sparkling translucent wings; soft fairy dust floating around",
  "magic.ep2.rest0.a": "the same child happily sniffing a big bloomed glowing wish-flower resting on a lily pad by a sparkly magic pond; eyes closed, delighted",
  "magic.ep2.rest0.b": "the same child gently dripping a single shiny dew drop from a fingertip onto a big bloomed glowing wish-flower on a lily pad by a magic pond",
  "magic.ep2.rest1.a": "the same child looking up with wonder at a rainbow slide arcing up toward a sweet candy castle in the sky, standing near a sparkly magic pond",
  "magic.ep2.rest1.b": "the same child gently touching a shiny rainbow slide with a fingertip, fingertips sparkling with rainbow colors, near a magic pond",
  "magic.ep2.bye0.b": "the same child waving goodbye cheerfully by a sparkly magic pond with lily pads",
  // nature 엄격분리 재저작 (2026-07-22)
  "nature.ep0.rest0.b": "the same child cupping a shiny green four-leaf clover gently in both hands, looking down at it with a warm happy smile, in a bright stream/forest setting",
  "nature.ep0.bye0.a": "the same child cheerfully making a pinky-promise gesture with one hand raised, smiling, in a bright stream/forest setting",
  "nature.ep0.bye0.b": "the same child cheerfully waving goodbye with one hand raised high, in a bright stream/forest setting",
  "nature.ep1.rest0.a": "the same child happily sniffing a big glowing wish-flower in a colorful flower field; eyes closed, delighted",
  "nature.ep1.rest0.b": "the same child gently touching the soft petals of a big glowing wish-flower with a fingertip, in a colorful flower field",
  "nature.ep2.rest0.b": "the same child cheerfully placing a little maple-leaf crown onto a small cute squirrel friend, in a cozy autumn forest with fallen leaves",
  "nature.ep2.bye0.a": "the same child cheerfully making a pinky-promise gesture with one hand raised, smiling, in a cozy autumn forest with fallen leaves",
  // nature 사용자 검수 라운드 — 힌트 재저작 (2026-07-22)
  "nature.cs5.s1": "the same child wearing a yellow raincoat and red rain boots, reaching and climbing upward with arms up to follow a small orange monarch butterfly toward a tilted twig nest with two worried baby birds on a branch above; keep a soft pastel gradient background (not a detailed forest) with the white die-cut sticker outline",  "nature.ep3.rest0.a": "the same child holding a shiny brown acorn up to one ear and listening with wide-eyed wonder and a delighted smile, in a cozy autumn forest with fallen leaves",
  "nature.ep3.rest0.b": "the same child gently cupping a shiny brown acorn in both hands, looking down at it with a warm happy smile, in a cozy autumn forest with fallen leaves",
  // growth ep3 언덕 목표(걷기) — 자전거 제거, 걸어서 오르기로 재저작 (v3 카피 정합, 2026-07-23)
  "growth.ep3.mid1.a": "the same red-haired child in a yellow raincoat and red boots walking and hiking up a green grassy hill on foot with careful steady steps toward a small red flag at the top, NO bicycle at all, cheerful determined face, soft pastel background with white die-cut sticker outline",
  "growth.ep3.mid1.b": "the same red-haired child in a yellow raincoat and red boots hiking up a green grassy hill on foot and pausing to catch a breath with one hand, NO bicycle at all, toward a small red flag at the top, cheerful",
  "growth.cs23.s0": "the same red-haired child in a yellow raincoat and red boots walking and hiking up a green grassy hill on foot, following an older boy in a red cap who walks ahead leaving footprints on the path, NO bicycle at all, cheerful",
  "growth.cs23.s1": "the same red-haired child in a yellow raincoat and red boots walking up a green grassy hill on foot singing happily together with a friend, a few music notes floating, NO bicycle at all, cheerful",
  "growth.cs23.s2": "the same red-haired child in a yellow raincoat and red boots standing and catching a breath together with an older boy in a red cap partway up a green grassy hill, both on foot, NO bicycle at all, warm encouraging mood",
  "growth.cs23.s3": "the same red-haired child in a yellow raincoat and red boots walking up a green grassy hill on foot toward a small tree with a red flag, together with a friend, NO bicycle at all, cheerful",
  // growth 라벨↔그림 정합 (2026-07-23)
  "growth.cs18.s2": "the same red-haired child in a yellow raincoat and red boots on a small stage copying a teacher who shows a big deep-breathing gesture with both hands on her belly, a standing microphone nearby, the child breathing out and singing strongly, a few music notes, warm encouraging mood",
  "growth.ep2.bye1.a": "the same red-haired child in a yellow raincoat and red boots cheerfully tidying a bright art classroom, neatly putting paint brushes and art supplies back on a shelf, an easel with a small painting nearby, happy and proud",
};

async function gen(id: string, subject: string): Promise<string> {
  const refPath = resolve(CARDS, `${id}.webp`);
  if (!existsSync(refPath)) throw new Error(`참조 없음: ${id}.webp`);
  const refB64 = readFileSync(refPath).toString("base64");
  const prompt =
    `${STYLE}\n\nUse the attached reference image as the guide for art style and the child character design. ` +
    `Keep the same child character. Change the scene to: ${subject}.`;
  const t0 = Date.now();
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEY },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ inlineData: { mimeType: "image/webp", data: refB64 } }, { text: prompt }] }],
      generationConfig: { responseModalities: ["IMAGE"] },
    }),
  });
  if (!res.ok) throw new Error(`${id}: HTTP ${res.status} ${(await res.text()).slice(0, 180)}`);
  const json = await res.json();
  const parts = json?.candidates?.[0]?.content?.parts ?? [];
  const inline = parts.find((p: { inlineData?: { data?: string }; inline_data?: { data?: string } }) => p?.inlineData?.data || p?.inline_data?.data);
  const b64 = inline?.inlineData?.data || inline?.inline_data?.data;
  if (!b64) throw new Error(`${id}: 이미지 파트 없음 — ${JSON.stringify(json).slice(0, 200)}`);
  const png = resolve(CARDS, `${id}.new.png`);
  writeFileSync(png, Buffer.from(b64, "base64"));
  const outWebp = resolve(CARDS, `${id}.new.webp`);
  execSync(`cwebp -quiet -q 82 "${png}" -o "${outWebp}"`);
  execSync(`rm -f "${png}"`);
  return `${Math.round(Buffer.from(b64, "base64").length / 1024)}KB ${Date.now() - t0}ms`;
}

const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(TARGETS);
for (const id of ids) {
  if (!TARGETS[id]) { console.log(`❌ ${id}: TARGETS에 설명 없음`); continue; }
  try { console.log(`✅ ${id}.new.webp  (${await gen(id, TARGETS[id])})`); }
  catch (e) { console.log(`❌ ${id}: ${(e as Error).message}`); }
}
