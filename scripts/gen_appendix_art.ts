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
 *
 * ⚠️ **`npm run typecheck`는 이 파일을 안 본다** — `tsconfig.app.json`의 include가 `["src","api"]`뿐이라
 *    `scripts/`가 통째로 컴파일 그래프 밖이다(2026-09-05 확인). 이 파일을 "typecheck 통과"라고
 *    보고하면 거짓 증거가 된다. 검사하려면 직접:
 *      npx tsc --noEmit --allowImportingTsExtensions --module esnext --target es2022 \
 *        --moduleResolution bundler --strict --skipLibCheck --types node scripts/gen_appendix_art.ts
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { execSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PAGE_MODEL_PRIMARY } from "../supabase/functions/_shared/imageModels.ts";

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
// [모델 상수화 2026-08-30] 자산 생성기가 모델명을 파일마다 박아 두면 런타임을 바꿔도
// 여기가 안 따라온다 — 구 이미지 모델 종료(2026-10-02) 때 12곳이 한꺼번에 죽을 뻔했다
// (DEV-LESSONS W29). 런타임과 같은 상수를 본다. 어느 모델인지는 imageModels.ts가 진실.
const MODEL = PAGE_MODEL_PRIMARY;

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

/**
 * 밀리의 **정본 서명 + 이 리포에서 덧댄 금지어**.
 *
 * 정본 = `~/dev/little-tale-marketing/brand/assets/character/README.md` §프롬프트에 쓰는 영문 서명.
 * 여기 있는 문장은 그 원문 **그대로가 아니다** — 아래 세 조각을 더했다(2026-09-05 실측에서 나온 것):
 *   ① `no shorts` · `no socks showing` — 정본의 금지 목록(레깅스·타이츠·바지)에 없는 옷은
 *      모델이 허용으로 읽어 **반바지가 새어 들어왔다**(1·2롤차 journey-3·5).
 *   ② `the same face as the reference` — 얼굴을 참조에 묶지 않으면 롤마다 다른 아이가 나온다.
 * ⚠️ 이 학습은 **아직 마케팅 리포 README(정본)로 역전파되지 않았다.** 거기서 같은 프롬프트를
 *    쓰면 같은 누출을 다시 겪는다 — 옮길지는 편집장 판단(리포가 다르다).
 *
 * 🔴 **여기를 한국어 요약으로 줄여 쓰면 배우가 갈린다.** 종전엔 `yellow top`이었고,
 *    그래서 여정 삽화가 **후드티(journey-1)·스웨터(journey-2)** 로 나왔다 — 우비도 장화도
 *    안 걸린 채였다(2026-09-05 실물 확인). 시그니처는 «노란 우비 + 빨간 장화»이지 노란 상의가
 *    아니다. 마케팅 리포도 같은 사고를 한 번 겪고 이 서명을 정본으로 세웠다.
 *
 * ⚠️ 맨다리는 **금지어를 붙여야** 지켜진다 — 안 쓰면 모델이 레깅스·타이츠를 입힌다.
 *    시트의 금지 목록(레깅스·타이츠·바지)만으로는 **반바지가 새어 들어왔다**(2026-09-05 1롤차
 *    journey-3·5 — 우비 아래 남색 반바지). 목록에 없는 옷은 모델이 허용으로 읽는다.
 *    그래서 «무엇을 입히지 마라»가 아니라 **«코트 밑단과 장화 사이에 옷이 하나도 없다»** 로 쓴다.
 */
const MILLI =
  `Keep exactly the same child, Milli: SHORT CURLY AUBURN hair (not long, not straight, the hair must ` +
  `not pass her ears), wearing a YELLOW RAINCOAT and RED RAIN BOOTS, and the same face as the reference. ` +
  `Between the hem of her raincoat and the tops of her boots her legs are COMPLETELY BARE with no ` +
  `garment of any kind — no shorts, no trousers, no leggings, no tights, no socks showing. `;

/**
 * 여정 삽화 전용 앵커 — **정면·전신·맨다리**라 시그니처가 한 장에 다 보인다.
 * 브랜드 시트가 밀리의 원본으로 지목한 그림이기도 하다(마케팅 README의 `milli-cut.png` 원본 참조).
 * 종전 전역 앵커(`nature.cs5.s1`)는 *옆모습 + 나무·시내 가득*이라 포즈와 배경이 딸려 나왔다.
 *
 * ⚠️ **이 앵커도 맨다리의 완벽한 예시는 아니다** — 우비 밑단과 장화 사이에 남색 조각이 남아 있다
 *    (900px 확대로 확인, 2026-09-05 reviewer 지적). 반바지 누출의 근원이 여기다. 그래서 맨다리는
 *    앵커가 아니라 **`MILLI`의 금지어가 지킨다** — 그 문장을 지우면 앵커가 다시 이긴다.
 */
const JOURNEY_ANCHOR = "assets/choice-cards/growth.celebrate.1.webp";

/**
 * 낱말 친구 다섯 = **조각색 카드**(편집장 판정 2026-09-05, 결정 2-A).
 *
 * 색과 순서는 부록이 화면에서 실제로 쓰는 조각색이다 — `src/lib/rewardPieces.ts`의 `SCENE_TOKENS`
 * (무지개 순 `--primary` 빨 → `--peach` 주 → `--gold` 노 → `--mint` 초 → `--sky` 파).
 * 그림과 화면이 같은 다섯 색을 말한다.
 *
 * 🔴 **흰 덩어리로 그리면 유령이 된다.** 종전 journey-1·5가 그랬고, 이건 STYLE이 전역으로 금지한
 *    바로 그 도상이다("일본 느낌 난다" — 편집장 반려 2026-08-04). 레시피가 `word-creatures`를
 *    요구해 전역 금지를 이겼다. 의인화는 **카드 모양**으로 한다(브랜드 시트의 규칙이고,
 *    부록이 실제로 다루는 물건도 «낱말 조각»이다).
 */
const WORD_CARDS =
  `five small rounded word-cards, each one a different soft pastel colour in this order — coral red, ` +
  `peach orange, warm gold, mint green and sky blue; each card is a solid coloured rounded card with ` +
  `two tiny dot eyes and a small smile, and is completely blank otherwise with no letters, no marks ` +
  `and no numbers; they are NOT white, NOT pale, NOT ghosts, NOT blobs, NOT wisps`;

/** 비명사 = 아이가 연기한다. 이 문장이 앵커를 이름으로 부른다(참조만 붙이면 딴 아이가 나온다). */
const ACTOR =
  `Use the attached reference image as the guide for BOTH the art style AND the child character design. ` +
  MILLI +
  /**
   * ⚠️ **참조에서 가져올 것을 좁힌다** — 2026-08-04 실측으로 추가.
   *
   * "art style"만 말하면 모델이 그 안에 **포즈·배경·구도**까지 넣어 읽는다. 앵커
   * (`nature.cs5.s1.webp`)는 *서서 팔을 올려 위를 보는 아이 + 녹색 언덕 + 지평선*인데,
   * `journey-2`가 하필 그 포즈("카드를 귀 옆으로 **올려** 들고 고개를 기울임")라 앵커를
   * 가장 세게 끌어왔다 → **3롤 연속** 언덕이 딸려 나왔다(STYLE의 `NO green hill`을 이기고).
   * 나머지 4장은 포즈가 달라(웅크림·가슴 높이·눈 감음·앉아서) 같은 사고가 안 났다.
   *
   * 그래서 **무엇을 베끼지 말지**를 이름으로 부른다 — 금지어를 더 쌓는 것보다 이게 먹는다.
   */
  `Take from the reference ONLY the character's appearance and the drawing style. ` +
  `IGNORE the reference's pose, its background, its ground and its composition completely. `;
/**
 * 화면을 꽉 채우는 그림(하늘·눈밭 같은 **현상**) = **스티커 테두리를 두르지 않는다.**
 * 사물은 오려낸 스티커가 맞지만, 하늘을 오려내면 **흰 액자**가 생겨서 그것만 눈에 띈다
 * (편집장 지적 2026-08-04: "그냥 하얀색 edge가 나와서 이상한 거야").
 */
const FILL =
  `Use the attached reference image ONLY as the guide for art style (outlines, shading, pastel palette). ` +
  `This artwork FILLS the entire square edge to edge with no border of any kind. ` +
  `Do NOT draw a white sticker outline, do NOT draw a die-cut edge, do NOT leave any margin or frame. ` +
  `Do NOT include the child or any person. `;

/** 명사 = 사물 단독. 아이가 끼어들면 카드에서 주제가 흐려진다. */
const OBJECT =
  `Use the attached reference image ONLY as the guide for art style (outlines, shading, pastel palette, ` +
  `white die-cut sticker outline). Do NOT include the child or any person. `;

/**
 * `anchor` = 이 레시피만 다른 참조를 쓴다(`public/` 기준 상대경로). 안 쓰면 전역 `ANCHOR`.
 *
 * 🔴 **전역 앵커를 갈지 않는 이유**: 이미 구운 낱말 그림 138장이 `nature.cs5.s1`로 나왔고
 *    실물 확인 결과 온모델이다(2026-09-05). 전역을 갈면 앞으로 한 장만 다시 구울 때
 *    **형제 137장과 다른 참조**가 걸린다. 갈림이 필요한 건 여정 삽화 4장뿐이라 거기만 연다.
 */
