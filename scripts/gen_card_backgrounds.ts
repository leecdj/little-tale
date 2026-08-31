/**
 * gen_card_backgrounds.ts — 힌트 카드 282장의 배경을 "기본 언덕"에서 상황 배경으로 교체한다.
 *
 * 왜 새 스크립트인가: `gen_choice_cards.ts`는 **카드 한 장씩 손으로 장면을 저작**하는 도구다
 *   (TARGETS 표 = id → 영어 장면 설명). 수백 장에는 쓸 수 없다.
 *
 * ⚠️ 1차(배경 판 + 합성)는 **폐기**됐다. 편집장 반려 — "배경 위에 스티커를 붙인 것" 같아
 *   기존 언덕만 못했다. 경위와 대안은 아래 sceneRules() 주석에 있다.
 *
 * 현재 방식 — 한 번의 생성으로 인물과 공간을 함께 그린다:
 *   장소는 **말로**(WORLDS), 동작은 **참조 이미지**가 준다.
 *   동작을 말로 다시 쓰면 원본에서 멀어진다(BG_FIX 2회 확인) — 원본이 그 순간을 잘못
 *   그린 카드만 NOTES로 덮어쓴다.
 *
 * 구역 5개: day(Q2·Q5) / mid(Q6) / crisisA(Q7 A분기) / crisisB(Q7 B분기) / dusk(Q9·Q10).
 *   `mid`는 이야기가 움직이는 세계에만 저작한다(없으면 day로 폴백).
 *
 * 범위: SELECTED 24세계 × 24장 − KEEP 6장 = 570장.
 *   1차 2026-08-04 = 12세계 282장 적용 완료 / 2차 2026-08-05 = 남은 12세계 288장(SELECTED 주석 참조).
 *
 * 안전: 결과는 원본을 덮지 않고 `{id}.new.webp`로 낸다 → 검수 시트 통과 후 --apply.
 *
 * 사용:
 *   node scripts/gen_card_backgrounds.ts --world friendship:1       # 한 세계 24장
 *   node scripts/gen_card_backgrounds.ts --all                      # 12세계 전부
 *   node scripts/gen_card_backgrounds.ts --ids <파일> [--force]     # 목록의 id만 (반려분 재생성)
 *   node scripts/gen_card_backgrounds.ts --world friendship:1 --zone mid
 *   node scripts/gen_card_backgrounds.ts --apply friendship:1       # .new.webp → 원본 교체
 *
 * 검수는 `scripts/card_review_sheet.ts`가 만든 시트로 한다 — 반려 사유가
 *   `id :: 사유 :: 메모`로 복사돼 NOTES로 옮겨진다.
 *
 * GEMINI_API_KEY 필요(.env — 메인 repo 또는 워크트리 상위).
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, renameSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PAGE_MODEL_PRIMARY } from "../supabase/functions/_shared/imageModels.ts";
// Q3 목표쌍 — 백엔드 GOAL_PAIR_INDEX의 프런트 미러(드리프트는 backgroundSlots 가드가 CI에서 막는다).
// 여기서 표를 다시 적지 않는다: 목표쌍이 바뀌면 카드가 엉뚱한 장소에 구워진다.
import { GOAL_PAIR } from "../src/lib/backgroundSlots.ts";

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
// [모델 상수화 2026-08-30] 자산 생성기가 모델명을 파일마다 박아 두면 런타임을 바꿔도
// 여기가 안 따라온다 — 구 이미지 모델 종료(2026-10-02) 때 12곳이 한꺼번에 죽을 뻔했다
// (DEV-LESSONS W29). 런타임과 같은 상수를 본다. 어느 모델인지는 imageModels.ts가 진실.
const MODEL = PAGE_MODEL_PRIMARY;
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

/**
 * 카드가 무슨 카드인지 — 문구와 그 순간의 사건.
 *
 * 왜 넣나(편집장 확정 2026-08-05): 배치 2 검수에서 "웃겨야 하는데 상황이 이상해"·"무지개가
 *   있어야 해"가 연달아 나왔다. 프롬프트가 모델에게 **장소와 참조 그림만** 주고 그 카드가 무슨
 *   선택지인지는 한 번도 안 알려줬기 때문이다 — 웃길 대상(요정)이 참조에 없으면 모델은 알 길이 없다.
 *
 * ⚠️ 8/4 교훈("동작을 말로 다시 쓰면 원본에서 멀어진다", 2회 확인)과 충돌하지 않게 **맥락으로만**
 *   준다: 누가 화면에 있어야 하는지와 무엇이 읽혀야 하는지까지. 동작을 새로 지시하는 것은
 *   지금처럼 NOTES가 맡는다.
 *
 * 팔레트를 텍스트로 읽어 뽑는다 — card_review_sheet.ts와 같은 방식(Deno 모듈을 안 부른다).
 */
const PALETTE_SRC = readFileSync(resolve(ROOT, "supabase/functions/_shared/prompts/companionPalette.ts"), "utf8");

const DISPLAY = new Map<string, string>();
for (const m of PALETTE_SRC.matchAll(/"?id"?:\s*"([a-z]+\.[^"]+)"/g)) {
  const win = PALETTE_SRC.slice(m.index!, m.index! + 700);
  const d = win.match(/"?display"?:\s*"((?:[^"\\]|\\.)*)"/);
  if (d && !DISPLAY.has(m[1])) DISPLAY.set(m[1], d[1]);
}
for (const m of PALETTE_SRC.matchAll(/sol\("([a-z]+)",\s*(\d+),\s*([01]),\s*"((?:[^"\\]|\\.)*)"/g)) {
  DISPLAY.set(`${m[1]}.cs${m[2]}.s${m[3]}`, m[4]);
}

/**
 * `theme.cs<번호>` → 그 위기의 질문.
 *
 * ⚠️ 세트를 **세지 않는다**. 두 가지가 발목을 잡는다: 저작 형식이 섞여 있고(growth의 V2 세트는
 *   JSON 따옴표 `"crisis":`, 나머지는 `crisis:`), growth의 세트 번호는 0이 아니라 16에서 시작한다.
 *   대신 각 질문 바로 뒤에 오는 **솔루션 id**(`growth.cs20.s0` / `sol("adventure", 8, …)`)에서
 *   번호를 읽는다 — id가 진실이므로 형식·오프셋과 무관하다.
 */
const CRISIS_Q = new Map<string, string>();
for (const q of PALETTE_SRC.matchAll(/"?crisisQuestion"?:\s*"((?:[^"\\]|\\.)*)"/g)) {
  const ahead = PALETTE_SRC.slice(q.index!, q.index! + 4000);
  const byId = ahead.match(/"?id"?:\s*"([a-z]+)\.cs(\d+)\.s\d"/);
  const bySol = ahead.match(/sol\("([a-z]+)",\s*(\d+),/);
  const hit = byId ?? bySol;
  if (hit) CRISIS_Q.set(`${hit[1]}.cs${hit[2]}`, q[1]);
}

/** 이 카드가 무슨 선택지이고 어떤 순간인지 — 등장인물 누락을 막는 유일한 단서다. */
function cardContext(theme: string, id: string): string {
  const caption = DISPLAY.get(id);
  const cs = id.match(/^[a-z]+\.cs(\d+)\.s\d$/);
  const moment = cs ? CRISIS_Q.get(`${theme}.cs${cs[1]}`) : undefined;
  if (!caption && !moment) return "";
  // 🔴 회귀(2026-08-05 자연 배치 36/48) — 한글 문구를 따옴표로 주자 모델이 그걸 **말풍선으로 그렸다**.
  //   화풍 규칙에 "글자 금지"가 있어도, 그릴 글자를 손에 쥐여 주면 진다. 이모지를 떼고, 이 덩어리가
  //   그림 재료가 아니라 지시라는 것을 앞뒤로 못 박는다. 금지는 프롬프트 맨 끝에서 한 번 더 한다.
  const plain = (s: string) => s.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").trim();
  return (
    `--- BACKGROUND INFORMATION FOR YOU. THIS IS NOT SOMETHING TO DRAW. ---\n` +
    `This picture is a choice card — a child taps it to choose what to do next in the story.\n` +
    (caption ? `What this choice means: ${plain(caption)}\n` : ``) +
    (moment ? `What is happening right now: ${plain(moment)}\n` : ``) +
    `Use these two lines ONLY to work out who has to be in the picture and what is going on. If they name ` +
    `someone the reference image does not show, draw that character in.\n` +
    `These lines are Korean notes written for you. They must NEVER appear in the artwork — no speech bubble, ` +
    `no caption, no label, no sign, no writing of any kind.\n` +
    `--- END OF BACKGROUND INFORMATION ---\n\n`
  );
}

const NO_FRAME =
  `The artwork must bleed all the way to all four edges. Do NOT draw a border, a frame, an outline, ` +
  `a rounded card shape, or any margin around the edge of the image.`;

/** 맨 끝에 한 번 더 — 화풍 규칙(맨 앞)의 금지만으론 카드 문구를 준 뒤에 졌다(자연 배치 36/48). */
const NO_TEXT =
  `FINALLY, AND MOST IMPORTANTLY — NO WRITING: the finished picture contains no letters, no words, no ` +
  `numbers, no speech bubbles, no thought bubbles, no captions, no labels, no signs and no banners, in ` +
  `Korean or in any other language. Nothing in this image is readable as text.`;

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
/**
 * 🔴 검수 반려(2026-08-05) — "배경이 언덕이잖아 기본언덕 여전히"(adventure.cs8.s1). 재롤해도 같았다.
 *
 * 원인은 변동이 아니라 **프롬프트 자기모순**이었다. 아래 규칙은 원본의 채움용 언덕을 지우려고
 *   "초록 언덕 둔덕·파스텔 하늘·구석 구름을 그리지 마라"고 못 박는다. 그런데 2차로 연 세계 중
 *   다섯은 **장소 자체가 초록 언덕**이다(adventure.2 "a wide breezy green hilltop with a big open sky").
 *   장소는 언덕을 그리라 하고 규칙은 언덕을 그리지 말라 하니, 모델이 모순을 만나 익숙한 쪽 —
 *   원본의 빈 언덕 — 으로 무너진다.
 *
 * 그래서 언덕이 **본래 장소인** 세계에는 금지가 아니라 **채우라는 요구**를 준다. 채움용 언덕과
 *   이야기의 언덕을 가르는 건 언덕의 유무가 아니라 땅의 질감·소품·원경의 깊이다.
 */
const HILL_NATIVE = new Set(["adventure.2", "family.2", "friendship.2", "friendship.3", "growth.3"]);

/**
 * Q3 목표 카드 전용 규칙.
 *
 * 왜 따로인가: 나머지 23장은 **아이가 무언가 하는 그림**이라 규칙이 전부 "the child"로 쓰여 있다.
 *   목표 카드에는 아이가 없다 — 보물 상자·아기 별·처음 보는 친구처럼 «고르는 대상» 하나만 있다.
 *   그 문장들을 그대로 주면 모델이 없던 주인공을 그려 넣는다(카드의 뜻이 "이미 하고 있다"로 뒤집힌다).
 *
 * 또 하나: 목표 카드는 두 장이 나란히 떠서 **서로 구별돼야** 고를 수 있다. 배경이 같은 장소이므로
 *   구별은 대상이 맡는다 — 그래서 대상을 크게, 화면의 주인으로 못 박는다.
 */
