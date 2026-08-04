/**
 * gen_appendix_art.ts — 부록 낱말 그림·여정 삽화 생성 파이프라인.
 *
 * 왜: 부록 오른쪽(아이가 손대는 면)에 그림이 0장이라 문제집처럼 읽힌다.
 *    낱말 카드에 그림을 붙이면 **글자를 못 읽는 4세가 소리 말고 두 번째 단서**를 갖는다.
 *
 * 규모: 사전 250개 전부가 아니라 **선택기가 실제로 뽑는 138개**만 굽는다
 *    (배경마다 10개 중 4~6개만 나온다 — 실측 2026-08-04). 도달 불가 112개는 아무도 못 본다.
 *
 * 두 갈래로 그린다 — 도달 138개 중 명사는 43%뿐이라 한 규칙으로는 안 된다:
 *   - **명사** → 사물 단독 스티커 (아이 없음)
 *   - **비명사**(의태어·부사·동사·형용사·감탄사) → **그 아이가 그 모습을 연기**한다
 *     `씰룩`을 물건으로 그릴 수는 없다. 모습은 배우가 있어야 그려진다.
 *
 * 화풍·캐릭터: 새로 정하지 않고 **이미 구운 823장을 승계**한다(`gen_choice_cards.ts` 선례).
 *    앵커 = `nature.cs5.s1.webp` — 흰 다이컷 외곽선 + 파스텔 그라데이션 + 캐논 아이(빨강 곱슬·노란 상의·빨간 장화).
 *    ⚠️ 참조를 붙이기만 하고 프롬프트가 그 캐릭터를 **이름으로 안 부르면 모델이 딴 아이를 지어낸다**
 *       (동료 종 오류 근본원인, DEV-LESSONS). 그래서 프롬프트가 매번 앵커를 명시적으로 가리킨다.
 *
 * 안전: 같은 이름 파일이 이미 있으면 덮지 않고 `{id}.new.webp`로 낸다 → 육안 승인 후 교체.
 *
 * 사용: node scripts/gen_appendix_art.ts [id ...]   (인자 없으면 RECIPES 전부)
 *       GEMINI_API_KEY 필요(.env)
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { execSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const OUT = resolve(ROOT, "public/assets/appendix");
/** 화풍·캐릭터 앵커 — 스티커 외곽선 + 파스텔 배경 + 캐논 아이가 한 장에 다 있다. */
const ANCHOR = resolve(ROOT, "public/assets/choice-cards/nature.cs5.s1.webp");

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

/**
 * 앵커에서 역설계한 화풍 — `gen_choice_cards.ts`의 STYLE과 같은 계열이되
 * **부록 카드용으로 더 비운다**: 낱말 카드는 작게 표시되므로 배경이 복잡하면 주제가 안 읽힌다.
 */
const STYLE =
  `Soft rounded children's-book cartoon illustration with thick clean rounded outlines and flat gentle cel shading. ` +
  `Warm pastel palette. The subject sits on a PLAIN soft pastel gradient background — a flat gradient only, ` +
  `with NO ground, NO green hill, NO horizon line, NO landscape of any kind behind the subject. ` +
  `(The reference image has a green hill; do not copy it. Only its outlines, shading and palette.) ` +
  `The subject has a clean thin white sticker outline around it like a die-cut sticker. Square 1:1 framing, ` +
  `ONE single clear subject centered and large. Keep the background empty — no busy scenery, no extra props. ` +
  `Cheerful, cozy, for ages 4-8. Absolutely no text, no letters, no words, no numbers, no captions anywhere. ` +
  /**
   * 🔴 전역 금지 둘 — 편집장 반려에서 나온 것(2026-08-04). 레시피마다 적지 말고 여기서 한 번에 막는다.
   *  ① **방사형 광선**: `노을빛`에 "빛이 뻗어 나간다"고 썼더니 욱일기 도상이 그대로 나왔다.
   *     어떤 낱말이든 이 구도가 나오면 안 된다.
   *  ② **떠다니는 흰 덩어리**: 여정 삽화의 "낱말 친구"를 흰 덩어리로 그렸더니 유령처럼 보였다
   *     ("일본 느낌 난다" — 편집장). 의인화는 **카드 모양**으로 한다.
   */
  `NEVER draw radiating sunburst rays, beams or light stripes spreading out from a center point. ` +
  `NEVER draw floating pale ghost-like blobs or wisps.`;

