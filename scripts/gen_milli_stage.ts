/**
 * gen_milli_stage.ts — 무대용 밀리 스프라이트 13장 재생성.
 *
 * 왜 별도인가: `public/characters/milli-poses/`(260px 12장)는 **책 속 「숨은 밀리」** 용이라
 *   화면에서 5% 안팎으로 쓰인다. 무대는 화면의 30~60%를 쓰므로 그 파일을 키우면 뭉개진다.
 *   그래서 무대 전용으로 4K에서 새로 굽고 `milli-stage/`에 따로 둔다 (편집장 확정 D2).
 *   ⚠️ 옛 12장은 **지우지 않는다** — 책 경로가 쓰고 있다.
 *
 * 한 판에 다 굽는 이유: 화풍·카메라 거리·발끝선을 통일하기 위해서다. 옛 것과 섞으면
 *   「손」이 달라 눈에 띈다. 포즈별 크기 편차는 2단계(normalize)가 0으로 만든다.
 *
 * 쓰는 법:
 *   GEMINI_API_KEY=... node --experimental-strip-types scripts/gen_milli_stage.ts
 *   → /tmp/milli-stage-raw/*.png (4K 원본)
 *   이어서 scripts/normalize_milli_stage.ts 로 공통 캔버스에 앉힌다.
 *
 * 비용: 장당 약 $0.24 (gemini-3-pro-image-preview, 4K). 13장 ≈ $3.1.
 * 🔴 굽기 전에 반드시 «이미 있는 파일»을 확인한다 — 이 스크립트는 없는 것만 굽는다.
 * 🔴 **포즈를 더하면 목록이 세 곳이다**: 여기(`POSES`) · `normalize_milli_stage.ts`(`NAMES`) ·
 *    `src/lib/milliStagePose.ts`(`MILLI_STAGE_POSES` + 배정 또는 벤치).
 *    여기만 더하면 4K 원본이 `/tmp` 에 남고 스프라이트가 안 생긴다 — **비용만 나간다.**
 *    그리고 새 포즈가 팔을 벌리면 **잉크 경계가 넓어져** 폰에서 손끝이 잘린다 — README 참조.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = process.cwd();
const OUT = process.env.MILLI_OUT ?? "/tmp/milli-stage-raw";
const MODEL = "gemini-3-pro-image-preview";

function apiKey(): string {
  const direct = process.env.GEMINI_API_KEY;
  if (direct) return direct;
  try {
    const line = readFileSync(resolve(ROOT, ".env"), "utf8")
      .split("\n")
      .find((l) => l.startsWith("GEMINI_API_KEY="));
    if (line) return line.slice("GEMINI_API_KEY=".length).trim().replace(/^["']|["']$/g, "");
  } catch { /* .env 없음 */ }
  throw new Error("GEMINI_API_KEY 없음 — 환경변수나 .env 에 넣어라");
}

const b64 = (p: string) => readFileSync(resolve(ROOT, p)).toString("base64");

/**
 * 참조 3장 — 화풍·얼굴·복장의 진실. 하나라도 빼면 정체성이 흐려진다(실측).
 * choice-card 는 «세계 속 밀리», pose-11 은 «포즈 규약», author-face 는 «얼굴».
 */
const BASE_REFS = [
  { mimeType: "image/webp", data: b64("public/assets/choice-cards/nature.advance.0.webp") },
  { mimeType: "image/png", data: b64("public/characters/milli-poses/pose-11.png") },
  { mimeType: "image/webp", data: b64("public/characters/author-face.webp") },
];

/**
 * 모든 포즈가 공유하는 계약.
 * 🔴 FRAMING 문단이 곧 «포즈별 크기 편차 69% → 0» 수정이다. 빼지 말 것.
 * 🔴 마지막 문단(발밑에 아무것도 없다)이 없으면 모델이 바닥선·그림자를 그려 넣고,
 *    그러면 누끼를 떴을 때 인물 밑에 검은 띠가 남는다(2026-09-24 실측).
 */