const goalSceneRules = (hillNative: boolean) =>
  // 🔴 파일럿 반려(2026-09-01, magic.goal.2·friendship.goal.0) — 목록 한 줄로는 안 빠졌다.
  //   액션 카드는 인물을 다시 그리느라 테두리가 함께 사라지는데, 목표 카드는 대상을 그대로
  //   베끼므로 **테두리까지 대상의 일부로** 베낀다. 규칙이 아니라 «참조를 어떻게 읽을지»로 준다.
  `FIRST, ABOUT THE REFERENCE: the subject in it was cut out as a sticker and pasted on a blank plate, ` +
  `so it is wrapped in a thick white band that follows its silhouette, and it may float above a pale oval ` +
  `shadow. That white band and that plate are NOT part of the subject — they are packaging. Strip them off. ` +
  `The new picture has no white band, no cream halo, no cut-out edge and no die-cut sticker rim anywhere ` +
  `around the subject.\n` +
  // 🔴 검수 반려 2차(family.goal.6 노란 별·goal.7 크림 베개·growth.goal.1 흰 책·friendship.goal.3 솜사탕)
  //   — 대상 자체가 옅은 색이면 모델이 흰 띠를 «대상의 밝은 가장자리»로 읽고 보존한다. 색으로
  //   구분하지 말고 «모양»으로 구분하라고 준다: 실루엣을 그대로 따라 도는 균일한 폭의 띠 = 포장.
  `This holds even when the subject itself is pale — a cream pillow, a white page, a yellow star, a pink ` +
  `cotton candy. Do not judge by color: any band of uniform width that traces the outline all the way ` +
  `around is packaging and must go. The subject's own edge is its drawn outline, nothing more.\n\n` +
  `Draw the subject INSIDE this place, as one single illustration:\n` +
  // 🔴 파일럿 반려 — friendship.goal.0의 배경만 3D 렌더로 나왔다(매끈한 미끄럼틀·볼륨 구름·입체 잔디).
  //   대상은 2D인데 배경이 3D면 «붙여 놓은 것»으로 읽혀 교체의 목적이 통째로 사라진다.
  `- the place is drawn in the SAME flat 2D cartoon style as the subject: the same thick rounded outlines, ` +
  `the same flat cel shading, the same pastel palette. This is a hand-drawn picture book page, NOT a 3D ` +
  `render — no glossy plastic surfaces, no volumetric clouds, no photographic depth-of-field blur\n` +
  // 🔴 파일럿 반려 — magic.goal.2의 소원 꽃이 돌바닥 위 허공에 떠 있었다(원본이 언덕 위에 떠 있던 자세).
  `- the subject touches the ground of this place: a stem is rooted in it, a base or feet or wheels rest on ` +
  `it, a hanging thing hangs from something drawn in the picture. It never floats in mid-air over the floor. ` +
  // 🔴 편집장 반려(2026-09-01, family.goal.6) — 하늘의 별이 침대 위 방 안에 놓였다. 접지 규칙을
  //   예외 없이 주면 «하늘에 있어야 하는 것»까지 바닥에 내려앉는다.
  `The one exception is a subject that belongs to the sky — a star, the moon, a cloud, a kite in flight: ` +
  `it hangs in the sky of this place, seen through a window or overhead, and nothing underneath pretends ` +
  `to hold it up\n` +
  // 🔴 검수 반려 2차 — 지도 조각·책·솜사탕이 바닥 위 허공에 멈춰 있었다. 원본이 빈 판 위에 띄워
  //   그린 자세를 그대로 옮긴 것이다. 작고 납작한 사물일수록 잘 난다.
  `- small or flat things — sheets of paper, a book, a card, a leaf, a scoop of food — lie FLAT on a real ` +
  `surface here (the ground, a table, a mat, a rock) or lean against something drawn in the picture, with ` +
  `their shadow directly beneath where they touch. They never hover a hand's width above the floor\n` +
  `- the subject rests on the actual ground of the place and casts a real shadow onto it\n` +
  `- the light and color of the place fall on the subject\n` +
  `- the place continues behind and around it with real depth, not as a flat backdrop\n` +
  `- ABSOLUTELY NO white sticker outline and NO cut-out edge around the subject. The subject is ` +
  `painted into the scene, never pasted on top of it.\n` +
  // 원본은 배경이 없어서 대상 밑에 «디딜 것»을 함께 그려 넣었다(둔덕·연한 원반·흙판).
  // 그걸 소품으로 알고 보존하면 새 땅 위에 바닥이 두 겹이 된다 — 액션 카드에서 전수 발생한 사고와 같다.
  `- CRITICAL: in the reference, whatever the subject is resting on — a green mound, a pale oval disc of ` +
  `ground, a slab of soil, a patch of grass — is NOT a prop. It is leftover from the old blank background. ` +
  `Delete it completely and let the subject rest directly on the real ground that already belongs to this place.\n` +
  (hillNative
    ? `- this place really is outdoors on green ground, so grass belongs here — but it must read as THIS place ` +
      `and not as an empty backdrop. Give the ground real texture and depth: tufts and blades, worn patches, ` +
      `small stones, wildflowers. Draw every single thing named in the place description above, clearly and at ` +
      `a readable size. Put a real landscape in the distance behind it. CRITICAL: do NOT draw the subject on a ` +
      `bare smooth green mound against a flat pastel gradient sky with one small white cloud in the corner and ` +
      `nothing else in the frame — that empty filler hill is exactly what this picture is replacing\n` +
      `- there is exactly ONE hill or slope of ground in this picture, never a second smaller mound under the ` +
      `subject drawn on top of it\n`
    : `- no green grassy mound under it, no plain pastel sky gradient, no small white cloud\n`) +
  // 🔴 이 카드는 «아직 하지 않은 일»을 고르는 카드다. 주인공이 들어오면 이미 하고 있는 그림이 된다.
  `- THE MAIN CHARACTER MUST NOT APPEAR. Our stories' hero is a child with bright orange-red curly hair, a ` +
  `yellow raincoat and red rubber boots. This card shows only the goal itself, before anyone has reached it. ` +
  `Do NOT draw that child anywhere in this picture.\n` +
  `- COUNT THE SUBJECTS: the new picture contains exactly the same characters, creatures and objects as the ` +
  `reference — same number, same kind, same design, same colors, same face and expression. Never add a person ` +
  `or an animal the reference does not show, and never drop one.\n` +
  `- the subject is the hero of this frame: draw it large and roughly centred, filling a good part of the ` +
  `picture, instantly readable when the card is shown small on a phone\n` +
  // 🔴 검수 반려 2차(magic.goal.3) — 세로로 긴 대상을 정사각에 넣으면서 위쪽 절반이 빈 크림색으로 남았다.
  //   NO_FRAME은 «테두리»를 막지 «빈 하늘»을 못 막는다. 채움을 따로 요구한다.
  `- the place fills the WHOLE square, corner to corner: above the subject there is more of this place ` +
  `(its ceiling, canopy, sky with real clouds, far wall), never a bare flat wash of empty cream or pastel. ` +
  `Every one of the four corners contains something that belongs to this place.`;

const sceneRules = (hillNative: boolean) =>
  `Draw the child INSIDE this place, as one single illustration:\n` +
  `- the child stands on the actual ground of the place and casts a real shadow onto it\n` +
  `- the light and color of the place fall on the child and on everything they hold\n` +
  `- the place continues behind and around them with real depth, not as a flat backdrop\n` +
  `- ABSOLUTELY NO white sticker outline and NO cut-out edge around the child or the props. ` +
  `The child is painted into the scene, never pasted on top of it.\n` +
  (hillNative
    // 장소가 언덕인 세계 — 언덕은 남기되 "장소"로 읽히게 만든다.
    ? `- this place really is outdoors on green ground, so the grass belongs here — but it must read as THIS ` +
      `place and not as an empty backdrop. Give the ground real texture and depth: tufts and blades, worn ` +
      `patches, small stones, wildflowers. Draw every single thing named in the place description above, ` +
      `clearly and at a readable size. Put a real landscape in the distance behind them. ` +
      `CRITICAL: do NOT draw the child standing on a bare smooth green mound against a flat pastel gradient ` +
      `sky with one small white cloud in the corner and nothing else in the frame — that empty filler hill is ` +
      `exactly what this picture is replacing\n` +
      // 🔴 검수 반려(growth.3, 3장) "언덕이 2개가 있어 기존 언덕을 가져와서" — 원본이 인물과 함께
      //   그려 넣은 둔덕이 새 언덕 **위에** 또 얹혔다. 개수로 못 박아야 빠진다.
      `- there is exactly ONE hill or slope of ground in this picture. The child stands directly on the real ` +
      `ground of this place, never on a second smaller green mound of their own drawn on top of it. If the ` +
      `reference shows a little mound under the child's feet, delete it — it is leftover from the old blank ` +
      `background, not a prop\n`
    : `- no green grassy mound under their feet, no plain pastel sky gradient, no small white cloud\n`) +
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
  `boots. Never change the hair color, and never add an object the child was not already holding\n` +
  // 🔴 편집장 반려 — family.cs11.s3에 빨간 장화가 3개 그려졌다. 앉은 자세·가려진 다리에서 잘 난다.
  `- anatomy must be correct: every person has exactly two arms and two legs, so exactly TWO red boots and ` +
  `TWO hands are visible at most. Never draw a third leg, a third boot, an extra arm or an extra hand\n` +
  // 🔴 편집장 반려 3회 — friendship.cs4.s0·s2·s3에서 **친구가 통째로 사라졌다**.
  //    "모든 등장인물 유지"는 이미 위에 있는데 그것만으론 안 지켜진다. 개수로 못 박는다.
  `- COUNT THE CHARACTERS: the new picture must contain exactly the same people and animals as the ` +
  `reference — same number, same kind. If the reference shows the child with a friend, the new picture ` +
  `shows the child WITH that friend. Never drop a character, and never leave the child alone`;

// ── 세계 앵커 (24세계 × 4구역) ────────────────────────────────────────────────
// 배경을 말로 그리는 유일한 지점. 팔레트 backgrounds/sense/crisis를 근거로 저작.
//   day     = Q2 탐색 · Q5 걸림돌 · Q6 전진  (8장)
//   crisisA = Q7 A분기 위기 (4장) · crisisB = Q7 B분기 위기 (4장)
//   dusk    = Q9 여운 · Q10 작별 (8장) — 해질녘. 팔레트 farewellSignal("창밖이 노을빛")과 정합.
/**
 * 한 세계의 구역별 장소.
 *
 * ⚠️ `mid`(Q6 전진)는 **이야기가 움직이는 세계**에만 있다. 처음 설계는 Q2·Q5·Q6를 한 장소로 묶었는데
 *   `friendship.1`이 반례였다 — 나무 아지트에서 시작해 **모래밭으로 이동**한다
 *   (복선 "모래밭에 도착! 짓다 만 성이 파도에 무너져", Q9·Q10 "모래성 앞에서 인사").
 *   Q6 카드가 "파도를 어떻게 막을까"인데 아지트가 배경이면 상황이 안 읽힌다.
 *   새 세계를 넣을 땐 **복선(glimpses)과 Q9·Q10 질문**을 읽고 도착지가 바뀌는지 먼저 본다.
 */