type Recipe = { kind: "actor" | "object" | "fill"; subject: string; anchor?: string };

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

  /**
   * ⚠️ 카드를 백지로 두면 «글자 쌓기»가 안 읽힌다 — 종전본은 흰 종이 두 장이라 무엇을 하는
   *    판인지 그림만 봐서는 알 수 없었다. 조각색을 입히면 화면의 조각과 같은 물건이 된다.
   *    얼굴 대칭을 못박는 것도 종전본 결함(눈·눈썹 짝짝이)에서 나왔다.
   *
   * ⚠️ **자세를 못박는다** — 안 쓰면 모델이 양반다리를 고르고, 그러면 장화 둘이 겹쳐 붉은 덩어리가
   *    된다(2026-09-05 2롤차 실측). 서 있으면 장화가 둘로 갈려 시그니처가 산다.
   */
  "journey-3": { kind: "actor", anchor: JOURNEY_ANCHOR, subject:
    `the child STANDING upright with both feet flat on nothing and slightly apart, each red rain boot ` +
    `drawn as its own separate boot; holding one rounded word-card in each hand and bringing the two cards toward each other to ` +
    `match them up, looking back and forth between them with a searching curious face; ` +
    `the left card is coral red and the right card is sky blue, both solid coloured and completely blank ` +
    `with no letters; the face is symmetrical with both eyes the same size and on the same level, and the ` +
    `expression is warm and curious with a small open smile — NOT frowning, NOT sullen; ` +
    `drawn LARGE; NO white blobs, NO creatures, NO puzzle pieces, NO scenery`, },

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

  // 1차: 천 조각만 그렸더니 **스치며 지나간다**가 안 읽혔다(반려·내가 먼저 표시했던 것).
  "d-hide-sareureuk": { kind: "actor", subject:
    `the child gently drawing a soft blanket sideways off a bed with one hand, the fabric flowing smoothly ` +
    `past in one long quiet curve, the child watching it slide with a soft calm face and a finger of the ` +
    `other hand raised to the lips to stay quiet; drawn LARGE; NO scenery` },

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
  "journey-1": { kind: "actor", anchor: JOURNEY_ANCHOR, subject:
    `the child greeting ${WORD_CARDS}; the five cards have tiny arms and legs and are stepping out of ` +
    `an open picture book one after another in a line, and the child is crouching beside the book with an ` +
    `open welcoming hand and a delighted face; drawn LARGE; NO scenery` },
  /**
   * ⚠️ **앉은 자세를 명시한다.** 자세를 안 쓰면 모델이 앵커의 *서서 걷는* 포즈를 가져오고,
   *    발이 땅에 닿아야 하니 **언덕까지 같이 그린다**(3롤 연속 실측 2026-08-04).
   *    승인본 512도 앉은 그림이었다 — 자세를 못박아 그 상태로 되돌린다.
   */
  "journey-2": { kind: "actor", anchor: JOURNEY_ANCHOR, subject:
    `the child SITTING cross-legged on nothing, holding one large MINT GREEN rounded word-card up beside ` +
    `their ear with both hands and listening closely to it with eyes wide in delight, head tilted toward ` +
    `the card, three tiny sparkles near the card edge; the card is a solid mint green card, completely ` +
    `blank with no letters on it; the card is held out beside the ear and must NOT cover the face — ` +
    `both eyes are fully visible; her two red rain boots rest side by side in front of her as two ` +
    `separate boots that do not cross or overlap each other; drawn LARGE; ` +
    `NO white blobs, NO creatures, NO scenery, NO ground or hill under the child`, },
  "journey-4": { kind: "actor", subject:
    `the child holding five blank rounded cards spread out in one hand like a fan, the other hand touching ` +
    `their temple as they happily remember, eyes closed in a pleased smile; the cards are completely blank; ` +
    `drawn LARGE; NO white blobs, NO creatures, NO floating shapes, NO scenery`, },
  /**
   * ⚠️ 어른은 **브랜드 시트의 «엄마»** 다(편집장 판정 2026-09-05, 결정 3-A). 종전본은 주황 스웨터에
   *    청바지라 시트(노란 가디건·민트 원피스)와 어긋났고, 아이도 장화가 아니라 운동화를 신었다.
   *    시트 원문 = 마케팅 README §프롬프트에 쓰는 영문 서명.
   */
  "journey-5": { kind: "actor", anchor: JOURNEY_ANCHOR, subject:
    `the child sitting close beside Mom, both looking together at an open picture book on their laps, ` +
    `the child pointing at the page and talking while Mom listens with a gentle smile; ` +
    `Mom has SHOULDER-LENGTH WAVY BROWN hair (reaching her shoulders, not a short bob) and wears a ` +
    `YELLOW CARDIGAN over a MINT DRESS with PALE YELLOW FLAT SHOES — an adult never wears the child's ` +
    `red rain boots; tucked in close against the two of them, leaning on their shoulders and resting in ` +
    `their laps so that every card TOUCHES them, are ${WORD_CARDS}; all five cards are fully visible and ` +
    `none is hidden behind the book; the whole group is one single snug cluster with nothing floating ` +
    `apart in the corners; the child's raincoat covers her hips and NOTHING else is worn under it — ` +
    `no shorts and no trousers are visible where she sits; drawn LARGE; NO scenery` },

  // ══ 나머지 5테마 104장 ═══════════════════════════════════════════════════
  // 규칙(파일럿에서 나온 것): 명사=사물 단독 · 비명사=아이가 연기 · 주제는 항상 크게 ·
  //   레시피에 배경 금지 · 모순된 형태어 금지 · 광선/흰덩어리는 STYLE이 전역으로 막는다.

  // ── nature ────────────────────────────────────────────────────────────
  "n-stream-sinaetmul": { kind: "object", subject: `a narrow winding stream of clear blue water seen from above, with a few smooth grey pebbles along its edge, drawn LARGE filling the frame; NO child, NO trees` },
  "n-stream-dungji": { kind: "object", subject: `a round woven twig nest holding three small pale-blue eggs, drawn LARGE; NO child, NO branch, NO bird` },
  "n-stream-jilpeok": { kind: "actor", subject: `the child pulling one red boot up out of thick brown mud with effort, the mud stretching and clinging to the sole, a surprised open-mouth grin; drawn LARGE; NO scenery` },
  "n-stream-clover": { kind: "object", subject: `a single green clover with exactly FOUR heart-shaped leaflets around one center, drawn LARGE; exactly four leaves, NOT three, NO child, NO grass` },
  // [분기 사전 2026-08-04] 네잎클로버·둥지가 분기 전용이 되면서 풀에서 빠지자
  //   결정론 선택기가 이 둘을 새로 뽑기 시작했다 — 사전 풀이 바뀌면 도달 낱말이 바뀐다.
  "n-stream-aseul": { kind: "actor", subject: `the child balancing on ONE stepping stone in the middle of water, both arms stretched wide out to the sides, body tilted, one foot lifted, a wobbly worried-but-excited face; drawn LARGE; NO scenery, NO other stones` },
  "n-stream-pulsup": { kind: "object", subject: `a dense thick clump of tall green grass blades growing close together, taller in the middle, drawn LARGE filling the frame; NO child, NO flowers, NO ground` },
  "n-stream-doldari": { kind: "object", subject: `a row of five flat grey stepping stones laid across blue water in a line, drawn LARGE; NO child, NO bank, NO trees` },
  "n-stream-chalbang": { kind: "actor", subject: `the child stomping both boots down into shallow water, round water droplets bursting up in a ring around the feet, a delighted face; drawn LARGE; NO scenery` },
  "n-flower-pallang": { kind: "object", subject: `a single light pink flower petal tumbling in the air, tilted, with three curved motion arcs trailing behind it showing it fluttering; drawn LARGE; NO child, NO flower, NO scenery` },
  "n-flower-holssi": { kind: "object", subject: `one dandelion seed with a fine white feathery parachute on a thin stalk, drawn LARGE and centered; NO child, NO flower head, NO scenery` },
  "n-flower-kkambak": { kind: "object", subject: `a small round firefly with a glowing yellow tail, and beside it the same firefly with the tail dark, showing the light going on and off; drawn LARGE; NO child, NO rays, NO scenery` },
  "n-flower-domuji": { kind: "actor", subject: `the child pulling hard on a rope with both hands and leaning way back, feet braced, face scrunched with effort but nothing budging; drawn LARGE; NO scenery` },
  "n-tree-dotori": { kind: "object", subject: `a single acorn with a textured brown cap and a smooth tan body, drawn LARGE and centered; NO child, NO leaves, NO scenery` },
  "n-tree-danpungip": { kind: "object", subject: `a single maple leaf with five pointed lobes, deep red fading to orange, veins visible, drawn LARGE; NO child, NO branch, NO pile` },
  "n-tree-sagak": { kind: "actor", subject: `the child sweeping one open hand across a tuft of tall dry golden grass, thin crisp stroke lines where the hand brushes through; drawn LARGE; NO scenery` },
  "n-tree-hooljjeok": { kind: "actor", subject: `the child crying quietly with the nose sniffling, one hand wiping under the nose, eyes squeezed shut, two small tear drops on the cheeks; drawn LARGE; NO scenery` },
  "n-tree-allokdallok": { kind: "object", subject: `a cheerful cluster of many round dots in lots of different colors packed together, drawn LARGE filling the frame; NO child, NO scenery` },
  "n-tree-basarak": { kind: "actor", subject: `the child pressing one boot down into a heap of dry brown leaves, leaves crackling and popping up around the foot with short jagged marks; drawn LARGE; NO scenery` },
  "n-hill-goseumdochi": { kind: "object", subject: `a small round hedgehog with a back covered in short brown spines and a tiny pointed face, drawn LARGE; NO child, NO scenery` },
  "n-hill-deomi": { kind: "object", subject: `a big mounded pile of fallen leaves in red, orange and yellow heaped together, drawn LARGE filling the frame; NO child, NO tree, NO ground` },
  "n-hill-jjallang": { kind: "object", subject: `two small round golden bells hanging together on a ring, tilted mid-swing, with short curved sound marks beside them; drawn LARGE; NO child, NO scenery` },
  "n-hill-jjogeuryeo": { kind: "actor", subject: `the child squatting down low with both knees bent up and arms resting on the knees, looking down at the ground; drawn LARGE; NO scenery` },
  "n-hill-subuki": { kind: "object", subject: `a small wooden bowl heaped very high with brown acorns, the pile mounded far above the rim in a tall dome; drawn LARGE; NO child, NO table` },

  // ── adventure ─────────────────────────────────────────────────────────
  "a-forest-tokkine": { kind: "object", subject: `three cute white rabbits of different sizes sitting close together as a family group, drawn LARGE; NO child, NO burrow, NO scenery` },
  "a-forest-joyakdol": { kind: "object", subject: `three smooth round grey pebbles stacked into a small tower, drawn LARGE and centered; NO child, NO water, NO scenery` },
  "a-forest-poksin": { kind: "actor", subject: `the child pressing one open hand down into a plump fluffy cushion, a soft round dent forming under the palm, a pleased face; drawn LARGE; NO scenery` },
  "a-forest-dagagan": { kind: "actor", subject: `the child walking toward something ahead with one arm reaching forward, seen from the side mid-step, two small footprint marks behind the heels; drawn LARGE; NO scenery` },
  "a-forest-iyagi": { kind: "object", subject: `an open picture book lying flat with a completely blank rounded speech bubble rising above it; the book pages and the bubble are entirely blank with nothing written; drawn LARGE; NO child` },
  "a-stream-namutip": { kind: "object", subject: `a single green leaf with a clear central vein and side veins, gently curved, drawn LARGE and centered; NO child, NO branch, NO scenery` },
  "a-stream-kwaaa": { kind: "object", subject: `a strong waterfall of blue water gushing straight down with a big white foamy splash at the bottom, drawn LARGE; NO child, NO cliff, NO scenery` },
  "a-stream-mujigae": { kind: "object", subject: `a wide seven-colour rainbow arc with clean rounded bands, drawn LARGE filling the frame; NO child, NO ground, NO sun, NO rays` },
  "a-stream-mulgogi": { kind: "object", subject: `a single cute round orange fish seen from the side with fins and a tail, small bubbles beside its mouth, drawn LARGE; NO child, NO bowl, NO scenery` },
  "a-stream-jangnan": { kind: "actor", subject: `the child making a playful mischievous face, tongue sticking out, both hands up beside the head wiggling the fingers; drawn LARGE; NO scenery` },
  "a-stream-ikkeureo": { kind: "actor", subject: `the child walking ahead while gently holding the paw of a small cute animal and looking back at it over the shoulder, leading it along; drawn LARGE; NO scenery` },
  "a-hill-dallideon": { kind: "actor", subject: `the child running hard, body leaning forward, both feet off the ground mid-stride, arms pumping, hair blown back; drawn LARGE; NO speed lines behind, NO scenery` },
  "a-hill-mindeulle": { kind: "object", subject: `a dandelion plant with one bright yellow flower on one stalk and one round white seed head on another stalk beside it, drawn LARGE; NO child, NO scenery` },
  "a-hill-saehayake": { kind: "object", subject: `a thick drift of pure white dandelion fluff filling the whole frame, countless soft white tufts packed together, everything very white; NO child, NO ground` },
  "a-hill-budeureoun": { kind: "actor", subject: `the child stroking the fluffy fur of a small cute animal with one flat open hand, eyes gently closed with a soft smile; drawn LARGE; NO scenery` },
  "a-hill-jogakdeul": { kind: "object", subject: `four blank rounded pieces of one broken shape lying apart from each other with gaps between them; every piece is completely blank with nothing on it; drawn LARGE; NO child` },
  "a-cave-eoreun": { kind: "object", subject: `a wobbly pale reflection of light rippling on a dark blue-grey surface, the shape blurred and wavering at its edges; drawn LARGE; NO child, NO rays, NO ghost shapes` },
  "a-cave-deureoseon": { kind: "actor", subject: `the child stepping through a rounded stone archway, one foot already inside past the arch and one still outside, holding the edge of the arch; drawn LARGE; NO scenery beyond the arch` },
  "a-cave-chajanael": { kind: "actor", subject: `the child holding one shiny stone up high in a triumphant fist and pointing at it with the other hand, mouth open in delight; drawn LARGE; NO scenery` },
  "a-cave-banjjakdol": { kind: "object", subject: `a single faceted crystal stone glowing pale blue, with three small four-pointed sparkles beside it; drawn LARGE; NO child, NO rays, NO scenery` },

  // ── magic ─────────────────────────────────────────────────────────────
  "m-forest-kkareureu": { kind: "actor", subject: `the child laughing very hard, head tipped back, mouth wide open, eyes squeezed shut in happy arcs, both hands on the belly; drawn LARGE; NO scenery` },
  "m-forest-jaetbit": { kind: "object", subject: `a large soft rounded cloud shape in a dull ashy grey, colour drained and flat, drawn LARGE filling the frame; NO child, NO rain, NO scenery` },
  "m-forest-ssilluk": { kind: "actor", subject: `a close view of the child's face with just one corner of the mouth tugged up crookedly to one side, the rest of the face still, one small curved motion arc beside that corner; drawn LARGE; NO scenery` },
  "m-forest-byeolgaru": { kind: "object", subject: `a fine sprinkle of tiny golden star-shaped specks pouring downward in a narrow stream, drawn LARGE; NO child, NO hand, NO rays, NO scenery` },
  "m-forest-ipkkori": { kind: "actor", subject: `a close view of the child's face with a wide happy smile where BOTH corners of the mouth curve clearly upward, cheeks rounded; drawn LARGE; NO scenery` },
  "m-tower-changteok": { kind: "object", subject: `a wooden window ledge seen from the side with one small potted plant standing on it, drawn LARGE; NO child, NO view through the window, NO scenery` },
  "m-tower-gijigae": { kind: "actor", subject: `the child stretching both arms straight up high and arching the back, mouth open in a big yawn, eyes shut; drawn LARGE; NO scenery` },
  "m-tower-sareureu": { kind: "object", subject: `a tied ribbon bow coming undone by itself, the loops loosening and the ends sliding apart in smooth soft curves; drawn LARGE; NO child, NO gift box, NO scenery` },
  "m-tower-meokgureum": { kind: "object", subject: `one heavy dark blue-grey rain cloud with a lumpy rounded underside, drawn LARGE filling the frame; NO child, NO lightning, NO scenery` },
  "m-pond-kkubeok": { kind: "object", subject: `a flower fast asleep on its stem, the closed bud nodding forward and down as if dozing, two small leaves drooping softly at its sides; drawn LARGE; NO child, NO pot, NO scenery` },
  "m-pond-hangaunde": { kind: "object", subject: `a round green lily pad floating with one small pink flower sitting exactly at its centre point, the flower perfectly in the middle; drawn LARGE; NO child, NO pond edge` },
  "m-pond-mungori": { kind: "object", subject: `a round brass door-pull ring mounted on a wooden door panel, drawn LARGE and centered; NO child, NO room, NO scenery` },
  "m-pond-munteum": { kind: "object", subject: `a wooden door standing slightly ajar with a narrow bright warm gap of light showing between the door edge and its frame; drawn LARGE; NO child, NO rays, NO room behind` },
  "m-pond-ikki": { kind: "object", subject: `a rounded grey stone with soft green moss growing in patches over its top, drawn LARGE; NO child, NO ground, NO scenery` },
  "m-castle-simsul": { kind: "actor", subject: `the child sulking with arms folded tightly across the chest, cheeks puffed out, lower lip pushed forward, eyebrows pulled down; drawn LARGE; NO scenery` },
  "m-castle-seongbyeok": { kind: "object", subject: `a tall thick castle wall of stacked stone blocks with square battlements along the top, drawn LARGE filling the frame; NO child, NO gate, NO scenery` },
  "m-castle-mikkeul": { kind: "actor", subject: `the child slipping, both feet skidding out forward, arms windmilling wide to keep balance, an alarmed open-mouth face; drawn LARGE; NO scenery` },
  "m-castle-mokdori": { kind: "object", subject: `a soft chunky knitted scarf coiled into a loose loop with fringed ends, drawn LARGE; NO child, NO scenery` },
  "m-castle-kkamkkam": { kind: "actor", subject: `the child pressing both palms flat over the eyes so nothing can be seen at all, head tucked slightly down, mouth in a small uncertain line; drawn LARGE; NO scenery` },

  // ── family ────────────────────────────────────────────────────────────
  "f-sofa-pangpare": { kind: "object", subject: `a golden curved trumpet horn tilted upward with small colourful confetti bits bursting from its bell; drawn LARGE; NO child, NO rays, NO scenery` },

  /**
   * v1(하늘 색층)이 뜻에는 맞았고, 이상해 보인 것은 **흰 다이컷 테두리**였다
   * (편집장 2026-08-04). 하늘처럼 화면을 채우는 현상에 스티커 외곽선을 두르면 흰 액자가 된다.
   * → 개념은 v1 그대로, `kind: "fill"`로 테두리만 걷는다. (창틀 시도 v3는 폐기 — 더 나빠졌다.)
   */
  "f-sofa-jeonyeokbit": { kind: "fill", subject:
    `an evening sky filling the whole picture, made of wide soft horizontal bands of colour stacked from ` +
    `top to bottom, deep lavender blending down through rose into a warm coral and amber glow at the bottom, ` +
    `with three small flat rounded clouds tinted warm orange drifting across; calm and quiet; ` +
    `NO sun, NO sun disc, NO rays, NO beams, NO child, NO ground, NO horizon line` },
  "f-sofa-jeobeok": { kind: "actor", subject: `the child walking with big heavy deliberate steps, one leg raised high mid-stride and planted firmly, two dark footprint marks left behind; drawn LARGE; NO scenery` },
  "f-sofa-ppiik": { kind: "object", subject: `a round balloon with its neck pinched between two fingertips and a thin stream of air escaping from the opening, three small wavy marks at the neck; drawn LARGE; NO child's face, NO scenery` },
  "f-sofa-kkomjjak": { kind: "actor", subject: `the child frozen completely still, body stiff and upright, both arms locked straight down at the sides, eyes wide open, not moving at all; drawn LARGE; NO motion lines, NO scenery` },
  "f-sofa-pposong": { kind: "object", subject: `a thick fluffy folded towel, dry and puffy with a soft rounded edge, drawn LARGE; NO child, NO water, NO scenery` },
  "f-kitchen-daerong": { kind: "object", subject: `a small round ornament hanging from a short string and swaying to one side, with two curved motion arcs beside it; drawn LARGE; NO child, NO ceiling, NO scenery` },
  "f-kitchen-banjuk": { kind: "object", subject: `a smooth ball of pale dough resting in a shallow mixing bowl, the dough soft and rounded; drawn LARGE; NO child, NO table, NO scenery` },
  "f-kitchen-apchima": { kind: "object", subject: `a cheerful apron with a neck loop, two waist ties and a front pocket, laid out flat; drawn LARGE; NO child wearing it, NO scenery` },
  "f-kitchen-noreut": { kind: "object", subject: `three round cookies baked to an even golden-brown, warm and appetising, drawn LARGE; NO child, NO tray, NO scenery` },
  "f-kitchen-duribeon": { kind: "actor", subject: `the child turning the head to one side while the eyes glance the other way, searching for something, two small curved motion arcs on both sides of the head; drawn LARGE; NO scenery` },
  "f-kitchen-milgaru": { kind: "object", subject: `a small heap of fine white flour with a wooden scoop resting in it and a light dusting around the base; drawn LARGE; NO child, NO bag, NO scenery` },
  "f-yard-morak": { kind: "object", subject: `a warm cup with three soft curling wisps of steam rising gently from it; drawn LARGE; NO child, NO table, NO scenery` },
  "f-yard-teotbat": { kind: "object", subject: `two neat rows of small green vegetable sprouts growing out of dark brown soil, drawn LARGE filling the frame; NO child, NO fence, NO sky` },
  "f-yard-choinjong": { kind: "object", subject: `a round doorbell button on a square mounting plate, the button slightly raised; drawn LARGE and centered; NO child, NO door, NO scenery` },
  "f-yard-chagok": { kind: "actor", subject: `the child carefully placing one folded cloth on top of a neat stack of folded cloths, all edges lined up evenly; drawn LARGE; NO scenery` },
  "f-yard-padak": { kind: "object", subject: `a small brown bird with both wings spread wide mid-flap, with two curved motion arcs at each wingtip; drawn LARGE; NO child, NO branch, NO scenery` },

  // 1차: 눈발만 흩날리게 그렸더니 **날씨 배경**처럼 보였다(반려). 눈보라는 **맞는 사람**이 있어야 읽힌다.
  "f-bed-nunbora": { kind: "actor", subject:
    `the child leaning hard into a storm of blowing snow, one arm raised to shield the face, scarf and hair ` +
    `whipped sideways by the wind, thick white snowflakes streaking past diagonally all around them; ` +
    `drawn LARGE; NO ground, NO trees, NO houses` },
  "f-bed-poljjak": { kind: "actor", subject: `the child hopping upward with both feet off the ground and knees tucked, arms swinging up, two small bounce arcs beneath the feet; drawn LARGE; NO scenery` },
  "f-bed-deongdara": { kind: "actor", subject: `the child and a small cute animal side by side doing exactly the same pose, both raising the same arm at the same angle, the child copying along; drawn LARGE; NO scenery` },
  "f-bed-nunkkeopul": { kind: "actor", subject: `a close view of the child's sleepy face with the eyelids drooping halfway down over the eyes, heavy and about to close; drawn LARGE; NO scenery` },
  "f-bed-euneunhi": { kind: "object", subject: `a small bedside lamp giving a soft round pool of warm light around itself, dim and gentle; drawn LARGE; NO rays, NO beams, NO child, NO scenery` },

  // 1차: 큰 별 하나와 작은 별들로 그렸더니 **그냥 밤하늘**이 됐다(반려). "훨씬 더"는 **놀라는 반응**이 진다.
  "f-bed-yunanhi": { kind: "actor", subject:
    `the child holding up one enormous flower in one hand while three tiny ordinary flowers sit in the other ` +
    `hand, looking back and forth between them with wide astonished eyes and an open mouth at how much ` +
    `bigger that one is; drawn LARGE; NO scenery` },

  // ── growth ────────────────────────────────────────────────────────────
  "g-lib-meomchit": { kind: "actor", subject: `the child stopping abruptly mid-step, one foot still lifted in the air, body pulled back, eyes wide as if something just caught their attention; drawn LARGE; NO scenery` },

  // 1차: 기둥 사이 길만 그렸더니 **왜 중요한 자리인지**가 안 보였다(반려). 길목은 **막힌 몸**이 설명한다.
  "g-lib-gilmok": { kind: "actor", subject:
    `the child standing in a narrow gap between two big grey rocks, both hands touching the rock on each ` +
    `side because the gap is only just wide enough, looking ahead through the opening; it is clearly the ` +
    `only way past; drawn LARGE; NO path, NO trees, NO landscape` },
  "g-lib-saehayan": { kind: "object", subject: `a smooth untouched surface of fresh white snow with soft gentle mounds, completely clean and very white; drawn LARGE filling the frame; NO child, NO footprints, NO trees` },
  "g-lib-ppigeudeok": { kind: "object", subject: `an old wooden cart wheel with worn spokes and a rusty axle, tilted mid-turn, with two short jagged creak marks beside the axle; drawn LARGE; NO child, NO cart, NO scenery` },
  "g-lib-iyagichaek": { kind: "object", subject: `an open storybook standing upright with both pages blank and one small colourful blank picture panel on a page; nothing is written anywhere; drawn LARGE; NO child, NO shelf` },
  "g-stage-gwangaekseok": { kind: "object", subject: `three neat rows of red folding theatre seats seen from the front, drawn LARGE filling the frame; NO child, NO audience, NO stage` },
  "g-stage-ure": { kind: "object", subject: `one dark storm cloud with a bold yellow zigzag lightning bolt striking down from it; drawn LARGE; NO child, NO rays, NO ground` },
  "g-stage-ajjil": { kind: "actor", subject: `the child feeling dizzy, body tilting to one side, one hand pressed to the forehead, small spiral shapes where the eyes are; drawn LARGE; NO scenery` },
  "g-stage-jjakjjakjjak": { kind: "actor", subject: `the child clapping both hands together in front of the chest, palms meeting, with three short motion arcs between and beside the hands; drawn LARGE; NO scenery` },
  "g-stage-dageuphage": { kind: "actor", subject: `the child hurrying in a rush, leaning far forward, both arms flung out, one big sweat drop at the temple, a flustered urgent face; drawn LARGE; NO scenery` },
  "g-stage-bakja": { kind: "object", subject: `a small round hand drum with two wooden sticks resting on it and four evenly spaced short beat marks in a row above it; drawn LARGE; NO child, NO scenery` },
  "g-art-guseok": { kind: "actor", subject: `the child reaching a brush right into the last empty corner of a square panel while the other three corners are already coloured in; drawn LARGE; NO scenery` },
  "g-art-dohwaji": { kind: "object", subject: `a thick sheet of white drawing paper clipped onto a small easel board, one bottom corner curling slightly; drawn LARGE; NO child, NO drawing on it, NO scenery` },
  "g-art-paldari": { kind: "actor", subject: `the child standing with both arms stretched out wide to the sides and both legs spread apart in a big star shape, all four limbs clearly visible; drawn LARGE; NO scenery` },
  "g-art-seonban": { kind: "object", subject: `a wooden wall shelf bracketed to a short piece of wall with two small round pots standing on it; drawn LARGE; NO child, NO room, NO scenery` },
  "g-bike-oreumak": { kind: "object", subject: `a plain path sloping steeply upward in a straight line from the lower left to the upper right, drawn LARGE; NO child, NO grass, NO trees, NO sky` },
  "g-bike-adeuk": { kind: "actor", subject: `the child shading the eyes with one flat hand at the brow and peering far off into the distance, with one very tiny faint dot far away; drawn LARGE; NO landscape, NO scenery` },
  "g-bike-hwicheong": { kind: "actor", subject: `the child tipping off balance to one side, both arms flung wide, one foot lifted off the ground, two wobble arcs beside the body; drawn LARGE; NO bicycle, NO scenery` },
  "g-bike-eondeokgil": { kind: "object", subject: `a path winding in a smooth S-curve up over a rounded rise and disappearing over the top, drawn LARGE; NO child, NO trees, NO sky` },
  "g-bike-dubal": { kind: "object", subject: `a bicycle with exactly two wheels seen from the side, with handlebars, a saddle and pedals, and NO training wheels; drawn LARGE; NO child, NO scenery` },
  "g-bike-ttallang": { kind: "object", subject: `a small round bicycle bell with a thumb lever, tilted mid-ring, with three short curved sound marks beside it; drawn LARGE; NO child, NO handlebar, NO scenery` },

  // ── [교차목표 정리 2026-08-05] 새로 도달한 12개 ────────────────────────────
  // 왜 늘었나: 안 고른 목표 전용 표제어(토끼네·반짝돌·문 어휘 5·목도리·수의사·나뭇가지·
  //   대롱대롱·위태위태·무당벌레·버둥버둥·점무늬·말랑한·팔다리·반딧불이)에 분기 꼬리표를 달자
  //   그 분기의 풀이 줄었고, **선택기가 풀 크기로 보폭을 정하므로 뽑히는 낱말이 바뀌었다.**
  //   wordArt.test.ts의 래칫이 정확히 이걸 잡으라고 있는 게이트다(2026-08-04 선례와 같은 사정).
  "n-flower-eoseureum": { kind: "actor", subject: `the child standing with one flat hand shading the eyes, peering ahead into dim blue-grey half-light with a calm squinting expression, the whole figure softly dimmed as if the light has just gone down; drawn LARGE; NO sun, NO lamp, NO scenery` },
  "n-flower-seureureu": { kind: "actor", subject: `the child's eyes drifting slowly closed, lids half down, head tilting gently to one side with a peaceful sleepy smile, three small curved motion arcs beside the head showing the slow gentle drift; upper body only, drawn LARGE; NO bed, NO pillow, NO scenery` },
  "a-forest-keodaran": { kind: "actor", subject: `the child at the bottom of the frame holding up one enormous green leaf that is many times bigger than they are and fills most of the frame, eyes wide with amazement at how big it is; drawn LARGE; NO tree, NO other objects, NO scenery` },
  "a-forest-balgeoreum": { kind: "object", subject: `a pair of small shoe-shaped footprints pressed into soft ground, one clearly set ahead of the other so they read as a single stride, warm brown with visible sole treads; drawn LARGE and centered; NO child, NO people, NO scenery` },
  "a-cave-geuryeojyeo": { kind: "object", subject: `a flat grey stone slab with a simple star scratched onto its face in pale white lines, the drawing clearly marked on the stone surface; drawn LARGE and centered; NO child, NO cave, NO scenery` },
  "a-cave-degul": { kind: "object", subject: `a small round grey stone tilted mid-roll with three curved motion arcs trailing behind it showing it tumbling along; drawn LARGE and centered; NO child, NO ground, NO scenery` },
  "m-pond-jeomanchi": { kind: "actor", subject: `the child at one side of the frame pointing with one straight arm toward a single small round ball placed far away at the opposite side, a wide empty gap between them showing the distance, curious expression; drawn LARGE; NO other characters, NO scenery` },
  "m-castle-ppuing": { kind: "actor", subject: `the child scrunching their face into a small pretend cry with both fists rubbing the eyes, mouth open in a little wail, two tiny teardrops at the corners; upper body only, drawn LARGE; NO other characters, NO scenery` },
  "f-kitchen-jomul": { kind: "actor", subject: `the child squeezing a lump of pale dough between both hands, fingers pressing in and leaving small dimples in it, concentrating happily; upper body only, drawn LARGE; NO bowl, NO table, NO scenery` },
  "f-yard-kkachibal": { kind: "actor", subject: `the child standing on tiptoe with both heels lifted high off the ground and one arm stretched straight up reaching for something above, body stretched tall, determined face; drawn LARGE; NO shelf, NO objects, NO scenery` },
  "g-art-chalheuk": { kind: "object", subject: `a single lump of soft grey-brown modelling clay standing alone, finger dents pressed into its surface and one small pinched-off piece resting beside it; drawn LARGE and centered; NO child, NO table, NO tools` },
  "g-art-manjijak": { kind: "actor", subject: `the child turning a small round object over and over between the fingers of both hands, looking down at it thoughtfully, two small curved motion arcs beside the hands showing the fiddling; upper body only, drawn LARGE; NO scenery` },

  // ── [교차목표 정리 2026-08-05, 2차] 분기 보충 표제어로 새로 도달한 8개 ──────
  //   줄어든 분기 풀을 9개로 채우려고 표제어를 더했더니 다시 보폭이 바뀌었다(래칫 재발화).
  "m-pond-yeonip": { kind: "object", subject: `a single round flat lily pad with one narrow notch cut into its edge, floating on its own, deep green with fine radiating veins; drawn LARGE and centered; NO child, NO flower, NO water, NO scenery` },
  "m-pond-bitgaru": { kind: "object", subject: `a loose scatter of tiny glowing golden specks drifting together in a soft cluster, each speck a small four-point sparkle; drawn LARGE and centered; NO child, NO wand, NO scenery` },
  "m-pond-mulbit": { kind: "object", subject: `a smooth pool of clear blue-green water seen from directly above, its surface catching pale light in soft bands of colour; drawn LARGE and filling the frame; NO child, NO fish, NO plants, NO scenery` },
  "f-kitchen-jugeok": { kind: "object", subject: `a wooden cooking spatula with a flat paddle head and a straight handle, standing upright and tilted slightly, warm honey-brown wood; drawn LARGE and centered; NO child, NO pot, NO food, NO scenery` },
  "f-yard-otmaemusae": { kind: "actor", subject: `the child tugging the hem of their shirt straight with both hands and lifting the chin, tidying themselves up neatly before going somewhere, a pleased tidy expression; upper body only, drawn LARGE; NO mirror, NO scenery` },
  "f-yard-daemun": { kind: "object", subject: `a tall double gate of a house standing closed, with two matching panels meeting in the middle and a round handle on each, painted soft green; drawn LARGE and centered; NO child, NO wall, NO scenery` },
  "d-picnic-dotjari": { kind: "object", subject: `a checkered picnic blanket spread out flat and seen from above, red and white squares, one corner folded slightly back; drawn LARGE and centered; NO child, NO food, NO basket, NO grass` },
  "g-art-jureureuk": { kind: "object", subject: `a single line of blue paint running straight down and pooling into a round drip at its lower end, showing liquid sliding down; drawn LARGE and centered; NO child, NO brush, NO paper, NO scenery` },

  // ── [uncast 정리 2026-08-05] 3라운드 ────────────────────────────────────────
  "m-pond-munjibang": { kind: "object", subject: `a low wooden door sill bar lying across the bottom of an open doorway, a single smooth plank raised slightly above the floor, warm honey-brown; drawn LARGE and centered; NO child, NO door panel, NO wall, NO scenery` },
  "m-castle-satangseong": { kind: "object", subject: `a small fairy-tale castle built out of candy, with two round towers topped by swirled lollipop roofs and a striped candy-cane gate, pastel pink and mint; drawn LARGE and centered; NO child, NO ground, NO clouds, NO scenery` },
  "m-castle-deolkeong": { kind: "object", subject: `a heavy closed door shaking once, with three short curved shake marks on each side of it showing a single hard rattle; drawn LARGE and centered; NO child, NO wall, NO scenery` },

  // ── [모험 산문 정합 재정렬 2026-08-28] 4라운드 — 사전 재정렬로 도달이 140→142로 움직였고,
  //    새로 도달한 16낱말을 굽는다(wordArt.test.ts 래칫이 잡음). 명사=사물, 그 밖=아이 연기.
  "a-forest-sanchaekgil": { kind: "object", subject: `a gently curving walking path drawn as a single soft ribbon of light-brown earth from bottom to top, with a few small orange and yellow fallen leaves resting on it; drawn LARGE and centered as the only subject; NO trees, NO child, NO sky, NO scenery` },
  "a-forest-gaeulmul": { kind: "object", subject: `a small clear brook of bright blue water drawn as a short winding stream segment with tiny white ripple lines, three smooth round pebbles resting along its edge; drawn LARGE and centered; NO fish, NO child, NO trees, NO scenery` },
  "a-forest-keullobeo": { kind: "object", subject: `a small bunch of three green clovers on thin stems, each clover made of exactly three round heart-shaped leaflets, fresh spring green; NOT four-leaf; drawn LARGE and centered; NO child, NO grass field, NO scenery` },
  "a-stream-mulsori": { kind: "actor", subject: `the child cupping one hand behind an ear and leaning happily toward three curved blue sound lines with tiny water drops sparkling between them, listening closely; upper body only, drawn LARGE; NO other characters, NO river, NO scenery` },
  "a-stream-mulbora": { kind: "object", subject: `a single burst of white water spray fanning upward like a small fountain, many little round blue and white droplets flying out from the top; drawn LARGE and centered; NO child, NO rocks, NO river, NO scenery` },
  "a-stream-galdae": { kind: "object", subject: `three tall reed stalks standing upright side by side, long thin green leaves and soft fluffy light-brown seed heads at the top, gently curved; drawn LARGE and centered; NO water, NO child, NO scenery` },
  "a-stream-sinaetga": { kind: "object", subject: `a small bright-blue stream drawn as a flowing ribbon with smooth round stones lining both of its edges and a few tiny grass tufts between the stones; drawn LARGE and centered; NO child, NO fish, NO trees, NO scenery` },
  "a-stream-bawi": { kind: "object", subject: `one big rounded grey boulder sitting firmly, smooth with a few light speckles and one soft highlight on top; drawn LARGE and centered as the only subject; NO child, NO moss, NO water, NO scenery` },
  "a-hill-majimak": { kind: "actor", subject: `the child proudly sliding the very last puzzle piece into a nearly finished three-piece puzzle held in front of them, two pieces already joined and one final piece in hand, a delighted focused expression; upper body only, drawn LARGE; NO table, NO other characters, NO scenery` },
  "a-hill-bomuljido": { kind: "object", subject: `an old treasure map unrolled flat, soft cream paper with gently torn edges, a dotted path winding across it to a big red X mark, two corners curling up; drawn LARGE and centered; NO child, NO compass, NO scenery` },
  // [2026-09-04] 이음말 반영으로 산문이 바뀌자 선택기가 이 낱말을 새로 뽑았다(도달 236→238).
  //   책에서의 뜻이 분명하다 — 「지도에는 아직 **빈자리**가 하나 남아 있었지요」(adventure-s2A p6),
  //   「빈자리에 마지막 조각을 쏙 끼웠지요」(p9). 그래서 «없음»이 아니라 «조각이 빠진 자리»로 그린다.
  //   형제 낱말 `a-hill-jogakdeul`(조각들)과 같은 화법 — 조각 속은 비워 둔다.
  "a-hill-binjari": { kind: "object", subject: `three blank rounded puzzle pieces joined together with one piece-shaped hole left open among them, the hole clearly empty and outlined with a soft dashed edge; every piece is completely blank with nothing on it; drawn LARGE and centered; NO child, NO map lines, NO scenery` },
  "a-hill-bitalgil": { kind: "object", subject: `a sloped hill path drawn as one smooth light-brown ribbon rising diagonally from lower left to upper right, with three small tufts of green grass along its sides; drawn LARGE and centered; NO child, NO sky, NO trees, NO scenery` },
  "a-hill-yeonjul": { kind: "object", subject: `a long curving kite string drawn as a single flowing line from a small wooden spool at the bottom up to a small red diamond kite at the top corner, the string clearly the main subject; drawn LARGE and centered; NO child, NO clouds, NO scenery` },
  // ⚠️ 1차 롤: "한 손 하나·한 손 둘"을 시켰더니 양손 V(둘·둘)가 나왔다 — 손가락 개수 지시는
  //    모델이 못 지킨다. 세기를 손가락이 아니라 **줄 선 사물을 가리키는 동작**으로 옮긴다.
  "a-cave-hanadul": { kind: "actor", subject: `the child pointing with one index finger at the first of three small round stones lined up in a neat row in front of them, counting them in order, mouth open mid-count with a bright focused smile; drawn LARGE; NO other characters, NO scenery` },
  "a-cave-deungbul": { kind: "object", subject: `a warm glowing hand lantern with a small steady flame inside its glass, a rounded metal frame and a curved carry handle on top, soft golden light; drawn LARGE and centered; NO child, NO cave, NO scenery` },
  "a-cave-pyeongpyeonghan": { kind: "actor", subject: `the child sweeping one open palm flat and level through the air above a row of three flat smooth stepping stones, showing how even and flat they are, a calm pleased expression; drawn LARGE; NO water, NO other characters, NO scenery` },
  // ⚠️ 1차 롤: Y 리본이 **새총 나뭇가지**로 읽혔다. 위에서 내려다본 시점 + 가장자리 잔풀로
  //    «길»임을 만든다(비탈길 그림과 같은 문법).
  "a-cave-gallimgil": { kind: "object", subject: `seen from above, one wide light-brown walking path that splits into two smaller winding paths going different ways, small tufts of green grass along all the edges showing it is a path on the ground; drawn LARGE and centered; NO child, NO signpost, NO trees` },

  // ── [우정·가족 산문 정합 재정렬 2026-08-28] 5라운드 — 두 테마 사전을 검수 종결본에 맞춰 다시 짜며
  //    새로 도달한 38낱말(우정 18·가족 20). 명사=사물, 그 밖=아이 연기. 글씨·편지는 NO TEXT 계약 준수.
  "d-play-moraebat": { kind: "object", subject: `a patch of pale beige sand seen from slightly above, framed by a low wooden border, with a few tiny footprints pressed into it; drawn LARGE and centered; NO child, NO toys, NO scenery` },
  "d-play-jeonggeuljim": { kind: "object", subject: `a small dome-shaped jungle gym made of crisscrossing pastel-blue metal bars, all bars joined in a neat lattice; drawn LARGE and centered; NO child, NO ground, NO scenery` },
  "d-play-moksori": { kind: "actor", subject: `the child calling out with one hand cupped beside their open mouth, three small curved sound lines coming out of the mouth, bright eyes; upper body only, drawn LARGE; NO other characters, NO scenery` },
  "d-play-kkakkung": { kind: "actor", subject: `the child playing peekaboo, both hands just pulled away from their face to the sides, a huge surprised-happy grin and wide eyes; upper body only, drawn LARGE; NO other characters, NO scenery` },
  "d-hide-namutip": { kind: "object", subject: `one big fresh green leaf with a clear center vein and side veins, slightly curved, a short stem; drawn LARGE and centered; NO tree, NO child, NO scenery` },
  "d-hide-moraeseong": { kind: "object", subject: `a small sandcastle with two rounded sand towers and a tiny paper flag on top, a seashell pressed into the front wall; drawn LARGE and centered; NO child, NO sea, NO scenery` },
  "d-hide-ajiteu": { kind: "object", subject: `a cozy little wooden hideout hut with a round door, one small window and a tiny flag on the roof, a short ladder leaning at the door; drawn LARGE and centered; NO tree, NO child, NO scenery` },
  "d-hide-gitbal": { kind: "object", subject: `a triangular sunny-yellow flag with a red edge on a thin wooden pole, fluttering to one side; drawn LARGE and centered; NO child, NO ground, NO scenery` },
  "d-field-undongjang": { kind: "object", subject: `a small green sports field seen from above with one white chalk line across it and a white soccer ball near the line; drawn LARGE and centered; NO child, NO scenery beyond the field` },
  "d-field-siwonhage": { kind: "actor", subject: `the child kicking a soccer ball hard, leg swung high, the ball flying away with a motion streak, a big proud grin; drawn LARGE; NO other characters, NO scenery` },
  // ⚠️ 1차 롤: 머리 모양을 안 정하니 고양이 얼굴 물뿌리개가 나왔다 — 형태를 한 가지로 못박는다.
  "d-field-seupeuringkeulleo": { kind: "object", subject: `a plain garden sprinkler — a small round silver metal head on a short straight pipe standing on a flat round base, spraying a wide fan of tiny blue water drops upward; a simple tool, NOT an animal, NO face; drawn LARGE and centered; NO child, NO grass, NO scenery` },
  "d-field-gansik": { kind: "object", subject: `a small snack — one round golden cookie and two slices of fruit on a little plate; drawn LARGE and centered; NO child, NO table, NO scenery` },
  "d-picnic-namutgaji": { kind: "object", subject: `one small brown tree branch with a few thin twigs and three green leaves; drawn LARGE and centered; NO tree, NO child, NO scenery` },
  "d-picnic-dosirak": { kind: "object", subject: `a pale-yellow two-tier lunchbox with a white lid slightly open, showing rice and a strawberry inside; drawn LARGE and centered; NO child, NO mat, NO scenery` },
  "d-picnic-pyeonanhage": { kind: "actor", subject: `the child leaning back with a relaxed calm smile, eyes gently closed, arms loose and shoulders down, totally at ease; upper body only, drawn LARGE; NO other characters, NO scenery` },
  "d-picnic-bombaram": { kind: "actor", subject: `the child with hair and shirt gently blown to one side by a soft warm wind, eyes closed happily, three small curved wind lines and two pink petals floating past; upper body only, drawn LARGE; NO other characters, NO scenery` },
  "d-picnic-yakgabang": { kind: "object", subject: `a small square first-aid bag, pale mint with a tiny red heart badge on the front and a short carry handle; drawn LARGE and centered; NO child, NO scenery` },
  "d-picnic-gyaut": { kind: "actor", subject: `the child tilting their head clearly to one side with one finger touching their cheek, a curious puzzled expression; upper body only, drawn LARGE; NO other characters, NO scenery` },
  "f-sofa-jjonggeut": { kind: "actor", subject: `the child cupping both hands behind their ears like perked-up animal ears, listening hard with wide alert eyes, two small motion arcs by the hands; upper body only, drawn LARGE; NO other characters, NO scenery` },
  "f-sofa-marutbadak": { kind: "object", subject: `a square section of warm honey-brown wooden floorboards seen at a slight angle, smooth planks with soft shine, drawn as one flat tile; drawn LARGE and centered; NO child, NO furniture, NO scenery` },
  "f-sofa-joyong": { kind: "actor", subject: `the child with one finger raised to their lips for shh, tiptoeing very softly, shoulders pulled up, a careful quiet expression; drawn LARGE; NO other characters, NO scenery` },
  "f-sofa-sumbakkokjil": { kind: "actor", subject: `the child covering their eyes with both hands as if counting for hide-and-seek, a playful grin under the hands; upper body only, drawn LARGE; NO other characters, NO scenery` },
  "f-sofa-salgeum": { kind: "actor", subject: `the child sneaking on tiptoe with knees lifted high and arms out for balance, a sly quiet smile; drawn LARGE; NO other characters, NO scenery` },
  "f-kitchen-heumul": { kind: "object", subject: `a lump of soft pale dough drooping and slumping over the rim of a small bowl, all floppy and limp; drawn LARGE and centered; NO child, NO table, NO scenery` },
  "f-kitchen-kongdak": { kind: "actor", subject: `the child pressing both hands over their chest, cheeks pink, eyes wide with excited nerves, three tiny curved beat lines by the hands; upper body only, drawn LARGE; NO other characters, NO scenery` },
  "f-kitchen-obeun": { kind: "object", subject: `a small cream-colored kitchen oven with a glass door glowing warm orange inside and two round knobs on top; drawn LARGE and centered; NO child, NO counter, NO scenery` },
  "f-kitchen-somae": { kind: "actor", subject: `the child pushing up the yellow sleeves of their top above the elbows with a determined ready face; upper body only, drawn LARGE; NO other characters, NO scenery` },
  // ⚠️ 1차 롤: 팔꿈치가 화면 밖으로 빠지고 손목을 가리켰다 — 팔꿈치를 보는 쪽으로 튀어나오게 못박는다.
  "f-kitchen-palkkumchi": { kind: "actor", subject: `the child seen from the side, one arm bent sharply so the pointy ELBOW sticks out clearly toward the viewer, the other hand tapping the tip of that elbow, a curious look; the elbow is the biggest thing in the picture; upper body only, drawn LARGE; NO other characters, NO scenery` },
  "f-kitchen-bangseok": { kind: "object", subject: `a square soft floor cushion, pale peach fabric with a small tassel at each corner, slightly puffy; drawn LARGE and centered; NO child, NO floor, NO scenery` },
  "f-yard-jaeppalli": { kind: "actor", subject: `the child running very fast with motion lines streaming behind, one foot off the ground, arms pumping, a determined grin; drawn LARGE; NO other characters, NO scenery` },
  "f-yard-sangchubat": { kind: "object", subject: `a small patch of leafy green lettuce heads growing in two neat rows of dark soil, drawn as one compact garden bed; drawn LARGE and centered; NO child, NO fence, NO scenery` },
  "f-yard-geune": { kind: "object", subject: `a wooden swing seat hanging from two ropes that go straight up out of the frame, the seat swinging slightly; drawn LARGE and centered; NO child, NO frame, NO scenery` },
  "f-bed-byeolbit": { kind: "object", subject: `one big soft yellow five-point star with a gentle round glow and three tiny stars around it; drawn LARGE and centered; NO sunburst rays, NO child, NO sky scenery` },
  "f-bed-ibul": { kind: "object", subject: `a fluffy pale-blue quilt blanket folded softly, puffy stitched squares, one corner turned back; drawn LARGE and centered; NO child, NO bed, NO scenery` },
  "f-bed-jikimi": { kind: "actor", subject: `the child standing tall with arms crossed and a proud protective smile, chin up, a tiny star peeking from their shirt pocket; upper body only, drawn LARGE; NO other characters, NO scenery` },
  "f-bed-pyeonji": { kind: "object", subject: `a small cream envelope with a tiny star sticker sealing it and a folded note peeking out of the top; drawn LARGE and centered; NO writing, NO child, NO scenery` },
  "f-bed-begae": { kind: "object", subject: `a plump white pillow with a soft dent in the middle, rounded puffy edges; drawn LARGE and centered; NO child, NO bed, NO scenery` },
  "f-bed-geulssi": { kind: "actor", subject: `the child writing with a pencil on a small sheet of paper, the writing shown only as loose wavy scribble strokes (no real letters), tongue out in concentration; upper body only, drawn LARGE; NO other characters, NO scenery` },
  // 침대 B 풀에 3음절 낱말을 보태자(U9 게이트) 뽑힘이 창틀·동시에·빠짐없이로 옮겨 갔다.
  "f-bed-changteul": { kind: "object", subject: `a square wooden window frame with four small panes of pale-blue glass and a narrow sill at the bottom, drawn as one flat piece; drawn LARGE and centered; NO child, NO curtain, NO scenery outside` },
  "f-bed-dongsie": { kind: "actor", subject: `the child and a small round teddy bear both looking up at the same moment, heads turned the same way together, surprised happy faces; upper body only, drawn LARGE; NO scenery` },
  "f-bed-ppajimeopsi": { kind: "actor", subject: `the child running one finger carefully along every line of a small paper, reading all of it without skipping, eyes wide and focused, the paper showing only wavy scribble strokes (no real letters); upper body only, drawn LARGE; NO other characters, NO scenery` },

  /* ══ 부록 A′ 이관으로 새로 도달한 낱말 67개 (2026-09-01) ══════════════════
   * 「범용어」 칸을 없애고 다섯 개 전부를 그 책의 낱말로 바꾸자 도달 집합이 114 → 181로 늘었다.
   * 규칙은 위와 같다 — 명사는 사물 단독(object), 의태어·부사·동사는 아이가 연기(actor),
   * 하늘·땅처럼 **화면을 채우는 것**은 스티커 테두리를 두르지 않는다(fill).
   */

  // ── nature ──────────────────────────────────────────────────────────────
  /* ⚠️ 1롤에서 화면의 5분의 1로 작게 나왔다 — "narrow"·"thin"이 **화면 크기**로 읽혔다.
     가늘다는 건 물줄기의 성질이지 그림의 크기가 아니다. 채울 넓이를 따로 말한다(편집장 반려). */
  "n-stream-joljol": { kind: "object", subject:
    `a stream of clear water running down over three smooth pebbles, drawn VERY LARGE so the water ` +
    `FILLS most of the square from top edge to bottom edge; the water a soft winding band of pale blue ` +
    `with white curl lines along it and four round droplets bouncing off the stones; ` +
    `NO child, NO riverbank, NO fish, NO empty margins` },
  "n-flower-kkotip": { kind: "object", subject:
    `three separate loose flower petals, rounded and slightly curled at the tip, soft pink and cream, ` +
    `lying flat and overlapping a little, drawn large and centered; NO stem, NO whole flower, NO child` },
  "n-flower-sallang": { kind: "actor", subject:
    `the child standing with eyes gently closed and a soft smile, hair and shirt hem drifting sideways in a light breeze, ` +
    `two thin curved wind lines beside the shoulder showing the gentle sway; upper body only, centered; ` +
    `NO strong wind, NO objects in the hands` },
  "n-flower-banditbul": { kind: "object", subject:
    `one small round firefly beetle seen from the side, dark rounded body with soft folded wings, ` +
    `its tail end glowing a warm soft yellow-green with a small round halo around it; ` +
    `drawn large and centered; NO rays, NO child, NO night sky` },
  "n-tree-poksin": { kind: "actor", subject:
    `the child pressing both open palms down into a thick soft cushion of moss, the surface dipping under the hands, ` +
    `a delighted surprised smile; upper body and hands only, centered; NO tree, NO ground line` },
  "n-tree-namuppuri": { kind: "object", subject:
    `thick tree roots, three or four rounded brown roots spreading and curving outward from one point, ` +
    `their surface bumpy and bark-textured, a few thin rootlets at the ends; drawn large and centered; ` +
    `NO trunk above, NO soil, NO child` },
  /* ⚠️ 1롤은 «도토리»가 됐다 — 사물을 먼저 정하고 반짝임을 장식으로 붙이면 아이는 사물 이름으로
     읽는다. 형용사 카드는 **그 성질이 주인공**이어야 한다. 그래서 사물을 작고 단순하게 두고
     반짝임을 크고 뚜렷하게 세운다(편집장 반려: "진짜 반짝거리는 것처럼 보여야"). */
  "n-hill-banjjagineun": { kind: "object", subject:
    `a small dewdrop-covered autumn leaf that is unmistakably GLITTERING: six large bold four-point ` +
    `sparkle stars of different sizes sitting on and around it, plus three bright white glossy highlights ` +
    `on the wet surface; the sparkles drawn big and crisp so the shining is the main subject and the leaf ` +
    `is only what shines; warm amber leaf, white and pale gold sparkles; drawn large and centered; ` +
    `NO rays, NO beams spreading from a center, NO child` },
  "n-hill-kkokdaegi": { kind: "object", subject:
    `the pointed top of one small rounded hill, drawn as a single gentle mound with a tiny tree at its very peak, ` +
    `soft autumn colors, the whole shape compact and centered; NO landscape, NO other hills, NO child` },
  "n-hill-hwanggeumbit": { kind: "fill", subject:
    `a full square of warm golden yellow autumn leaves layered edge to edge, each leaf a soft rounded shape ` +
    `in gold, amber and honey tones, with gentle soft highlights on a few leaves; ` +
    `NO rays, NO beams, NO sun, NO child, NO sky` },

  // ── adventure ───────────────────────────────────────────────────────────
  "a-forest-baseurak": { kind: "actor", subject:
    `the child stepping down onto a small pile of dry brown leaves, one foot pressing in, leaves lifting and tipping ` +
    `around the shoe, a listening delighted expression looking down; full body, centered; NO forest, NO ground line` },
  "a-forest-deureureong": { kind: "actor", subject:
    `the child fast asleep lying on their side with cheek on both folded hands, mouth slightly open, ` +
    `eyes closed in two happy curved lines, three small round sleep bubbles rising beside the head; ` +
    `upper body only, centered; NO bed, NO blanket, NO letters` },
  "a-forest-kkotbanji": { kind: "object", subject:
    `a small ring braided from a green stem with one round pink flower sitting on top like a gem, ` +
    `the circle clearly closed and finger-sized, drawn large and centered; NO hand, NO child, NO bouquet` },
  "a-forest-mulungdeongi": { kind: "object", subject:
    `a small shallow puddle seen from slightly above, an irregular rounded pool of pale blue water ` +
    `with a soft pale reflection across it and a thin muddy rim, drawn large and centered; ` +
    `NO child, NO rain, NO scenery` },
  "a-hill-hwiiing": { kind: "actor", subject:
    `the child leaning into a strong wind with one hand holding their hair back, clothes and hair streaming ` +
    `to one side, eyes squinting, three long curved wind lines sweeping past behind; ` +
    `upper body, centered; NO hill, NO trees` },
  "a-hill-gasinamu": { kind: "object", subject:
    `one bare woody branch with several sharp thorns pointing outward along its length, ` +
    `dark brown bark and a few small green leaves near the base, drawn large and centered; ` +
    `NO whole tree, NO child, NO blood, NO scary mood` },
  "a-hill-jangaji": { kind: "object", subject:
    `three thin bare twigs of different lengths lying loosely crossed over each other, ` +
    `light brown with small side shoots, drawn large and centered; NO tree, NO leaves, NO child` },
  "a-cave-sechage": { kind: "actor", subject:
    `the child pushing forward hard with both arms braced in front and one leg planted back, ` +
    `body tilted into the effort, cheeks puffed, three short strong motion lines behind the shoulders; ` +
    `full body, centered; NO wall, NO object being pushed` },
  "a-cave-mulbangul": { kind: "object", subject:
    `three round water droplets of different sizes, clear pale blue with one small white highlight on each, ` +
    `arranged in a loose triangle, drawn large and centered; NO surface, NO splash, NO child` },
  "a-cave-ureumsori": { kind: "actor", subject:
    `the child crying gently, mouth open in a soft wail, eyes closed with one round tear on each cheek, ` +
    `both fists near the chin, three small curved sound arcs beside the mouth; ` +
    `upper body only, centered; gentle and tender, not frightening; NO letters` },
  "a-cave-nunbusige": { kind: "actor", subject:
    `the child squinting with eyes almost shut and one flat hand held above the eyebrows as a visor, ` +
    `face tilted slightly up toward bright light, a small pleased smile; upper body, centered; ` +
    `NO rays, NO beams, NO sun drawn` },

  // ── magic ───────────────────────────────────────────────────────────────
  "m-forest-jejari": { kind: "actor", subject:
    `the child standing with both feet together exactly inside a small round marked circle on the ground, ` +
    `arms straight down, a proud satisfied look, the circle drawn as one simple pale ring around the shoes; ` +
    `full body, centered; NO scenery` },
  "m-forest-gwitsongmal": { kind: "actor", subject:
    `the child leaning sideways and cupping one curved hand beside their mouth to whisper, ` +
    `shoulders raised, eyes glancing to the side with a playful secret smile; ` +
    `upper body only, centered; NO second person, NO letters` },
  "m-forest-useumkkot": { kind: "actor", subject:
    `the child laughing with head tipped back, eyes in two happy curves and mouth wide open in a laugh, ` +
    `five small round pastel blossoms floating in an arc around the head; upper body, centered; ` +
    `NO garden, NO other people` },
  "m-tower-ureureung": { kind: "actor", subject:
    `the child hunching their shoulders and covering both ears with their hands, eyes squeezed shut, ` +
    `a startled open-mouthed expression, three thick short zigzag rumble lines on each side of the head; ` +
    `upper body only, centered; NO clouds, NO lightning bolt striking anything` },
  "m-pond-kkiik": { kind: "object", subject:
    `one heavy wooden door standing slightly ajar, opened just a hand's width, with a dark gap along the opening edge ` +
    `and two round iron hinges, three small curved creak arcs beside the top hinge; ` +
    `drawn large and centered; NO room behind, NO child, NO letters` },
  "m-pond-jamulsoe": { kind: "object", subject:
    `a chunky rounded padlock with a thick closed shackle on top and a small keyhole on its face, ` +
    `warm brass gold with a soft highlight, drawn large and centered; NO key, NO chain, NO child` },
  "m-castle-kkoreureuk": { kind: "actor", subject:
    `the child holding both hands flat over their stomach and looking down at it with raised eyebrows ` +
    `and a small embarrassed smile, three small curved sound arcs beside the tummy; ` +
    `upper body only, centered; NO food, NO letters` },
  "m-castle-munggae": { kind: "object", subject:
    `one billowing cloud built from four or five rounded puffy lobes stacked upward, growing wider at the top, ` +
    `soft white with pale lavender shading underneath; drawn large and centered; NO sky, NO child, NO rays` },

  // ── family ──────────────────────────────────────────────────────────────
  "f-sofa-kusyeon": { kind: "object", subject:
    `one square sofa cushion with softly rounded corners and a small tassel at each corner, ` +
    `a gentle dent pressed into its middle, warm cream fabric with a simple stripe; ` +
    `drawn large and centered; NO sofa, NO child` },
  /* ⚠️ 1롤은 «손끝으로 책상 두드리기»였는데 **책에서는 발소리다** — 「그때 타닥타닥, 발소리가
     났어요」(family-s0A). 낱말 카드의 그림은 그 책의 장면을 가리켜야 한다. 다만 이미 있는
     `f-sofa-balsori`(멈춰 선 장화 + 소리)와 갈라야 하므로, 이쪽은 **달려오는 움직임**으로 잡는다. */
  "f-sofa-tadak": { kind: "actor", subject:
    `the child hurrying forward with quick light steps, both knees bent mid-run and arms swinging, ` +
    `leaning slightly forward with a happy expectant face, and five small curved sound marks scattered ` +
    `around the feet showing the pattering footsteps; full body, centered; NO floor, NO room, NO letters` },
  "f-sofa-balsori": { kind: "object", subject:
    `a pair of small children's shoes seen from the side mid-step, one shoe flat and one tipped up on its toe, ` +
    `with three small curved sound arcs rising behind the heel; drawn large and centered; ` +
    `NO legs, NO person, NO floor, NO letters` },
  "f-sofa-gominhyeong": { kind: "object", subject:
    `one soft teddy bear sitting upright facing forward, round ears, short arms out to the sides, ` +
    `a small stitched smile and a ribbon at the neck, warm honey brown plush; ` +
    `drawn large and centered; NO child, NO bed` },
  "f-kitchen-gosohan": { kind: "object", subject:
    `one round loaf of freshly baked bread with a golden crust and a soft crosscut on top, ` +
    `two thin curved steam wisps rising from it; drawn large and centered; NO oven, NO child, NO rays` },
  "f-kitchen-uija": { kind: "object", subject:
    `one small wooden chair seen from a three-quarter angle, four straight legs and a rounded backrest with two slats, ` +
    `warm honey wood; drawn large and centered; NO table, NO child, NO room` },
  "f-kitchen-naengjanggo": { kind: "object", subject:
    `one tall two-door refrigerator standing closed and facing forward, a long vertical handle on each door ` +
    `and a small round magnet on the upper door, soft mint white; drawn large and centered; ` +
    `NO kitchen, NO child, NO food` },
  "f-yard-kkumteul": { kind: "actor", subject:
    `the child lying on their front and wriggling forward, torso twisted to one side, elbows tucked, ` +
    `a playful concentrating face, two wavy motion lines along the back; full body, centered; NO ground, NO grass` },
  "f-yard-heukbadak": { kind: "fill", subject:
    `a full square of bare packed earth seen from directly above, soft warm brown with fine crumbly texture, ` +
    `a few tiny pebbles and two shallow dents; NO grass, NO child, NO footprints, NO tools` },
  "f-yard-deopgae": { kind: "object", subject:
    `one round pot lid seen from a three-quarter angle, a domed cover with a single round knob on top, ` +
    `pale mint enamel with a soft highlight; drawn large and centered; NO pot, NO steam, NO child` },
  "f-yard-jeopsi": { kind: "object", subject:
    `one round shallow plate seen from slightly above, a wide flat rim with a thin blue line around it, ` +
    `plain cream ceramic; drawn large and centered; NO food, NO table, NO child` },
  "f-bed-donggeurake": { kind: "actor", subject:
    `the child holding both arms out in front and joining the fingertips to make one big clear round circle, ` +
    `looking through it with a delighted smile; upper body, centered; NO objects, NO scenery` },
  "f-bed-dukkeoun": { kind: "object", subject:
    `one thick folded quilt seen from the side so its depth is obvious, several soft padded layers stacked, ` +
    `quilted stitch lines and a rolled top edge, warm cream and pale blue; drawn large and centered; ` +
    `NO bed, NO child` },
  "f-bed-sowon": { kind: "actor", subject:
    `the child pressing both palms together in front of the chest with eyes gently closed and a hopeful smile, ` +
    `chin slightly lifted; upper body only, centered; NO stars, NO scenery, NO rays` },
  "f-bed-gitteol": { kind: "object", subject:
    `one soft feather lying at a slight angle, a slim central shaft with fine barbs fanning out on both sides, ` +
    `the tip curling gently, pale cream with a hint of blue; drawn large and centered; NO bird, NO child` },
  "f-bed-byeolnara": { kind: "fill", subject:
    `a full square of deep indigo night filled edge to edge with many small round stars of different sizes, ` +
    `a few soft pale clusters between them; NO rays, NO beams, NO child, NO moon face, NO ground` },
  "f-bed-changga": { kind: "object", subject:
    `one small square window with a wooden frame and a cross bar, its lower sill wide enough to sit on, ` +
    `a simple pale curtain gathered at one side; drawn large and centered; NO room, NO child, NO view` },
  "f-bed-bamhaneul": { kind: "fill", subject:
    `a full square of calm night sky, deep blue graduating softly to violet, with a slim crescent moon ` +
    `set off to one side and a scatter of small round stars; NO rays, NO beams, NO ground, NO child` },

  // ── friendship ──────────────────────────────────────────────────────────
  "d-play-siso": { kind: "object", subject:
    `one seesaw seen from the side, a long straight plank balanced on a small triangular support, ` +
    `one end tipped down and one end up, a small round handle at each end, red and cream; ` +
    `drawn large and centered; NO children, NO playground` },
  "d-play-mikkeureomteul": { kind: "object", subject:
    `one small playground slide seen from the side, a short ladder on one side and a smooth curved sliding ramp ` +
    `on the other, sky blue with cream rails; drawn large and centered; NO children, NO playground` },
  "d-hide-badatga": { kind: "fill", subject:
    `a full square of shoreline seen from above, the lower half soft cream sand and the upper half pale blue-green ` +
    `water, with two gentle white foam lines where they meet; NO child, NO boat, NO horizon line, NO sky` },
  "d-hide-mulgeopum": { kind: "object", subject:
    `a cluster of small round white foam bubbles of different sizes packed together, each with a thin outline ` +
    `and one tiny highlight, pale white with a hint of blue; drawn large and centered; NO water surface, NO child` },
  "d-hide-daramjwi": { kind: "object", subject:
    `one small squirrel sitting upright facing forward, round full cheeks, tiny front paws held together at the chest, ` +
    `a big bushy tail curving up behind it, warm reddish brown; drawn large and centered; NO tree, NO child` },
  /* ⚠️ 1롤에서 발자국 셋이 **화면의 3분의 1**로 작게 나왔다 — "walking line going away"가 원근으로
     읽혀 모델이 멀리 그렸다. 「크게」만으로는 안 되고 **화면을 얼마나 채울지**를 말해야 먹는다. */
  "d-hide-baljaguk": { kind: "object", subject:
    `two large bare footprints side by side pressed into soft ground, each showing a rounded heel and ` +
    `five clear toe marks, both the same size and drawn very large so that together they FILL most of the square ` +
    `from edge to edge; NO perspective, NO trail going away, NO feet, NO child, NO shoes` },
  "d-hide-useumsori": { kind: "actor", subject:
    `the child laughing out loud with the head tipped back, mouth wide open and eyes in two happy curves, ` +
    `both hands on the belly, four small curved sound arcs spreading from the mouth; ` +
    `upper body only, centered; NO letters, NO other people` },
  /* ⚠️ 1롤은 그냥 웃는 얼굴이 됐다 — 움직임이 너무 작아 그림에서 사라졌다. **책의 장면은
     「친구는 대답 없이 입술만 달싹달싹했어요」**(friendship-s2A)다. 즉 즐거운 표정이 아니라
     «말하고 싶은데 말이 안 나오는» 순간이고, 그렇게 잡아야 미세한 입술 움직임에 이유가 생긴다.
     얼굴을 크게 잡아 입이 그림의 주인공이 되게 한다(편집장 반려). */
  "d-field-dalssak": { kind: "actor", subject:
    `a close-up of the child's face filling most of the square, wanting to speak but no words coming out: ` +
    `the lips parted just a little in a small oval, eyebrows tilted up in the middle with a hesitant unsure look, ` +
    `eyes glancing downward to one side, and four small curved motion arcs on both sides of the mouth ` +
    `showing the lips moving up and down; head only, very large and centered; NO speech bubble, NO letters, NO smile` },
  "d-field-ungseong": { kind: "actor", subject:
    `the child cupping one hand behind their ear and leaning forward to listen to a low murmur, ` +
    `eyes glancing sideways with a curious look, four small curved sound arcs coming toward the ear; ` +
    `upper body only, centered; NO crowd, NO other people, NO letters` },
  "d-picnic-ujikkeun": { kind: "object", subject:
    `one thick wooden branch snapped cleanly in two, the broken ends splintered and jagged where they separated, ` +
    `the two pieces still angled toward each other, three short sharp crack marks at the break; ` +
    `drawn large and centered; NO tree, NO child, NO letters` },
  "d-picnic-pungseon": { kind: "object", subject:
    `one round inflated balloon with a small knotted neck and a curling string hanging below, ` +
    `warm coral red with one soft oval highlight; drawn large and centered; NO child, NO party, NO sky` },
  "d-picnic-nalgae": { kind: "object", subject:
    `a pair of open bird wings spread wide and symmetrical, layered rows of rounded feathers getting longer ` +
    `toward the tips, soft cream and pale grey; drawn large and centered; NO bird body, NO child, NO sky` },

  // ── growth ──────────────────────────────────────────────────────────────
  "g-lib-ppaekppaek": { kind: "object", subject:
    `many books standing upright pressed tightly side by side in one straight row with no gaps between them, ` +
    `their spines all facing forward in mixed warm colors and different heights; ` +
    `drawn large and centered, filling the width; NO shelf frame, NO child, NO titles, NO letters` },
  "g-lib-chaekkkoji": { kind: "object", subject:
    `one small wooden bookshelf unit with two shelves, a few books standing on the upper shelf and ` +
    `two books lying flat on the lower one, warm honey wood; drawn large and centered; ` +
    `NO room, NO child, NO letters on the books` },
  "g-lib-chaeksure": { kind: "object", subject:
    `one small library book cart with two shelves and four little wheels underneath, a push handle at one end, ` +
    `several books stacked on both shelves; drawn large and centered; NO child, NO room, NO letters` },
  "g-stage-nunbusin": { kind: "actor", subject:
    `the child looking up into bright light with eyes squinted almost shut and a wide amazed smile, ` +
    `face and shoulders washed in warm pale light, one hand half-raised near the cheek; ` +
    `upper body only, centered; NO rays, NO beams, NO spotlight cone, NO stage` },
  "g-stage-seureureuk": { kind: "object", subject:
    `one heavy stage curtain sliding open, gathered in soft vertical folds and pulled to one side, ` +
    `its lower hem trailing in a smooth curve, deep rose fabric; drawn large and centered; ` +
    `NO stage behind, NO child, NO motion lines` },
  "g-art-mallanghan": { kind: "object", subject:
    `one rounded lump of soft clay with two clear finger dents pressed into its top surface, ` +
    `the edges bulging gently where it was squeezed, warm terracotta; drawn large and centered; ` +
    `NO hands, NO child, NO table` },
  "g-art-butkkeut": { kind: "object", subject:
    `the tip of one paintbrush pointing downward, the bristles tapering to a fine point with wet blue paint ` +
    `loaded on them and one round drop about to fall; the handle only partly shown; ` +
    `drawn large and centered; NO hand, NO child, NO paper` },
  "g-bike-jagalbat": { kind: "fill", subject:
    `a full square of small rounded pebbles packed edge to edge, seen from directly above, ` +
    `grey cream and soft brown stones of slightly different sizes with narrow shadows between them; ` +
    `NO child, NO path edges, NO plants` },
  "g-bike-anjang": { kind: "object", subject:
    `one bicycle saddle seen from a three-quarter angle, a padded seat that is wide and rounded at the back ` +
    `and narrow at the front, with a short metal post below it, warm brown leather; ` +
    `drawn large and centered; NO bicycle, NO child` },

  /* ══ 8라운드 — **영어 실산문**에서만 도달하던 1개 (2026-09-01, 재검수 지적) ═══════════
   * 7라운드까지의 게이트는 `language: "en"`으로 부르면서 **한국어 산문**을 넘기고 있었다 —
   * 영어 낱말이 한국어 글에 있을 리 없어 필터가 즉시 폴백했고, 영어의 진짜 경로가 한 번도
   * 안 돌았다. 언어별 소스로 고치자 도달이 228 → 238이 되고 이 한 장이 드러났다.
   */
  /* ══ 9라운드 — 영어 사전 3테마를 저작하자 도달권에 들어온 4개 (2026-09-01) ═══════
   * 영어는 id를 한국어와 공유하므로 «새 낱말»은 아니지만, 영어 선택기가 뽑는 다섯이 달라서
   * 한국어에서는 도달 밖이던 넷이 들어왔다. 그림이 없으면 영어 부록에 글자만 남는다. */
  "n-hill-ungdeongi": { kind: "object", subject:
    `a shallow dip in the ground seen from slightly above, an oval hollow holding a little rainwater ` +
    `with three fallen autumn leaves floating on it, the rim soft and earthy; ` +
    `drawn large and centered; NO child, NO landscape` },
  "m-forest-chorong": { kind: "actor", subject:
    `the child looking up with both eyes wide open and shining, a small bright highlight in each eye ` +
    `and four little four-point sparkles around the head, an eager wondering smile; ` +
    `upper body only, centered; NO rays, NO scenery` },
  "m-forest-simuruk": { kind: "actor", subject:
    `the child sulking with the lower lip pushed out, eyebrows pulled down in the middle, ` +
    `cheeks puffed slightly and face turned a little away, arms crossed loosely; ` +
    `upper body only, centered; gentle and not frightening; NO tears, NO other person` },
  "m-tower-ttalkkuk": { kind: "actor", subject:
    `the child caught mid-hiccup: shoulders jumping up, eyes wide in surprise, one hand flat on the chest ` +
    `and mouth open in a small round O, with two short curved jolt marks beside the shoulders; ` +
    `upper body only, centered; NO letters, NO food` },

  "f-sofa-buseureok": { kind: "object", subject:
    `two crumpled sheets of paper with soft rounded creases and folded corners, one leaning against the other, ` +
    `warm cream paper, and four small curved sound arcs rising from the top edge; ` +
    `drawn large and centered; NO text, NO letters, NO writing, NO child, NO leaves` },
  "f-kitchen-siktak": { kind: "object", subject:
    `one wooden dining table seen from a three-quarter angle, a wide rectangular top on four sturdy legs, ` +
    `warm honey wood with a soft grain and a small folded napkin on one corner; ` +
    `drawn large and centered; NO chairs, NO food, NO child, NO room` },
  "f-yard-mudangbeolle": { kind: "object", subject:
    `one ladybug seen from directly above, a round bright red domed shell split down the middle with ` +
    `six black round spots, a small black head and two tiny antennae; drawn large and centered; ` +
    `NO leaf, NO child, NO grass` },
  /* ⚠️ 1롤에 **떠다니는 흰 유령 덩어리 넷**이 나왔다 — STYLE의 전역 금지 ②를 그대로 위반했다.
     원인은 "a few small stars scattered"다: 모양을 안 정해 주면 모델이 «작고 흰 떠 있는 것»을
     제 마음대로 그린다. 전역 금지는 **모양을 지정하지 않은 자리**를 못 막는다 — 별의 모양을
     이름으로 못박고, 그 자리에 올 수 있는 다른 흰 것들을 따로 금지한다. */
  "f-bed-dalbit": { kind: "fill", subject:
    `a full square of soft moonlit night, deep blue-violet deepening toward the corners and gently ` +
    `brightening to pale silver-cream in the upper middle where a round full moon sits; ` +
    `scattered around it are small FOUR-POINTED star shapes with straight thin points, nothing else; ` +
    `the glow soft and even like a lamp behind frosted glass; ` +
    `NO clouds, NO mist, NO wisps, NO floating pale blobs, NO ghosts, NO round puffs, ` +
    `NO rays, NO beams, NO light stripes, NO ground, NO child` },

  "a-hill-hwolhwol": { kind: "object", subject:
    `one red diamond kite flying, its four triangular panels meeting at the center and a long tail of ` +
    `small ribbon bows trailing behind in a wide S curve, tilted as if lifted by wind; ` +
    `drawn large and centered; NO string held by anyone, NO child, NO sky, NO clouds` },

  /* ══ 7라운드 — **런타임 실경로**에서만 도달하던 20개 (2026-09-01, 검수 지적) ═════════
   * 🔴 6라운드까지의 도달 집합은 «분기별로 부른» 오프라인 계산이었다. 런타임은 분기를 몰라
   *    `branch: 0`으로 부르면서 **그 책 본문으로 풀을 거르므로**, 풀은 B인데 해시 키는 A인
   *    조합이 생긴다 — 그 조합에서만 뽑히는 낱말이 20개 있었고 전부 그림이 없었다.
   *    `wordArt.test.ts`가 이제 런타임과 같은 방식으로 센다. 자를 맞추기 전엔 초록이었다.
   */
  "n-stream-jinheuktang": { kind: "object", subject:
    `a shallow patch of wet brown mud with two soft dents pressed into it and a thin sheen of water on top, ` +
    `the mud thick and glossy; drawn large and centered; NO child, NO boots, NO scenery` },
  "a-forest-bitbangul": { kind: "object", subject:
    `three raindrops falling, each a rounded teardrop shape with a pointed top and a small white highlight, ` +
    `clear pale blue, arranged at slightly different heights; drawn large and centered; NO sky, NO clouds, NO child` },
  "a-stream-pokpo": { kind: "object", subject:
    `a small waterfall pouring down over a ledge of rock, the water drawn as smooth vertical bands of pale blue ` +
    `with white foam where it lands; drawn large and centered; NO landscape, NO child, NO rays` },
  "a-hill-ganjireowo": { kind: "actor", subject:
    `the child giggling and squirming with both shoulders hunched up to the ears, one hand touching their own side, ` +
    `eyes squeezed shut in two happy curves and mouth open in a laugh; upper body only, centered; NO other person` },
  "m-tower-noeul": { kind: "fill", subject:
    `a full square of evening sky washed in a soft gradient from warm coral at the bottom through peach to pale ` +
    `lavender at the top, with two thin flat clouds lying across it; ` +
    `NO rays, NO beams, NO sun disc, NO ground, NO child` },
  "m-tower-dungsil": { kind: "actor", subject:
    `the child floating gently in the air with knees loosely tucked and arms drifting out to the sides, ` +
    `hair lifting softly, a calm delighted smile, two small curved float arcs below; ` +
    `full body, centered; NO balloon, NO ground, NO scenery` },
  "m-pond-mulgyeol": { kind: "fill", subject:
    `a full square of calm water seen from above, covered edge to edge with gentle parallel ripples ` +
    `in soft blue and pale mint, each ripple a smooth wavy band with a thin light crest; ` +
    `NO child, NO objects floating, NO shoreline` },
  "f-kitchen-horangi": { kind: "object", subject:
    `one friendly tiger sitting upright facing forward, warm orange fur with clear black stripes, ` +
    `a cream muzzle and round cheeks, tail curling around at its side; drawn large and centered; ` +
    `NO child, NO jungle, NO teeth bared, NO scary mood` },
  "f-yard-yeopjip": { kind: "object", subject:
    `one small house seen from the front, a simple square body with a triangular roof, one door and two windows, ` +
    `a low fence section along its near side; drawn large and centered; NO street, NO other houses, NO child` },
  "f-yard-baedal": { kind: "object", subject:
    `one cardboard parcel box tied with string, its top flaps closed and a small paper slip on the lid, ` +
    `warm kraft brown; drawn large and centered; NO letters, NO writing, NO child, NO doorstep` },
  "f-yard-deodeumi": { kind: "object", subject:
    `a pair of thin insect antennae rising and curving apart from one small rounded beetle head, ` +
    `each antenna slender with a tiny round tip; drawn large and centered; ` +
    `NO full insect body, NO child, NO grass` },
  /* ⚠️ 1롤은 손가락이 **둘** 펴졌고 손이 작았다 — "only the little finger"만으로는 모델이 못 센다.
     펴는 손가락과 접는 손가락을 **이름으로 하나씩** 말하고, 손을 그림의 주인공 크기로 올린다
     (편집장 반려: "새끼손가락 그림이 보여야 하는데 손가락이 2개 열려 있다"). */
  /* ⚠️ 2롤까지 손가락이 **둘** 펴졌다(록 사인 모양). 「하나만 편다」고 개수를 말하는 방식으로는
     모델이 손가락을 못 센다 — 2롤에서 "exactly ONE finger"라고 못박아도 그대로였다.
     3롤은 **기본형을 주먹으로 바꾼다**: 「닫힌 주먹을 옆에서 본다 + 새끼손가락 쪽 모서리에서
     손가락 하나가 솟는다」. 세는 문제를 **모양 문제**로 바꾸면 먹는다(편집장 반려 2회). */
  "d-play-saekkison": { kind: "actor", subject:
    `a close-up of the child's hand filling most of the square, seen from the side in profile: ` +
    `the hand is a CLOSED FIST with every knuckle rounded and no gaps, and from the outer edge of that fist ` +
    `— the little-finger side — a single finger rises upward, clearly separated against the empty background; ` +
    `that finger is unmistakably the SMALLEST one: noticeably short and thin, only about half as tall as the ` +
    `fist itself, so it never reads as a pointing index finger; the fist stays completely closed; ` +
    `the child's small smiling face peeks in from the lower corner behind the hand; ` +
    `NO open palm, NO spread fingers, NO thumb sticking out, NO V sign, NO horns sign, NO second hand` },
  "d-hide-binkan": { kind: "object", subject:
    `one empty rounded rectangle drawn with a clear dotted outline on a plain pale card, the inside completely blank, ` +
    `drawn large and centered; NO text, NO letters, NO writing, NO child` },
  "d-field-ureureu": { kind: "actor", subject:
    `the child running forward eagerly with both arms swinging back and knees lifted mid-stride, ` +
    `hair blown back, an excited open-mouthed grin, three short speed lines behind; ` +
    `full body, centered; NO crowd, NO other people, NO ground` },
  "d-field-golgoru": { kind: "object", subject:
    `four identical small round cookies laid out in an even two-by-two square with the same gap between all of them, ` +
    `each exactly the same size and warm golden brown; drawn large and centered; NO hands, NO plate, NO child` },
  "d-field-baguni": { kind: "object", subject:
    `one woven basket seen from a three-quarter angle, its body made of visible crossing straw weave ` +
    `with a curved handle arching over the top, warm straw yellow; drawn large and centered; ` +
    `NO contents, NO child, NO table` },
  "d-picnic-ireumpyo": { kind: "object", subject:
    `one small blank name tag, a rounded rectangle card with a colored band across its top and a safety pin at the back, ` +
    `the writing area completely empty; drawn large and centered; NO text, NO letters, NO child` },
  "d-picnic-pulip": { kind: "object", subject:
    `three slender blades of grass rising side by side and curving softly outward at their tips, ` +
    `fresh green with a thin central vein on each; drawn large and centered; NO soil, NO field, NO child` },
  "g-art-geunsahan": { kind: "object", subject:
    `one finished painting inside a simple ornate frame, the picture inside a bold cheerful abstract of ` +
    `three colored brush sweeps, the frame warm gold with a small bow at the top; ` +
    `drawn large and centered; NO easel, NO child, NO letters` },
  "g-art-mulgam": { kind: "object", subject:
    `one open paint palette tray with six round wells of bright color set in two rows, ` +
    `two of the wells softly used and glossy, cream tray; drawn large and centered; ` +
    `NO brush, NO hands, NO child` },
};