const CONTRACT = `
COPY THESE EXACTLY from the reference images — this is the whole point of the task:
- LEGS ARE BARE. No trousers, no leggings. Bare legs go straight into the red rubber boots.
- A crisp WHITE OUTLINE runs around the entire figure, outside the brown line — the sticker look.
- EYES: large, round, glossy, with a big white highlight in each; soft dark brown pupils.
- HAIR: curly orange-red with a soft lighter sheen on the upper curls, same curl silhouette.
- FACE: same eyebrows, same round cheeks with soft pink blush, only a few faint freckles.
- CLOTHES: the same yellow raincoat with a hood, white dotted trim along hem and cuffs, round buttons.
- LINE: an even, fairly thick warm-dark-brown outline. Flat cel colour inside. No gradients on skin,
  no 3D, no photorealism, no gloss on the coat, no rendering, no texture.
- PROPORTIONS: the same large head to small body ratio as the references.

FRAMING — identical in every image so the set can be used as one sprite sheet:
- Full body, front-facing, both feet flat on the SAME ground line near the bottom margin.
- The same camera distance and the same figure height every time: the child fills about 70% of the frame height.
- Head near the top margin. Nothing cropped. Equal empty margin left and right.

BACKGROUND: one single flat solid colour #7FC7C0 (muted teal), completely empty.
No scenery, no props, no text, no border, no frame.

ABSOLUTELY NOTHING UNDER HER FEET. No ground line, no horizon line, no baseline stroke,
no drawn line beneath the boots, no cast shadow, no ellipse, no darker patch, no puddle.
The flat teal must run cleanly right up to the soles of the boots and continue to the bottom edge.
The boots sit on empty teal. If you are about to draw a line or a shadow under her, do not.`;