type World = { day: string; mid?: string; midB?: string; crisisA: string; crisisB: string; dusk: string };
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
    // [2026-08-05 감사] 이 세계는 **무지개 폭포로 이동**한다 — Q6 복선이 "저기서 폭포 소리가 들려"(A)
    //   "콰르릉… 폭포 소리가 커지고 있어"(B)다. mid 미저작이면 day(그냥 시냇가)로 떨어져 전진이 안 읽힌다.
    mid: "a stream bank further upstream where thin white mist is just beginning to roll in low over the water, the reeds fading soft at the edges, a hint of falling water somewhere ahead",
    midB: "a stream path close to a waterfall, fine spray hanging in the air, the water running faster and whiter over the stones, the pale shape of a big falls rising just beyond the trees ahead",
    // [검수 반려 2026-08-05] "배경이 꽉차지 않음" — 안개가 네 모서리를 하얗게 지워 그림이 화면을 못 채웠다.
    //   NO_FRAME은 테두리를 금지하지만 안개는 테두리가 아니라 **장소 그 자체**라 걸리지 않는다.
    //   안개의 범위를 중경으로 못 박고, 앞쪽 땅·물·풀은 끝까지 그리게 한다.
    crisisA: "a stream bank in thick white morning fog: the fog is a wall of mist in the MIDDLE DISTANCE that swallows the far bank and leaves only dim tree silhouettes, while the near ground stays fully drawn and fully colored right out to all four edges — wet dark pebbles, damp soil, green reeds and the running water in the foreground all sharp and saturated. The corners and edges of the picture are filled with this near ground, never with empty white haze",
    crisisB: "big wet mossy boulders behind a small waterfall, water spray in the air, slick dark green rock surfaces, a narrow ledge along the stream",
    // [2026-08-05 감사] Q9·Q10은 시냇가가 아니라 **무지개 폭포 앞**이다 — "폭포 앞에서 뭘 해 볼까"(Q9 A),
    //   "토끼 가족이 배웅 나왔어"(Q10 A), "토끼 집도 찾았어"(Q10 B, 집이 폭포 옆). friendship.1과 같은 유형의 오류.
    dusk: "the foot of a tall rainbow waterfall at sunset, the falling water glowing gold and rose, a bright rainbow arcing through the spray, wet stones and reeds along the pool below, long soft shadows",
  },
  "adventure.2": {
    day: "a wide breezy green hilltop with a big open sky, tall grass bending in the wind, a few scattered rocks and one lone tree, distant rolling hills",
    // [2026-08-05 감사] B분기 Q6 복선이 "빨간 연이 나무 쪽으로 점점 끌려가고 있어"다 — 목적지가 나무·가시덤불 쪽.
    midB: "a windy hillside sloping toward one lone tree with a dark tangle of thorny brambles at its foot, the tall grass all bent one way by the wind, wide open sky",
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
    // [2026-08-05 감사] Q9·Q10이 분기별로 다른 곳이다 — A는 연못가 소원 꽃, B는 **열린 문 너머 무지개 미끄럼틀**.
    //   dusk는 세계당 한 곳뿐이라(구역 설계) 두 분기가 다 성립하도록 연못가에 활짝 열린 문을 함께 둔다.
    dusk: "the same magic pond at sunset, the water glowing rose and gold, lily pads dark against the light, and at the far bank the huge mossy stone door standing wide open with a shimmer of rainbow light spilling out through it",
  },
  "magic.3": {
    day: "a candy castle floating in the sky, pink and mint candy towers, lollipop spires, a big closed candy gate, fluffy clouds far below, bright blue sky",
    crisisA: "the front gate of a sky candy castle, tall striped candy doors shut tight, a wide candy drawbridge in front, clouds drifting past the edges",
    // [I2 적용] 위기가 "미끌미끌해 꼭대기에 못 오름"이라 벽이 **못 오를 만큼**이어야 성립한다.
    //   존재만 쓰면 모델이 낮고 오르기 쉬운 벽을 그린다.
    crisisB: "a towering candy wall of a sky castle that fills almost the whole frame and rises far past the top edge, its glassy sugar surface glossy and dripping with no ledge or handhold anywhere, the star-topped tower tiny and far above, clouds drifting past below",
    dusk: "the same sky candy castle at sunset, the candy towers glowing amber and rose, the clouds below turned pink, first stars in a deepening sky",
  },
  // ── family ──
  "family.0": {
    day: "a cozy living room, a soft fabric sofa, a low wooden table, a rug, a wall calendar with a red star sticker, warm daylight from a window",
    crisisA: "a cozy living room ceiling and upper wall, a balloon drifting up near the ceiling light, the sofa and shelves seen from below, warm indoor light",
    // [검수 반려 2026-08-05 · 4장] "배경이 이상해 상단에 뭐가 있는 거야, 거실처럼 보여야지" —
    //   소파 **밑면**만 저작했더니 화면 위쪽이 정체불명의 덩어리가 됐다. 카드 4장이 전부 소파를
    //   들거나 미는 동작이라 바닥에 엎드린 시점이 아니라 **거실에 서서 보는 시점**이어야 한다.
    // [검수 반려 2차] "책상은 없애야 해" — 1차 수정에서 넣은 낮은 탁자가 소파 앞을 가로막아
    //   소파 밑 틈이 안 보였다. 이 위기는 소파 **밑**이 보여야 성립하므로 탁자를 뺀다.
    crisisB: "a cozy living room seen from normal standing height so the room reads at once — the fabric sofa in full view with its wooden legs and the narrow shadowy gap underneath it left completely clear and unobstructed, a rug in front of it, a wall with a window and warm daylight behind. The whole upper half of the picture is ordinary living room: wall, window, shelves. There is no table, no desk and no furniture of any kind standing in front of the sofa. Never show only the underside of the sofa filling the frame",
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
    // [2026-08-05 감사] B분기 Q6는 마당이 아니라 **옆집 대문 앞**이다 — "초인종을 어떻게 누르지"가 Q6 질문이고
    //   복선이 "옆집에 도착했어. 그런데 대문이 높아서 초인종에 손이 안 닿아".
    midB: "the front of a neighbour's house seen from the street side, a tall wooden gate with a doorbell button set high up out of reach on the post, a low hedge and flowerpots beside it, warm afternoon light",
    crisisA: "a backyard flower bed close up, broad green leaves and soil, a thin line of tiny ants marching along a stem, grass blades all around",
    crisisB: "a neighbour's tall wooden front gate seen from outside, the doorbell high on the post, a hedge and flowerpots to the sides, the gate just beginning to swing open, warm afternoon light",
    // [2026-08-05 감사] Q10 B가 "대문 앞에서 손을 흔들자"(옆집 할아버지)라 마당만으로는 안 읽힌다.
    //   dusk는 세계당 한 곳뿐이라 마당 해질녘에 옆집 대문이 함께 보이게 둔다.
    dusk: "the same backyard at sunset, the swing still, orange light across the grass, long tree shadows, and the neighbour's wooden gate visible just past the low fence, warm glowing sky above",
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
    // [검수 반려] Q6부터 이야기가 모래밭으로 옮겨 간다 — "파도를 어떻게 막을까"가 Q6 질문이다.
    mid: "a sandy beach below the hideout tree, a half-built sandcastle with a small flag on top, sea waves rolling in close over the wet sand, scattered shells, bright open sky",
    // [검수 반려] B분기 Q6는 모래밭이 아니라 **발자국을 쫓는 길**이다 —
    //   복선이 "나무 아래에서 발자국을 발견! 발자국이 여러 갈래로 갈라져 있어".
    midB: "the shaded ground under the big hideout tree, where a trail of small bare footprints presses into the soft earth and then SPLITS into several branching paths that wander off between the roots and bushes in different directions, dappled light through the leaves",
    crisisA: "a sandy beach shore beside the hideout tree, a half-built sandcastle with a small flag, waves rolling closer, wet sand and sky",
    crisisB: "the leafy upper branches of the big hideout tree, thick green foliage, a broken line of footprints ending at the trunk below, sunlight through leaves",
    // [검수 반려] Q9·Q10 질문이 "모래성 앞에서 인사"다 — 아지트가 아니라 완성된 성 앞이다.
    dusk: "the beach at sunset with the finished sandcastle standing tall, its little flag catching the last orange light, the sea glowing gold behind it, long soft shadows across the sand, the hideout tree small on the bank behind",
  },
  "friendship.2": {
    day: "a wide green grass field, painted white line markings, a goal at the far end, a picnic snack basket set on the grass at the side, bright open sky",
    crisisA: "the middle of a green grass sports field, open trampled grass, the goal small in the distance, wide bright sky, nothing else around",
    // [2026-08-05 감사] 위기가 "주머니도 텅, 바구니도 텅 비었어"인데 1차 저작이 "간식이 몇 개 남아 있다"였다 —
    //   바구니가 차 있으면 "어떻게 하지"가 성립하지 않는다. 비어 있음을 못 박는다.
    crisisB: "a picnic snack basket lying open and completely empty on the grass at the edge of a field, only a rumpled checked cloth inside and a few crumbs, green grass all around",
    dusk: "the same grass field at sunset, the whole field washed gold and orange, long shadows stretching from the goal, glowing sky",
  },
  "friendship.3": {
    day: "a grassy picnic hill, a checked picnic blanket spread flat on the grass, a basket, wildflowers, a wide sunny sky over rolling green",
    crisisA: "a grassy hill slope seen from partway up, the grass running steeply down away from the viewer, small bushes below, wide bright sky",
    // [2026-08-05 감사] 위기가 "청진기 그림이 풀숲으로 날아가 버렸어"고 해법 4장이 전부 **풀숲을 뒤진다** —
    //   뒤질 풀숲이 그림에 없으면 동작이 성립하지 않는다.
    crisisB: "the edge of a windy picnic hill where a thick patch of tall grass and weeds grows waist-high, the stalks bent hard sideways by the wind, a loose sheet of paper tumbling down into the grass, wide breezy sky",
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
    // [2026-08-05 감사] 위기가 "자전거 길이 너무 울퉁불퉁해!"인데 1차 저작은 매끈한 포장길이었다 —
    //   길이 매끈하면 "어떻게 해야 안 넘어질까"가 성립하지 않는다.
    crisisA: "a rough bumpy bike track across a grassy hill seen low and close to the ground, the packed dirt path ahead lumpy and uneven with ruts, stones and hard bumps, grass on both sides, open sky",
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
    // [검수 반려] B분기 Q6는 반딧불이를 찾는 길이라 **어둑한 곳**이어야 한다("어두운 곳을 찾자").
    midB: "a shaded dusky corner at the edge of the flower meadow where tall grass and leafy shrubs close overhead, the light dim blue-green under them, a few faint yellow firefly glimmers deep in the shadow",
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
 * 배경을 넣을 세계 — **24세계 전부**(편집장 확정 2026-08-05).
 *
 * 1차(2026-08-04)는 절반인 12세계만 했다. 세계 단위로 고른 이유는 지금도 유효하다:
 *   한 판 안에서 배경↔언덕이 번갈아 나오면 혼란이 커지므로, 한 세계는 Q2부터 Q10까지 전부
 *   배경을 갖거나 전부 언덕이거나 둘 중 하나여야 한다.
 *
 * 🔴 왜 뒤집었나 — 1차의 제외 근거가 실물로 반증됐다. 근거는 "**배경 자체가 이미 초록 언덕**이라
 *   바꿔도 얻는 게 없다"(adventure.2 초록 언덕 · friendship.3 소풍 언덕 · growth.3 자전거 동산 ·
 *   family.2 마당 그네)였다. 그런데 남겨 둔 카드는 "언덕 **배경**"이 아니라 **빈 언덕 위에 흰
 *   테두리로 오려낸 스티커를 얹은 그림**이다. 세계가 언덕인 것과, 그 순간의 소품·사건이 그림에
 *   들어 있는 것은 다른 문제였다 — adventure.cs8(까치 둥지)조차 나무 한 그루에 스티커 다람쥐뿐이라
 *   지도 조각·가시덤불·둥지가 하나도 안 읽힌다. 편집장이 실사용 중 발견(연날리는 토끼 = adventure.2).
 *
 * ⚠️ 잃는 것: "배경이 완주율을 올리나"의 12 대 12 대조군이 사라진다. 계측으로 답을 얻으려면
 *   1차 적용(2026-08-04)과 2차 적용 사이의 완주율을 시계열로 비교하는 수밖에 없다.
 *
 * 2차로 여는 12세계는 굽기 전에 팔레트와 전수 대조했다(2026-08-05) — mid/midB 누락 3건,
 *   장소 오저작 4건을 WORLDS에서 먼저 고쳤다. 각 [2026-08-05 감사] 주석 참조.
 */
