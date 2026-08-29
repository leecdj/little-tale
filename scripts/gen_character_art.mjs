/**
 * gen_character_art.mjs — 캐릭터 만들기 타일 아트 20종 생성 (Gemini)
 *
 * 왜: 캐릭터 생성은 아이가 제품에서 **가장 먼저 만지는 화면**이라 UI 비중이 크다.
 *    SVG 글리프(Phase 2-2)로 이모지는 걷어냈지만 실루엣만으로는 읽힘 편차가 있었다
 *    (망토가 치마로, 목도리가 아치로 읽힘). → 실제 일러스트로 승격.
 *
 * ⚠️ Gemini는 알파 채널을 못 만든다. `transparent background`를 요청하면 체크무늬를
 *    "그림으로" 그려버린다. → 크로마키 배경 + 후처리 컷아웃이 정답(gen_game_assets.mjs 규약).
 *    단 여기선 크로마키를 **지배색군마다 다르게** 쓴다 — 이유는 CHROMA 블록 주석 참조.
 *
 * 후처리: node scripts/gen_character_art.mjs 뒤 python3 scripts/cutout_chromakey.py
 *
 * 사용: node scripts/gen_character_art.mjs [키...]              (인자 없으면 20종 전부)
 *       node scripts/gen_character_art.mjs --ref dog cat fox   (잘 나온 dog를 화풍 기준으로)
 *       GEMINI_API_KEY 필요(.env — repo 루트 또는 워크트리 상위 ../../)
 */
import { writeFileSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PAGE_MODEL_PRIMARY } from "../supabase/functions/_shared/imageModels.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const OUT_DIR = resolve(ROOT, "public/assets/character-art");

// .env는 gitignore 대상 — 절대 커밋 금지(절대룰 #4). 워크트리엔 없을 수 있어 상위까지 탐색.
const ENV_PATH = [resolve(ROOT, ".env"), resolve(ROOT, "../../.env")].find(existsSync);
if (!ENV_PATH) throw new Error(".env를 찾지 못함 (repo 루트 또는 ../../)");
const env = Object.fromEntries(
  readFileSync(ENV_PATH, "utf8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => [
      l.slice(0, l.indexOf("=")).trim(),
      l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, ""),
    ]),
);
const API_KEY = env.GEMINI_API_KEY;
if (!API_KEY) throw new Error("GEMINI_API_KEY 없음");

// imageModels.ts 주석 근거: preview 모델은 503·45s 타임아웃이 잦아 stable GA를 쓴다.
// [모델 상수화 2026-08-30] 자산 생성기가 모델명을 파일마다 박아 두면 런타임을 바꿔도
// 여기가 안 따라온다 — 구 이미지 모델 종료(2026-10-02) 때 12곳이 한꺼번에 죽을 뻔했다
// (DEV-LESSONS W29). 런타임과 같은 상수를 본다. 어느 모델인지는 imageModels.ts가 진실.
const MODEL = PAGE_MODEL_PRIMARY;

/**
 * 크로마키 색 — **지배색군마다 다르다.** 하나로 고정하면 안 된다.
 *
 * ⚠️ 게임 에셋(gen_game_assets.mjs)은 그린(#00FF00) 고정이지만 여기선 못 쓴다.
 *    아래 HUE에 "sage mint green"이 있어서, 그린을 요구하면 모델이 배경까지 팔레트에
 *    맞춰 세이지 그린(141,189,108)으로 그린다 — 실측(2026-07-26 rabbit/cape 파일럿,
 *    배경 제거율 10%/0%).
 *
 * ⚠️ 그 다음 마젠타로 전부 고정했다가 **coral·peach 8종이 통째로 깨졌다**(2026-07-26).
 *    마젠타는 적색 계열이라 "dominant = warm coral(red-orange)" 지시와 섞여, 모델이
 *    배경을 코랄레드로 칠했다. 실측: cat.raw.png 배경 (234,91,100) — 피사체 코랄과
 *    거의 같은 색. 그러면 컷아웃이 **피사체 본체를 배경으로 오인해 지우고** 어두운
 *    외곽선만 남아 회갈색/황록 타일이 된다. mint·sky·lilac 12종은 마젠타와 안 겹쳐
 *    멀쩡했다 — 즉 despill 문제가 아니라 **크로마키↔지배색 충돌**이 근본원인이다.
 *
 * → 규칙: 크로마키는 그 타일에 배정된 지배색의 **보색 쪽**이어야 한다.
 *    따뜻한 색(coral/peach) → 시안,  차가운 색(mint/sky/lilac) → 마젠타(검증됨 12/12).
 *    cutout_chromakey.py는 배경색을 자동 검출하므로 색이 달라도 그대로 동작한다.
 */