/** 비명사 = 아이가 연기한다. 이 문장이 앵커를 이름으로 부른다(참조만 붙이면 딴 아이가 나온다). */
const ACTOR =
  `Use the attached reference image as the guide for BOTH the art style AND the child character design. ` +
  `Keep exactly the same child: red curly hair, yellow top, red rubber boots, same face. `;
/** 명사 = 사물 단독. 아이가 끼어들면 카드에서 주제가 흐려진다. */
const OBJECT =
  `Use the attached reference image ONLY as the guide for art style (outlines, shading, pastel palette, ` +
  `white die-cut sticker outline). Do NOT include the child or any person. `;

type Recipe = { kind: "actor" | "object"; subject: string };

/**
 * 낱말 → 장면. **이 표가 저작물이다.**
 * 뜻풀이를 그대로 옮기지 않는다 — 그림은 "무엇을 하는 순간인가"로 써야 한 장에 담긴다.
 */
const RECIPES: Record<string, Recipe> = {
  // ── 파일럿 프로브 4장 (명사 / 의태어 / 부사 / 여정) ────────────────────
  // ⚠️ "spiral scallop"으로 썼더니 **달팽이 껍데기**가 나왔다(2026-08-04). 가리비는 나선이 아니다 —
  //    모순된 형태어를 주면 모델은 조용히 한쪽을 고른다. 형태는 한 가지로만 지시한다.
  "d-hide-jogae": { kind: "object", subject:
    `a single fan-shaped scallop seashell seen from the front, wide at the top and narrow at the bottom hinge, ` +
    `with straight ridges fanning out from the hinge like a folded paper fan, cream and pale pink; ` +
    `shown large and centered as the only subject; NOT a spiral, NOT a snail shell, NO child, NO people, NO sand` },

  "d-hide-kkeudeok": { kind: "actor", subject:
    `the child nodding their head clearly up and down in agreement, chin tucked down mid-nod, eyes happily closed, ` +
    `a warm agreeing smile, two small curved motion arcs above the head showing the nodding movement; ` +
    `upper body only, centered; NO other characters, NO objects in the hands` },

  // ⚠️ **레시피에 배경을 쓰지 않는다.** 처음엔 "in a wide empty pale-green field"라고 썼더니
  //    STYLE의 "NO ground, NO hill"을 이기고 언덕이 그려졌다(2026-08-04). 레시피가 화풍을 이긴다 —
  //    장소가 뜻에 꼭 필요하면 사물의 **생김새**로 옮겨 쓴다(들판 → 아주 작게, 여백을 크게).
  /**
   * ⚠️ 이 낱말이 규칙 셋을 다 만들었다(2026-08-04, 4롤).
   *  ① "drawn SMALL"로 외로움을 만들면 **카드 크기에서 안 보인다** — 주제는 항상 크게.
   *  ② 크게만 그리면 이번엔 **뜻이 사라진다**("혼자"가 안 읽힌다). 크기와 뜻이 싸우는 낱말이 있다.
   *  ③ 그런 낱말은 사물이 아니라 **아이가 연기**하게 한다 — 외로움은 크기가 아니라 표정·자세가 진다.
   */
  "d-picnic-deonggeureoni": { kind: "actor", subject:
    `the child sitting alone on a small checkered picnic mat, drawn LARGE and filling the frame, knees hugged ` +
    `to the chest, chin resting on the knees, looking off to one side with a quiet wistful expression, ` +
    `completely by themselves with nobody else in the picture; NO other characters, NO animals, NO food, NO props` },

  // ── friendship 파일럿 (나머지) ─────────────────────────────────────────
  "d-hide-sadari": { kind: "object", subject:
    `a wooden ladder standing upright and leaning slightly, drawn LARGE and filling most of the frame, ` +
    `with four or five evenly spaced rungs clearly visible between two side rails, warm honey-brown wood; ` +
    `NO child, NO people, NO tree, NO wall` },

  "d-picnic-onggi": { kind: "actor", subject:
    `the child crouching down in the middle with three small round cute animal friends gathered close around them ` +
    `in a tight little cluster, everyone leaning in shoulder to shoulder and smiling, drawn LARGE filling the frame; ` +
    `the whole group is huddled together in one snug bunch; NO scenery, NO props` },

  "journey-3": { kind: "actor", subject:
    `the child holding one blank rounded card in each hand and bringing the two cards toward each other to ` +
    `match them up, looking back and forth between them with a searching curious face; ` +
    `both cards are completely blank; drawn LARGE; NO white blobs, NO creatures, NO puzzle pieces, NO scenery`, },

  // ── friendship / 놀이터 ────────────────────────────────────────────────
  "d-play-songmaeum": { kind: "actor", subject:
    `the child seen from the front with a calm closed-mouth face, and a large soft pink heart glowing inside ` +
    `their chest showing through as if we can see the feeling hidden inside; one hand resting over the chest; ` +
    `drawn LARGE; NO other characters, NO speech bubble` },
  "d-play-jogon": { kind: "actor", subject:
    `the child leaning in close to a small cute animal friend and speaking very softly, one hand cupped beside ` +
    `the mouth, eyes gently smiling, two or three tiny soft dots trailing from the mouth to show a quiet small voice; ` +
    `drawn LARGE; NO shouting, NO big open mouth, NO scenery` },
  "d-play-ssingssing": { kind: "actor", subject:
    `the child running very fast to the side, body leaning far forward, both legs stretched wide mid-stride, ` +
    `hair blown back, with three long horizontal speed lines trailing behind them; drawn LARGE; NO bicycle, NO scenery` },
  "d-play-golttolhi": { kind: "actor", subject:
    `the child deep in thought, one fist tucked under the chin, brows drawn together in concentration, ` +
    `eyes looking down and to one side, a small spiral of thought dots curling above the head; ` +
    `drawn LARGE, upper body; NO other characters, NO objects` },
  // 🔴 1차: "빛이 뻗어 나간다"고 썼더니 욱일기 도상이 나왔다(반려). 노을은 **해**가 아니라
  //    **하늘의 색층**으로 그린다 — 해 자체를 빼면 광선이 나올 자리가 없다.
  "d-play-noeulbit": { kind: "object", subject:
    `a calm evening sky made of wide soft horizontal layers of color stacked from top to bottom, ` +
    `lavender at the top blending down through pink and peach into a warm coral glow at the bottom, ` +
    `with two or three small flat rounded clouds tinted warm orange drifting across; quiet and gentle; ` +
    `NO sun, NO sun disc, NO rays, NO beams, NO radiating lines, NO child, NO ground`, },

  "d-play-jasingam": { kind: "actor", subject:
    `the child standing tall and proud with both fists raised confidently, chest puffed out, a big bright ` +
    `determined smile, eyes shining, small sparkles popping around the raised fists; drawn LARGE; NO scenery` },

  // ── friendship / 나무 아지트 ───────────────────────────────────────────
  "d-hide-peolleok": { kind: "object", subject:
    `a single bright triangular flag on a pole, the cloth billowing and rippling wide in strong wind with clear ` +
    `deep S-shaped waves along its edge, three curved wind lines beside it; the flag fills most of the frame; ` +
    `NO child, NO people, NO scenery` },
  "d-hide-hudadak": { kind: "actor", subject:
    `the child dashing away in a sudden burst, both feet off the ground, arms pumping, a startled excited face, ` +
    `with a small puff of dust cloud left behind at the take-off point and short motion streaks; ` +
    `drawn LARGE; NO scenery, NO other characters` },
  "d-hide-sareureuk": { kind: "object", subject:
    `a soft cloth curtain sliding gently to one side, its lower edge trailing in a smooth quiet curve, ` +
    `with two thin light motion lines following it; the cloth fills most of the frame; ` +
    `calm quiet feeling; NO child, NO people, NO window frame, NO scenery` },

  // ── friendship / 잔디 운동장 ───────────────────────────────────────────
  "d-field-jandibat": { kind: "object", subject:
    `a thick patch of bright green grass seen close up, many small pointed grass blades standing together, ` +
    `the patch drawn LARGE and filling most of the frame like a soft green cushion; ` +
    `NO child, NO people, NO flowers, NO sky` },
  // 1차: 한 손 들기는 그냥 **인사**로 읽혔다(반려). 뜻이 "망설임 없이 바로"이므로
  //    **주저 없이 내미는 동작**으로 바꾼다 — 손 든 포즈는 다른 낱말과도 겹친다.
  "d-field-seontteut": { kind: "actor", subject:
    `the child stepping forward with one foot and immediately holding out both hands to offer a small round ` +
    `snack to someone off-frame, arms fully extended without hesitation, a bright decisive smile, ` +
    `two short forward motion lines behind the elbows; drawn LARGE; NO raised waving hand, NO scenery`, },

  "d-field-sobok": { kind: "object", subject:
    `a rounded heap of small soft round snacks piled high in a shallow bowl, the pile mounded well above the rim ` +
    `in a plump dome shape, drawn LARGE filling the frame; NO child, NO people, NO table, NO scenery` },
  "d-field-muljulgi": { kind: "object", subject:
    `a single clear stream of blue water pouring in one continuous ribbon from the top of the frame to the bottom, ` +
    `with a few round droplets beside it, drawn LARGE; NO child, NO people, NO tap, NO scenery` },
  "d-field-umjjil": { kind: "actor", subject:
    `the child flinching in surprise, shoulders yanked up to the ears, arms pulled in tight to the body, ` +
    `eyes squeezed shut and head tucked down, two short jagged shock lines on each side; ` +
    `drawn LARGE; NO other characters, NO scenery` },
  "d-field-mulbyeorak": { kind: "actor", subject:
    `the child completely drenched as a big splash of water crashes down over their head from above, ` +
    `water sheeting down the face and arms, hair flattened and dripping, mouth open in a surprised laugh, ` +
    `big round droplets flying outward; drawn LARGE; NO bucket held by anyone, NO scenery` },

  // ── friendship / 소풍 언덕 ─────────────────────────────────────────────
  "d-picnic-dudungsil": { kind: "object", subject:
    `a single round balloon floating gently high, tilted slightly, with a short curled string hanging beneath it ` +
    `and two soft upward arcs under it showing it is drifting up slowly; drawn LARGE; ` +
    `NO child, NO people, NO ground, NO scenery` },
  "d-picnic-antakkapge": { kind: "actor", subject:
    `the child watching with a worried sorry face, eyebrows tilted up in the middle, mouth pressed into a small ` +
    `flat line, both hands clasped together in front of the chest, wanting to help but unable to; ` +
    `drawn LARGE; NO tears, NO other characters, NO scenery` },
  "d-picnic-kkomkkomhi": { kind: "actor", subject:
    `the child inspecting something very closely through a big round magnifying glass held up to one eye, ` +
    `that eye enlarged through the lens, brows lowered in careful attention; drawn LARGE; ` +
    `NO other characters, NO scenery` },
  "d-picnic-hwadeuljjak": { kind: "actor", subject:
    `the child startled badly, whole body jolting backward, both arms flung up and out, eyes wide as saucers, ` +
    `mouth open in a gasp, hair standing up, with four bold spiky burst lines radiating around the head; ` +
    `drawn LARGE; NO other characters, NO scenery` },

  // ── 범용 10 — 어느 책에나 두 개씩 섞인다 ───────────────────────────────
  "u-kungkwang": { kind: "actor", subject:
    `the child with both hands pressed flat over their chest, eyes wide, and a big bold red heart shape ` +
    `bursting outward from the chest with three thick impact lines around it showing a loud heavy pounding; ` +
    `drawn LARGE; NO other characters, NO scenery` },
  "u-dugeun": { kind: "actor", subject:
    `the child with rosy blushing cheeks and a shy delighted smile, both hands held together over the chest, ` +
    `and two small pink hearts floating up beside them showing a fluttery excited feeling; ` +
    `drawn LARGE; NO other characters, NO scenery` },
  "u-ssikssik": { kind: "actor", subject:
    `the child marching forward boldly, one knee lifted high, both arms swinging strongly, chin up, ` +
    `a brave determined grin, small confident motion lines behind; drawn LARGE; NO scenery` },
  "u-salmyeosi": { kind: "actor", subject:
    `the child tiptoeing very quietly on the toes of both feet, leaning forward, one finger raised to the lips ` +
    `in a hush gesture, eyes glancing sideways, moving softly so nobody notices; drawn LARGE; NO scenery` },
  "u-ppudeus": { kind: "actor", subject:
    `the child standing with both hands on their hips, chest lifted, eyes closed in a warm satisfied smile, ` +
    `a soft glow around the chest showing a full happy feeling; drawn LARGE; NO other characters, NO scenery` },
  "u-jumeok": { kind: "actor", subject:
    `the child bowing politely with both hands together in front, head lowered, a warm grateful smile, ` +
    `giving thanks; drawn LARGE; NO other characters, NO gift, NO scenery` },
  "u-bulkkeun": { kind: "actor", subject:
    `the child jumping up in triumph with both arms thrown high in a V, both feet off the ground, ` +
    `eyes shut in a huge joyful open-mouth cheer, bright sparkles bursting around; ` +
    `drawn LARGE; NO other characters, NO scenery` },
  "u-banjjak": { kind: "object", subject:
    `three four-pointed sparkle stars of different sizes clustered together and shining brightly, ` +
    `the biggest one large in the center with soft light rays around it; drawn LARGE filling the frame; ` +
    `NO child, NO people, NO scenery` },
  "u-dahaeng": { kind: "actor", subject:
    `the child carefully placing one single round block on top of a small neat stack, holding just that one block ` +
    `between two fingers, eyes focused on it, taking it one at a time; drawn LARGE; NO scenery` },
  "u-deundeun": { kind: "actor", subject:
    `the child letting out a big relieved breath, one hand patting their own chest, shoulders dropping down ` +
    `and relaxed, eyes closed in a soft reassured smile, one small puff of breath beside the mouth; ` +
    `drawn LARGE; NO other characters, NO scenery` },

  // ── 여정 삽화 5장 — 테마 무관 공통(여정 서사가 이미 6테마 공통이다) ────
  "journey-1": { kind: "actor", subject:
    `the child greeting five small round cute word-creatures with tiny arms and legs who are stepping out of ` +
    `an open picture book one after another in a line, the child crouching with an open welcoming hand and ` +
    `a delighted face; drawn LARGE; the creatures are blank and have no marks on them` },
  "journey-2": { kind: "actor", subject:
    `the child holding one large blank rounded card up beside their ear with both hands and listening closely ` +
    `to it with eyes wide in delight, head tilted toward the card, three tiny sparkles near the card edge; ` +
    `the card is completely blank with nothing on it; drawn LARGE; NO white blobs, NO creatures, NO scenery`, },
  "journey-4": { kind: "actor", subject:
    `the child holding five blank rounded cards spread out in one hand like a fan, the other hand touching ` +
    `their temple as they happily remember, eyes closed in a pleased smile; the cards are completely blank; ` +
    `drawn LARGE; NO white blobs, NO creatures, NO floating shapes, NO scenery`, },
  "journey-5": { kind: "actor", subject:
    `the child sitting close beside a warm grown-up, both looking together at an open picture book on their laps, ` +
    `the child pointing at the page and talking while the grown-up listens with a gentle smile, ` +
    `five small round cute word-creatures nestled cozily around them; drawn LARGE; the creatures are blank` },
};

