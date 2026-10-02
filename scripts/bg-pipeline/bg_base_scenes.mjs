/** 도입(base) 씬 결손분 생성 — adventure 시드2·growth 전 시드 (Stage 0 감사에서 확인된 결손, BACKLOG §선택 반영 배경).
 * 사용: node bg_base_scenes.mjs <sceneKey…>   (sceneKey = adventure-6 | growth-6 | growth-7 | growth-8 | growth-9 | family-5)
 * 씬 번호 6+인 이유: 기존 1~5(질문-순환 플립 자산)를 안 건드리고 SEED_SCENE_MAP이 문자열 키로 참조(클램프 우회).
 * 규격은 goal 파이프라인과 동일: 모바일 flash 3:4 / 데스크탑 flash 16:9 → 2× 업스케일(bg_gen_from_spec.mjs 헤더 참조).
 *
 * 두 모드:
 *  - 기본(신규 장소)     = 참조는 **화풍만**, 장소는 world대로 새로 그린다.
 *  - `keepPlace: true`  = 참조의 **그 방/그 장소를 그대로** 두고 `change`가 말한 것만 바꾼다(시간대 교정 등).
 *    기존 1~5 자산은 챗 스토리보다 먼저 저작돼 이야기와 어긋난 것이 있다 — 방을 새로 그리면 act2/act3
 *    goal 배경(같은 방)과 연속성이 깨지므로 장소 보존이 필수다.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PAGE_MODEL_PRIMARY } from "../../supabase/functions/_shared/imageModels.ts";
const ENV = fileURLToPath(new URL("../../.env", import.meta.url));
const SC = fileURLToPath(new URL("../../public/assets/scenes", import.meta.url));
const key = () => { for (const l of readFileSync(ENV, "utf8").split("\n")) { const m = l.match(/^GEMINI_API_KEY=["']?([^"'\n]+)["']?/); if (m) return m[1]; } throw new Error("no key"); };

const STYLE_BASE = `Children's picture-book BACKGROUND illustration for a kids app (ages 4-8).
Use the SAME flat art style, gentle pastel palette and soft lighting as the attached reference image — but paint a COMPLETELY DIFFERENT PLACE described below (do NOT copy the reference's landscape or objects; only its art style).
This is a calm ESTABLISHING WIDE VIEW of the place — inviting, storybook-cozy, at eye level.
NO people, NO children, NO faces on characters or objects except a smiling sun/moon if the sky is visible. NO text, NO letters, NO numbers anywhere (book covers and spines are plain colours, signs are blank).
Full bleed edge-to-edge, calm and readable behind chat UI.`;

/** keepPlace 모드 — 참조의 장소를 **보존**하고 CHANGE만 반영. (화풍·가구·배치 유지 = act2/act3 연속성 보호) */
const STYLE_KEEP = `Children's picture-book BACKGROUND illustration for a kids app (ages 4-8).
REPAINT THE EXACT SAME PLACE shown in the attached reference image — the same room, the same furniture in the same positions, the same flat art style, line quality and pastel palette. Do NOT invent a different room and do NOT rearrange it.
Change ONLY what the CHANGE note below asks for; everything else must stay as in the reference.
This is a calm ESTABLISHING WIDE VIEW of the place at eye level.
NO people, NO children, NO faces on characters or objects except a smiling moon in the sky. NO text, NO letters, NO numbers anywhere.
Full bleed edge-to-edge, calm and readable behind chat UI.`;