const CHROMA = {
  cyan: { hex: "#00FFFF", rgb: "0, 255, 255", name: "cyan", ban: "cyan, turquoise, or aqua" },
  magenta: { hex: "#FF00FF", rgb: "255, 0, 255", name: "magenta", ban: "magenta, hot pink, or purple-pink" },
  green: { hex: "#00FF00", rgb: "0, 255, 0", name: "green", ban: "green or lime" },
};
/** 지배색군 → 크로마키. 충돌하지 않는 쪽으로 배정한다(위 주석의 근거). */
const CHROMA_OF = { coral: "cyan", peach: "cyan", mint: "magenta", sky: "magenta", lilac: "magenta" };

/**
 * 키 단위 크로마키 예외 자리 — **지금은 비어 있다.** 넣기 전에 아래를 읽을 것.
 *
 * fairy에서 색을 바꿔봤지만 해법이 아니었다(2026-07-26):
 *   마젠타 → 배경 (226,80,136)·(224,62,132) 장미핑크   [2회]
 *   그린   → 배경 (131,186,111) 세이지 그린            [1회]
 * 어떤 색을 줘도 **탁하게 낮춰서** 칠했다 = 색 충돌이 아니라 배경 지시 자체가 눌린 것.
 * 원인: 피사체 서술이 너무 길어 뒤에 오는 CHROMAKEY 블록의 비중이 죽었다(옛 짧은 fairy
 * 서술은 같은 마젠타로 잘 나왔다). → 색을 옮기지 말고 **서술을 압축**하는 게 맞다.
 */
const CHROMA_OVERRIDE = {};

const chromakey = (key) => {
  const c = CHROMA[CHROMA_OVERRIDE[key] ?? CHROMA_OF[HUE_OF[key]]];
  return `
CRITICAL BACKGROUND REQUIREMENTS — these override every color instruction above:
1. BACKGROUND: Solid, flat, uniform chromakey ${c.name}. Use EXACTLY hex color ${c.hex} (RGB ${c.rgb}). The entire background must be this single pure ${c.name} with NO variation, NO gradients, NO shadows, NO lighting effects. The palette rules above apply to the SUBJECT ONLY and must NOT be applied to the background. The background is NOT part of the illustration and must NEVER take the subject's assigned color.
2. WHITE OUTLINE: The subject must have a clean white outline 3 pixels wide separating it from the ${c.name} background.
3. NO ${c.name.toUpperCase()} ON SUBJECT: the subject itself must not contain ${c.ban}.
4. SHARP EDGES: crisp, well-defined edges, no soft or blurry boundaries.
5. The subject floats free with nothing beneath it - no ground plane, no pedestal, no contact shadow.
6. NO CONTAINER SHAPE: do not draw the subject on a card, tile, badge, sticker, circle, rounded square, frame, or any panel. There must be NOTHING between the subject and the ${c.name} background. The ${c.name} must touch the subject's white outline directly on all sides.
7. FULL BLEED: the ${c.name} fills the entire image edge to edge and corner to corner. Do NOT draw a ${c.name} rectangle sitting inside a differently colored border or margin.`.trim();
};

/**
 * 화풍 — 게임 에셋의 크레용 그레인은 **여기선 쓰지 않는다**.
 * 이 타일은 40px 안팎으로 표시돼서 그레인이 노이즈로 뭉갠다.
 * 대신 두꺼운 라운드 외곽선 + 평면 채움으로 "작아도 읽히는" 쪽에 건다.
 */
const STYLE = `Draw it as a friendly children's picture-book illustration with bold simplified shapes, thick soft rounded outlines, and flat clean color fills. No texture grain, no fine detail, no thin lines. The shape must stay instantly recognizable when shrunk to 40 pixels.`;

/** 팔레트 락 — DESIGN.md 토큰(coral/peach/mint/sky/lilac/cream)에 맞춘다. */
/**
 * ⚠️ 이 블록이 두 번의 실패를 고친 지점이다.
 *  1차: "colors stay light"+"buttery cream" → 개체가 거의 흰색. 배경이 흰 타일이라 사라짐.
 *  2차: 명도 하한만 넣고 팔레트를 **목록으로** 줬더니 모델이 목록 첫 색(sage mint green)으로
 *       수렴해 20종이 거의 전부 초록이 됐다(모드 붕괴).
 *  → 결론: 팔레트를 "고르라고" 주면 안 된다. **종류별 지배색을 코드가 배정**한다.
 *     프롬프트 미세조정이 아니라 배정 테이블이 해법이었다.
 */
const HUE = {
  coral: "warm coral — a soft but clearly saturated red-orange",
  peach: "warm peach-gold — a soft saturated orange-yellow",
  mint: "sage mint green — a soft muted green",
  sky: "gentle sky blue — a soft mid-tone blue",
  lilac: "soft lilac — a gentle mid-tone purple",
};

