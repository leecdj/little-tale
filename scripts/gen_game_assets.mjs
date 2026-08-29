/**
 * [게임 프로토타입] 게임 아트 에셋 생성 — Gemini
 * 스펙: docs/superpowers/specs/2026-07-18-story-game-prototype.md
 *
 * 왜 이 스크립트인가: 게임 아트를 개발자가 SVG로 손코딩하니 "프로그래머 아트"가 나왔다.
 * 이 프로젝트엔 이미 이미지 생성 파이프라인이 있으므로 캐릭터와 같은 화풍으로 에셋을 뽑는다.
 *
 * ⚠️ Gemini는 알파 채널을 못 만든다. `transparent background`를 요청하면 체크무늬를
 *    "그림으로" 그려버린다. → 크로마키 그린(#00FF00) 배경 + 후처리 컷아웃이 정답.
 *    근거: https://transparify.app/blog/gemini-transparent-background
 *
 * 화풍 = C안(손질감 크레용). 사용자 확정 2026-07-18.
 * 근거: characterImageStyles.ts:14-17의 3번 변주(Crayon pastel)와 재질이 일치하는 유일한 방향.
 *
 * 사용법: node scripts/gen_game_assets.mjs [에셋키...]  (인자 없으면 검증 배치 4개)
 */
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PAGE_MODEL_PRIMARY } from "../supabase/functions/_shared/imageModels.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const OUT_DIR = resolve(ROOT, "public/assets/game");

// .env는 gitignore 대상 — 절대 커밋 금지(절대룰 #4)
const env = Object.fromEntries(
  readFileSync(resolve(ROOT, ".env"), "utf8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    // 값에 감싼 따옴표가 있으면 벗긴다 — 안 벗기면 API가 400(invalid key)을 낸다
    .map((l) => [
      l.slice(0, l.indexOf("=")).trim(),
      l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, ""),
    ]),
);
const API_KEY = env.GEMINI_API_KEY;
if (!API_KEY) throw new Error("GEMINI_API_KEY 없음");

// 코드베이스 주석 근거: preview 모델은 503·45s 타임아웃 잦아 stable GA를 쓴다 (imageModels.ts:25-28)
// [모델 상수화 2026-08-30] 자산 생성기가 모델명을 파일마다 박아 두면 런타임을 바꿔도
// 여기가 안 따라온다 — 구 이미지 모델 종료(2026-10-02) 때 12곳이 한꺼번에 죽을 뻔했다
// (DEV-LESSONS W29). 런타임과 같은 상수를 본다. 어느 모델인지는 imageModels.ts가 진실.
const MODEL = PAGE_MODEL_PRIMARY;

/** 스프라이트 공통 — 크로마키 컷아웃 조건. 세트 전체에 verbatim 고정한다 */
const CHROMAKEY = `
CRITICAL BACKGROUND REQUIREMENTS:
1. BACKGROUND: Solid, flat, uniform chromakey green. Use EXACTLY hex color #00FF00 (RGB 0, 255, 0). The entire background must be this single pure green with NO variation, NO gradients, NO shadows, NO lighting effects.
2. WHITE OUTLINE: The subject must have a clean white outline 3 pixels wide separating it from the green background.
3. NO GREEN ON SUBJECT: The subject itself must not contain any green color.
4. SHARP EDGES: crisp, well-defined edges, no soft or blurry boundaries.
5. The subject floats free with nothing beneath it - no ground plane, no pedestal, no contact shadow.`.trim();

/** C안 화풍 — 캐릭터 3번 변주(characterImageStyles.ts:14-17)와 같은 언어를 verbatim 재사용 */
const CRAYON = `Draw it as a hand-drawn wax crayon children's book illustration with visible soft grain strokes and slightly uneven hand-made edges. Use bold simplified shapes with thick rounded outlines.`;

/** 팔레트 락 — 우리 디자인 토큰(peach/mint/sky/lilac/paper/ink)에 맞춘다.
 *  첫 생성물이 남색·갈색으로 나와 제품 톤과 어긋났다(2026-07-18 검증). 세트 전체에 verbatim 고정. */
const PALETTE = `Use only this warm children's palette: soft coral, warm peach, buttery cream, sage mint green, gentle sky blue, and soft lilac. Colors stay light and warm, never navy, never dark brown, never neon. One dominant accent color per object.`;

const ORTHO = `Render it in strict orthographic side view, flat 2D framing with zero perspective distortion, camera perfectly perpendicular to the subject. Light it evenly from all directions with completely flat ambient light; the crayon grain provides all the texture, so no rendered shading, no gradient falloff, and no cast shadow. Keep the silhouette legible when the image is reduced to 128 pixels wide.`;

const sprite = (subject) =>
  `Create a children's book style game asset of ${subject} for a side-scrolling runner game.
${CRAYON}
${PALETTE}
${ORTHO}
Square 1:1 framing with the subject filling 80 percent of the frame.

${CHROMAKEY}`;

const layer = (what) =>
  `Create a wide panoramic illustration of ${what}
${CRAYON}
${PALETTE}
Keep it visually quiet with only a few large simple shapes and generous empty space between them. Keep every color light and pale so that anything placed on top of this image stands out as the darkest element.
Light everything evenly with flat ambient light.
The left edge and the right edge should match so the image can repeat side by side seamlessly.
The image is empty scenery only.`;