mkdirSync(OUT, { recursive: true });
if (!existsSync(ANCHOR)) throw new Error(`앵커 없음: ${ANCHOR}`);
const anchorB64 = readFileSync(ANCHOR).toString("base64");

async function gen(id: string, r: Recipe): Promise<string> {
  const lead = r.kind === "actor" ? ACTOR : OBJECT;
  /**
   * ⚠️ 배경 금지를 **맨 끝에 한 번 더** 둔다. STYLE 안에만 두면 앵커의 초록 언덕이 간헐적으로
   *    새어 나온다(덩그러니 실측 2026-08-04 — 같은 규칙인데 어떤 롤은 지키고 어떤 롤은 안 지켰다).
   *    프롬프트 끝 문장이 더 세게 먹는다.
   */
  const prompt = `${STYLE}\n\n${lead}Draw: ${r.subject}.\n\n` +
    `IMPORTANT: the background must be ONLY a flat soft pastel color gradient. ` +
    `No hill, no grass, no ground, no horizon, no sky line, no scenery of any kind.`;
  const t0 = Date.now();
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEY },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [
        { inlineData: { mimeType: "image/webp", data: anchorB64 } },
        { text: prompt },
      ] }],
      generationConfig: { responseModalities: ["IMAGE"] },
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 180)}`);
  const json = await res.json();
  const parts = json?.candidates?.[0]?.content?.parts ?? [];
  const inline = parts.find((p: { inlineData?: { data?: string }; inline_data?: { data?: string } }) =>
    p?.inlineData?.data || p?.inline_data?.data);
  const b64 = inline?.inlineData?.data || inline?.inline_data?.data;
  if (!b64) throw new Error(`이미지 파트 없음 — ${JSON.stringify(json).slice(0, 200)}`);
  // 이미 있으면 덮지 않는다 — 육안 승인 전에 원본이 사라지면 되돌릴 게 없다
  const stem = existsSync(resolve(OUT, `${id}.webp`)) ? `${id}.new` : id;
  const png = resolve(OUT, `${stem}.png`);
  writeFileSync(png, Buffer.from(b64, "base64"));
  execSync(`cwebp -quiet -q 82 -resize 512 512 "${png}" -o "${resolve(OUT, `${stem}.webp`)}"`);
  execSync(`rm -f "${png}"`);
  const kb = Math.round(readFileSync(resolve(OUT, `${stem}.webp`)).length / 1024);
  return `${stem}.webp ${kb}KB ${Date.now() - t0}ms`;
}

const argIds = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const force = process.argv.includes("--force");
const ids = argIds.length ? argIds : Object.keys(RECIPES);
for (const id of ids) {
  const r = RECIPES[id];
  if (!r) { console.log(`❌ ${id}: RECIPES에 없음`); continue; }
  /**
   * ⚠️ **이미 있는 것은 다시 굽지 않는다.** 표 전체를 돌렸더니 이미 육안 승인한 5장까지
   *    다시 굴러 승인본이 날아갔다(2026-08-04). 재생성은 id를 명시하거나 `--force`로만.
   *    (`gen_choice_cards.ts`는 항상 `.new`로 내서 이 사고가 안 났다 — 여기는 신규 자산이라 다르다.)
   */
  if (!argIds.length && !force && existsSync(resolve(OUT, `${id}.webp`))) {
    console.log(`⏭  ${id}: 이미 있음 (다시 구우려면 id 지정 또는 --force)`); continue;
  }
  try { console.log(`✅ ${id}  (${await gen(id, r)})`); }
  catch (e) { console.log(`❌ ${id}: ${(e as Error).message}`); }
}