/** 지배색 배정 — 5색 × 4종. 5열 그리드에서 같은 색이 나란히 오지 않도록 분산 */
const HUE_OF = {
  cat: "coral", fox: "coral", ribbon: "coral", boots: "coral",
  child: "peach", lion: "peach", bear: "peach", crown: "peach",
  dinosaur: "mint", scarf: "mint", backpack: "mint", hat: "mint",
  dog: "sky", fairy: "sky", cape: "sky", glasses: "sky",
  rabbit: "lilac", wizard: "lilac", wand: "lilac", necklace: "lilac",
};

const palette = (key) => `COLOR — this is assigned, do not choose your own:
The subject's dominant fill color must be ${HUE[HUE_OF[key]]}. Use it for the largest area of the subject so the tile reads as that one color at a glance.
Never navy, never dark brown, never olive, never neon, never grey.
CONTRAST FLOOR — this tile sits on a PURE WHITE background: the dominant color must be a clear mid-tone, obviously darker than white so the shape stands out. Do NOT render the subject white, off-white, cream, or pastel-pale. Cream/white may appear only as a small accent (eyes, highlights), never as the main body color.`;

const FRAMING = `Strict front-facing orthographic view, flat 2D framing with zero perspective. Light it evenly with completely flat ambient light — no rendered shading, no gradient falloff, no cast shadow. Square 1:1 framing with the subject centered and filling about 78 percent of the frame. The image contains the subject only — no letters, no writing, no caption anywhere.`;

const tile = (key, subject) =>
  `Create a single icon-like children's picture-book illustration of ${subject}.
${STYLE}
${palette(key)}
${FRAMING}

${chromakey(key)}`;

/** 키 = characterGlyphs.ts의 CharacterGlyphName과 1:1 (라벨↔그림 일치가 이 작업의 핵심) */
export const ASSETS = {
  // ── 주인공 종류 10 ──
  // ⚠️ 사람 얼굴은 지배색 배정에서 제외한다 — peach를 배정해도 모델이 "얼굴 전체를 그 색으로"
  //    해석해 초록/주황 피부가 나왔다(1~4차 반복). 피부는 팔레트가 아니라 살색이어야 한다.
  // ⚠️ 그 대가로 child가 20종 중 **가장 밝은 타일**이 됐다(평균휘도 203 — 실측 2026-07-26).
  //    흰 타일 위에서 얼굴이 배경에 녹아 "안 보인다"는 지적. 피부를 어둡게 할 수는 없으므로
  //    (위 사고 재발) 대비는 **외곽선과 머리색**이 진다. palette()의 "never dark brown"은
  //    지배 채움색 규칙이라 선에는 적용되지 않는다 — 여기서 명시적으로 덮어쓴다.
  child: tile("child", "a cheerful young child's face seen from the front — a simple round head with short tidy hair, two big happy eyes and a wide open smile. CRITICAL: this is a human child, so the face and skin must be a natural warm light skin tone (soft peachy beige). The skin must NEVER be green, never blue, never grey, never any non-human color. No beard, no glasses, no mask, no hat. READABILITY OVERRIDE — this tile sits on a pure white background and light skin alone vanishes into it: draw a bold dark outline in deep warm brown around the head, the hair, the ears and every facial feature, clearly thicker and darker than you would normally use, and make the hair a deep saturated version of the assigned color — never pale, never pastel, never blonde-white. The outline and the hair are what make this tile readable when shrunk to 40 pixels; the skin stays light"),
  rabbit: tile("rabbit", "a cute rabbit's head seen from the front, with two tall upright ears, round cheeks and a tiny nose"),
  cat: tile("cat", "a cute cat's head seen from the front, with two pointed triangular ears, whiskers, and a small triangle nose"),
  dog: tile("dog", "a cute puppy's head seen from the front, with two soft floppy ears hanging down beside its face and a round friendly snout"),
  fox: tile("fox", "a cute fox's head seen from the front, with two sharp pointed ears, a narrow pointed snout, and a cream-colored cheek patch"),
  bear: tile("bear", "a cute bear's head seen from the front, with two small round ears on top and a round soft muzzle"),
  lion: tile("lion", "a cute lion's face seen from the front, ringed by a full round mane in warm golden coral and peach tones, with a small friendly muzzle in the middle. The mane must be warm coral-gold, never olive, never khaki, never brown"),
  dinosaur: tile("dinosaur", "a cute baby dinosaur's head and neck seen from the side, with a rounded snout, a friendly eye, and a row of small soft triangular plates along its back"),
  // ⚠️ "a small simple body with wings"라고만 쓰면 얼굴·팔다리 없는 덩어리가 나와 나방으로
  //    읽힌다(1차 실측). 사람이라는 것을 부위 단위로 못박아야 한다. child와 같은 이유로
  //    피부는 팔레트에서 제외 — 배정색(sky)은 옷이 받는다.
  //    ⚠️ 단 서술을 길게 쓰면 뒤의 배경 지시가 눌려 크로마키가 탁해진다(CHROMA_OVERRIDE 주석).
  //    사람다움에 필요한 부위만 남기고 짧게 유지할 것.
  fairy: tile("fairy", "a tiny fairy drawn as a little person, not an insect: a round friendly face with two big eyes and a smile, a small body in a simple dress, two arms, two legs, and two large butterfly wings spread behind the shoulders. Face, arms and legs must be a natural warm light skin tone, never blue"),
  wizard: tile("wizard", "a friendly wizard seen from the front, wearing a tall pointed hat with a wide brim that covers most of the figure, with a small kind face beneath it"),

  // ── 시그니처 아이템 10 ──
  ribbon: tile("ribbon", "a single pretty hair ribbon tied in a bow, with two rounded loops and two short ribbon tails"),
  glasses: tile("glasses", "a single pair of round eyeglasses seen straight from the front, two round lenses joined by a bridge, with the temple arms visible at the sides"),
  cape: tile("cape", "a single hero's cape hanging by itself, with a rounded collar at the top and the fabric flaring wide and wavy at the bottom, clearly a cape and not a skirt or a dress"),
  hat: tile("hat", "a single tall top hat seen from the front, with a wide flat brim and a decorative band around it"),
  scarf: tile("scarf", "a single knitted winter scarf, looped once around an invisible neck with two striped ends hanging down, clearly soft knitted fabric"),
  backpack: tile("backpack", "a single child's backpack seen from the front, a rounded bag body with a top flap, a small front pocket, and two shoulder straps"),
  crown: tile("crown", "a single royal crown seen from the front, with rounded points, small round jewels, and a decorated band"),
  wand: tile("wand", "a single magic wand held diagonally, a slim stick with a plump five-pointed star at its tip and a few sparkles around the star"),
  necklace: tile("necklace", "a single necklace laid out in a wide open curve, a fine chain with one large teardrop gem pendant hanging at the bottom center"),
  boots: tile("boots", "a single pair of rain boots standing side by side, short and chunky with rounded toes and a folded cuff at the top"),
};