export const ASSETS = {
  rock: sprite("a single rounded boulder that a child could jump over, dark and heavy in value so it reads clearly as an obstacle, with soft sage green moss patches on top"),
  puddle: sprite("a shallow oval puddle of water seen from a low side angle, with a bright highlight on its surface, wide and flat"),
  star: sprite("a plump five-pointed star with softly rounded corners, glowing warm yellow, the brightest and most inviting object in the scene, clearly something a child would want to collect"),
  "bg-mid": layer("gentle rolling hills with a few simple round trees, seen from far away as a background scenery band for a side-scrolling game."),
  "bg-far": layer("a row of distant soft mountains under a wide calm sky, very pale and hazy, as the farthest background band for a side-scrolling game."),
  cloud: sprite("a single plump fluffy cloud, soft and rounded, pale cream white"),
  // 갈림길 메커닉 — 아이가 위/아래 중 하나를 골라 통과하는 아치문
  gate: sprite("a friendly rounded stone archway gate that a child could run through, wide open in the middle with nothing inside the opening, decorated with a few small flowers on top"),
  // ── 피하기(dodge) friendship.0 시소 스킨 — 대사 "커다란 시소가 앞을 가로막아"(§8) ──
  // 점프 전용(jumpOnly, §10.1): 시소는 넘는 것만 자연스러워 low 하나만. (seesaw-high=숙이기 폐기 —
  // 중앙 피벗이 duck 경로를 막아 시각적으로 안 읽혔다, 사용자 판정 2026-07-21.)
  "seesaw-low": sprite("a small playground seesaw teeter-totter seen in strict flat side view, its striped plank resting low and nearly level on a small triangular pivot in the middle, with a small rounded seat at each end, low and compact enough for a child to hop over, painted in cheerful coral and sky-blue, dark enough in value to read clearly as one solid low obstacle silhouette"),
  // ── 유인(lure) G3 대상 — friendship.1 "다람쥐 가족" 대사(§8.4). 아이가 도토리로 유인해 친해진다 ──
  squirrel: sprite("a small cute baby squirrel sitting upright, seen from the front-side, with big shy curious eyes, a big soft fluffy curled-up tail behind it, tiny paws held together at its chest, a round friendly adorable shape, warm reddish-brown and cream fur, gentle and a little timid like a shy little forest friend a child would want to befriend"),
  // 반짝이는 도토리 — 아이가 놓아 다람쥐를 유인하는 먹이
  acorn: sprite("a single plump shiny acorn with a little textured cap on top, warm golden-brown, with a soft bright highlight so it looks glowing and inviting, clearly something small and precious a child would place down as a treat"),
  // ── 터뜨리기(Pop) 게임 ──
  bubble: sprite("a single round soap bubble with a soft rainbow sheen and a bright white highlight, light and floaty, clearly something a child would want to pop"),
  orb: sprite("a single glowing round magic orb with a warm golden core and a soft halo, plump and inviting"),
  petal: sprite("a single plump flower blossom seen from the front, soft rounded petals, cheerful and light"),
  // 폭탄 — 누르면 안 되는 것. 무섭지 않되 "만지면 안 되겠다"가 즉시 읽혀야 한다.
  // 뾰족한 형태 = 위험 신호(셰이프 랭귀지). 다른 목표물과 색·형태 모두 대비시킨다.
  bomb: sprite("a round dark storm cloud with a grumpy frowning face and small sharp zigzag lightning bolts around it, in cool grey and deep purple tones that stand apart from the warm palette. The image contains the cloud only — it is a wordless picture with no letters, no writing, and no caption anywhere in the frame"),
  // ── 반짝이 팡(sparkle) 배경 — 진짜 밤하늘 이미지(풀프레임, 크로마키 없음) ──
  // 배경이라 팔레트 락(navy 금지)을 안 쓴다 — 밤하늘은 본래 깊은 남보라.
  "sky-night": `Create a dreamy children's book illustration of a magical night sky, in a tall vertical portrait format taller than it is wide.
${CRAYON}
Deep indigo-to-soft-purple gradient sky, darker at the very top and a slightly warmer lighter purple toward the bottom. A large soft glowing pale-cream round moon in the upper area with a gentle warm halo of light around it. Scattered small twinkling white and pale-yellow stars all across the sky. A few very soft translucent nebula glows in gentle lilac and dusty blue for depth. Calm, warm, cozy and enchanting — a soothing bedtime night sky, never scary.
No ground, no horizon line, no characters, no creatures, and absolutely no text or letters anywhere. Fill the entire frame edge to edge with sky only.`,
  // ── 유인(lure) 배경 — 따뜻한 숲 빈터(풀프레임, 크로마키 없음). CSS 그라데이션 대체(§10.2) ──
  "forest-clearing": `Create a dreamy children's book illustration of a warm cozy forest clearing in golden late-afternoon light, in a tall vertical portrait format taller than it is wide.
${CRAYON}
Soft rounded leafy green bushes and a couple of gentle tree trunks framing the left and right edges, a warm mossy grassy forest floor across the lower part, and warm golden dappled sunlight filtering down from soft leaves above. A few tiny soft glowing fireflies float gently in the air. Faded soft trees in the far background give depth. Warm, safe, inviting and enchanting — a cozy little forest home where shy woodland friends would live, never dark or scary. Keep the middle area soft and open so small characters placed on top stand out.
No characters, no animals, no creatures, and absolutely no text or letters anywhere. Fill the entire frame edge to edge with the forest scene only.`,
  // ── ST-B adventure 배치(배정표 #1·2·3) ──
  // 피하기 adventure.0 — 낙엽 더미 low 장애물(점프 전용). 대사 "낙엽 더미에 폭 빠졌어"(§8.4)
  "leaf-pile": sprite("a plump rounded pile of fallen autumn leaves, warm golden-orange and soft coral leaf shapes stacked into one low mound a child could hop over, a few single leaves fluttering just above it, dark enough in value to read clearly as one solid low obstacle silhouette"),
  // 반짝이 팡 adventure.1 배경 — 물살 한가운데(vivid v2, 사용자 판정 2026-07-22 "너무 옅어")
  "stream-day": `Create a vivid children's book illustration of being right in the middle of a lively splashing stream, in a tall vertical portrait format taller than it is wide.
${CRAYON}
Rich saturated turquoise and deep sky-blue water fills most of the frame with swirling current lines, big playful arcs of splashing water, white foam crests and round droplets flying through the air. A few smooth colorful pebbles glow beneath the surface near the bottom. Strong joyful color contrast — deep blues against bright white splashes — while staying warm and friendly, never dark or murky. Keep the very middle area slightly calmer so bright droplets placed on top stand out.
No characters, no animals, no creatures, and absolutely no text or letters anywhere. Fill the entire frame edge to edge with the water scene only.`,
  // 반짝이 팡 adventure.2 배경 — 민들레 홀씨밭(vivid v2)
  "meadow-day": `Create a vivid children's book illustration of a lush dandelion meadow on a bright sunny day, in a tall vertical portrait format taller than it is wide.
${CRAYON}
Rich saturated fresh-green rolling meadow covering the lower two thirds, densely dotted with many white fluffy dandelion puffs on slender stems and a few bright yellow dandelions, loose white seeds drifting up into a deep clear blue sky with warm golden sunlight. Strong cheerful color contrast — deep greens and vivid blue sky against bright white puffs — airy and breezy, never dull or pale. Keep the upper middle area open so white fluffy seeds placed on top stand out.
No characters, no animals, no creatures, and absolutely no text or letters anywhere. Fill the entire frame edge to edge with the meadow scene only.`,
  // ── ST-B 배치2 (A.5 스킨 4요소 표) ──
  // magic.3 사탕성 — 젤리 언덕(점프 전용 low 장애물, 통통 출렁)
  "jelly-mound": sprite("a plump wobbly translucent jelly mound like a giant gumdrop, glossy candy pink and soft lilac with a bright jiggly highlight, low and rounded so a child could hop over it, a few tiny candy sprinkles on top, dark enough in value to read as one solid low obstacle silhouette"),
  // family.2 마당 — 스프링클러 물줄기 아치(점프 전용 low 장애물)
  "water-jet": sprite("a low arching jet of water from a garden sprinkler, a smooth curved fountain arc of bright sky-blue water with white foam crest and round droplets flying off, low and compact so a child could hop over it, clearly one solid low obstacle silhouette"),
  // magic.1 마법사 탑 — 떠다니는 마법 책더미(점프 전용 low 장애물)
  "spellbook-pile": sprite("a short stack of three thick magical spellbooks in coral, lilac and sky-blue covers with tiny star decorations, slightly tilted and floating with small sparkles around it, low and compact so a child could hop over it, dark enough in value to read as one solid low obstacle silhouette"),
  // family.3 침대방 위험물 — 알람시계(밤에 울리면 안 돼 — 테마 금기. 경고 요소=빨간 벨)
  "alarm-clock": sprite("a round grumpy old-fashioned alarm clock with two coral-red bells on top, a small frowning face on its dial with no numbers, tiny zigzag ring lines around the bells, in coral red and warm grey tones. The image contains the clock only — it is a wordless picture with no letters, no numbers, no writing, and no caption anywhere in the frame"),
  // family.3 침대방 배경 — 포근한 밤 침실(vivid — 옅으면 반려, R6 교훈)
  "bedroom-night": `Create a vivid children's book illustration of a cozy bedroom at night, in a tall vertical portrait format taller than it is wide.
${CRAYON}
Rich deep indigo-blue night wall filling most of the frame with a large warm glowing window showing a starry sky and crescent moon on the upper side, soft golden lamplight glow from a corner, the top edge of a cozy bed with a puffy warm-peach blanket across the very bottom, a few floating white feathers catching the light. Strong cozy contrast — deep blues against warm golden light — snug and dreamy, never scary. Keep the middle area soft and open so white fluffy feathers placed on top stand out.
No characters, no animals, no creatures, and absolutely no text or letters anywhere. Fill the entire frame edge to edge with the bedroom scene only.`,
  // ── ST-B 배치3 (A.6) ──
  // growth.0 도서관 — 책수레(high 장애물: 숙여서 밑으로 통과. 바퀴·다리로 하단이 뚫려 있어야 함)
  // ⚠️ 선반은 책으로 꽉 채운다 — 책 사이 틈에 크로마키 초록이 갇히면 컷아웃(모서리 flood fill)이
  //    못 지워 초록 상자로 렌더된다(2026-07-22 실측). 뚫린 곳은 다리 사이 하단뿐이어야 한다.
  "book-cart": sprite("a tall library book cart trolley seen in strict flat side view. The UPPER 60 PERCENT is two shelves COMPLETELY PACKED edge-to-edge with colorful books of FULL shelf height — every book is tall enough to touch the shelf board above it, so there is zero air gap above the books, no gaps between books, no backing panel visible. The LOWER 40 PERCENT is ONLY two thin wooden legs with small wheels at the far left and far right — between the legs there is NOTHING, no panel, no board, no shelf: the flat chromakey green background must show through that whole under-cart area down to the bottom of the cart. Dark enough in value to read clearly as an obstacle silhouette"),
  // growth.1 무대 — 커튼 자락 더미(low 장애물: 뛰어넘기)
  "curtain-fold": sprite("a low soft pile of rich coral-red velvet stage curtain fabric pooled on the floor in gentle rounded folds with a golden tassel rope lying on top, low and compact so a child could hop over it, dark enough in value to read clearly as one solid low obstacle silhouette"),
  // growth.3 자전거 동산 — 자갈 무더기(low 장애물: 뛰어넘기)
  "pebble-cluster": sprite("a small cluster of smooth rounded pebbles and one bigger bumpy rock piled together, warm grey and dusty coral tones with soft highlights, low and compact so a child could hop over it, dark enough in value to read clearly as one solid low obstacle silhouette"),
  // ── 반짝이 팡 위험물 스킨(R6, 사용자 판정 2026-07-22 "천둥은 물·언덕과 안 맞아") ──
  // 물보라의 "만지면 안 되는 것" — 가시 복어(뾰족=경고 셰이프, 무섭지 않게)
  pufferfish: sprite("a round plump puffed-up pufferfish with short soft triangular spikes all over, a grumpy pouty little face with puffed cheeks, in teal and dusty blue tones that stand apart from the warm palette. The image contains the pufferfish only — it is a wordless picture with no letters, no writing, and no caption anywhere in the frame"),
  // 홀씨밭의 "만지면 안 되는 것" — 뿡뿡 벌. ⚠️ 경고색은 팔레트 락 예외(bomb 선례) —
  // 앞서 락이 이겨 산호색 줄무늬 풍선으로 나옴(벌로 안 읽힘, 2026-07-22) → 색을 명시 강제.
  bee: sprite("a plump round grumpy bumblebee. IMPORTANT COLOR EXCEPTION: its body MUST have bold BLACK and BRIGHT YELLOW warning stripes (this specific object ignores the soft palette rule), two small translucent round wings on top, a tiny pointed dark stinger at the back, a small frowning face, little zigzag buzz lines around it. The image contains the bee only — it is a wordless picture with no letters, no writing, and no caption anywhere in the frame"),
  // [T4] echo(깜깜 동굴)의 "만지면 안 되는 것" — 진짜 폭탄(이전 rock=이끼바위는 의미 불명, 사용자 검수).
  // 다크 동굴 배경 위에서 읽히도록 밝은 스파크 + 옅은 하이라이트. 경고색(주황 스파크)은 팔레트 락 예외.
  "cave-bomb": sprite("a round classic cartoon bomb — a plump charcoal-black sphere with a soft light-grey rim highlight so it reads clearly against a dark background, a short curved fuse on top with a bright glowing orange-and-yellow sparking flame shooting off it (this warm spark is the only bright accent and ignores the soft palette rule), and a small grumpy frowning face on the round body. It looks dangerous and clearly something you should NOT touch. The image contains the bomb only — it is a wordless picture with no letters, no writing, and no caption anywhere in the frame"),
  // ── ST-C 리듬/스텝(G6) magic.0 — 점프 버섯 발판 + 마법 숲 배경 ──
  // 발판 스프라이트 — 위가 평평한 넓은 버섯 갓(착지면이 읽혀야 한다). 대사 "점프 버섯"(§8.4)
  "mushroom-pad": sprite("a single plump magical bouncy mushroom seen in strict flat side view, with a wide springy cap that is nearly FLAT on top like a trampoline pad so it clearly reads as something to land on, the cap in cheerful coral with soft cream polka dots, a short sturdy cream stem, a few tiny sparkles floating just above the flat top, bouncy and inviting like a jump pad a child would want to hop onto"),
  // magic.0 배경 — 마법 숲 저녁(vivid — 옅으면 반려, R6 교훈). 아기 별 스토리 톤(반딧불·별빛)
  "magic-forest": `Create a vivid children's book illustration of an enchanted magical forest at dusk, in a tall vertical portrait format taller than it is wide.
${CRAYON}
Rich deep teal and violet forest filling the frame with big rounded glowing-edged trees on the left and right, soft luminous fireflies and tiny golden star sparkles floating through the air, a few oversized glowing mushrooms tucked near the bottom corners, and warm turquoise light glowing from deep between the trees. Strong magical contrast — deep teal shadows against warm golden and turquoise glows — enchanting and wonder-filled, never dark or scary. Keep the lower middle area soft and open so game objects placed on top stand out.
No characters, no animals, no creatures, and absolutely no text or letters anywhere. Fill the entire frame edge to edge with the forest scene only.`,
  // ── ST-C 리듬/스텝 잔여 4스킨 (family.0·family.1·growth.2·nature.0) ──
  // family.0 거실 살금 — 마루 발판(살금 밟는 자리) + 거실 밤 배경. 대사 family.ep0 "미끄러운 마루
  // (댕댕이 깨움) 살금살금 건너기". 발판=조용히 딛는 방석. 배경에 자는 강아지(깨우면 안 됨=서사).
  "cushion-pad": sprite("a single plump soft floor cushion seen in strict flat side view, with a wide FLAT padded top like a little step pad so it clearly reads as a quiet spot to step onto, in cozy warm coral and cream fabric with a small round button in the center and a tiny tassel at each corner, soft and squishy and inviting like a hushed spot a child would tiptoe onto"),
  "living-room-night": `Create a vivid children's book illustration of a cozy living room late at night, in a tall vertical portrait format taller than it is wide.
${CRAYON}
Rich deep indigo-blue night room with a big soft rounded sofa along one side, a warm golden glow from a small corner lamp, a large window on the upper side showing a starry night sky and a crescent moon, a soft patterned rug on the wooden floor across the lower part, and one tiny puppy curled up fast asleep and cozy in a corner. Strong cozy contrast — deep blues against warm golden lamplight — snug, hushed and dreamy like a quiet midnight tiptoe adventure, never scary. Keep the lower middle area soft and open so game objects placed on top stand out.
No people, no awake characters, and absolutely no text or letters anywhere. The illustration must bleed completely off all four edges as a full-bleed background — NO white border, NO frame, NO rounded corners, NO margin of any kind. Fill the entire frame edge to edge with the living room scene only.`,

  // family.1 부엌 밀가루 — 밀가루 더미 발판 + 밀가루 눈밭 부엌. 대사 family.ep1 "밀가루 봉투가
  // 펑! 부엌이 밀가루 눈밭, 앞이 안 보여 → 발자국 콩콩/밀가루 유령처럼 건너기".
  "flour-mound": sprite("a plump rounded mound of soft powdery flour with a wide FLAT gently-dusted top like a little step pad so it clearly reads as a spot to step onto, in cream and pure snowy white with the softest pale-blue shadow underneath, a tiny puff of flour dust floating just above it, soft and pillowy and inviting like a fresh snowy footstep spot a child would hop onto"),
  "kitchen-flour": `Create a vivid children's book illustration of a cozy kitchen blanketed all over with spilled flour like fresh snow, in a tall vertical portrait format taller than it is wide.
${CRAYON}
A warm cheerful kitchen with soft rounded honey-wood cupboards and a counter, everything gently covered in powdery white flour like a snowy morning, a tipped-over paper flour sack on one side with a soft mound of flour spilling out, gentle clouds of flour dust drifting and puffing in the warm air, warm golden light from a window. Strong cozy contrast — warm honey wood and golden light against snowy white flour — playful, giggly and dreamy like a flour-snow day, never messy or scary. Keep the lower middle area soft and open so game objects placed on top stand out.
No people, no characters, and absolutely no text or letters anywhere. The illustration must bleed completely off all four edges as a full-bleed background — NO white border, NO frame, NO rounded corners, NO margin. Fill the entire frame edge to edge with the kitchen scene only.`,

  // growth.2 미술 물감 — 물감 방울 발판 + 미술 교실 배경. 대사 growth.ep2 "물감 웅덩이 →
  // 손도장/발도장 콩콩 찍으며 건너기". 발판=찍고 딛는 알록달록 물감 방울.
  "paint-blob": sprite("a single plump glossy blob of colorful paint like a little splat with a wide FLAT top to step and stamp onto, swirled in cheerful rainbow colors of coral, sunny yellow, sky-blue and mint with a bright wet highlight, a couple of tiny paint droplets around it, glossy and inviting like a fresh paint spot a child would stamp a handprint onto"),
  "art-room-paint": `Create a vivid children's book illustration of a cheerful sunny art classroom with colorful paint spilled across the floor, in a tall vertical portrait format taller than it is wide.
${CRAYON}
A bright warm art room with a couple of wooden easels holding cheerful child paintings, a low table with open jars of rainbow paint and brushes in a cup, big playful puddles and splashes of rainbow paint in coral, sunny yellow, sky-blue, mint green and lilac pooled and splattered across the wooden floor, a few colorful handprints and footprints already stamped around, warm golden light from a big window. Strong cheerful color contrast — warm wood and sunlight against vivid rainbow paint — playful, giggly and creative, never messy or scary. Keep the lower middle area soft and open so game objects placed on top stand out.
No people, no characters, and absolutely no text or letters anywhere. The illustration must bleed completely off all four edges as a full-bleed background — NO white border, NO frame, NO rounded corners, NO margin. Fill the entire frame edge to edge with the art room scene only.`,

  // nature.0 시냇가 진흙 — 넓적 나뭇잎 징검다리 발판 + 시냇가 진흙탕 배경. 대사 nature.ep0
  // "진흙탕 질퍽 → 맨발로 뽁뢱/넓적 나뭇잎 징검다리 밟으며 건너기". 발판=밟고 건너는 나뭇잎.
  "leaf-step": sprite("a single wide flat round leaf like a big lily pad seen from a slight top angle, with a FLAT top clearly meant to step onto like a stepping stone, in fresh cheerful green with soft vein lines and a bright dewy highlight, a couple of tiny water droplets resting on it, sturdy and inviting like a stepping-stone leaf a child would hop across on"),
  // ── [카드↔아트 정합 2026-07-26] 카드가 다른 물건을 말하는데 게임 그림이 하나였던 2슬롯 ──
  // nature.0 카드A "🦶 맨발로 뽁뽁 걸어가자" — B(나뭇잎)만 leaf-step이 있고 A는 같은 나뭇잎이 나왔다.
  "mud-step": sprite("a single firm rounded patch of squishy creek mud seen from a slight top angle, with a FLAT top clearly meant to step onto like a stepping stone, in warm cocoa and toasted-caramel brown with a soft glossy wet sheen, a small bare footprint pressed into the top surface and a few tiny mud bubbles around the rim, squishy and inviting like a firm mud spot a child would press a bare foot into"),
  // growth.2 카드A "🖐️ 손바닥" / B "👣 발바닥" — 둘 다 중립적인 물감 방울이 나왔다.
  "hand-print-pad": sprite("a big bold child's HANDPRINT — an open palm with five clearly separated fingers spread wide — stamped in thick cheerful coral-pink paint, filling almost the whole frame so the hand shape is instantly readable even when shrunk very small. The handprint sits on a thin glossy puddle of rainbow paint that peeks out only around its edge. The hand shape is the dominant element with strong clean contrast against the puddle; five fingers must be distinct and countable"),
  "foot-print-pad": sprite("a big bold child's bare FOOTPRINT — a rounded sole with five clearly separated round toes above it — stamped in thick cheerful sky-blue paint, filling almost the whole frame so the foot shape is instantly readable even when shrunk very small. The footprint sits on a thin glossy puddle of rainbow paint that peeks out only around its edge. The foot shape is the dominant element with strong clean contrast against the puddle; the heel, sole and five toes must be distinct"),
  "creek-mud": `Create a vivid children's book illustration of a sunny creek bank with soft squishy mud, in a tall vertical portrait format taller than it is wide.
${CRAYON}
A cheerful little stream of clear sparkling turquoise water winding across, with warm chocolate-brown squishy mud along the banks dotted with a few smooth pebbles and green reeds, fresh green grass and leafy plants framing the edges, a couple of big flat green leaves resting on the mud like natural stepping stones, warm golden sunlight and one or two tiny dragonflies. Strong cheerful contrast — warm brown mud and green plants against sparkling blue water — playful, squishy and inviting like a giggly muddy-creek adventure, never dirty or scary. Keep the lower middle area soft and open so game objects placed on top stand out.
No people, no characters, and absolutely no text or letters anywhere. The illustration must bleed completely off all four edges as a full-bleed background — NO white border, NO frame, NO rounded corners, NO margin. Fill the entire frame edge to edge with the creek scene only.`,

  // ── ST-D G5 메아리 길찾기(echo) adventure.3 — 발광석 + 깜깜 동굴. 바위(decoy)는 기존 rock 재사용 ──
  // 대사 adventure.ep3 "깜깜 동굴, 사랑해~/랄랄라~ 외치니 메아리가 큰 길을 알려 줬어".
  "glow-crystal": sprite("a single upright rounded crystal gem with a few soft clean facets, luminous warm-golden and soft amber with a bright glowing inner light and a gentle halo, a couple of tiny sparkles floating around it, a rounded child-friendly shape, clearly a magical glowing light-stone a child would want to light up in the dark"),
  "cave-dark": `Create a children's book illustration of the inside of a dark EMPTY magical cave at night, in a tall vertical portrait format taller than it is wide.
${CRAYON}
Deep midnight indigo and dark violet cave walls made of soft rounded rock forms with a few gentle hanging stalactites at the top, and a still dark reflective pool of water across the bottom. Keep the whole scene VERY DARK, dim and mostly empty so that bright objects added on top later stand out vividly against the darkness. A faint hint of soft teal light glows far in the distance through a small cave opening. Mysterious, cozy and dreamy — a gentle dreamy bedtime cave, never frightening.
IMPORTANT: the cave must be EMPTY — do NOT draw any glowing gems, crystals, jewels, colorful stones, sparkles, or bright lights anywhere in the scene. Only dark rock walls and dark water.
No characters, no creatures, and absolutely no text or letters anywhere. The dark cave must FILL and bleed completely off all four edges — a FULL-BLEED background with NO white border, NO frame, NO rounded corners, NO margin, NO vignette. The cave touches every edge of the image.`,

  // ── ST-D G7 소풍 잡기(catch) friendship.3 — 소풍 언덕 + 떠오르는 소풍 물건들 ──
  // 대사 friendship.ep3 "바람이 휭! 돗자리가 날아갔어! 잡아야 앞으로 가!".
  "sandwich": sprite("a single cute triangle sandwich with soft fluffy bread and a peek of colorful filling (lettuce, tomato, cheese) between the slices, warm cream and cheerful colors with a soft highlight, a plump rounded child-friendly shape, clearly a yummy picnic sandwich a child would want to catch"),
  "picnic-apple": sprite("a single plump round red apple with a small brown stem and one little green leaf on top, glossy cheerful red with a soft bright highlight, a rounded happy child-friendly shape, clearly a yummy picnic fruit a child would want to catch"),
  "juice-cup": sprite("a single cheerful juice cup with a bendy striped straw poking out the top, filled with bright orange juice, a rounded child-friendly cup shape with a soft highlight and a plain front, clearly a yummy picnic drink a child would want to catch (no writing or label on it)"),
  "picnic-hill": `Create a vivid children's book illustration of a sunny grassy picnic hill on a breezy day, in a tall vertical portrait format taller than it is wide.
${CRAYON}
Rich saturated fresh-green rolling grassy hilltop across the lower part with a few small daisies, a bright clear blue sky filling the upper part with soft fluffy white clouds drifting, warm golden sunlight, and one or two cheerful butterflies fluttering in the breeze. A gentle sense of wind — grass leaning, a few leaves and petals adrift. Strong cheerful contrast — vivid green grass against bright blue sky — sunny, breezy and joyful, never dull. Keep the lower area soft and open (grassy) so a picnic blanket and game objects placed on top stand out.
No people, no characters, and absolutely no text or letters anywhere. The illustration must bleed completely off all four edges as a full-bleed background — NO white border, NO frame, NO rounded corners, NO margin. Fill the entire frame edge to edge with the picnic hill scene only.`,

  // ── ST-E G8 낙엽 모으기(leaf) nature.2·3 — 단풍 언덕 + 오색 낙엽 3종 ──
  // 대사 nature.ep2·ep3 낙엽 놀이. 조작=쓸기(스와이프).
  "leaf-red": sprite("a single plump rounded autumn maple leaf in cheerful warm red with soft vein lines and a short little stem, a bright soft highlight, a rounded child-friendly shape, clearly a pretty fallen leaf a child would sweep up"),
  "leaf-orange": sprite("a single plump rounded autumn maple leaf in cheerful warm orange with soft vein lines and a short little stem, a bright soft highlight, a rounded child-friendly shape, clearly a pretty fallen leaf a child would sweep up"),
  "leaf-gold": sprite("a single plump rounded autumn leaf in cheerful golden yellow with soft vein lines and a short little stem, a bright soft highlight, a rounded child-friendly shape, clearly a pretty fallen leaf a child would sweep up"),
  "autumn-hill": `Create a vivid children's book illustration of a warm cozy autumn hill covered in drifting colorful leaves, in a tall vertical portrait format taller than it is wide.
${CRAYON}
Rich saturated warm autumn scene — a rolling hilltop with soft golden-brown grass, a couple of big rounded trees in glorious red, orange and gold foliage framing the sides, many colorful maple leaves drifting and swirling down through a soft warm amber sky, warm late-afternoon golden light, a cozy breezy feeling. Strong cheerful autumn contrast — deep reds and oranges against warm gold — snug, breezy and joyful, never dull or gloomy. Keep the lower middle area soft and open (grassy) so a growing leaf pile and game objects placed on top stand out.
No people, no characters, and absolutely no text or letters anywhere. The illustration must bleed completely off all four edges as a full-bleed background — NO white border, NO frame, NO rounded corners, NO margin. Fill the entire frame edge to edge with the autumn hill scene only.`,

  // ── [쌍둥이 해소 2026-07-26] leaf 2슬롯이 같은 autumn-hill을 써서 완전히 같은 화면이었다 ──
  // nature 시드 장소는 ["시냇가","꽃밭","큰 나무","단풍 언덕"]이다. seed3(단풍 언덕)은 autumn-hill이
  // 맞지만 seed2는 **"큰 나무"** 인데 언덕이 나왔다 — 중복이자 대사 불일치였다.
  // 대사도 갈린다: seed2 "발밑에 알록달록 낙엽이 잔뜩" / seed3 "갈색 낙엽들이 산처럼 수북".
  "big-tree-autumn": `Create a vivid children's book illustration of one enormous friendly storybook tree in autumn, seen from its base, in a tall vertical portrait format taller than it is wide.
${CRAYON}
Rich saturated autumn scene — a single huge rounded tree trunk rising through the middle with a vast canopy of glorious red, orange and gold leaves spreading across the whole upper part, warm dappled sunlight filtering down through the leaves in soft beams, many colourful leaves drifting and spinning down through the light, a few chunky roots curving out at the bottom. Cosy, grand and joyful — the feeling of standing under a tree so big it makes its own room. Never dull or gloomy.
Keep the lower middle area soft and open (bare earth and short grass between the roots) so a growing leaf pile and game objects placed on top stand out.
No people, no characters, and absolutely no text or letters anywhere. The illustration must bleed completely off all four edges as a full-bleed background — NO white border, NO frame, NO rounded corners, NO margin. Fill the entire frame edge to edge with the big tree scene only.`,

  // ── ST-F G9 미끄럼길 밝히기(slide) magic.1 — vivid·꿈결 마법 탑 내부 ──
  // 대사 magic.ep1 "계단이 미끄럼틀로 변신!". 조작=아래로 쓸어 무지개 미끄럼틀 만개.
  // 사용자 판정(2026-07-24): 이전 깜깜 배경은 게임 스킬 위반(첫3초 와·매2초 살아있음·스크린샷
  // 하고싶음·vivid 배경 전부 실패). vivid·따뜻·마법가루 떠다니는 꿈결로 재생성 — 단 중앙 갱도는
  // 살짝 깊게 둬 무지개 슬라이드가 그 위에 살아나게. palette 톤 유지(남색·검정 반려).
  "magic-tower": `Create a VIVID dreamy children's book illustration of the inside of a magical wizard's tower at twilight, looking down a tall vertical stairwell shaft, in a tall vertical portrait format taller than it is wide.
${CRAYON}
Use a warm dreamy magical palette — glowing soft lilac, warm peach, gentle sky blue, sage mint and soft gold magic-light; luminous, warm and enchanting, never navy, never dark brown, never flat black. Softly glowing lilac and warm violet rounded storybook stone walls, lit by a cozy golden wonder-glow. A few gently glowing magic crystals and softly shining runes on the walls cast pink, teal and gold light, and tiny magic sparkles drift dreamily in the air. Tall slim arched windows let in warm dreamy starlight. The tall vertical shaft curves gently down toward a soft glowing floor far below. Rich, luminous, colorful, cozy and inviting — full of soft wonder-light. Keep the very center of the shaft just a touch deeper in tone so a bright rainbow slide added on top later still stands out, but keep the whole scene glowing and vivid, never dim or empty.
IMPORTANT: do NOT draw any stairs, slides, ramps, ladders, ropes, or any rainbow path anywhere — only the glowing tower walls, arched windows, magic crystals and the open shaft.
No characters, no creatures, and absolutely no text or letters anywhere. The magical tower interior must FILL and bleed completely off all four edges — a FULL-BLEED background with NO white border, NO frame, NO rounded corners, NO margin, NO vignette. The tower touches every edge of the image.`,

  // ══ [B5 · 검수 2026-07-25] 피하기(dodge) 8슬롯 전용 세로 배경 ══
  // 왜: dodge만 슬롯별 배경 채널이 없어 8슬롯이 가로 밴드 배경 하나를 공유했다. 도서관·작은
  //   무대 슬롯도 야외 언덕이 나와 챗 대사와 어긋났고(24슬롯 전량 촬영에서 발견), 가로 밴드라
  //   세로 폰에서 **상단 54%가 빈 하늘**이었다. 다른 6엔진과 같은 세로 풀블리드로 통일한다.
  // 구도 계약: 주인공은 하단 20%(FLOOR_H)를 달린다 → **아래 4분의 1은 단순·개방**으로 두고,
  //   위쪽은 살아 있되 조용하게(장애물 스프라이트가 늘 이겨야 한다).
  "walk-path-dawn": `EDGE-TO-EDGE FULL BLEED IS THE MOST IMPORTANT REQUIREMENT: the artwork must reach and touch all four edges of the image. Absolutely NO white border, NO coloured border, NO frame, NO matte, NO rounded corners, NO margin, NO vignette, NO torn-paper or deckle or rough paper edge, NO canvas edge, NO drop shadow around the artwork. The scene is cropped by the image edge itself.
Create a vivid children's book illustration of a woodland walking path at early morning, in a tall vertical portrait format taller than it is wide.
${CRAYON}
Rich saturated dawn scene — a gentle forest path winding away, big rounded storybook trees framing both sides with warm coral and buttery gold morning leaves, soft peachy sunrise sky glowing between the trunks in the upper part, drifting morning light rays and a few tiny floating leaves. Fresh, warm and hopeful, never dull or grey. Keep the lower quarter simple and open (soft earth path and low grass) so a running child and obstacles placed on top stand out clearly.
No people, no characters, no animals, and absolutely no text or letters anywhere. The illustration must bleed completely off all four edges as a full-bleed background — NO white border, NO frame, NO rounded corners, NO margin. Fill the entire frame edge to edge with the forest path scene only.`,

  "candy-castle-sky": `Create a vivid children's book illustration of a candy castle floating high above the clouds, in a tall vertical portrait format taller than it is wide.
${CRAYON}
Rich saturated dreamy sky scene — plump pastel cloud banks in soft coral, lilac and cream filling the upper part, and a whimsical candy castle of rounded lollipop towers, peppermint spires and glossy jelly-bright walls rising in the middle distance, with tiny sugar sparkles drifting in warm sunlight. Cheerful, sweet and luminous, never dull. Keep the lower quarter simple and open (a soft springy jelly-path surface) so a running child and obstacles placed on top stand out clearly.
No people, no characters, and absolutely no text or letters anywhere. The illustration must bleed completely off all four edges as a full-bleed background — NO white border, NO frame, NO rounded corners, NO margin. Fill the entire frame edge to edge with the candy sky scene only.`,

  "yard-sprinkler": `EDGE-TO-EDGE FULL BLEED IS THE MOST IMPORTANT REQUIREMENT: the artwork must reach and touch all four edges of the image. Absolutely NO white border, NO coloured border, NO frame, NO matte, NO rounded corners, NO margin, NO vignette, NO torn-paper or deckle or rough paper edge, NO canvas edge, NO drop shadow around the artwork. The scene is cropped by the image edge itself.
Create a vivid children's book illustration of a sunny family back yard on a hot afternoon, in a tall vertical portrait format taller than it is wide.
${CRAYON}
Rich saturated summer scene — fresh green lawn, a rounded storybook house wall with a window and a climbing flower vine on one side, a wooden swing hanging from a big leafy tree on the other, bright blue sky with fluffy white clouds in the upper part, and a fine mist of water droplets sparkling with tiny rainbows in the warm sunlight. Cheerful, splashy and refreshing, never dull. Keep the lower quarter simple and open (flat mown lawn) so a running child and obstacles placed on top stand out clearly.
No people, no characters, and absolutely no text or letters anywhere. The illustration must bleed completely off all four edges as a full-bleed background — NO white border, NO frame, NO rounded corners, NO margin. Fill the entire frame edge to edge with the back yard scene only.`,

  "playground-day": `Create a vivid children's book illustration of a cheerful neighbourhood playground, in a tall vertical portrait format taller than it is wide.
${CRAYON}
Rich saturated sunny scene — soft sandy playground ground, a rounded storybook climbing frame and a slide in warm coral and sky blue set back in the middle distance, a few leafy round trees behind them, colourful bunting flags strung between poles, bright blue sky with fluffy clouds filling the upper part, warm afternoon light. Playful, inviting and bright, never dull. Keep the lower quarter simple and open (flat sand) so a running child and obstacles placed on top stand out clearly.
No people, no characters, and absolutely no text or letters anywhere. The illustration must bleed completely off all four edges as a full-bleed background — NO white border, NO frame, NO rounded corners, NO margin. Fill the entire frame edge to edge with the playground scene only.`,

  "school-field": `EDGE-TO-EDGE FULL BLEED IS THE MOST IMPORTANT REQUIREMENT: the artwork must reach and touch all four edges of the image. Absolutely NO white border, NO coloured border, NO frame, NO matte, NO rounded corners, NO margin, NO vignette, NO torn-paper or deckle or rough paper edge, NO canvas edge, NO drop shadow around the artwork. The scene is cropped by the image edge itself.
Create a vivid children's book illustration of a bright grassy school sports field, in a tall vertical portrait format taller than it is wide.
${CRAYON}
Rich saturated sunny scene — a wide flat green sports field with soft painted lane markings fading into the distance, a low rounded storybook school building with big friendly windows and a couple of leafy trees along the far side, colourful little pennant flags on thin poles, bright blue sky with drifting fluffy clouds filling the upper part, warm midday light and a shimmer of water mist catching tiny rainbows. Energetic, open and cheerful, never dull. Keep the lower quarter simple and open (flat mown grass) so a running child and obstacles placed on top stand out clearly.
No people, no characters, and absolutely no text or letters anywhere. The illustration must bleed completely off all four edges as a full-bleed background — NO white border, NO frame, NO rounded corners, NO margin. Fill the entire frame edge to edge with the sports field scene only.`,

  "library-quiet": `Create a vivid children's book illustration of a cozy children's library reading room, in a tall vertical portrait format taller than it is wide.
${CRAYON}
Rich saturated warm indoor scene — tall rounded storybook bookshelves packed with colourful book spines in coral, mint, lilac and gold lining both sides, a big arched window between them pouring warm honey afternoon light and soft floating dust motes into the room, a round paper lamp glowing overhead, a soft patterned rug and warm wooden floor. Hushed, snug and inviting — a quiet place where you tiptoe. Never dull, never grey. Keep the lower quarter simple and open (clear wooden floor) so a running child and obstacles placed on top stand out clearly.
No people, no characters, and absolutely no text or letters anywhere on the book spines or walls. The illustration must bleed completely off all four edges as a full-bleed background — NO white border, NO frame, NO rounded corners, NO margin. Fill the entire frame edge to edge with the library scene only.`,

  "stage-curtain": `Create a vivid children's book illustration of a small storybook theatre stage seen from the stage floor, in a tall vertical portrait format taller than it is wide.
${CRAYON}
Rich saturated theatrical scene — big soft coral velvet curtains swagged and gathered down both sides with warm gold tassels, a painted starry backdrop glowing in lilac and sky blue behind, round warm footlights casting a buttery glow upward, tiny golden sparkles drifting in the beam, and a garland of small round stage lamps strung across the top. Magical, warm and exciting — the hush right before a show. Never dull, never dark. Keep the lower quarter simple and open (smooth warm wooden stage boards) so a running child and obstacles placed on top stand out clearly.
No people, no characters, and absolutely no text or letters anywhere. The illustration must bleed completely off all four edges as a full-bleed background — NO white border, NO frame, NO rounded corners, NO margin. Fill the entire frame edge to edge with the stage scene only.`,

  "bike-hill": `Create a vivid children's book illustration of a breezy hillside bicycle path, in a tall vertical portrait format taller than it is wide.
${CRAYON}
Rich saturated afternoon scene — a winding dirt path climbing a rolling green hill, soft wildflower meadow in coral and gold spilling down both sides, a few big rounded storybook trees and a small wooden fence along the ridge, wide bright blue sky with plump white clouds filling the upper part, warm golden light and a few petals drifting on the breeze. Fresh, open and adventurous, never dull. Keep the lower quarter simple and open (smooth packed dirt path) so a running child and obstacles placed on top stand out clearly.
No people, no characters, no bicycles, and absolutely no text or letters anywhere. The illustration must bleed completely off all four edges as a full-bleed background — NO white border, NO frame, NO rounded corners, NO margin. Fill the entire frame edge to edge with the hillside path scene only.`,

  // ── [연속 배지 2026-07-26] 이모지(🔥) 폐기 · DESIGN.md §9 "시스템 아이콘에 이모지 금지" ──
  // 숫자가 앉을 받침이라 **가운데를 비운다**. 색은 팔레트 락 밖의 금빛을 예외로 쓴다 —
  // 콤보는 "상"이라 브랜드 코랄 위에 얹혀도 구분돼야 한다(위험물 경고색 예외와 같은 논리).
  "combo-burst": `Create a children's book style game asset of a cheerful starburst rosette badge — a plump rounded star medal with soft wavy rays fanning out all around it, like a little award sticker a child would get for doing something well.
${CRAYON}
Use warm sunny gold and buttery cream for the rays with a soft coral outline, and a few tiny sparkles tucked between the rays. Bright, celebratory and proud — never sharp or aggressive.
IMPORTANT: the very center must be a CLEAN OPEN flat area of plain soft cream with nothing drawn on it — no number, no letter, no face, no symbol — because a number will be placed on top of it later. The rays and sparkles stay around the outer edge only.
${ORTHO}
Square 1:1 framing with the badge filling 90 percent of the frame.

${CHROMAKEY}`,

  // 지면 타일 — 좌우로 반복해 깔린다
  "ground-tile": `Create a wide horizontal strip of grassy ground for a children's side-scrolling game, showing the top grass surface and the soil layer beneath it.
${CRAYON}
${PALETTE}
Render it in strict orthographic side elevation, flat 2D with zero perspective. Light it evenly with flat ambient light.
The left edge and the right edge should match so the strip can repeat side by side seamlessly.
The strip is empty ground only, filling the entire frame edge to edge.`,
};

