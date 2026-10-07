/**
 * gen_choice_cards.ts — 힌트(선택지) 카드 아트 재생성 파이프라인.
 *
 * 왜: 팔레트 라벨을 바꾸면 미리 구운 카드 이미지(public/assets/choice-cards/{id}.webp)와
 *    어긋난다. 이 스크립트는 **바뀐 카드만 id로 재생성**한다.
 * 화풍 일관성: 새로 그리지 않고 **현재 같은 id의 webp를 참조로 첨부**(Gemini 멀티모달)해
 *    화풍·주인공·배경을 유지하고 "무엇을 하는 장면인가"만 바꾼다 (poc B+ 참조 패턴).
 * 안전: 결과는 원본을 덮지 않고 `{id}.new.webp`로 낸다 → 육안 승인 후 교체(로드맵 원칙4).
 *
 * 🔴 **`*.advance.N` 카드를 다시 그리면 「숨은 밀리」 자세도 같이 낡는다**(2026-09-17).
 *    책에 숨는 밀리 전신 스프라이트(`public/characters/milli-poses/`)는 그 카드들에서
 *    떠낸 **파생물**이다(`scripts/gen_milli_poses.ts`). 카드만 바꾸면 자세는 옛 그림 그대로
 *    남고, `hiddenMilli.test.ts`는 **파일이 있는지**만 보므로 조용히 통과한다.
 *    ⇒ advance 카드를 교체했으면 `npx tsx scripts/gen_milli_poses.ts`를 이어서 돌린다.
 *    (같은 계열 사고 이력: 카드 문구를 고치고 그림을 안 고쳐 어긋난 건 — DEV-LESSONS.)
 *
 * 사용: node scripts/gen_choice_cards.ts [id ...]   (인자 없으면 TARGETS 전부)
 *       GEMINI_API_KEY 필요(.env — 메인 repo 또는 워크트리 상위).
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PAGE_MODEL_PRIMARY } from "../supabase/functions/_shared/imageModels.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const CARDS = resolve(ROOT, "public/assets/choice-cards");
/** 카드 한 변(px) — 코퍼스 819/823장이 이 값이다. 모델 출력 크기와 무관하게 여기로 맞춘다. */
const CARD_PX = 768;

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
// [모델 상수화 2026-08-30] 자산 생성기가 모델명을 파일마다 박아 두면 런타임을 바꿔도
// 여기가 안 따라온다 — 구 이미지 모델 종료(2026-10-02) 때 12곳이 한꺼번에 죽을 뻔했다
// (DEV-LESSONS W29). 런타임과 같은 상수를 본다. 어느 모델인지는 imageModels.ts가 진실.
const MODEL = PAGE_MODEL_PRIMARY;

// 기존 823장 화풍 역설계 — 부드러운 카툰·파스텔·흰 스티커 테두리·1:1 (배경은 참조 이미지가 앵커).
const STYLE =
  `Soft rounded children's-book cartoon illustration with thick clean rounded outlines and flat gentle cel shading. ` +
  `Warm pastel palette. The subject sits on a soft pastel gradient background with one small fluffy white cloud in the upper right, ` +
  `and has a clean thin white sticker outline around the whole subject like a die-cut sticker. Square 1:1 framing, subject in the ` +
  `lower center. Cheerful, cozy, for ages 4-8. Absolutely no text, no letters, no words, no captions anywhere in the image.`;