/** 25 포즈 — 기본 13 + 몸짓 12(편집장 승인 2026-09-30). 배정은 챗 비트에 매달린다. */
const POSES: ReadonlyArray<{ name: string; d: string }> = [
  { name: "01-greet", d: "a WELCOMING pose: smiling warmly with an open happy mouth, one arm raised high waving hello, the other arm relaxed at her side" },
  { name: "02-wonder", d: "a CURIOUS pose: head tilted, one hand cupped behind her ear, eyes looking off to one side, mouth in a small curious \"o\", as if listening for something far away" },
  { name: "03-resolve", d: "a DETERMINED pose: standing tall and facing the viewer, her LEFT arm (the one on the RIGHT side of the image as we look at her) stretched out sideways POINTING TO THE RIGHT EDGE OF THE IMAGE with the index finger, elbow straight, arm roughly horizontal and tilted slightly up. Her head is turned to look the same way she points — to the RIGHT. Chin lifted, mouth open in a confident call, her other hand in a small fist at her side. The pointing finger must clearly aim RIGHT, never left" },
  { name: "04-invite", d: "a GENTLE INVITING pose: leaning forward a little, both hands held open and low in front of her as if offering to hold someone's hand, soft closed smile" },
  { name: "05-surprised", d: "a SURPRISED pose: both hands raised near her cheeks, eyes wide and round, eyebrows high, mouth open in a small gasp" },
  { name: "06-walk", d: "a WALKING pose: mid-stride with one boot forward and one back, arms swinging naturally, relaxed happy closed smile, looking ahead" },
  { name: "07-brave", d: "a BRAVE pose: both fists clenched and raised in front of her chest, eyebrows set, mouth in a determined grin, feet planted apart" },
  { name: "08-cheer", d: "a CHEERING pose: both arms thrown up high in the air, eyes squeezed happy, mouth wide open laughing, up on her tiptoes" },
  { name: "09-rest", d: "a CALM RESTING pose: standing softly with hands clasped together in front, eyes gently closed, a small peaceful closed smile" },
  { name: "10-hesitate", d: "a HESITATING pose: her body turned to face LEFT and one boot stepped forward to the left as if about to go that way, but her HEAD is turned back over her shoulder looking straight at the viewer, one hand raised uncertainly near her chin, mouth in a small unsure line, eyebrows slightly raised — she cannot decide and is asking the viewer" },
  { name: "11-talk-open", d: "a TALKING pose: standing relaxed and facing the viewer, one hand lifted lightly in a small explaining gesture, eyes bright and looking at the viewer, MOUTH CLEARLY OPEN mid-word in a rounded speaking shape" },
  { name: "13-delight", d: "a DELIGHTED pose: both hands pressed together in front of her chest, shoulders lifted, eyes sparkling and happy, mouth open in a joyful smile, as if someone just did something wonderful for her" },
  /**
   * ── 몸짓 12장 (편집장 승인 2026-09-30) ──────────────────────────────────────
   * 🔴 왜 더했나: 13장을 **그림으로** 다시 보니 «온몸이 움직이는» 카드가 08-cheer **한 장**뿐이었다.
   *    나머지는 전부 서 있는 채 손·팔·얼굴만 움직인다. 그래서 위기·전진·절정·작별에
   *    몸으로 말할 카드가 없었다(구멍 5곳). 감정이 아니라 **몸의 크기**로 갈라 채운다.
   *
   * 🔴 위 FRAMING 계약과 싸우는 지점이 있다: 계약은 「두 발이 같은 바닥선에 평평하게」인데
   *    폴짝·뒷걸음·달리기·까치발은 **발이 그 선을 떠난다.** 그래서 각 설명에
   *    「같은 카메라·같은 인물 높이는 지키되 발만 예외」를 못박는다 — 안 적으면 모델이
   *    FRAMING 을 이겨서 그냥 서 있는 그림을 준다(옛 「끄덕임」 실패와 같은 축).
   * 🔴 발이 뜨는 포즈는 **발밑에 아무것도 없다**가 더 중요해진다 — 모델이 「떠 있음」을
   *    그림자로 설명하려 든다. CONTRACT 마지막 문단이 그걸 막는다.
   */
  { name: "14-jump", d: "a JOYFUL JUMP: both boots clearly OFF the ground and drawn ABOVE the bottom margin, knees bent and tucked, both arms thrown up and out, head tilted back, mouth wide open laughing, hair and the hem of the coat lifted upward by the motion. Keep the same camera distance and the same figure height as the other images - only her feet leave the ground line. Nothing at all under her feet" },
  { name: "15-spin", d: "a SPINNING pose: her whole body twisted mid-turn, both arms flung wide open sideways, the skirt of the raincoat flaring outward in a circle, one boot up on its toe and the other lifted slightly, hair swept sideways by the turn, eyes happily closed, open laughing mouth. Same camera distance and figure height as the others" },
  { name: "16-run", d: "a RUNNING pose: torso leaning forward, one knee driving high in front and the other leg stretched far back with the boot lifted off the ground, arms pumping, hair blown back behind her, mouth open in an excited shout, eyes looking ahead. Same camera distance and figure height as the others - only her feet leave the ground line" },
  { name: "17-slump", d: "a DEFLATED pose: shoulders dropped low, both arms hanging loose and straight down, head tipped slightly forward and down, eyes looking down, mouth a small flat closed line, feet together and flat on the ground. Body language of being stuck - a little sad, not crying" },
  { name: "18-stepback", d: "a STARTLED STEP BACK: she has just taken a step backwards - the front boot is up off the ground mid-step while the back boot is planted, torso leaning away, both palms raised flat in front of her chest as if to stop something, eyes wide, eyebrows high, mouth open in a small gasp. Same camera distance and figure height as the others" },
  { name: "19-reachout", d: "a HAND OFFERED pose: standing tall and facing straight at the viewer, ONE arm extended forward TOWARD THE VIEWER with the palm open and fingers relaxed, clearly reaching out of the picture to be held, the other hand at her side, warm closed smile, eyes looking right at the viewer" },
  { name: "20-wavebye", d: "a GOODBYE WAVE: her body turned about halfway away as if walking off, one boot forward mid-step, looking back over her shoulder at the viewer, the near arm raised high above her shoulder waving broadly with an open palm, warm open smile" },
  { name: "21-shrug", d: "a PLAYFUL SHRUG: both arms swung out low and open to the sides with palms turned up, shoulders lifted, head tilted well over to one side, eyebrows raised, mouth in a lopsided amused smile - saying what now with a laugh in it, not distress" },
  { name: "22-crouch", d: "a CROUCHING LOOK pose: knees deeply bent so her whole body is LOW and compact, leaning forward from the hips, one hand pointing down and forward at something small on the ground, the other hand on her knee, eyes wide with interest, mouth open in a small oh. Keep the same camera distance and the same overall figure height as the others even though she is crouched" },
  { name: "23-highfive", d: "a HIGH FIVE pose: standing square to the viewer, ONE arm raised up with the palm flat and facing the viewer at head height, fingers spread, clearly offering a high five out of the picture, the other hand in a small fist at her waist, big open laughing mouth, eyes bright" },
  { name: "24-peek", d: "a TIPTOE LOOKOUT pose: up on the tips of both boots with heels lifted off the ground, body stretched tall and slightly leaning forward, one flat hand held above her eyebrows shading her eyes, looking far into the distance, mouth in a small curious o. Same camera distance and figure height as the others" },
  { name: "25-carry", d: "a CARRYING pose: both arms curled in front of her chest cradling something soft and invisible, elbows in close, body leaning back a little to balance the weight, looking down into her arms with a tender closed smile, feet together and flat on the ground" },
];