async function generate(key) {
  const prompt = ASSETS[key];
  if (!prompt) throw new Error(`알 수 없는 에셋: ${key}`);
  const t0 = Date.now();
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEY },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      // 이미지 출력 모드 명시 — 없으면 모델이 출력모드를 헷갈려 hang (generate-character-images/index.ts:224)
      generationConfig: { responseModalities: ["IMAGE"] },
    }),
  });
  if (!res.ok) throw new Error(`${key}: HTTP ${res.status} ${(await res.text()).slice(0, 180)}`);
  const json = await res.json();
  const parts = json?.candidates?.[0]?.content?.parts ?? [];
  const inline = parts.find((p) => p?.inlineData?.data || p?.inline_data?.data);
  const b64 = inline?.inlineData?.data || inline?.inline_data?.data;
  if (!b64) throw new Error(`${key}: 이미지 파트 없음 — ${JSON.stringify(json).slice(0, 200)}`);
  mkdirSync(OUT_DIR, { recursive: true });
  // 생성은 PNG. 커밋 전 cwebp로 변환한다 (4MB → 144KB)
  const path = resolve(OUT_DIR, `${key}.png`);
  writeFileSync(path, Buffer.from(b64, "base64"));
  return { key, path, kb: Math.round(Buffer.from(b64, "base64").length / 1024), ms: Date.now() - t0 };
}

const keys = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(ASSETS);
const results = await Promise.allSettled(keys.map(generate));
for (const r of results) {
  if (r.status === "fulfilled") console.log(`✅ ${r.value.key}  ${r.value.kb}KB  ${r.value.ms}ms`);
  else console.log(`❌ ${r.reason.message}`);
}