// 재생성 대상 (누적): id → 새 장면 영어 설명. 참조 = 현재 같은 id webp.
const TARGETS: Record<string, string> = {
  // [동료 어긋남 2026-10-07] 전진 카드는 조력자 게이팅이 없는데 이 다섯 장이 **조력자를 이름으로 불렀다**.
  //   문구를 «아이 혼자 하는 동작»으로 중립화했으니 그림에서도 그 동료를 **지운다**
  //   (2026-08-31 adventure.ep3.mid0.a와 같은 계열. 자는 scripts/check_chat_helper_cards.ts).
  "nature.ep2.mid1.b":
    "the same red-haired child in a yellow raincoat and red boots, at the same big brown tree trunk with the same round dark hole, in the same warm autumn forest with the same yellow and orange leaves on the ground and the same background trees. IMPORTANT CHANGE FROM THE REFERENCE: the white rabbit is COMPLETELY REMOVED. There is NO rabbit, NO bunny, NO animal anywhere in the image. The child is alone. The child leans in close to the tree trunk right beside the hole, one hand cupped behind their own ear, eyes closed, listening carefully to the hole. Do NOT draw any white outline, halo, cut-out border or sticker edge",
  "nature.ep3.mid0.a":
    "the same red-haired child in a yellow raincoat, red boots and dark trousers, kneeling on the same autumn hill beside the same round pile of red, orange and yellow leaves, with the same bare brown trees and the same golden-yellow tree in the background. IMPORTANT CHANGE FROM THE REFERENCE: the white rabbit is COMPLETELY REMOVED. There is NO rabbit, NO bunny, NO animal anywhere in the image. The child is alone. The child leans toward the leaf pile with one hand cupped behind their own ear and eyes gently closed, listening for a sound in the leaves. Do NOT draw any white outline, halo, cut-out border or sticker edge",
  "nature.ep0.mid0.b":
    "the same red-haired child in a yellow raincoat with the hood up and red boots, crouching on the same green grassy bank beside the same winding blue stream, under the same big tree with the same small nest on a branch, with the same scattered clover leaves on the grass. IMPORTANT CHANGE FROM THE REFERENCE: the grey squirrel is COMPLETELY REMOVED. There is NO squirrel, NO animal anywhere in the image. The child is alone. The child bends down low with their nose close to a patch of clover on the grass, eyes half closed, sniffing the clover. Do NOT draw any white outline, halo, cut-out border or sticker edge",
  "growth.ep0.mid0.b":
    "the same red-haired child in a yellow raincoat and red boots, in the same warm library with the same tall bookshelves, the same window on the right, the same low wooden table with an open book on it and the same pink patterned rug. IMPORTANT CHANGE FROM THE REFERENCE: the second brown-haired child in the green striped shirt is COMPLETELY REMOVED. There is only ONE child in the image. The red-haired child kneels alone at the low table, leaning over the open book, one index finger pointing at the page and mouth slightly open as if sounding the letters out loud. Do NOT draw any white outline, halo, cut-out border or sticker edge",
  "growth.ep0.mid1.b":
    "the same red-haired child in a yellow raincoat and red boots, standing in the same library aisle with the same tall wooden bookshelves on both sides, the same bright window at the back and the same small table with an open book. IMPORTANT CHANGE FROM THE REFERENCE: the adult woman librarian in the mint cardigan is COMPLETELY REMOVED. There is NO adult, only the one child. The child stands alone looking up with a dreamy smile and eyes gently closed, hands softly clasped, and one soft round white thought cloud floats in the air above them containing a tiny simple star and a tiny simple bird. Absolutely no text or letters inside the thought cloud. Do NOT draw any white outline, halo, cut-out border or sticker edge",
  // [조력자 몸 조건 2026-08-31] 전진 카드는 조력자 게이팅이 없는데 이 카드가 «손»을 불렀다.
  // adventure 조력자에 파랑새·강아지가 들어간다 → 「바짝 붙어서」로 바꿨고 그림도 따라온다.
  // (짝 카드 ep0.mid0.b는 원래 손을 안 잡고 나란히 걷는 그림이라 그대로 둔다)
  "adventure.ep3.mid0.a":
    "the same red-haired child in a yellow raincoat and red boots and the same cream-coloured bunny with a green neckerchief, in the same grey cave with the bright opening behind them and the same rock shapes and lighting. IMPORTANT CHANGE FROM THE REFERENCE: they are NOT touching at all. The child holds the pink crystals with BOTH hands together in front of their own chest, both of the child's arms bent inward and clearly away from the bunny. The bunny stands on all four paws on the ground, both front paws flat on the cave floor, NOT raised, NOT extended sideways. There is a small visible gap of empty cave floor between the child and the bunny. Both face forward with calm brave smiles, standing shoulder to shoulder. ABSOLUTELY NO holding hands, NO clasped hands, NO paw touching the child, NO arm reaching sideways, NO contact of any kind between them. Do NOT draw any white outline, halo, cut-out border or sticker edge",

  // [카드 동사↔조작 정합 2026-07-24] growth.3 "피해/천천히"→"점프", nature.3 "풍덩/날리기"→"쓸어모으기/풍덩", family.3 B "쓸어내기"→"톡"
  "growth.ep3.obstacle.a":
    "the same red-haired child in a yellow raincoat and red boots running on foot and leaping HIGH and BIG over a patch of round grey pebbles on a bright green grassy hill, BOTH FEET off the ground mid big powerful jump, arms up with energy, a small red flag on the hill in the background; bold energetic mood. ABSOLUTELY NO bicycle, no bike, the child is on foot jumping",
  "growth.ep3.obstacle.b":
    "the same red-haired child in a yellow raincoat and red boots on foot doing small light gentle hops over a patch of round grey pebbles on a bright green grassy hill, feet in a little bounce, a careful cheerful expression, tiny bounce motion lines, a small red flag on the hill in the background; gentle careful mood. ABSOLUTELY NO bicycle, no bike, the child is on foot hopping",
  // [v7 카피 채택 2026-08-03] friendship 행동 변경 4장 — display가 바뀌어 그림 동기화
  "friendship.cs4.s0":
    "the same characters from the reference image: the child warmly hugging a sad little friend around the shoulders while a small cream puppy nestles softly on the friend's lap, sitting together on playground sand, gentle caring cozy mood; the child is HUGGING the friend, NOT just approaching or walking",
  "friendship.cs6.s1":
    "the same characters from the reference image at a sandcastle: the child scooping and piling MORE sand onto the castle walls with both hands while a small brown sparrow taps a crumbling spot with its beak to point it out, gentle waves in the background, busy cheerful teamwork mood; NO flag being held or grabbed — the child is stacking sand",
  "friendship.cs8.s1":
    "the same characters from the reference image on a grassy playground field: a cute little yellow duckling flapping its wings wide and cheering loudly with an open beak, next to the child who claps and cheers toward their friend, small cheer motion lines and sparkles, bright encouraging mood; ABSOLUTELY NO soccer ball, NO ball, NO kicking — they are cheering and clapping",
  "friendship.cs9.s1":
    "the same characters from the reference image on a sunny grass field: the child and a cute little yellow duckling searching together through tall grass tufts, the duckling pointing its beak at ONE small found snack peeking out of the grass, curious happy searching mood; NO basket, NO pouring or dividing snacks — they are searching the surroundings and finding one snack",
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

  // [3테마 최종 정합 2026-08-03] v7이 카드 문구를 바꿨는데 그림이 옛 행동에 남아 있던 것 +
  //   워크북 v7 적용으로 행동이 새로 바뀐 것. 조사·띄어쓰기 변경분은 여기 없다(그림 무관).
  "friendship.explore.2.b":
    "the same red-haired child in a yellow raincoat and red boots standing on a grassy sports field and WAVING one hand HIGH in the air toward another child, smiling warmly; the other child sits alone a little apart on the grass and is just lifting their head to look back. ABSOLUTELY NO picnic basket, no snacks, no food anywhere",
  "friendship.cs4.s0":
    "the same red-haired child in a yellow raincoat and red boots HUGGING a sad friend with BOTH ARMS wrapped fully around them in a warm full embrace, cheek to cheek, both kneeling on sandy ground; a small light-brown puppy presses close against their side. The hug is the clear main action — not a hand on the shoulder",
  "friendship.cs4.s1":
    "the same red-haired child in a yellow raincoat and red boots HUGGING a sad friend tightly with BOTH ARMS fully wrapped around them in a warm full embrace, both kneeling on sandy ground; a small grey kitten with a mint bow nestles between them. The hug is the clear main action — not holding hands",
  // [재롤 1회 2026-08-03] 1롤은 강아지가 새에게 달려드는 것처럼 읽혔고 정체불명 나무판이 끼어들었다.
  //   → 강아지를 **정지 자세로 옆으로 서서 가로막는** 것으로 고정하고, 잡물 금지를 명시.
  "friendship.cs10.s1":
    "a small light-brown puppy with a rainbow bandana STANDING STILL and CALM, turned SIDEWAYS across a grassy slope so its body forms a gentle wall in front of a small round grey bird, all four legs planted firmly on the ground, looking gently down at the bird which has come to a stop right against its side; the same red-haired child in a yellow raincoat and red boots kneels behind, relieved and smiling. The puppy is NOT running, NOT jumping, NOT lunging — it is standing calmly as a barrier. ABSOLUTELY NO wooden plank, no board, no ramp, no fence, no motion speed lines, no objects on the ground",
  "friendship.cs10.s2":
    "a plump yellow duckling wearing a small pale-yellow sun hat SPREADING BOTH WINGS WIDE OPEN like open arms and CATCHING a small round grey bird that tumbles softly into its spread wings, on a green grassy hill; the same red-haired child in a yellow raincoat and red boots kneels beside, delighted. ABSOLUTELY NO nest, no grass nest, no basket",
  // [엑셀 v7 2라운드 2026-08-03] display가 "힘을 모으자"(모호) → "끌어올리자"(구체)로 바뀌었다.
  //   위기가 "정글짐 중간에서 친구 발이 미끄러짐"이라 끌어올리는 동작이 그림에 있어야 한다.
  "friendship.cs5.s1":
  //   [재롤 1회] 1롤은 주인공과 고양이가 각각 2개로 복제됐다(참조 이미지 아티팩트) → 개수를 못박는다.
    "EXACTLY THREE characters in total and NO MORE: one red-haired child in a yellow raincoat and red boots, one brown-bobbed friend in a purple dress, and one grey kitten with a mint bow. Do NOT draw any duplicate or second copy of any character. The red-haired child kneels on top of a white jungle gym bar and PULLS the friend UP by both hands with a straining effortful face; the friend hangs just below the bar with both feet off the ground, looking up hopefully; the single kitten sits on the bar beside them watching. Both children are the SAME height and body size. Pulling upward is the clear main action",
  "friendship.cs11.s3":
    "a small light-brown puppy pushing its nose deep into TALL GREEN GRASS and parting the grass blades with its snout, searching; a small plain WHITE blank card is caught among the grass stems, completely blank with no writing at all; the same red-haired child in a yellow raincoat and red boots crouches beside pointing at it. ABSOLUTELY NO paw prints on the ground, no footprints",
  // [엑셀 v7 growth·nature·magic 2026-08-04] display의 행동이 바뀐 6장 — 언덕 배경 세계(신배경 12세계 밖).
  //   나머지 3장(nature.ep3.mid1.b · nature.cs11.s3 · magic.cs11.s1)은 신배경 세계라
  //   gen_card_backgrounds.ts의 NOTES로 굽는다 — 여기서 구우면 배경이 언덕으로 되돌아간다.
  "nature.cs4.s2":
    "the same brown squirrel from the reference image placing acorns one by one in a LINE along the ground to mark a trail, a row of 4-5 acorns already laid out receding into the distance like a path of markers, the squirrel setting down the newest acorn with both front paws; the same red-haired child in a yellow raincoat and red boots crouches beside watching happily. The acorns must clearly form a TRAIL leading away, not a scattered pile",
  "nature.ep2.rest0.b":
    "the same red-haired child in a yellow jacket and red boots now WEARING the maple-leaf crown on their OWN head, both hands still touching the crown they just put on, chin lifted with a proud delighted grin like the star of the forest; the same brown squirrel sits beside them looking up and cheering with both paws raised. The crown is ON THE CHILD'S HEAD — the squirrel is NOT wearing it and the child is NOT putting it on anyone else",
  // [재롤 1회] 1롤은 배경을 밤(짙은 남색)으로 바꿨다 — 형제 카드(cs4.s0~s2)는 전부 낮 하늘이라 한 묶음에서 튄다.
  "magic.cs4.s3":
    "BACKGROUND MUST MATCH THE SIBLING CARDS: a soft pastel sky-blue gradient sky with one small fluffy white cloud and a green grassy hill at the bottom — bright daytime, ABSOLUTELY NOT a dark or navy night sky. In front of it: the same brown owl from the reference image hovering with both wings sweeping wide, curved wind lines spiralling UPWARD from its wingbeat, and a small smiling baby star being carried UP by that rising breeze, already high above the owl and clearly rising with an upward motion trail beneath it; the same red-haired child in a yellow raincoat and red boots watches from below with both arms raised. The star rises UPWARD — it is not falling and nobody is riding anything",
  "magic.cs8.s1":
    "the same wizard grandmother from this world — a kind smiling old woman in a pointed hat and long robe — sweeping her wand forward so that a path of round green lotus leaves UNFURLS across the water ahead of them, leaves popping into place one after another into the distance with small sparkles; the same red-haired child in a yellow raincoat and red boots stands beside her looking ahead in wonder. The grandmother MUST be present and casting; the lotus leaves form a stepping path across the water",
  "magic.ep2.bye1.a":
    "the same red-haired child in a yellow raincoat and red boots standing at the pond edge and waving one arm high TOWARD A BIG BRIGHT RAINBOW arcing across the sky above the pond, head tilted up toward the rainbow with a warm goodbye smile; the little smiling water-drop characters stay in the pond below waving back. ABSOLUTELY NO water being splashed or kicked — the child is waving up at the rainbow",
  "magic.ep2.bye1.b":
    "the same red-haired child in a yellow raincoat and red boots crouching down at the pond edge and HUGGING one big smiling water-drop character with both arms wrapped around it, cheek to cheek, both with eyes happily closed in a warm farewell embrace; the other little water drops gather close around them. The child is HUGGING — not standing and not waving",
};