mkdirSync(OUT, { recursive: true });
if (!existsSync(ANCHOR)) throw new Error(`앵커 없음: ${ANCHOR}`);

/** 앵커 파일 → base64. 같은 파일을 여러 레시피가 쓰므로 한 번만 읽는다. */
const anchorCache = new Map<string, string>();
function anchorFor(r: Recipe): string {
  const path = r.anchor ? resolve(ROOT, "public", r.anchor) : ANCHOR;
  if (!existsSync(path)) throw new Error(`앵커 없음: ${path}`);
  let b64 = anchorCache.get(path);
  if (!b64) { b64 = readFileSync(path).toString("base64"); anchorCache.set(path, b64); }
  return b64;
}

async function gen(id: string, r: Recipe): Promise<string> {
  const lead = r.kind === "actor" ? ACTOR : r.kind === "fill" ? FILL : OBJECT;
  const anchorB64 = anchorFor(r);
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
  /**
   * 굽는 크기는 **화면에서 쓰이는 크기에서 역산한다** — 한 값으로 통일하면 한쪽이 반드시 틀린다.
   *
   * 브라우저 실측(2026-08-04 · 데스크탑 1440, DPR 2):
   *   여정 삽화 → 페이지를 거의 채운다. 566×479 CSS = **1,132px 소스 필요**한데 512로 구워
   *               **2.21배 업스케일**이 걸려 있었다(데스크탑에서 뭉개 보이는 원인).
   *   낱말 그림 → 카드 안 104 CSS = 208px 필요. 512는 이미 2.5배 여유다.
   *
   * 그래서 여정 삽화만 **모델이 준 해상도를 그대로 쓴다**(-resize 없음). 낱말은 512 유지 —
   * 145장이라 용량이 곧 첫 로딩이고, 키워도 화면에서 보이지 않는다.
   */
  const resizeArg = id.startsWith("journey-") ? "" : "-resize 512 512 ";
  execSync(`cwebp -quiet -q 82 ${resizeArg}"${png}" -o "${resolve(OUT, `${stem}.webp`)}"`);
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