async function gen(key: string, name: string, desc: string, extraRefs: Array<{ mimeType: string; data: string }> = []) {
  const prompt = `The reference images show ONE specific character. Draw THE SAME CHILD in ${desc}.\n${CONTRACT}`;
  const body = {
    contents: [{ role: "user", parts: [
      ...BASE_REFS.map((r) => ({ inlineData: r })),
      ...extraRefs.map((r) => ({ inlineData: r })),
      { text: prompt },
    ] }],
    generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "3:4", imageSize: "4K" } },
  };
  const t0 = Date.now();
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 160)}`);
  const json = await res.json() as { candidates?: Array<{ content?: { parts?: Array<Record<string, { data?: string }>> } }> };
  const parts = json?.candidates?.[0]?.content?.parts ?? [];
  const inline = parts.find((p) => p?.inlineData?.data || p?.inline_data?.data);
  const data = inline?.inlineData?.data || inline?.inline_data?.data;
  if (!data) throw new Error(`이미지 파트 없음 ${JSON.stringify(json).slice(0, 160)}`);
  const buf = Buffer.from(data, "base64");
  writeFileSync(resolve(OUT, `${name}.png`), buf);
  return `${Math.round(buf.length / 1024)}KB ${Date.now() - t0}ms`;
}

async function main() {
  const key = apiKey();
  mkdirSync(OUT, { recursive: true });
  const queue = POSES.filter((p) => !existsSync(resolve(OUT, `${p.name}.png`)));
  console.log(`굽는다: ${queue.length}장 (건너뜀 ${POSES.length - queue.length}) → ${OUT}`);
  console.log(`예상 비용 $${(queue.length * 0.24).toFixed(2)}`);

  /* 동시 3 — 레이트리밋을 피하면서 12장을 ~2.5분에 */
  const LIMIT = 3;
  let idx = 0, ok = 0, fail = 0;
  await Promise.all(Array.from({ length: LIMIT }, async () => {
    while (idx < queue.length) {
      const p = queue[idx++];
      try { console.log(`  ✅ ${p.name}  ${await gen(key, p.name, p.d)}`); ok++; }
      catch (e) { console.log(`  ❌ ${p.name}  ${(e as Error).message.slice(0, 120)}`); fail++; }
    }
  }));

  /**
   * 「입 다뭄」은 「입 벌림」을 참조로 한 번만 — 몸이 같아야 교체가 성립한다.
   * ⚠️ 입모양 교체 자체는 **폐기됐다**(편집장 2026-09-24: 평면 스프라이트에서 얼굴이 깨져 보임).
   *    12-talk-shut 은 지금 «말할 때의 기본 포즈»로만 쓰이고, 깜빡임 패치를 잘라낸 원본이기도 하다.
   */
  const openPath = resolve(OUT, "11-talk-open.png");
  if (existsSync(openPath) && !existsSync(resolve(OUT, "12-talk-shut.png"))) {
    try {
      const ref = { mimeType: "image/png", data: readFileSync(openPath).toString("base64") };
      const msg = `EXACTLY the pose in the LAST reference image — identical body, identical arms, identical hair,
identical framing and size — with ONE change only: her MOUTH IS CLOSED in a small soft smile instead of open.
Everything else must be pixel-for-pixel the same pose`;
      console.log(`  ✅ 12-talk-shut  ${await gen(key, "12-talk-shut", msg, [ref])}`);
      ok++;
    } catch (e) { console.log(`  ❌ 12-talk-shut  ${(e as Error).message.slice(0, 120)}`); fail++; }
  }

  console.log(`\n성공 ${ok} · 실패 ${fail} · 비용 ≈ $${(ok * 0.24).toFixed(2)}`);
  console.log(`다음: node --experimental-strip-types scripts/normalize_milli_stage.ts`);
}

await main();