/**
 * [배경 정합 2026-08-01] **한 묶음 안에서 배경이 튀는 카드**를 형제 카드의 배경으로 맞춘다.
 *
 * 왜: 같이 보이는 선택지 중 한 장만 기본 언덕이면 "여긴 어디지?"가 생겨 선택 자체가 흔들린다.
 * 823장 중 775장이 기본 배경이라 **기본 배경 자체는 결함이 아니다** — 문제는 *묶음 안에서*
 * 튀는 것이다. 그래서 전수 교체가 아니라 편집장이 시트에서 고른 묶음만 손댄다.
 *
 * 방법: 참조 이미지를 **둘** 붙인다 — ①자기 자신(캐릭터·행동·소품) ②형제(배경).
 * 배경을 말로 묘사하지 않는 게 핵심이다. 묘사하면 모델이 새로 그리고, 그러면 형제와 또 어긋난다.
 */
const BG_FIX: Record<string, { sibling: string; subject: string; keepAction?: boolean }> = {
  "growth.ep0.obstacle.a": { sibling: "growth.ep0.obstacle.b",
    subject: "crawling on hands and knees under a wooden book cart, sneaking quietly with a playful grin" },
  "growth.ep2.bye1.b": { sibling: "growth.ep2.bye1.a",
    subject: "standing and gazing proudly at their own rainbow painting on a wooden easel, hands clasped, warm satisfied smile" },
  // 1차는 배경이 맞았으나 **형제와 너무 닮았다**(편집장 판정) — 둘 다 요정과 나란히 선 전신이라
  // 두 카드가 한 장처럼 보였다. 배경을 맞추면 구도까지 같아지는 게 이 경로의 함정이다.
  // → 배경은 유지하되 **구도를 갈라놓는다**: 이쪽은 날개를 들여다보는 클로즈업.
  "magic.ep1.rest0.b": { sibling: "magic.ep1.rest0.a",
    subject: "leaning in very close and peering at the tiny fairy's outspread sparkling wings, " +
      "eyes wide with wonder, hands on knees. CLOSE-UP composition: the child and the fairy fill the frame, " +
      "seen from the waist up, the glowing wings large and detailed at the center. " +
      "This must look clearly DIFFERENT from the sibling image — not a full-body shot of the two standing side by side" },
  // ⚠️ 이 묶음의 형제는 **둘 다 `.0`** 이다. 처음에 `.3`의 형제를 `.1`로 잡았다가 실패했다 —
  //    `.1`도 사실 기본 언덕이라 참조할 배경이 없었고, 모델이 **없던 침실을 지어냈다**.
  //    형제는 "배경이 진짜 있는 카드"여야 한다. 이 묶음에서 그건 `.0`(별빛 밤하늘)뿐이다.
  "magic.rest.2": { sibling: "magic.rest.0",
    subject: "sitting snugly close beside their small companion, shoulders touching, cozy and content, under the night sky" },
  "magic.rest.3": { sibling: "magic.rest.0",
    subject: "stretching both arms high overhead in a big satisfying stretch, eyes closed, relaxed and refreshed, under the night sky" },
  /**
   * 🔴 이 카드는 **동작을 형제와 완전히 갈라야** 한다(편집장 3차 판정).
   *
   * 경위: 원래 이 짝은 그림이 서로 비슷했고 **배경 차이로만 구분**되고 있었다. 그래서 배경을
   * 맞추자(3차) 두 장이 사실상 같은 그림이 됐다 — 선택지가 둘인데 그림이 같으면 아이가 뭘
   * 고르는지 알 수 없다. 배경 정합의 대가로 선택지 구분을 잃으면 순손실이다.
   *
   * 형제(.b "두 손으로 꼭 감싸 보자") = 무릎 꿇고 두 손으로 감싸기.
   * → 이쪽(.a "주머니에 살짝 넣어 두자")은 **서서 한 손으로 주머니에** 넣는다. 자세부터 다르다.
   */
  "nature.ep0.rest0.a": { sibling: "nature.ep0.rest0.b",
    subject: "STANDING UPRIGHT on both feet, slipping a small four-leaf clover INTO the front pocket of their " +
      "yellow raincoat with one hand — the clover is mostly inside the pocket with only the leaf tips showing, " +
      "the other hand holds the pocket open — head tilted down toward the pocket with a pleased, secretive smile. " +
      "CRITICAL: this must look COMPLETELY DIFFERENT from the sibling image. The sibling shows the child KNEELING " +
      "and cupping the clover in BOTH hands — so here the child must NOT kneel, must NOT crouch, must NOT cup the " +
      "clover in both hands, and must NOT hold the clover up in front of the chest" },
};