/** 도입 씬 = 그 시드 이야기의 '장소'만 (목표-중립, D2). 팔레트 시드 장소 주석과 1:1. */
export const BASE_SPEC = {
  // adventure 시드2 (초록 언덕) — "바람에 날아온 지도" (bi0=지도 조각 모으기 / bi1=연 되찾기): 바람 부는 초록 언덕.
  /**
   * 🔴 2026-10-01 편집장: 「adventure-6 별로다 아예 이상하다 — **원본 그림을 더 화려하게 만들어서**
   *    다시 굽자. 지금 뒤에 숲이 갑자기 생기고 연이 생겼다가 이상하다」.
   *
   *    왜 그랬나: 종전 world 가 **너무 비어 있었다**(빈 언덕 + 길 + 연 + 덤불 둘). 영상 모델은
   *    빈 화면을 채우려 들기 때문에 5초 동안 **꽃밭과 숲을 새로 그려 넣었고**, 출발(빈 그림)과
   *    도착(가득 찬 화면)이 너무 달라 루프가 깨졌다. 그림이 이미 풍성하면 모델은 **흔들기만** 한다.
   *
   *    ⚠️ `only: "d"` — **데스크톱(16:9)만** 다시 만든다. 폰 세로 그림은 그대로 두는데,
   *       그 그림으로 구운 세로 영상이 이미 합격했기 때문이다(건드리면 둘이 어긋난다).
   */
  "adventure-6": {
    ref: "adventure-1",
    only: "d",
    world: "breezy bright-green rolling grassy hills under a warm sky, RICHLY FILLED edge to edge — a soft winding dirt path climbing up the biggest hill; the whole foreground and the hill slopes are a DENSE wildflower meadow packed with many small colourful blooms and leafy stems in pink, white, yellow, red, blue and purple; many round leafy bushes clustered along both sides and over the hill ridges; a soft line of rounded trees along the far hills so the horizon is never empty; a small colourful diamond kite flying high with a long wavy tail; a smiling sun peeking from a fluffy cloud; a few curved wind swirl-lines; fresh cheerful morning light. No part of the picture may be a large empty flat area of plain grass or plain sky.",
  },
  // growth 시드0 (도서관) — "책 완독 / 나만의 이야기 만들기": 아늑한 어린이 도서관 실내.
  "growth-6": {
    ref: "growth-5",
    world: "a cozy children's library INDOORS — warm wooden bookshelves along the walls filled with colourful plain-covered books (no writing on any spine or cover), a round soft mint-green reading rug in the middle with two plump cushions, a low round table with one open blank book, a big arched window letting in soft golden light, a little potted plant and a warm reading lamp, gentle mint-and-cream pastel palette",
  },
  // growth 시드1 (작은 무대) — "노래 발표 / 춤 발표": 커튼 걷힌 아담한 무대.
  "growth-7": {
    ref: "growth-5",
    world: "a small cozy INDOOR stage for little kids — soft rose-pink curtains tied open at both sides, a warm round spotlight glowing on the empty wooden stage floor, a string of pastel star garlands hanging above, a tiny microphone stand at center stage, a few flat floor cushions for the audience in the soft shadow below, warm honey light, gentle pastel palette",
  },
  // growth 시드2 (미술 교실) — "찰흙 인형 / 그림": 밝은 미술 교실.
  "growth-8": {
    ref: "growth-5",
    world: "a bright cheerful art classroom INDOORS — a wooden easel holding a completely BLANK white canvas, a low craft table with pots of paint in cheerful colours, brushes in a jar and a soft lump of pale clay on a board, big windows with soft daylight, colourful plain aprons hanging on wall hooks (no writing anywhere), a round rug, gentle warm pastel palette",
  },
  // growth 시드3 (자전거 동산) — "두발자전거 / 언덕 끝까지": 완만한 자전거 동산.
  "growth-9": {
    ref: "growth-2",
    world: "a gentle grassy practice hill in a park — a smooth curving light dirt path rolling up the soft green slope, a small cheerful red bicycle with two wheels standing on its kickstand at the bottom of the path (no rider), a tiny triangular pennant flag on a short pole at the hilltop, round bushes, tulips and little flowers, a smiling sun and fluffy clouds, fresh encouraging morning light",
  },
  /**
   * family 시드3(포근한 침대) 도입 — **시간대 교정**(2026-08-05).
   * 챗 첫 비트가 "창밖엔 별들이 유난히 초롱초롱해"(companionPalette senseChat, 시드3)인데 데스크탑
   * `family-5-wide`는 해 뜬 낮 하늘(수평선의 해·새·꽃)이었다 — act2/act3 goal 배경(`family-s3-g*`)은
   * 전부 밤이라 도입만 낮이었다. 모바일 `family-5`도 창 아래쪽이 밝은 노을이라 밤이 약했다.
   * 방·가구·화풍은 그대로 두고 하늘만 밤으로(keepPlace) — 같은 방을 쓰는 act2/act3와 연속성 유지.
   * 데스크탑 참조를 `family-5`(모바일)로 잡는 이유: 구 `family-5-wide`는 방 구성·화풍이 통째로 다른
   * 계열(굵은 아웃라인·다른 가구)이라 참조로 쓰면 그 이탈을 그대로 물려받는다.
   */
  "family-5": {
    ref: "family-5",
    refWide: "family-5",                     // 3:4 원본을 16:9의 참조로 (구 -wide는 화풍 이탈본이라 승계 금지)
    keepPlace: true,
    world: "a cozy child's bedroom at bedtime — a big round window with soft yellow curtains on a dark wooden rod, a small wooden bed with a pastel patchwork quilt, a smiling cream pillow, a mushroom-shaped night lamp glowing on a little wooden stool, a low bookshelf with colourful books and a teddy bear, warm wood floor, a soft cloud-shaped cream rug, tiny stars stencilled on the warm cream walls, drifting sparkles",
    change: "IT IS NIGHT. Through the round window the sky is a deep blue-violet STARRY NIGHT sky — a smiling crescent moon and MANY bright twinkling stars scattered right across the whole window (the stars are the point of this picture), with only a thin warm peach glow left along the very bottom horizon. There is NO sun, NO daylight, NO blue day sky and NO birds. Inside, the room stays warm, cozy and BRIGHT enough to read chat text over — lit by the glowing mushroom night lamp and soft moonlight (do NOT make the room dark, murky or navy).",
    // 데스크탑 1차 렌더가 방을 멀리서 잡아 벽 여백만 넓었다(family-3-wide 등 기존 -wide 도입 씬은 방이 프레임을
    //   가득 채운다) → 프레임 채움·정면·근접을 명시. 코너(양쪽 벽이 보이는 상자 시점) 금지.
    wideNote: "The reference is a tall portrait crop of this room; paint the SAME room as a WIDE 16:9 view. Keep a FLAT front-on view of ONE wall (do NOT show a room corner with two side walls meeting). Come CLOSE — the round window is LARGE and high in the frame and the bed is big in the lower half — and DRESS THE WHOLE WIDTH so no bare wall is left: the same room simply continues out to both edges with more of its own cozy bedtime things (a string of pastel star garland across the wall, a soft toy basket, a small armchair or floor cushion, a potted plant, a few stacked books, a hanging paper moon), and the wooden floor and rug run right out to the left and right edges of the picture.",
  },
  /**
   * friendship 시드0(놀이터) 도입 — **결손 소품 보강**(2026-08-05, 도입 씬 24개 전수 검수).
   * 챗 첫 비트가 "저기 **모래밭**에 처음 보는 친구가 혼자 앉아 있어! **모래성**을 쌓다가 잠시 멈춘 것
   * 같아"(senseChat)인데 모바일·데스크탑 **둘 다 모래밭이 없었다** — 미끄럼틀·그네·잔디뿐이라 아이가
   * "저기"라고 들은 곳이 화면에 없다. 목표 한쪽(친구 웃게 하기)의 후속 비트도 모래성을 딛는다.
   * 두 종횡비 각각을 자기 참조로 둔다(refWide 미지정) — 구도·소품이 이미 서로 달라 승인된 각 화면을
   * 보존하고 모래밭만 더한다.
   */
  "friendship-1": {
    ref: "friendship-1",
    keepPlace: true,
    world: "a sunny grassy park playground — a yellow slide with a blue ladder, a wooden swing set with red seats, a winding sandy path, round green trees and bushes, small smiling flowers, soft green hills, a smiling sun, a pale mint-cream sky",
    change: "ADD A SANDPIT that was missing: a low square SANDBOX with a wooden plank rim, filled with pale golden sand, sitting on the grass in the FOREGROUND off to one side (not dead centre, not overlapping the slide). In the sand sits a HALF-BUILT SANDCASTLE — two little sand towers, one of them clearly unfinished — with a small bucket turned over beside it and a tiny spade stuck in the sand. Keep everything else in the picture exactly as in the reference. NO people.",
    // 모바일 아래 1/4은 스크림·선택지 카드가 덮는다 — 이야기의 무대인 모래밭을 바닥 구석에 두면 안 보인다.
    mobileNote: "Put the sandbox in the middle-lower area of the picture, level with the foot of the slide and WHOLLY inside the frame (do NOT push it into the very bottom corner and do NOT let it run off the edge) — the bottom quarter of this picture is covered by UI, so the sandcastle must sit above that.",
    // 1차 desktop 렌더가 채도를 통째로 빼먹고 해의 광선을 지웠다 → 색·해를 명시적으로 고정.
    wideNote: "Keep the reference's WIDE 16:9 composition and every existing element in place; put the new sandbox in the open grass in the LEFT HALF of the frame but clearly to the RIGHT of the little blue pond, so the WHOLE pond stays visible beside it (the sandbox must not cover, touch or replace the pond) and the swing set stays clear. MATCH THE REFERENCE'S COLOURS EXACTLY — the same fresh saturated greens, and the SAME bright golden-yellow smiling sun WITH its radiating rays (do NOT wash the picture out, do NOT turn the sun into a pale flat circle).",
  },
  /**
   * friendship 시드2(잔디 운동장) — **데스크탑만** 결손 보강(2026-08-05, 같은 검수).
   * 챗 첫 비트가 "저기 **운동장**에 모인 친구들이 팀을 나누고 있어"인데 `friendship-3-wide`에는 골대도
   * 공도 선도 없어 **그냥 빈 들판**이었다(모바일 `friendship-3`에는 골대·공이 있다) → 장소 정체성이
   * 데스크탑에서만 사라진다. 모바일은 정상이라 건드리지 않는다(`only: "d"`).
   */
  "friendship-3": {
    ref: "friendship-3",
    only: "d",                                 // 모바일은 이미 골대·공이 있다 — 재저작 대상 아님
    keepPlace: true,
    world: "a wide grassy sports field at golden hour — rolling green turf, round bushes, small smiling flowers, a warm coral sunset sky with a smiling sun low on the horizon and a few birds",
    change: "ADD THE THINGS THAT MAKE THIS A SPORTS FIELD, which are missing: a white SOCCER GOAL with a net standing on the turf in the mid-distance, seen slightly from the side, and a white-and-black SOCCER BALL resting on the grass a little in front of it. Add one faint pale mown line curving across the turf. Keep the sky, the sun, the bushes, the flowers and the whole composition exactly as in the reference. NO people.",
    wideNote: "Keep the reference's WIDE 16:9 composition; place the goal in the LEFT-of-centre middle ground where the turf is open, clear of the sun (the sun must not sit behind the net), at a size that reads clearly from across a room but leaves the sky and the horizon untouched. MATCH THE REFERENCE'S COLOURS EXACTLY — the same vivid coral-pink sunset sky and saturated greens (do NOT wash the picture out).",
  },
};