const SELECTED = new Set([
  // ── 1차 2026-08-04 적용분 ──
  "adventure.0", "adventure.3",   // 숲속 산책길 · 깜깜 동굴(랜딩 시연 세계)
  "magic.1", "magic.3",           // 마법사 탑(실내) · 하늘 사탕성
  "family.1", "family.3",         // 고소한 부엌(낮 실내) · 포근한 침대(밤 실내)
  "friendship.0", "friendship.1", // 놀이터 · 나무 아지트
  "growth.0", "growth.1",         // 도서관(랜딩 시연 세계) · 작은 무대
  "nature.1", "nature.3",         // 꽃밭 · 단풍 언덕(랜딩 시연 세계)
  // ── 2차 2026-08-05 — 언덕으로 남겨 뒀던 12세계 ──
  "adventure.1", "adventure.2",   // 시냇가→무지개 폭포 · 초록 언덕(연날리기)
  "magic.0", "magic.2",           // 마법 숲 · 반짝 연못
  "family.0", "family.2",         // 거실 소파 · 마당 그네→옆집 대문
  "friendship.2", "friendship.3", // 잔디 운동장 · 소풍 언덕
  "growth.2", "growth.3",         // 미술 교실 · 자전거 동산
  "nature.0", "nature.2",         // 시냇가 · 큰 나무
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
  // [검수 2차 2026-08-04] family 시드3(포근한 침대) — 동작이 문구와 어긋난 장들.
  // "아이가 좀 더 크게" — "LARGE, lower half" 로는 오히려 작아졌다(1회 실패).
  //   비율 대신 **머리·발이 화면 어디에 닿는지**로 못 박으면 먹는다.
  // + "인형이 떨어지는 것도 보여야지" — 이 카드의 위기는 "호랑이 인형이 냉장고 위에서 휙 떨어짐"이다.
  //   이불을 까는 **이유**가 화면에 없으면 동작이 뜬금없어진다.
  "family.cs7.s1":
    "CLOSE-UP framing: the child kneels in the foreground spreading a soft quilt flat on the kitchen floor " +
    "while the puppy tugs the far corner, and directly above them a striped orange tiger plush doll is " +
    "TUMBLING DOWN through the air from the top of the fridge, mid-fall with little motion lines — they are " +
    "spreading the quilt to catch it. The child must be BIG in the frame — the top of their head reaches " +
    "the upper third of the image and their boots nearly touch the bottom edge",
  // "의자가 없잖아" — 문구가 "의자 딛고 손 뻗자"인데 의자가 안 그려졌다.
  "family.ep1.mid1.b":
    "the child is STANDING UP ON a small wooden kitchen chair, both feet on its seat, stretching one arm high " +
    "overhead toward the top of the fridge. The chair must be clearly visible under their feet",
  "family.ep3.mid0.a":
    "the child stands at the open bedroom window at night, both hands cupped around their mouth calling up " +
    "to the grey clouds that hide the stars, head tilted back, a pleading hopeful face — clearly ASKING the " +
    "clouds for something. The window is open with the night sky and clouds right there",
  "family.ep3.bye0.a":
    "the child stands at the bedroom window at night and WAVES goodbye with one arm raised high and the hand " +
    "open, waving at a little star out in the night sky, a warm happy smile. The waving arm must be clearly raised",
  "family.ep3.bye1.b":
    "the child is LYING DOWN in bed with the quilt pulled all the way up over their chest and tucked under " +
    "their chin, head on the pillow, only the face and one waving hand showing above the quilt, saying " +
    "goodnight to a little star at the window. The child must be under the quilt, not sitting on top of the bed",
  // [검수 3차 2026-08-04] friendship.0(놀이터) — 동작이 상황을 안 보여 준다.
  //   공통 원인: 해결 동작만 그리고 **위기의 원인**(시소가 막음·친구가 미끄러짐·친구가 시무룩)이
  //   화면에 없으면 왜 그러는지 안 읽힌다. Q7 카드는 그 세트의 사건을 함께 그린다.
  "friendship.ep0.obstacle.b":
    "the child is UP ON the seesaw plank itself, one foot on the raised end, mid-hop as they bound over it " +
    "toward the far side — the seesaw is clearly blocking the way and the child is riding over it, not " +
    "standing beside it",
  "friendship.ep0.mid0.b":
    "the child has just started across the jungle gym FIRST and is a little way ahead, gripping the bars and " +
    "looking back over their shoulder at the friend who is still waiting at the near end, not yet climbing. " +
    "It must read as the child going first to show the way",
  "friendship.cs5.s0":
    "the child is UP ON the jungle gym bars, braced with one arm hooked around a bar, reaching down to grip " +
    "the hand of the friend who has slipped and is dangling below with feet off the bars, pulling them back " +
    "up; the puppy barks encouragement from the ground. The height and the pulling-up must be obvious",
  "friendship.cs5.s1":
    "the child is UP ON the jungle gym bars, braced with one arm hooked around a bar, reaching down to grip " +
    "the hand of the friend who has slipped and is dangling below, pulling them back up; the grey kitten " +
    "clings to the bar beside them helping. The height and the pulling-up must be obvious",
  "friendship.cs5.s3":
    "the friend is dangling from the jungle gym bars about to fall, and the child leans in and firmly clasps " +
    "their hand to steady them, the grey kitten beside them. The danger of falling must be visible so the " +
    "reason for holding hands is clear",
  "friendship.cs4.s0":
    "the child is HUGGING the sad friend with both arms around their shoulders while the puppy presses close " +
    "against them; the friend looks downcast but is NOT crying and has no tears",
  "friendship.cs4.s2":
    "the child sits quietly on the playground sand right beside the sad friend, hands in their lap, waiting " +
    "patiently without speaking, the puppy curled at their feet. Both the child AND the friend must be in the " +
    "picture. They sit directly on the playground's own sand — no separate patch or mound of sand under them",
  "friendship.cs4.s3":
    "the child crouches down to bring their face level with the sad friend's and looks straight into their " +
    "eyes with a gentle smile, the grey kitten beside them. Both the child AND the friend must be in the picture",
  "friendship.cs6.s3":
    "the half-built sandcastle stands in the foreground close to the viewer with waves washing at its base, " +
    "and the child and the sparrow lay a broad green leaf over it as a roof to shield it. The sandcastle must " +
    "be clearly visible in front",
  // [검수 4차 2026-08-04] growth.1(작은 무대) · nature(꽃밭·단풍 언덕)
  "growth.explore.1.b":
    "the child stands DOWN ON THE HALL FLOOR in front of the stage, looking UP at the raised stage from " +
    "below with a hand shading their eyes, the stage edge above their head height. There must be only ONE " +
    "stage — do not draw a second stage or platform on top of the stage",
  // 1회 실패 — 커튼이 아이보다 작은 **탁자보**로 그려져 "넘는다"가 성립하지 않았다.
  //   장애물의 크기를 인물 기준으로 못 박고, 재주넘기도 공중 회전으로 구체화한다.
  "growth.ep1.obstacle.a":
    "a huge heavy red stage curtain hangs from the ceiling all the way down to the floor and blocks the way " +
    "to the stage — it is FAR TALLER THAN THE CHILD, running off the top of the frame, with one narrow gap " +
    "parted between its folds and warm stage light spilling through. " +
    "The child launches into a big showy MID-AIR SOMERSAULT toward that gap: completely upside down in the " +
    "air with both feet above their head, body tucked in a tight ball, a sweeping circular motion arc and " +
    "sparkles trailing the spin, well clear of the floor. " +
    "ABSOLUTELY NO low table, no box, no draped tablecloth, no small hurdle — the obstacle is the towering " +
    "curtain itself",
  "growth.ep1.obstacle.b":
    "the child is SPINNING through the folds of a long heavy red curtain, the fabric wrapping and flaring " +
    "around them as they twirl out from between the panels, arms out, curved motion lines. It must read as " +
    "squeezing out through the curtain, not standing in front of it",
  "nature.ep1.mid1.a":
    "the child crouches very still and quiet in the dim shaded grass, one finger to their lips, waiting " +
    "patiently while faint firefly glimmers begin to appear in the shadows around them",
  "nature.ep1.mid1.b":
    "the child parts the tall grass with both hands and peers into a dark shaded hollow beneath the shrubs, " +
    "searching for the darkest spot, faint firefly lights deeper inside",
  "nature.cs6.s2":
    "the child SCATTERS a handful of golden pollen over the closed flower bud, the pollen drifting down in a " +
    "sparkling shower from their open hand, while the swallowtail butterfly beats its wings to spread it. " +
    "The throwing and the falling pollen must both be visible",
  // 2회 실패 — 원본의 둥근 낙엽 더미가 "원형 판" 모양으로 계속 따라왔다. 도형을 이름으로 금지한다.
  "nature.ep3.mid1.a":
    "a dip in the hillside is filled with loose autumn leaves, and the child kneels at its edge laying broad " +
    "flat leaves across it one by one to make a stepping path over the dip. " +
    "CRITICAL: do NOT draw any round disc, circular platform, raised ring, tub or basin shape holding the " +
    "leaves. The dip is a natural hollow in the sloping ground and its edges blend straight into the hillside " +
    "leaves around it, with no rim and no separate object",
  "friendship.ep1.obstacle.b":
    "this happens ON THE FOREST PATH leading up to the treehouse, not inside it: a family of squirrels sits " +
    "blocking the narrow path ahead, and the child crouches down and sets an acorn on the ground in front of " +
    "them. Show the path continuing past the squirrels toward the tree",
  // [검수 반려 2026-08-05 · 재롤 3회] "배경이 언덕이잖아 기본언덕 여전히". 장소만으로는 안 됐다 —
  //   원본 구성(빈 언덕에 기둥 하나 + 스티커 인물)이 매 롤 그대로 따라왔다. 형제 카드 cs8.s0은 한 롤에
  //   제대로 나왔으므로 세계·구역 문제가 아니라 **이 참조 이미지의 구성**이 원인이다. 구성을 못 박는다.
  //   [재롤 2회] 2롤은 나무가 화면을 다 먹고 인물이 발치에 조그맣게 남았다 — 편집장 "너무 캐릭터들이
  //   작다". 카드는 아이가 고르는 **행동**을 읽는 그림이라 인물이 주인공 크기여야 한다. 크기를 못 박는다.
  "adventure.cs8.s1":
    "the child and the explorer friend stand together in the FOREGROUND, drawn LARGE and close to the viewer: " +
    "they fill the lower two thirds of the frame and their heads reach past the middle of the picture, faces " +
    "big and clearly readable. The child swings a coiled rope upward. Behind and above them one tall tree " +
    "rises, and the magpie nest with the magpie on its rim sits wedged in a fork among thick green leaves near " +
    "the top edge of the frame. " +
    "CRITICAL: the two characters are the biggest things in the picture — never shrink them to small figures " +
    "at the foot of the tree. The tree is a full leafy tree with a thick trunk and branches that carry its " +
    "leaves, never a bare pole with a blob of foliage floating above it. And there must be NO white outline, " +
    "no pale halo and no cut-out edge around either character — they are painted into the scene",
  // [검수 반려 2026-08-05] "파랑새랑 진짜 날아가는거처럼" — 문구는 "파랑새랑 날아가자!"인데
  //   원본·1롤 모두 아이가 미끄러운 바위를 밟고 건너는 중이었다. 미끄러운 바위를 **넘어가는** 방법이
  //   날아가는 것이므로, 발이 땅에 닿아 있으면 카드가 성립하지 않는다.
  //   [재롤 2회] 1롤=한 발이 바위에 닿아 있었다("공중"만으론 부족 — 간격을 못 박았다).
  //   2롤=나란히 날았다. 편집장 "파랑새를 **타고** 날아가도록" — 동행이 아니라 탑승이다.
  "adventure.cs6.s2":
    "the child RIDES ON THE BACK of the little blue bird through the air, sitting astride it with both hands " +
    "holding on and both red boots tucked up against the bird's sides. The bird is drawn large enough to carry " +
    "the child comfortably, its wings spread wide in flight. They fly through the middle of the scene while the " +
    "wet mossy boulders, the falling water and the dark rock walls fill the whole picture behind and below " +
    "them, running right out to all four edges. Do NOT show the child standing, stepping or balancing on a " +
    "rock, do NOT let a boot rest on anything, and do NOT draw the bird merely flying alongside — the child " +
    "must be sitting on the bird. Do NOT leave a large area of empty flat sky, and do NOT draw the rocks as a " +
    "small floating island with white edges — they are the real ground of this place",

  // ── [검수 반려 2026-08-05 · 가족] ───────────────────────────────────────────
  "family.explore.0.a":
    "the child looks straight AT THE TEDDY BEAR — head turned and eyes clearly aimed at it — while it lies " +
    "wedged in the narrow gap under the sofa with one paw sticking out. The child is crouching or leaning " +
    "down toward it. Do NOT have the child look at the viewer or off to one side",
  "family.cs5.s1":
    "there is exactly ONE father in this picture. He and the child are together pushing the stuck teddy bear " +
    "out from under the sofa. Never draw two fathers, a twin, or a second grown man anywhere in the frame",
  "family.cs5.s3":
    "the father and the child LIFT THE WHOLE SOFA — their hands grip the sofa's own frame near its wooden " +
    "legs and one side of the sofa is tilted up off the rug, with the stuck teddy bear visible in the gap " +
    "underneath. They are NOT holding a cushion, a pillow or a blanket — the thing being lifted is the sofa " +
    "itself, and it must clearly be off the floor",
  "family.ep2.obstacle.b":
    "the spray of water from the watering can arcs across the path and the sunlight turns it into a RAINBOW — " +
    "the falling water itself is rainbow-coloured, a curved band of red, orange, yellow, green, blue and " +
    "violet water. The child is slipping through a gap in that rainbow-coloured spray, passing between its " +
    "bands with the water arcing over and around them. The rainbow and the water are the same thing, not two " +
    "separate objects",
  "family.ep2.mid1.b":
    "draw the WHOLE body of the grown-up giving the shoulder ride — head, torso, both legs and both feet " +
    "standing on the ground — with the child sitting on their shoulders reaching up toward the high doorbell. " +
    "Frame the picture so nobody is cropped: the grown-up's feet and the ground under them are inside the " +
    "picture. Never cut the grown-up off at the waist or below",
  "family.cs9.s2":
    "the ball must be clearly visible: a bright round ball rolling along the ground between the child and the " +
    "neighbour's dog, with the child's hand just released from it. The ball is large enough to read at a " +
    "glance and is not hidden behind anyone",

  // ── [검수 반려 2026-08-05 · 성장] ───────────────────────────────────────────
  "growth.ep3.mid1.b":
    "the child is RESTING partway up the slope — stopped, standing off the bike or sitting on the grass " +
    "beside it, one hand on the handlebar, catching their breath with a puffing face and a small smile. The " +
    "rest itself must be readable: they are clearly not pedalling or pushing at this moment",
  "growth.cs23.s2":
    "one single continuous bike path runs up the grassy slope from the bottom of the frame to the crest, and " +
    "the child and the older brother stand on that path catching their breath together, hands on knees. " +
    "The path and the hill are one place: the path lies ON the slope and follows it. Do NOT draw a separate " +
    "stretch of road and a separate hill side by side, and do NOT draw a second slope",
  // 🔴 두 장은 판정이 세 번 뒤집혔다(2026-08-05): ①"언덕이 2개" → ②"톤앤매너 안 맞아 심플한
  //   언덕으로 두자"(철회) → ③원본을 다시 보고 "이상해, 전수 재생성 배경적용해서". 결론은 배경을
  //   넣되 **채우지 않는 것** — ②가 걸린 건 언덕이 아니라 요란함이었다. 단순·정갈을 못 박는다.
  "growth.cs23.s3":
    "keep this picture SIMPLE and calm. One single smooth grassy hill, one clear bike path running up it, a " +
    "small red flag at the crest, a soft open sky and a quiet band of distant hills — and nothing else. " +
    "The child and their friend stand on the path pointing up toward the flag as they set their goal. " +
    "There is exactly ONE hill: delete any small green mound under their feet, it is leftover from the old " +
    "blank background. Do NOT crowd the picture with extra bushes, rocks, flowers, clouds, birds or scenery",
  "growth.ep3.bye1.a":
    "keep this picture SIMPLE and calm. One single smooth grassy hill seen from its crest, one clear bike " +
    "path, the small red flag, a soft warm sunset sky and a quiet band of distant hills — and nothing else. " +
    "The child stands at the top with one arm raised, promising to come back. " +
    "There is exactly ONE hill: delete any small green mound under their feet, it is leftover from the old " +
    "blank background. Do NOT crowd the picture with extra bushes, rocks, flowers, clouds, birds or scenery",

  // ── [검수 반려 2026-08-05 · 자연 2차] ───────────────────────────────────────
  // 둥지 네 장은 같은 결함이다: 원본이 인물 옆에 둥지·나뭇가지를 **따로** 그려 놨는데 그걸 소품으로
  //   보존해서, 나무 위 둥지와 별개로 둥지가 하나 더 생겼다. 이야기는 "나무 위 둥지가 기울어
  //   아기 새가 떨어질 것 같다"이므로 아이가 **나무로 올라가 그 둥지에 닿아야** 성립한다.
  "nature.ep0.mid1.a":
    "there is exactly ONE nest in this picture and it is UP IN THE TREE, resting on a branch of the leafy " +
    "tree that leans over the stream. The child has climbed up into the branches beside it and props a forked " +
    "stick under the tilted nest to hold it steady, with the baby birds inside. Never draw a second nest on " +
    "the ground, in the child's hands or anywhere else, and never draw a loose branch floating separately",
  "nature.ep0.mid1.b":
    "there is exactly ONE nest in this picture and it is UP IN THE TREE, on a branch of the leafy tree that " +
    "leans over the stream. The child has climbed up beside it and ties the tilted nest to the branch with a " +
    "green vine, wrapping the vine around branch and nest together. Never draw a second nest on the ground or " +
    "in the child's hands, and never draw a loose branch floating separately",
  "nature.cs5.s1":
    "the child is CLIMBING UP THE TREE, following the swallowtail butterfly that flutters ahead of them, and " +
    "has almost reached the tilted nest on the high branch — one hand stretched toward it, feet braced on the " +
    "trunk and a lower branch. The nest with the baby birds is up there on the branch, the only nest in the " +
    "picture. Never draw a separate loose branch beside the child, and never draw a second nest",
  "nature.cs5.s2":
    "the child has CLIMBED UP INTO THE TREE together with the red squirrel and reached the tilted nest on the " +
    "high branch, and the two of them are wedging a forked stick under the nest to prop it level again. " +
    "The nest with the baby birds sits on the branch — it is the only nest in the picture. Never draw a " +
    "separate loose branch lying beside the child, and never draw a second nest",
  "nature.ep2.obstacle.b":
    "the child LEAPS INTO the deep pile of autumn leaves — body in mid-air over the drift, arms thrown up and " +
    "legs kicked out, leaves bursting upward all around them from the impact. The jump must be readable: " +
    "they are diving into the leaves, not standing beside them",
  "nature.ep2.mid0.b":
    "a big spider web must be clearly visible and easy to read: a wide silvery web strung between two branches " +
    "close to the viewer, its spokes and rings drawn distinctly against the darker background, with the child " +
    "reaching up to borrow a strand of its silk. The web is a main element of the picture, not a faint detail",
  "nature.cs8.s3":
    "the white rabbit SWEEPS the scattered autumn leaves with its own big fluffy tail, using the tail like a " +
    "broom — the tail is low and pressed to the ground, mid-swing, gathering the leaves into a heap with " +
    "little motion lines behind it. The sweeping action must be obvious",
  "nature.ep2.bye0.b":
    "there is no caterpillar and no grub anywhere in this picture — remove it completely. The child simply " +
    "stands under the great autumn tree and waves goodbye with one hand raised",
  // 가족 — 두 장 다 "곰인형을 꺼내려고 미는" 느낌이 없었다.
  //   [재롤 1회] 곰인형이 소파 밑에 없고 앞에 책상이 놓여 틈이 가려졌다. 위치를 못 박는다.
  "family.cs5.s1":
    "there is exactly ONE father. The teddy bear is STUCK IN THE NARROW GAP UNDERNEATH THE SOFA — wedged in " +
    "that shadowy space between the rug and the sofa's underside, with part of it poking out so we can see it " +
    "is under there. The father lies or crouches at one end with his arm thrust into that gap, PUSHING the " +
    "bear along, and the child helps beside him; the pushing effort is readable in their leaning weight and " +
    "braced feet. The bear must never be sitting out in the open on the floor, on the sofa or in someone's " +
    "hands. There is no table, no desk and no other furniture in front of the sofa blocking the gap",
  "family.cs5.s2":
    "the mother and the child are PUSHING the stuck teddy bear out from under the sofa with a broom — the " +
    "broom head is shoved deep into the gap beneath the sofa and the teddy bear is being driven along by it, " +
    "already sliding out into view. The pushing effort must be readable, not a tidy sweeping pose",
  // 성장 — 마스코트 외의 사람이 늘어났다.
  "growth.cs22.s3":
    "there is exactly ONE human being in this picture: the child on the bike. Any other companion must be an " +
    "animal mascot, never another child or grown-up. The child looks straight ahead at a single tree standing " +
    "further up the track with a small red flag near it, riding toward it with their eyes on that tree",

  // ── [검수 반려 2026-08-05 · 배치 2 마법] ────────────────────────────────────
  // cs5 세 장은 같은 결함이다: 위기가 "우는 요정을 웃게 하기"인데 **웃을 요정이 그림에 없다**.
  //   원본 823장부터 없었고(이 파이프라인이 만든 결함이 아니다) 장면 규칙의 "등장인물 수를 세라"가
  //   오히려 그 부재를 보존한다. 요정 생김새는 팔레트 magic.goal.1 helpee가 진실.
  "magic.cs5.s0":
    "the crying little fairy — finger-sized, pale pink bobbed hair, a pale lilac dress, translucent butterfly " +
    "wings — must be in the picture, and the child lifts ONE ENORMOUS bright rainbow that arcs right across " +
    "the whole width of the sky above them and fills the upper half of the frame. The fairy looks up at it and " +
    "begins to smile. The rainbow is the main event of the picture, never a small ribbon off in a corner",
  "magic.cs5.s1":
    "the crying little fairy — finger-sized, pale pink bobbed hair, a pale lilac dress, translucent butterfly " +
    "wings — sits in front of the child and the round owl, and the two of them are CLOWNING to make her laugh: " +
    "the owl hangs upside down from a branch flapping its wings and pulling a silly face while the child pulls " +
    "a funny face too, and the fairy is bursting into a giggle. Something funny must clearly be happening — " +
    "never just the child and the owl standing side by side doing nothing",
  "magic.cs5.s2":
    "the small white baby unicorn leans in and TICKLES the crying little fairy with the tip of its horn, and " +
    "the fairy squirms and laughs. The fairy is finger-sized with pale pink bobbed hair, a pale lilac dress " +
    "and translucent butterfly wings. The child stands beside them laughing. " +
    "CRITICAL: the horn and the pastel mane belong to the UNICORN only — the child is an ordinary child with " +
    "orange-red curly hair and must NEVER be given a horn, a mane, or any other unicorn feature",
  // 물가 두 장 — 카드는 물가를 **빙 돌아가는·바깥에서 길을 찾는** 행동인데 물가에 서 있었다.
  "magic.ep2.mid0.a":
    "the child RUNS ALONG A GRASSY PATH THAT CURVES AROUND THE OUTSIDE OF THE POND, on dry ground well back " +
    "from the water, with the whole pond off to one side so it reads as going the long way around it. " +
    "Do NOT show the child standing at the water's edge or in the water",
  "magic.ep2.mid0.b":
    "the child stands on dry ground OUTSIDE the pond, back from the water's edge, shading their eyes and " +
    "looking ahead at a shorter path that cuts across the grass around the pond. The pond is visible to one " +
    "side. Do NOT show the child standing at the water's edge or in the water",
  // 🔴 "물이 중복되잖아" 재발 — 장면 규칙에 이미 있지만 이 카드에서 뚫렸다. 카드 단위로 다시 막는다.
  "magic.cs8.s2":
    "the green baby dragon stretches its long tail ACROSS THE REAL POND of this scene to make a bridge — one " +
    "end on the near bank, the far end reaching the lily pad out in the middle of the open water — and the " +
    "child steps onto the tail. " +
    // [재롤 1회] "한 개의 물만"이라고 써도 남았다 — 참조에 박힌 그 타원을 모델이 **소품으로 보존**한다.
    //   도형을 이름으로 지목해야 지워진다(nature.ep3.mid1.a에서 같은 교훈: "원형 판"을 이름으로 금지).
    "CRITICAL: in the reference image there is a small flat OVAL POOL of water drawn on the ground under the " +
    "characters, with a rim around it. That oval is NOT a prop — it is leftover from the old blank background. " +
    "DELETE it completely: no oval, no rim, no separate little pool, no puddle anywhere in the foreground. " +
    "There is exactly ONE body of water in this picture, the big pond that fills the scene, and the dragon's " +
    "tail bridges that pond and nothing else",
  "magic.cs8.s3":
    "the child and the wizard grandmother RIDE INSIDE one big floating soap bubble, sitting in it as it drifts " +
    "through the air over the open water toward the lily pad in the middle of the pond. The bubble is large " +
    "enough to hold them both. Do NOT show them standing on the bank merely looking at bubbles",
  // 무지개 두 장 — Q9·Q10 버블이 "무지개 미끄럼틀"·"무지개"를 등장시키는데 그림에 없었다.
  "magic.ep2.rest1.a":
    "a big shimmering RAINBOW SLIDE runs through the picture, spilling out through the open mossy door and " +
    "curving away into the distance. The child leans forward and peers along it toward its far end, following " +
    "it with their gaze. The slide must be clearly drawn and must be the thing the child is looking at",
  "magic.ep2.bye1.a":
    "a big bright RAINBOW arcs across the picture above the pond, and the child waves goodbye toward it with " +
    "one arm raised high. The rainbow must be large, clearly visible and unmistakable",
  // [엑셀 v7 2026-08-04] display의 행동이 바뀐 3장 — 원본이 이제 틀린 순간을 그린다.
  //   나머지 6장은 언덕 세계라 gen_choice_cards.ts의 TARGETS로 굽는다.
  // [재롤 2회] 1롤=개울을 만들어 냄(이 세계엔 물이 없다). 2롤=돌이 구덩이 **옆**에 놓여 건너는 게 아니었다.
  //   형제 카드(mid1.a)와 같은 "낙엽이 잠긴 우묵한 곳"을 가로질러야 한다.
  "nature.ep3.mid1.b":
    "a wide sunken hollow filled with red and gold autumn leaves lies across the hillside, and a line of flat " +
    "stepping stones runs straight THROUGH THE MIDDLE of that leaf hollow from one side to the other. " +
    "The child is HALFWAY ACROSS, standing on a middle stone with leaves surrounding them on BOTH sides, " +
    "one red boot planted and the other foot lifting to the next stone ahead, arms out for balance. " +
    "CRITICAL: no stream, no river, no water anywhere. The stones must sit INSIDE the leaf hollow and the " +
    "child must be surrounded by it, not standing on the rim beside it",
  "nature.cs11.s3":
    "a long green vine hangs across the gap and the squirrel grips it taut with both front paws to hold it " +
    "steady, while the child holds the same vine with both hands and swings across the gap, feet off the " +
    "ground, hair and coat streaming back with speed lines. They are CROSSING BY HOLDING THE VINE — this is " +
    "not tightrope walking and nobody is balancing on top of a rope",
  // ── Q3 목표 카드 (검수 반려 2026-09-01) ──
  // 🔴 편집장 — "별이 창밖에 있어야지, 창밖에 있는 별한테 소원 비는 것처럼"
  "family.goal.6":
    "a cozy child's bedroom at night, seen from inside. A large window fills the upper middle of the " +
    "picture, and BEYOND the glass is the deep blue night sky where the big yellow star hangs high and " +
    "bright, its little white cloud tail curling beneath it and its three small companion stars scattered " +
    "around it in the dark. Its glow spills through the window into the room. The bed and its patchwork " +
    "quilt sit in the lower part of the picture EMPTY and tidy — nothing rests on them. CRITICAL: the star " +
    "is a star in the night sky, OUTSIDE the room, beyond the window. It is NOT in the bedroom, NOT on the " +
    "bed, NOT touching the quilt, the floor or any furniture, and nothing is standing on the bedding. " +
    "The star keeps exactly the plain face-less design it has in the reference: a smooth yellow five-point " +
    "star with a soft highlight. Do NOT give it eyes, a mouth, cheeks or any facial features",
  // 🔴 편집장 — "폭포 자체가 무지개니까 그 위에 무지개는 필요 없어" (원본부터 무지개가 둘이었다)
  "adventure.goal.2":
    "a tall waterfall at the head of the stream, where the FALLING WATER ITSELF is the rainbow: bands of " +
    "red, orange, yellow, green and blue pour straight down the grey rock face and land in a clear pool " +
    "that runs on into the stream in the foreground. Reeds, wildflowers, smooth wet stones and the running " +
    "water fill the banks and foreground. CRITICAL — the reference draws the rainbow TWICE. Remove the " +
    "second one: there is NO arched rainbow, NO bow or curve of colour in front of the falls, and NO white " +
    "cotton cloud puffs at its ends or base. The waterfall is the only rainbow anywhere in this picture. " +
    "Where the water lands there are NO round cartoon cloud puffs — instead the surface breaks into light " +
    "ripples and a little fine spray, drawn as thin curved water lines on the pool, never as a solid white " +
    "cloud shape",
  // 원본이 빈 판 위에 «떠 있는» 자세로 그려 둔 탓에 새 장소에서도 허공에 멈춰 있었다.
  "adventure.goal.3":
    "four torn pieces of an old treasure map lying scattered FLAT on the windy green hilltop grass — one " +
    "caught against a rock, one half-hidden in the tall grass, one pinned under a small stone, one just " +
    "settling onto the ground with a few blades of grass bent under it. Each piece rests on the ground with " +
    "its own small shadow directly beneath it. NOTHING is floating in the air",
  "growth.goal.1":
    "an open notebook resting ON the wooden library table in the foreground: the table top is drawn large " +
    "and clearly, running across the bottom of the picture, and the notebook sits squarely on that wood " +
    "with its lower edge in contact with the surface and a soft shadow spreading from underneath it onto " +
    "the table. A yellow pencil lies ON the open right-hand page, flat against the paper. Behind the table " +
    "the library shelves rise up and fill the rest of the frame. CRITICAL: the notebook is NOT hovering in " +
    "the air, there is NO gap between the notebook and the table, and there is NO white band, halo or " +
    "cut-out edge tracing around the notebook or the pencil — their outline is only the thin drawn ink line",
  "friendship.goal.3":
    "a picnic mat spread flat on the grass of the sports field with the snacks resting ON it — an ice cream " +
    "cone lying on its side on the mat, cookies and wrapped candies set down beside it, a wicker basket at " +
    "the edge of the mat. Every snack touches the mat and casts its own small shadow there. NOTHING hovers " +
    "above the mat",
  // 세로로 긴 문을 정사각에 넣느라 위쪽이 빈 크림색으로 남았다 — 연못 세계를 위까지 채운다.
  "magic.goal.3":
    "the huge old mossy stone door standing at the far bank of the sparkling magic pond, its base sitting " +
    "in the wet mossy stones at the water's edge, chains crossed over it. Behind and ABOVE the door the " +
    "enchanted world continues all the way to the top of the picture — overhanging branches and leaves, " +
    "floating glowing droplets, a bright sky between them. Lily pads and still shining water fill the " +
    "foreground. No empty flat cream space anywhere, least of all above the door",
  "magic.cs11.s1":
    "the unicorn stands with its horn pointed upward and a wide bright rainbow arcs OUT OF THE HORN, sweeping " +
    "up to the top of the castle like a ramp, and the child rides UP along that rainbow, seated on it and " +
    "leaning forward with both arms raised in delight, sparkles trailing behind. The rainbow must clearly " +
    "start at the horn and reach the top — nobody is jumping",
};

type Zone = "day" | "mid" | "midB" | "crisisA" | "crisisB" | "dusk" | "goal";

/**
 * Q3 목표 카드의 **소유 시드** — id → seed.
 *
 * 왜 필요한가: 목표 카드는 `GOAL_PAIR`로 시드에 묶이는데 **일부는 두 시드에서 함께 쓰인다**
 *   (adventure.goal.1 = s0 숲길·s1 시냇가 / magic.goal.0~3 = 회전이라 넷 다 두 시드).
 *   파일은 id당 하나뿐이라 장소도 하나만 가질 수 있다. 먼저 나오는 시드를 소유자로 못 박아
 *   배치를 돌릴 때마다 같은 장소가 나오게 한다(안 그러면 나중 시드가 앞 시드를 덮어쓴다).
 *
 * ⚠️ 소유되지 않은 쪽 시드에서는 그 카드가 **다른 장소**로 뜬다. 5장 10슬롯이 그렇다 —
 *   전 슬롯을 맞추려면 시드 변형 파일(`{id}@s{n}.webp`)과 프런트 배선이 필요한데, **편집장이 기각했다**
 *   (2026-09-01 A안 — DEV-LESSONS 반증·기각 원장). 재제안 금지 — 그 5슬롯이 실제로 아이에게
 *   걸린다는 관찰이 먼저다.
 */
const GOAL_OWNER = new Map<string, number>();
for (let seed = 0; seed < 4; seed++) {
  for (const t of ["adventure", "magic", "family", "friendship", "growth", "nature"]) {
    for (const id of GOAL_PAIR[`${t}.${seed}`] ?? []) if (!GOAL_OWNER.has(id)) GOAL_OWNER.set(id, seed);
  }
}
/**
 * 목표 카드가 day가 아닌 구역을 쓰는 예외 — id → 구역.
 *
 * 🔴 검수 반려 2차(friendship.goal.2) — 모래성이 **나무 아지트 마루 위**에 그려졌다. friendship.1은
 *   아지트에서 시작해 모래밭으로 옮겨 가는 세계라(WORLDS의 mid) 모래성은 모래밭에 있다.
 *   Q3 목표 카드는 «지금 서 있는 곳»이 아니라 «그 목표가 있는 곳»을 그려야 읽힌다 — 대부분은
 *   그 둘이 같아서 day면 되지만, 세계가 도중에 옮겨 가면 갈라진다.
 */
const GOAL_PLACE: Record<string, Zone> = {
  "friendship.goal.2": "mid", // 모래성 = 아지트가 아니라 아래 모래밭
};

/** 이 시드가 소유한 Q3 목표 카드(0~2장). 공유 카드는 앞선 시드가 가져간다. */
function goalCardsOf(theme: string, seed: number): string[] {
  return (GOAL_PAIR[`${theme}.${seed}`] ?? []).filter((id) => GOAL_OWNER.get(id) === seed);
}

/** 세계 하나가 가진 카드 24장 + Q3 목표 카드 + 각 카드가 쓸 앵커 구역. */
function cardsOf(theme: string, seed: number): Array<{ id: string; zone: Zone }> {
  const [csA, csB] = CRISIS[`${theme}.${seed}`];
  const out: Array<{ id: string; zone: Zone }> = [];
  const push = (zone: Zone, ...ids: string[]) => ids.forEach((id) => out.push({ id, zone }));
  push("day", `${theme}.explore.${seed}.a`, `${theme}.explore.${seed}.b`);
  push("day", `${theme}.ep${seed}.obstacle.a`, `${theme}.ep${seed}.obstacle.b`);
  // Q6는 이야기가 움직이는 세계에선 별도 장소(mid). 없으면 day로 떨어진다.
  // Q6는 분기별로 목적지가 다를 수 있다(mid0=A분기 / mid1=B분기). 미저작이면 mid→day로 떨어진다.
  push("mid", `${theme}.ep${seed}.mid0.a`, `${theme}.ep${seed}.mid0.b`);
  push("midB", `${theme}.ep${seed}.mid1.a`, `${theme}.ep${seed}.mid1.b`);
  // Q7: 한 세트의 4장이 같은 위기 = 같은 구역. 화면 짝은 s0↔s2 · s1↔s3 (solutionsForHelper).
  push("crisisA", ...[0, 1, 2, 3].map((j) => `${theme}.cs${csA}.s${j}`));
  push("crisisB", ...[0, 1, 2, 3].map((j) => `${theme}.cs${csB}.s${j}`));
  push("dusk", `${theme}.ep${seed}.rest0.a`, `${theme}.ep${seed}.rest0.b`,
    `${theme}.ep${seed}.rest1.a`, `${theme}.ep${seed}.rest1.b`);
  push("dusk", `${theme}.ep${seed}.bye0.a`, `${theme}.ep${seed}.bye0.b`,
    `${theme}.ep${seed}.bye1.a`, `${theme}.ep${seed}.bye1.b`);
  // Q3 목표 카드 — 배경은 Q2 탐색과 같은 곳(day). 아이가 Q1~Q2에서 보고 있던 그 장소다.
  //   구역을 따로 두는 이유: 기존 24장 계약(570장 배치)을 건드리지 않고 `--zone goal`로만 굽기 위해서다.
  push("goal", ...goalCardsOf(theme, seed));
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
/**
 * 흰 여백의 두께를 **변마다 따로** 잰다(픽셀). 여백이 없으면 전부 0.
 *
 * 왜: 모델이 그림을 **흰 바탕 위 라운드 카드**로 그려 버릴 때가 있다(72장 중 2장, 여백 최대 8%).
 *   "가장자리까지 채워라"는 프롬프트로 두 번 실패했다 → I4대로 후처리로 없앤다.
 *   고정 %로 자르면 여백이 큰 장은 안 지워지고 멀쩡한 장은 내용이 잘린다. 그래서 **재서** 자른다.
 *
 * ⚠️ 2026-08-05 실측 — 예전 판은 네 변을 재고 `Math.min`으로 합쳤다("사방이 함께 비어 있을 때만
 *   여백"). 그런데 실패한 5장 중 4장은 **한 축에만** 흰 띠가 있는 레터박스였다
 *   (family.ep3.bye0.a = 좌우 60px·상하 0). min이 0이 되어 측정이 통째로 무력화되고, 남은 건
 *   기본 2% 절단뿐이라 60px 액자가 그대로 살아 나갔다. 여백은 **변마다 독립**이어야 한다.
 *
 * 대신 "흰 하늘·눈밭을 여백으로 오인"은 다음 두 관문으로 막는다:
 *   ① 액자 판정 — 마주보는 한 쌍이 함께 비었거나(레터박스) 네 모서리 중 3곳 이상이 희어야 액자로 본다.
 *      한쪽 변만 흰 그림(위가 하늘)은 여기서 걸러져 한 픽셀도 자르지 않는다.
 *   ② 상한 16% — 그보다 두꺼우면 여백이 아니라 그림이다.
 * 둥근 모서리는 두께로 안 잡히므로(변은 꽉 찼는데 모서리만 희다) 자른 뒤 모서리를 **다시 확인**하며
 * 깨끗해질 때까지 넓힌다 — 반지름을 계산하지 않고 결과로 판정한다.
 */
type Margins = { t: number; b: number; l: number; r: number };

function whiteMargins(pngPath: string, w: number, h: number): Margins {
  const tmpW = `${pngPath}.m.webp`, tmpP = `${pngPath}.m.ppm`;
  try {
    execFileSync("cwebp", ["-quiet", "-q", "90", pngPath, "-o", tmpW]);
    execFileSync("dwebp", ["-quiet", "-ppm", tmpW, "-o", tmpP]);
    const b = readFileSync(tmpP);
    let p = 0; const f: string[] = [];
    while (f.length < 4) {
      while (b[p] === 0x20 || b[p] === 0x0a || b[p] === 0x0d || b[p] === 0x09) p++;
      if (b[p] === 0x23) { while (b[p] !== 0x0a) p++; continue; }
      const s = p; while (p < b.length && b[p] > 0x20) p++;
      f.push(b.toString("ascii", s, p));
    }
    p++;
    const W = Number(f[1]), H = Number(f[2]), off = p;
    const white = (x: number, y: number) => {
      const i = off + (y * W + x) * 3;
      const mx = Math.max(b[i], b[i + 1], b[i + 2]), mn = Math.min(b[i], b[i + 1], b[i + 2]);
      return mx > 236 && mx - mn < 16;
    };
    // 각 변에서 안쪽으로 들어가며 "그 줄의 90% 이상이 흰색"인 마지막 지점을 찾는다.
    const rowWhite = (y: number) => { let n = 0; for (let x = 0; x < W; x += 4) if (white(x, y)) n++; return n / Math.ceil(W / 4) > 0.9; };
    const colWhite = (x: number) => { let n = 0; for (let y = 0; y < H; y += 4) if (white(x, y)) n++; return n / Math.ceil(H / 4) > 0.9; };
    const lim = Math.floor(Math.min(W, H) * 0.16);   // 16% 넘게 흰 건 여백이 아니라 그림이다
    let t = 0; while (t < lim && rowWhite(t)) t++;
    let b_ = 0; while (b_ < lim && rowWhite(H - 1 - b_)) b_++;
    let l = 0; while (l < lim && colWhite(l)) l++;
    let r = 0; while (r < lim && colWhite(W - 1 - r)) r++;

    // 모서리가 둥근가 — 잘라낸 사각형의 네 귀퉁이 **삼각형**(i+j<=K)을 본다.
    // ⚠️ 정사각 블록으로 재면 안 된다: 둥근 모서리가 남기는 흰 자국은 얇은 삼각형이라
    //   블록의 90%를 절대 못 채운다 → 아직 흰데 "깨끗함"으로 통과한다(2026-08-05 실측,
    //   nature.ep1.mid1.a가 이 오판으로 흰 귀퉁이를 그대로 달고 나갔다).
    const K = Math.max(5, Math.round(Math.min(W, H) * 0.012));
    const cornerWhite = (m: Margins) => {
      const x0 = m.l, y0 = m.t, x1 = W - 1 - m.r, y1 = H - 1 - m.b;
      return ([[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]] as const).map(([ox, oy, sx, sy]) => {
        let n = 0, tot = 0;
        for (let i = 0; i <= K; i++) for (let j = 0; j + i <= K; j++) { tot++; if (white(ox + sx * i, oy + sy * j)) n++; }
        return n / tot >= 0.6;
      });
    };

    // ① 액자인가 — 마주보는 쌍이 함께 비었거나(레터박스) 모서리 3곳 이상이 희거나.
    const paired = (t >= 4 && b_ >= 4) || (l >= 4 && r >= 4);
    const nCorner = cornerWhite({ t: 0, b: 0, l: 0, r: 0 }).filter(Boolean).length;
    if (!paired && nCorner < 3) return { t: 0, b: 0, l: 0, r: 0 };

    // ② 둥근 모서리가 남아 있으면 사방을 함께 넓히며 다시 확인한다.
    const m: Margins = { t, b: b_, l, r };
    while (cornerWhite(m).some(Boolean) && Math.max(m.t, m.b, m.l, m.r) < lim) {
      m.t += 2; m.b += 2; m.l += 2; m.r += 2;
    }
    const k = w / W;
    return { t: Math.round(m.t * k), b: Math.round(m.b * k), l: Math.round(m.l * k), r: Math.round(m.r * k) };
  } catch { return { t: 0, b: 0, l: 0, r: 0 }; }
  finally { execFileSync("rm", ["-f", tmpW, tmpP]); }
}

/**
 * @param minPct 변마다 최소로 잘라낼 비율(생성 직후 0.02 — 잰 여백이 0이어도 얇은 흔적을 턴다).
 *   `--trim`처럼 이미 승인된 그림을 손볼 때는 0을 줘서 **잰 만큼만** 자른다(공연히 확대하지 않는다).
 */
/**
 * 생성 결과의 실제 크기 — **형식을 가정하지 않는다**.
 *
 * 🔴 2026-09-01 실측: 모델이 PNG가 아니라 **JPEG**를 돌려준다. 예전 코드는 PNG IHDR 자리를
 *   그대로 읽어(`readUInt32BE(16)/(20)`) 1024×1024를 `1311×2146767235`로 읽었고, 그 숫자가
 *   cwebp의 `-crop` 인자로 들어가 "Cannot crop picture"로 전량 실패했다. 생성은 성공하고
 *   후처리만 죽는 모양이라 실패 메시지가 원인을 안 가리킨다.
 *   형식을 못 알아보면 크기를 0으로 돌려 **자르기를 건너뛴다** — 틀린 숫자로 자르느니 안 자른다.
 */
function imageSize(b: Buffer): { w: number; h: number } {
  // PNG — 8바이트 시그니처 + 4길이 + 4타입(IHDR) → 폭@16 높이@20 (big-endian)
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  // JPEG — SOF 마커(C0~CF 중 C4·C8·CC 제외)에 높이@+5 폭@+7
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let p = 2;
    while (p + 9 < b.length) {
      if (b[p] !== 0xff) { p++; continue; }
      const m = b[p + 1];
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { p += 2; continue; }
      if (m === 0xda) break; // 스캔 시작 — 여기부터는 마커가 아니라 압축 데이터다
      const len = b.readUInt16BE(p + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        return { w: b.readUInt16BE(p + 7), h: b.readUInt16BE(p + 5) };
      }
      p += 2 + len;
    }
  }
  return { w: 0, h: 0 };
}

function writeWebp(png: Buffer, outPath: string, opts: { minPct?: number; trim?: boolean } = {}) {
  const isPng = png.length > 8 && png.readUInt32BE(0) === 0x89504e47;
  const tmp = `${outPath}.tmp.${isPng ? "png" : "jpg"}`;
  writeFileSync(tmp, png);
  const args = ["-quiet", "-q", "82"];
  const { w, h } = imageSize(png);
  if (opts.trim && w > 0 && h > 0) {
    const m = whiteMargins(tmp, w, h);
    const floorX = Math.round(w * (opts.minPct ?? 0)), floorY = Math.round(h * (opts.minPct ?? 0));
    const l = Math.max(m.l, floorX), r = Math.max(m.r, floorX);
    const t = Math.max(m.t, floorY), b = Math.max(m.b, floorY);
    // 변마다 다르게 자르면 정사각이 깨진다 → 남은 사각형 안에서 가운데를 정사각으로 다시 딴다.
    const cw = w - l - r, ch = h - t - b;
    const s = Math.min(cw, ch);
    if (s > 0 && (l || r || t || b || cw !== ch)) {
      args.push("-crop", String(l + Math.floor((cw - s) / 2)), String(t + Math.floor((ch - s) / 2)), String(s), String(s));
    }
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
  // mid 미저작 세계는 day를 쓴다 — 이야기가 안 움직이는 세계가 대부분이다.
  const w = WORLDS[`${theme}.${seed}`];
  const place = zone === "goal"
    ? (w?.[GOAL_PLACE[id] ?? "day"] ?? w?.day)
    : w?.[zone] ?? (zone === "midB" ? w?.mid : undefined) ?? w?.day;
  if (!place) throw new Error(`${theme}.${seed}.${zone}: WORLDS에 장소 없음`);
  const prompt = zone === "goal"
    ? `${STYLE_ONLY}\n\n` +
      `One reference image is attached. It shows the SUBJECT of this card — a thing, a creature or a person — ` +
      `sitting on a plain empty pastel hill. That hill is filler, not a place.\n\n` +
      `Redraw the SAME SUBJECT, unchanged, in this real place:\n${place}.\n\n` +
      cardContext(theme, id) +
      `Keep from the reference, unchanged: the subject's shape, design, colors, face and expression, and every ` +
      `object it carries or is part of` +
      (NOTES[id] ? `.\n\n` : `, exactly as they are.\n\n`) +
      (NOTES[id]
        ? `IMPORTANT — the reference image gets this subject wrong. Keep the same art style, but draw this ` +
          `instead: ${NOTES[id]}.\n\n`
        : "") +
      `${goalSceneRules(HILL_NATIVE.has(`${theme}.${seed}`))}\n${NO_FRAME}\n${NO_TEXT}`
    : `${STYLE_ONLY}\n\n` +
    `One reference image is attached. It shows a child, sometimes with a companion animal or person, ` +
    `doing something with some props.\n\n` +
    `Redraw it as a single new illustration set in this place:\n${place}.\n\n` +
    cardContext(theme, id) +
    // ⚠️ NOTES가 있는 카드에서는 "동작을 그대로 유지"를 빼야 한다 — 뺴지 않으면 프롬프트가 스스로
    //   모순된다("동작 그대로" vs "이 동작 말고 저걸 그려라"). 실측(2026-08-05 adventure.cs6.s2):
    //   구성만 바꾸는 NOTES는 통과하지만 **자세를 바꾸는** NOTES는 이 문장에 3롤 연속 막혔다.
    `Keep from the reference, unchanged: the child's face and hair, their yellow raincoat and red boots, ` +
    `every companion character, and every prop` +
    (NOTES[id] ? `.\n\n` : `, and exactly what they are all doing.\n\n`) +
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
    `${sceneRules(HILL_NATIVE.has(`${theme}.${seed}`))}\n${NO_FRAME}\n${NO_TEXT}`;
  const png = await callGemini([
    { inlineData: { mimeType: "image/webp", data: readFileSync(selfPath).toString("base64") } },
    { text: prompt },
  ], id);
  // 2% 절단 — 모델이 가끔 옅은 흰 라운드 테두리를 남긴다. 앱은 카드 테두리를 CSS로 그리므로 이중이 된다.
  writeWebp(png, out, { minPct: 0.02, trim: true });
  return `${Math.round(png.length / 1024)}KB`;
}

// ── 실행기 ────────────────────────────────────────────────────────────────────
async function pool<T>(items: T[], n: number, fn: (t: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; await fn(items[k]); }
  }));
}