const argKeys = process.argv.slice(2).filter((a, i, arr) => a !== "--ref" && arr[i - 1] !== "--ref");
const keys = argKeys.length ? argKeys : Object.keys(ASSETS);
const bad = keys.filter((k) => !ASSETS[k]);
if (bad.length) throw new Error(`알 수 없는 키: ${bad.join(", ")}`);

mkdirSync(OUT_DIR, { recursive: true });

/**
 * 참조 이미지(--ref KEY) — gen_choice_cards.ts의 검증된 화풍 일관성 기법.
 * 20종을 각각 독립 생성하면 색·굵기·배경준수가 제각각이 된다(1~3차 실패의 근본원인).
 * 잘 나온 한 장을 첨부해 "이 그림과 같은 화풍·같은 배경 규칙으로"라고 못박으면 수렴한다.
 */
const REF_KEY = (() => {
  const i = process.argv.indexOf("--ref");
  return i > -1 ? process.argv[i + 1] : null;
})();
const REF_PART = REF_KEY
  ? {
      inlineData: {
        mimeType: "image/png",
        data: readFileSync(resolve(OUT_DIR, `${REF_KEY}.raw.png`)).toString("base64"),
      },
    }
  : null;
const REF_TEXT = REF_KEY
  ? `\n\nSTYLE REFERENCE: The attached image is the exact target style. Match its line weight, its flat fill treatment, its level of simplification, and — critically — its full-bleed magenta background and white outline. Draw a DIFFERENT subject as described above, but make it look like it came from the same set as the attached image.`
  : "";

async function gen(key) {
  const parts = REF_PART ? [REF_PART, { text: ASSETS[key] + REF_TEXT }] : [{ text: ASSETS[key] }];
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEY },
      body: JSON.stringify({ contents: [{ parts }] }),
    },
  );
  if (!res.ok) throw new Error(`${key}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  const part = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  if (!part) throw new Error(`${key}: 이미지 파트 없음 — ${JSON.stringify(json).slice(0, 250)}`);
  const out = resolve(OUT_DIR, `${key}.raw.png`);
  writeFileSync(out, Buffer.from(part.inlineData.data, "base64"));
  return out;
}

let ok = 0;
for (const key of keys) {
  try {
    const p = await gen(key);
    ok++;
    console.log(`✓ ${key} → ${p.replace(ROOT + "/", "")}`);
  } catch (e) {
    console.log(`✗ ${key} — ${e.message}`);
  }
}
console.log(`\n${ok}/${keys.length} 생성. 다음: python3 scripts/cutout_chromakey.py`);