async function one(aspect, refFile, prompt, out) {
  const parts = [{ inlineData: { mimeType: "image/webp", data: readFileSync(`${SC}/${refFile}`).toString("base64") } }, { text: prompt }];
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${PAGE_MODEL_PRIMARY}:generateContent`, {
    method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key() },
    body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: aspect } } }),
    signal: AbortSignal.timeout(120000),
  });
  if (!res.ok) { console.error("FAIL", out, res.status, (await res.text()).slice(0, 150)); return; }
  const img = (await res.json())?.candidates?.[0]?.content?.parts?.find((p) => p?.inlineData?.data);
  if (!img) { console.error("FAIL", out, "no image"); return; }
  writeFileSync(out, Buffer.from(img.inlineData.data, "base64"));
  console.log("OK", out);
}

for (const k of process.argv.slice(2)) {
  const spec = BASE_SPEC[k];
  if (!spec) { console.error("no spec for", k); continue; }
  const head = spec.keepPlace
    ? `${STYLE_KEEP}\n\nTHE PLACE (unchanged): ${spec.world}\nCHANGE: ${spec.change}`
    : `${STYLE_BASE}\n\nTHE PLACE TO PAINT: ${spec.world}`;
  // `only: "m"|"d"` — 한쪽 종횡비만 결손인 경우(정상인 쪽을 흔들지 않는다).
  if (spec.only !== "d") await one("3:4", `${spec.ref}.webp`, spec.mobileNote ? `${head}\nFRAMING: ${spec.mobileNote}` : head, `p-${k}-m.png`);
  if (spec.only !== "m") await one("16:9", `${spec.refWide ?? `${spec.ref}-wide`}.webp`, spec.wideNote ? `${head}\nFRAMING: ${spec.wideNote}` : head, `p-${k}-d.png`);
}
console.log("done");