const ZONES: Zone[] = ["day", "mid", "midB", "crisisA", "crisisB", "dusk", "goal"];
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

/**
 * 이미 적용된 원본에서 흰 액자만 **잘라낸다** — 다시 굽지 않는다.
 *
 * 왜 재생성이 아니라 절단인가: 액자는 그림의 잘못이 아니라 가장자리의 잘못이다. 편집장이 이미
 * 통과시킨 장면을 주사위에 다시 맡기면 멀쩡한 그림까지 바뀐다. 잘라내면 그 그림 그대로 남는다.
 * 결과는 `{id}.new.webp`로 나가고 원본은 --apply 전까지 그대로다.
 */
function trimCards(ids: string[]): Array<{ id: string; before: string; after: string; ok: boolean }> {
  return ids.map((id) => {
    const src = resolve(CARDS, `${id}.webp`);
    if (!existsSync(src)) throw new Error(`원본 없음: ${id}.webp`);
    const tmp = resolve(CARDS, `${id}.trim.png`);
    execFileSync("dwebp", ["-quiet", src, "-o", tmp]);
    const png = readFileSync(tmp);
    const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
    const m = whiteMargins(tmp, w, h);
    execFileSync("rm", ["-f", tmp]);
    const out = resolve(CARDS, `${id}.new.webp`);
    writeWebp(png, out, { trim: true });
    return {
      id,
      before: `${w}x${h}`,
      after: `여백 상${m.t} 하${m.b} 좌${m.l} 우${m.r}`,
      ok: m.t + m.b + m.l + m.r > 0,
    };
  });
}