async function genWithBackground(id: string, sibling: string, subject: string, keepAction = false): Promise<string> {
  const selfPath = resolve(CARDS, `${id}.webp`);
  const sibPath = resolve(CARDS, `${sibling}.webp`);
  for (const p of [selfPath, sibPath]) if (!existsSync(p)) throw new Error(`참조 없음: ${p}`);
  const selfB64 = readFileSync(selfPath).toString("base64");
  const sibB64 = readFileSync(sibPath).toString("base64");
  // 🔴 STYLE을 그대로 쓰지 않는다 — 그 안에 "파스텔 그라데이션 배경 + 흰 구름"이 박혀 있어
  //    배경을 맞추려는 이 경로와 정면으로 충돌한다. 화풍 문장만 남기고 배경 지시는 형제가 준다.
  const styleOnly =
    `Soft rounded children's-book cartoon illustration with thick clean rounded outlines and flat gentle cel shading. ` +
    `Warm pastel palette. Square 1:1 framing, subject in the lower center. Cheerful, cozy, for ages 4-8. ` +
    `Absolutely no text, no letters, no words, no captions anywhere in the image.`;
  const prompt =
    `${styleOnly}\n\n` +
    `TWO reference images are attached.\n` +
    `IMAGE 1 = the card being redrawn. Keep its child character design, outfit, and the objects it holds.\n` +
    `IMAGE 2 = a sibling card from the same choice set. **Copy its setting and background exactly** — ` +
    `same room or place, same background colors, same props and furniture, same lighting. ` +
    `Do NOT use a plain pastel gradient sky or a green grassy hill, and do NOT add a white cloud.\n\n` +
    (keepAction
      // 배경만 갈아끼우는 모드 — 동작을 말로 다시 쓰면 원본에서 멀어진다(2026-08-01 2회 확인).
      ? `Redraw IMAGE 1 with only its background replaced by the setting of IMAGE 2. ${subject}.`
      : `Draw the same child from IMAGE 1, inside the setting of IMAGE 2, doing this: ${subject}.`);
  const t0 = Date.now();
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEY },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [
        { inlineData: { mimeType: "image/webp", data: selfB64 } },
        { inlineData: { mimeType: "image/webp", data: sibB64 } },
        { text: prompt },
      ] }],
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
  // 🔴 카드 코퍼스는 768×768이다. 모델이 1024를 돌려주면 그대로 들어가고, 이 스크립트엔
  // 리사이즈가 없었다 — 그래서 **이미 4장이 1024로 섞여 있다**(2026-08-30 실측).
  // 여기서 못박는다: 나가는 카드는 언제나 CARD_PX.
  execSync(`cwebp -quiet -q 82 -resize ${CARD_PX} ${CARD_PX} "${png}" -o "${resolve(CARDS, `${id}.new.webp`)}"`);
  execSync(`rm -f "${png}"`);
  return `${Math.round(Buffer.from(b64, "base64").length / 1024)}KB ${Date.now() - t0}ms`;
}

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
  execSync(`cwebp -quiet -q 82 -resize ${CARD_PX} ${CARD_PX} "${png}" -o "${outWebp}"`);
  execSync(`rm -f "${png}"`);
  return `${Math.round(Buffer.from(b64, "base64").length / 1024)}KB ${Date.now() - t0}ms`;
}

// `--bg`면 배경 정합 모드(BG_FIX) — 형제 카드를 배경 참조로 함께 붙인다.
const bgMode = process.argv.includes("--bg");
const argIds = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const table = bgMode ? BG_FIX : TARGETS;
const ids = argIds.length ? argIds : Object.keys(table);
for (const id of ids) {
  const entry = table[id];
  if (!entry) { console.log(`❌ ${id}: ${bgMode ? "BG_FIX" : "TARGETS"}에 항목 없음`); continue; }
  try {
    const note = bgMode
      ? await genWithBackground(
          id,
          (entry as { sibling: string }).sibling,
          (entry as { subject: string }).subject,
          (entry as { keepAction?: boolean }).keepAction,
        )
      : await gen(id, entry as string);
    console.log(`✅ ${id}.new.webp  (${note})`);
  } catch (e) { console.log(`❌ ${id}: ${(e as Error).message}`); }
}