// ── .new.webp → 원본 교체 ─────────────────────────────────────────────────────
function apply(theme: string, seed: number): number {
  let n = 0;
  for (const c of cardsOf(theme, seed)) {
    // KEEP은 교체하지 않는다 — 이미 구워 둔 .new.webp가 남아 있어도 원본을 덮으면 안 된다
    //   (2026-08-05 철회분처럼 굽고 나서 KEEP에 들어오는 경우가 있다).
    if (KEEP.has(c.id)) continue;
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
/** --all = SELECTED 전부(2026-08-05부터 24세계). 1차 적용분은 .new.webp가 없어 다시 구워지므로,
 *  2차 작업은 --all이 아니라 세계별 --world로 돌린다. */
const ALL: Array<[string, number]> = [...SELECTED].map((k) => {
  const i = k.lastIndexOf(".");
  return [k.slice(0, i), Number(k.slice(i + 1))];
});

const sheetArg = val("sheet");
const applyArg = val("apply");
const worldArg = val("world");
const recropArg = val("recrop");

const trimArg = val("trim");

if (trimArg) {
  // --trim "id,id,…" 또는 --trim <ids 파일>
  const ids = (existsSync(trimArg) ? readFileSync(trimArg, "utf8").split("\n") : trimArg.split(","))
    .map((s) => s.trim()).filter(Boolean);
  for (const r of trimCards(ids)) {
    console.log(`  ${r.ok ? "✂️ " : "⏭️ "} ${r.id} — ${r.ok ? r.after : "흰 액자 없음(그대로 복사)"}`);
  }
  console.log(`\n${ids.length}장 → .new.webp (검수 후 --apply)`);
} else if (recropArg) {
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
    // 세지 말고 물어본다 — 구역이 늘 때마다 곱셈식이 조용히 틀린다(옛 `× 24`가 그랬다).
    const nAll = ALL.reduce((n, [t, s]) => n + cardsOf(t, s).filter((c) => !KEEP.has(c.id)).length, 0);
    const nGoal = ALL.reduce((n, [t, s]) => n + cardsOf(t, s).filter((c) => c.zone === "goal").length, 0);
    console.log(`배경 대상 ${ALL.length}세계 · 카드 ${nAll}장 (랜딩 시연 ${KEEP.size}장 제외) — 그중 Q3 목표 ${nGoal}장`);
    console.log(`Q3 목표만: --all --zone goal`);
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
