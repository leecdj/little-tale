/**
 * gen_sample_book.ts — 랜딩 팝업용 «샘플 동화책» 실물 제작기 (편집장 승인 2-A, 3권).
 *
 * spec: docs/superpowers/specs/2026-09-04-landing-sample-book-popup.md
 *
 * 실제 유저가 결제 후 받는 것과 **같은 경로**로 만든다:
 *   본문 = `buildAuthoredBookOutputs` 결정론 조립 (LLM 0콜 — 라이브 텍스트와 바이트 동일)
 *   초상 = **라이브 Edge `generate-character-images`** 호출 (제품과 같은 프롬프트·모델·Vision 추출)
 *   본문 삽화 = `buildPageImagePrompt` + SceneSpec + 초상 참조 첨부 (프롬프트 조립 모듈 동일,
 *              HTTP/소유권 게이트만 생략 — `pilot_scene_spec_render.ts`와 같은 이유)
 *   표지 = **본문 그림 한 장**(ADR-0045) — 따로 굽지 않는다. 어느 쪽인지는 `COVER_SOURCE_PAGE`(라이브 3쪽)이고,
 *          책이 `coverPage`를 들고 있으면 그쪽이 이긴다(데모 전용 — `SampleSpec.coverPage` 주석).
 *
 * 사용:
 *   node scripts/gen_sample_book.ts --dry              # 콜 0회, 조립 결과만 (제목·쪽수·미치환 토큰)
 *   node scripts/gen_sample_book.ts magic-s0A          # 한 권
 *   node scripts/gen_sample_book.ts --all              # 3권 전부
 *   node scripts/gen_sample_book.ts magic-s0A --pages=3,7   # 일부 쪽만 재롤
 *   node scripts/gen_sample_book.ts --retitle --all         # 제목만 다시 고른다 (콜 0회 · 그림 안 건드림)
 *   node scripts/gen_sample_book.ts --thumbs --all          # 표지 썸네일만 다시 굽는다 (콜 0회)
 *
 * 산출:
 *   public/assets/sample-books/<id>/p01.webp … p10.webp   (표지 = 그 책의 coverPage쪽)
 *   public/assets/sample-books/<id>/cover-thumb.webp      (랜딩 표지 528px — 같은 쪽에서 굽는다)
 *   docs/content/sample-books/<id>.json                    (본문·메타 — src/lib/sampleBooks.ts 생성 입력)
 *   scratchpad 아래 _portrait_*.png (참조 초상 — 배포물 아님)
 */
import { writeFileSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { buildAuthoredBookOutputs } from "../supabase/functions/_shared/prompts/companionBook.ts";
import { buildPageImagePrompt } from "../supabase/functions/_shared/prompts/image.ts";
import { buildImageGenerationConfig } from "../supabase/functions/_shared/prompts/imageGenerationConfig.ts";
import { getImageModelUrl, PAGE_MODEL_PRIMARY } from "../supabase/functions/_shared/imageModels.ts";
import type { SceneSpec } from "../supabase/functions/_shared/prompts/companionSceneSpec.ts";
import { buildHelperPortraitDescription } from "../src/lib/helperPortraitPrompt.ts";
import { extractCharacterAppearance } from "../supabase/functions/_shared/pipeline/characterLock.ts";
import { backgroundFromFactPack } from "../src/lib/appendix/selectAppendixWords.ts";
import type { MainCharacter, StoryTheme } from "../supabase/functions/_shared/types.ts";
import { STORYBOOK_PAGE_COUNT } from "../supabase/functions/_shared/storyPageCount.ts";
import { COVER_SOURCE_PAGE } from "../src/lib/storyConstants.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");

// ── env ──
function loadEnv(): Record<string, string> {
  const p = resolve(ROOT, ".env");
  if (!existsSync(p)) return {};
  return Object.fromEntries(
    readFileSync(p, "utf8").split("\n")
      .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
      .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
  );
}
const env = { ...loadEnv(), ...process.env } as Record<string, string>;

/**
 * 편집장 승인 세트 (결정 브리프 2-A · 2026-09-04). **여기가 3권의 유일한 정의다.**
 * 캐릭터 필드는 표시용 메타가 아니라 초상 프롬프트의 강제 조건이다(`characterCreation.ts` 주석).
 */
type SampleSpec = {
  id: string; theme: StoryTheme; seed: number; pick: "A" | "B";
  language: "ko" | "en";
  /** 화풍 슬롯 — CHARACTER_IMAGE_STYLE_VARIANT_HINTS 순서(0=3D CGI · 1=2D 치비 · 2=크레용) */
  styleIdx: 0 | 1 | 2;
  world: "animal" | "human";
  /**
   * 🔴 `type`은 **enum 값**이어야 한다(`characterCreation.ts` CHARACTER_TYPES의 `value`).
   *    라벨("토끼")을 보내면 Edge의 프리셋 분기가 전부 빗나가 **기본값 «어린 마법사»**가
   *    나온다 — 2026-09-04 첫 렌더 10장을 그렇게 날렸다. `typeKo`는 사람이 읽는 라벨일 뿐
   *    프롬프트에 들어가지 않는다.
   */
  hero: { name: string; type: string; typeKo: string; signatureItem: string; accentColor: string };
  /** 표지 바이라인의 «어린 작가» */
  authorName: string;
  /**
   * 이 책이 쓸 **제목 후보 번호**(0~2). 안 쓰면 0.
   *
   * 🔴 라이브 제목 표(`bookTitlesFor`)는 **건드리지 않는다**(편집장 "이거 데모는 라이브말고").
   *    그 표는 아이에게 후보 셋을 내놓고 아이가 고르는 물건이라, 여기서 다른 번호를 고르는 것은
   *    **다른 아이가 다르게 골랐다**는 뜻일 뿐 라이브 저작을 바꾸는 게 아니다. 셋 다 한국어·영어
   *    양쪽에 이미 저작돼 있다(`companionPaletteI18n.ts`의 `<theme>.ep<seed>.title.<bi>.<idx>`).
   *
   * 왜 골랐나 (편집장 판정 2026-09-05): 세 권의 후보 0이 **전부 물음표**로 끝나 랜딩에
   * 물음표 세 개가 나란히 섰다. 양옆 두 권을 서술형으로 옮겨 «질문 하나 + 서술 둘»로 만든다.
   */
  titleIdx?: 0 | 1 | 2;
  /**
   * 표지로 쓸 **본문 쪽 번호**. 안 쓰면 `COVER_SOURCE_PAGE`(라이브와 같은 3쪽).
   *
   * 🔴 **`COVER_SOURCE_PAGE`를 올려서 해결하지 않는다.** 그 상수는 라이브 표지 쪽이고
   *    `FREE_PREVIEW_PAGES`(3) 이하여야 한다는 가드가 걸려 있다 — 무료 구간 밖을 가리키면
   *    결제 전 유저의 삽화가 안 구워져 **표지가 영영 글자 표지로 남는다**(`storyConstants.ts`).
   *    샘플북은 열 쪽이 이미 다 구워져 있어 그 제약이 없다. 그래서 **여기서만** 연다.
   */
  coverPage?: number;
};

const BOOKS: SampleSpec[] = [
  {
    id: "magic-s0A", theme: "magic" as StoryTheme, seed: 0, pick: "A", language: "ko",
    styleIdx: 0, world: "animal", titleIdx: 2, coverPage: 5,
    hero: { name: "루미", type: "rabbit", typeKo: "토끼", signatureItem: "망토", accentColor: "보라" },
    authorName: "서아",
  },
  {
    id: "family-s1A", theme: "family" as StoryTheme, seed: 1, pick: "A", language: "ko",
    styleIdx: 2, world: "human",
    hero: { name: "하준", type: "child", typeKo: "어린이", signatureItem: "모자", accentColor: "노랑" },
    authorName: "민준",
  },
  {
    id: "adventure-s3B", theme: "adventure" as StoryTheme, seed: 3, pick: "B", language: "en",
    styleIdx: 1, world: "animal", titleIdx: 2, coverPage: 5,
    hero: { name: "코니", type: "fox", typeKo: "여우", signatureItem: "배낭", accentColor: "주황" },
    authorName: "Ella",
  },
];

const argv = process.argv.slice(2);
const dry = argv.includes("--dry");
const emitOnly = argv.includes("--emit");
const thumbsOnly = argv.includes("--thumbs");
const retitleOnly = argv.includes("--retitle");
const all = argv.includes("--all");
const pagesArg = argv.find((a) => a.startsWith("--pages="));
const onlyPages = pagesArg ? new Set(pagesArg.slice(8).split(",").map(Number)) : null;
const wanted = argv.filter((a) => !a.startsWith("--"));
const targets = all || wanted.length === 0 ? BOOKS : BOOKS.filter((b) => wanted.includes(b.id));
if (targets.length === 0) { console.error(`알 수 없는 id. 가능: ${BOOKS.map((b) => b.id).join(" · ")}`); process.exit(1); }

const STYLE_LABEL = ["3D CGI", "2D 치비", "크레용"];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 결정론 조립 — 챗 10문항 완주 시뮬레이션. Q3만 분기(A/B), 나머지는 첫 카드. */
function assemble(b: SampleSpec) {
  const answers: QaPair[] = [];
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(answers, b.theme, b.seed);
    const t = renderAuthoredTurn({ q, theme: b.theme, seed: b.seed, childName: b.authorName, heroName: b.hero.name, state });
    const c = t.choices[q === 3 ? (b.pick === "B" ? 1 : 0) : 0];
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  return buildAuthoredBookOutputs({
    theme: b.theme, variationSeed: b.seed, allAnswers: answers,
    childName: b.authorName, heroName: b.hero.name, language: b.language,
  });
}

type Row = { page: number; storyText?: string; sceneSpec?: SceneSpec; beat?: string; emotion?: string };

// ── --dry: 조립 결과만 ──
if (dry) {
  for (const b of targets) {
    const book = assemble(b);
    const rows = book.outline20 as Row[];
    const bg = backgroundFromFactPack(book.factPack as { keyLocations?: unknown }) ?? "?";
    console.log(`\n══ ${b.id} · ${b.language} · ${STYLE_LABEL[b.styleIdx]} · ${b.world} ══`);
    console.log(`제목: ${book.titleSuggestions[b.titleIdx ?? 0]}  |  무대: ${bg}  |  주인공: ${b.hero.name}(${b.hero.typeKo})  |  작가: ${b.authorName}`);
    console.log(`쪽수: ${rows.length} (계약 ${STORYBOOK_PAGE_COUNT}) · sceneSpec ${rows.filter((r) => r.sceneSpec).length}`);
    const leftovers: string[] = [];
    rows.forEach((r) => {
      const t = r.storyText ?? "";
      for (const m of t.matchAll(/%[A-Z0-9_]+%|\{주인공[^}]*\}|\{이름[^}]*\}/g)) leftovers.push(`p${r.page}: ${m[0]}`);
    });
    console.log(leftovers.length ? `🔴 미치환 ${leftovers.length}건 — ${leftovers.slice(0, 6).join(", ")}` : `✅ 미치환 0건`);
    console.log(`--- p1 ---\n${(rows[0]?.storyText ?? "").split("\n").slice(0, 3).join("\n")}`);
  }
  process.exit(0);
}

const GEMINI_API_KEY = env.GEMINI_API_KEY;
const SUPABASE_URL = env.VITE_SUPABASE_URL;
const SUPABASE_ANON = env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!GEMINI_API_KEY) { console.error("GEMINI_API_KEY 필요"); process.exit(1); }
if (!SUPABASE_URL || !SUPABASE_ANON) { console.error("VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY 필요"); process.exit(1); }

const SCRATCH = env.SAMPLE_BOOK_TMP ?? resolve(ROOT, ".sample-book-tmp");
mkdirSync(SCRATCH, { recursive: true });

async function genImage(model: string, body: unknown, attempts = 3): Promise<string> {
  let lastErr: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      const r = await fetch(getImageModelUrl(model as never), {
        method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_API_KEY! },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error(`image HTTP ${r.status}: ${(await r.text()).slice(0, 160)}`);
      const d = await r.json();
      const b64 = d?.candidates?.[0]?.content?.parts?.find((p: { inlineData?: { data?: string } }) => p?.inlineData?.data)?.inlineData?.data;
      if (!b64) throw new Error("no image");
      return b64 as string;
    } catch (e) { lastErr = e; if (i < attempts) { console.warn(`  ↻ ${i}: ${(e as Error).message}`); await sleep(1500 * i); } }
  }
  throw lastErr;
}

/** 주인공 초상 = **라이브 Edge**. 제품이 아이에게 그려 주는 그 얼굴과 같은 경로로 얻는다. */
async function heroPortraitViaEdge(b: SampleSpec): Promise<{ b64: string; appearance: unknown }> {
  const cached = `${SCRATCH}/${b.id}_portrait_hero.png`;
  const cachedApp = `${SCRATCH}/${b.id}_portrait_hero.appearance.json`;
  if (existsSync(cached) && existsSync(cachedApp)) {
    console.log(`  ↺ 초상 재사용 (${b.id})`);
    return { b64: readFileSync(cached).toString("base64"), appearance: JSON.parse(readFileSync(cachedApp, "utf8")) };
  }
  const r = await fetch(`${SUPABASE_URL}/functions/v1/generate-character-images`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${SUPABASE_ANON}`, apikey: SUPABASE_ANON! },
    body: JSON.stringify({
      character: {
        name: b.hero.name,
        // `type` = 프리셋 enum(rabbit·child·fox…) · `characterType` = 세계 축(human|animal).
        // 후자가 human/animal/fantasy/custom 중 하나가 아니면 Edge가 custom 경로로 샌다.
        type: b.hero.type,
        characterType: b.world === "human" ? "human" : "animal",
        signatureItem: b.hero.signatureItem, accentColor: b.hero.accentColor,
      },
      variantIndex: b.styleIdx,
    }),
    signal: AbortSignal.timeout(180_000),
  });
  if (!r.ok) throw new Error(`generate-character-images HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const d = await r.json() as { image?: string; appearance?: unknown; error?: string };
  if (!d.image) throw new Error(`초상 없음: ${d.error ?? "unknown"}`);
  const b64 = d.image.replace(/^data:image\/\w+;base64,/, "");
  writeFileSync(cached, Buffer.from(b64, "base64"));
  writeFileSync(cachedApp, JSON.stringify(d.appearance ?? null, null, 1));
  return { b64, appearance: d.appearance ?? null };
}

/** 조연 초상 — 프로덕션과 같은 순수 함수(`buildHelperPortraitDescription`)로 문구를 만든다. */
async function sidePortrait(b: SampleSpec, name: string, trait: string, slot: string, humanForm?: "kin" | "peer") {
  const file = `${SCRATCH}/${b.id}_portrait_${slot}.png`;
  const appFile = `${SCRATCH}/${b.id}_portrait_${slot}.appearance.json`;
  if (existsSync(file) && existsSync(appFile)) {
    return { b64: readFileSync(file).toString("base64"), appearance: JSON.parse(readFileSync(appFile, "utf8")) };
  }
  const desc = buildHelperPortraitDescription(name, trait, {
    world: b.world, heroSpeciesKo: b.world === "human" ? "어린이" : b.hero.typeKo, humanForm,
  });
  const STYLE_TAG = ["soft 3D Pixar-style CGI", "2D anime chibi style", "crayon pastel hand-drawn style"];
  const b64 = await genImage(PAGE_MODEL_PRIMARY, {
    contents: [{ role: "user", parts: [{ text: `Full-body character portrait, front-facing, plain solid white background, ${STYLE_TAG[b.styleIdx]} children's book illustration. ${desc} Clear, friendly, centered, no text.` }] }],
    generationConfig: { responseModalities: ["IMAGE"] },
  });
  writeFileSync(file, Buffer.from(b64, "base64"));
  let appearance: unknown = null;
  try { appearance = await extractCharacterAppearance(`data:image/png;base64,${b64}`, name, GEMINI_API_KEY!); }
  catch (e) { console.warn(`  [appearance] ${name} 실패(무해): ${(e as Error).message}`); }
  writeFileSync(appFile, JSON.stringify(appearance, null, 1));
  return { b64, appearance };
}

async function buildOne(b: SampleSpec) {
  console.log(`\n══ ${b.id} · ${b.language} · ${STYLE_LABEL[b.styleIdx]} ══`);
  const book = assemble(b);
  const rows = (book.outline20 as Row[]).slice().sort((x, y) => x.page - y.page);
  /** 부록 낱말의 입력 — `PreviewStory`와 **같은 함수**로 뽑는다(두 벌이면 부록이 갈린다). */
  const background = backgroundFromFactPack(book.factPack as { keyLocations?: unknown }) ?? "";
  const title = book.titleSuggestions[b.titleIdx ?? 0];
  console.log(`제목 《${title}》 · 무대 ${background} · ${rows.length}쪽`);

  const CHILD_DESC = b.world === "human"
    ? `A child named ${b.hero.name}, 5-6 years old, soft medium-length dark hair, bright curious brown eyes, comfortable casual clothes with ${b.hero.accentColor} accents, wearing a ${b.hero.signatureItem}, cute build.`
    : `A cute young ${b.hero.type} character named ${b.hero.name}, bright curious eyes, ${b.hero.accentColor} accent color, wearing a ${b.hero.signatureItem}, chubby rounded proportions.`;

  console.log(`[portrait] 주인공 — 라이브 Edge…`);
  const hero = await heroPortraitViaEdge(b);

  type KeyChar = { name: string; role?: string; trait?: string; traitByWorld?: Record<string, string>; humanForm?: "kin" | "peer" };
  const keyChars = (book.factPack as { keyCharacters?: KeyChar[] }).keyCharacters ?? [];
  const helperChar = keyChars.find((c) => c.role === "helper");
  const helpeeChar = keyChars.find((c) => c.role === "helpee");
  console.log(`[cast] helper=${helperChar?.name ?? "-"} · helpee=${helpeeChar?.name ?? "-"}`);
  const helper = helperChar?.name ? await sidePortrait(b, helperChar.name, helperChar.trait ?? "", "helper", helperChar.humanForm) : null;
  const helpee = helpeeChar?.name
    ? await sidePortrait(b, helpeeChar.name, helpeeChar.traitByWorld?.[b.world] ?? helpeeChar.trait ?? "", "helpee")
    : null;

  const character = {
    id: b.id, name: b.hero.name, personality: "다정하고 용감한",
    characterType: b.world === "human" ? "human" : "animal", description: CHILD_DESC,
  } as unknown as MainCharacter;
  const STYLE_VARIANTS = [
    `3D cute CGI character.\nSoft warm lighting, glossy eyes with white catchlights.\nSmooth fur/skin, rounded chubby proportions.`,
    `2D anime chibi character.\nClean lineart, flat cel shading, bright colors.\nVery large sparkly eyes, super-deformed proportions.`,
    `Crayon pastel children's book illustration.\nHand-drawn wax crayon texture with visible soft grain strokes.\nBold simplified shapes, thick rounded outlines, warm playful palette.`,
  ];
  const storyBible = {
    characterName: b.hero.name,
    characterType: b.world === "human" ? "child" : "animal",
    traits: ["다정함", "용감함"], ability: "",
    visualAnchor: {
      description: CHILD_DESC, selectedImageUrl: "",
      signatureFeatures: [b.hero.typeKo, `${b.hero.accentColor} 강조색`, b.hero.signatureItem],
      artStyle: STYLE_VARIANTS[b.styleIdx],
      appearance: hero.appearance,
    },
    behaviorRules: [], signatureItem: b.hero.signatureItem,
    consistencyRules: ["모든 페이지에서 같은 얼굴·머리·옷·색을 유지", "포즈·표정·배경만 변경"],
  };

  const heroPart = { inlineData: { mimeType: "image/png", data: hero.b64 } };
  const helperPart = helper ? { inlineData: { mimeType: "image/png", data: helper.b64 } } : null;
  const helpeePart = helpee ? { inlineData: { mimeType: "image/png", data: helpee.b64 } } : null;

  const outDir = resolve(ROOT, `public/assets/sample-books/${b.id}`);
  mkdirSync(outDir, { recursive: true });

  const todo = rows.filter((r) => !onlyPages || onlyPages.has(r.page));
  console.log(`[render] ${todo.length}쪽 (동시성 4)…`);
  let done = 0;
  async function renderPage(r: Row) {
    const spec = r.sceneSpec;
    const castRefs = spec?.cast?.map((c) => c.ref) ?? null;
    const needHelper = !!helperChar?.name && (castRefs ? castRefs.includes("helper") : false);
    const needHelpee = !!helpeeChar?.name && (castRefs ? castRefs.includes("helpee") : false);
    const prompt = buildPageImagePrompt(character, r.page, spec?.action ?? "", undefined, storyBible as never, {
      attachedReferencePortrait: true,
      theme: b.theme,
      ...(needHelper && helper ? { helperAnchor: { name: helperChar!.name, appearance: helper.appearance as never }, helperReferenceAttached: true } : {}),
      ...(needHelpee && helpee ? { helpeeAnchor: { name: helpeeChar!.name, appearance: helpee.appearance as never }, helpeeReferenceAttached: true } : {}),
      ...(spec ? { sceneSpec: spec } : {}),
    });
    const parts = [heroPart, ...(needHelper && helperPart ? [helperPart] : []), ...(needHelpee && helpeePart ? [helpeePart] : []), { text: prompt }];
    const b64 = await genImage(PAGE_MODEL_PRIMARY, { contents: [{ role: "user", parts }], generationConfig: buildImageGenerationConfig("page") });
    const pad = String(r.page).padStart(2, "0");
    const png = `${SCRATCH}/${b.id}_p${pad}.png`;
    writeFileSync(png, Buffer.from(b64, "base64"));
    execSync(`cwebp -quiet -q 86 "${png}" -o "${outDir}/p${pad}.webp"`);
    console.log(`  ✓ p${r.page} (${++done}/${todo.length})`);
  }
  const queue = [...todo];
  async function worker() { let r; while ((r = queue.shift())) await renderPage(r); }
  await Promise.all(Array.from({ length: 4 }, worker));

  makeThumb(b);

  const metaDir = resolve(ROOT, "docs/content/sample-books");
  mkdirSync(metaDir, { recursive: true });
  const meta = {
    id: b.id, language: b.language, title, authorName: b.authorName, heroName: b.hero.name,
    theme: b.theme, background, branch: b.pick === "B" ? 1 : 0,
    styleIdx: b.styleIdx, styleLabel: STYLE_LABEL[b.styleIdx],
    pages: rows.map((r) => ({ number: r.page, content: r.storyText ?? "" })),
  };
  writeFileSync(`${metaDir}/${b.id}.json`, JSON.stringify(meta, null, 2));
  console.log(`[done] ${outDir} · ${metaDir}/${b.id}.json`);
}

/**
 * 3권 JSON → src/lib/sampleBooks.ts (프런트가 읽는 테이블).
 * 저작·렌더의 진실은 docs/content/sample-books/*.json 이고 이 파일은 **생성물**이다
 * (gen_book_prose.ts와 같은 규율 — 손으로 두 곳을 고치지 않는다).
 */
/**
 * 랜딩 표지 썸네일 — 「이런 동화책이 완성돼요」가 이걸 쓴다.
 *
 * 🔴 랜딩에 1024px 원본을 걸지 않는다. 그 자리는 CSS 264px이 최대라 원본은 4배를 낭비하고,
 *    이 섹션은 **첫 화면 무게**에 들어간다(무게 게이트: 첫 방문 폰). 2배(528px)까지만 굽는다.
 *    팝업 안의 표지는 그대로 원본(**그 책의 `coverPage`쪽** webp)을 쓴다 — 거기선 책 크기로 그려진다.
 *    ⚠️ 쪽 번호가 책마다 갈릴 수 있게 된 뒤로 여기에 `COVER_SOURCE_PAGE`를 적으면 거짓이 된다
 *       (2026-09-05 — magic-s0A·adventure-s3B는 5쪽이다). 썸네일과 팝업이 **같은 쪽**에서 나와야
 *       "누른 것과 열린 것이 같은 책"이 성립한다 — 그 정합은 `sampleBooks.test.ts`가 잠근다.
 */
function coverPageOf(b: { coverPage?: number }): number {
  return b.coverPage ?? COVER_SOURCE_PAGE;
}

function makeThumb(b: SampleSpec) {
  const id = b.id;
  const pad = String(coverPageOf(b)).padStart(2, "0");
  const src = existsSync(`${SCRATCH}/${id}_p${pad}.png`)
    ? `${SCRATCH}/${id}_p${pad}.png`
    : resolve(ROOT, `public/assets/sample-books/${id}/p${pad}.webp`);
  if (!existsSync(src)) { console.error(`🔴 ${id}: p${pad} 없음 — 먼저 렌더할 것`); process.exit(1); }
  const out = resolve(ROOT, `public/assets/sample-books/${id}/cover-thumb.webp`);
  execSync(`cwebp -quiet -q 80 -resize 528 528 "${src}" -o "${out}"`);
  console.log(`  [thumb] ${id} → ${out.split("/").slice(-2).join("/")}`);
}

function emitTable() {
  const metaDir = resolve(ROOT, "docs/content/sample-books");
  const coverPageById = new Map(BOOKS.map((b) => [b.id, coverPageOf(b)]));
  const metas = BOOKS.map((b) => {
    const f = metaDir + "/" + b.id + ".json";
    if (!existsSync(f)) { console.error("🔴 " + b.id + ".json 없음 — 먼저 렌더할 것"); process.exit(1); }
    return JSON.parse(readFileSync(f, "utf8")) as {
      id: string; language: string; title: string; authorName: string; heroName: string;
      theme: string; background: string; branch: number; styleLabel: string;
      pages: { number: number; content: string }[];
    };
  });
  const q = (v: unknown) => JSON.stringify(v);
  const NL = String.fromCharCode(10);
  const body = metas.map((m) => [
    "  {",
    "    id: " + q(m.id) + ",",
    "    language: " + q(m.language) + ",",
    "    title: " + q(m.title) + ",",
    "    authorName: " + q(m.authorName) + ",",
    "    heroName: " + q(m.heroName) + ",",
    "    theme: " + q(m.theme) + ",",
    "    background: " + q(m.background) + ",",
    "    branch: " + m.branch + ",",
    "    styleLabel: " + q(m.styleLabel) + ",",
    "    coverPage: " + (coverPageById.get(m.id) ?? COVER_SOURCE_PAGE) + ",",
    "    coverImageUrl: " + q("/assets/sample-books/" + m.id + "/p" + String(coverPageById.get(m.id) ?? COVER_SOURCE_PAGE).padStart(2, "0") + ".webp") + ",",
    "    coverThumbUrl: " + q("/assets/sample-books/" + m.id + "/cover-thumb.webp") + ",",
    "    pages: [",
    ...m.pages.map((pg) =>
      "      { number: " + pg.number + ", content: " + q(pg.content) +
      ", imageUrl: " + q("/assets/sample-books/" + m.id + "/p" + String(pg.number).padStart(2, "0") + ".webp") + " },"),
    "    ],",
    "  },",
  ].join(NL)).join(NL);

  const header = [
    "/**",
    " * sampleBooks.ts — 랜딩 팝업이 여는 «샘플 동화책» 3권 (한2·영1).",
    " *",
    " * ⚠️ **생성물이다.** 손으로 고치지 말 것 — 저작·렌더는 scripts/gen_sample_book.ts 가 하고",
    " *    원본은 docs/content/sample-books/*.json 이다. 다시 만들려면:",
    " *      node scripts/gen_sample_book.ts --all && node scripts/gen_sample_book.ts --emit",
    " *",
    " * 본문은 라이브와 **같은 결정론 조립**(buildAuthoredBookOutputs)의 산출물이라 아이가 실제로",
    " * 받는 글과 바이트가 같다. 삽화는 같은 프롬프트 모듈로 오프라인 렌더한 것이다.",
    " * 표지 = 본문 그림 한 장(ADR-0045). 어느 쪽인지는 각 권의 `coverPage`가 진실이다 —",
    " * 기본값은 라이브와 같은 COVER_SOURCE_PAGE(3쪽)이고, 데모만 다른 쪽을 쓸 수 있다",
    " * (생성기 `SampleSpec.coverPage` 주석 — 라이브 상수는 무료 구간 제약이 있어 못 올린다).",
    " */",
    "",
    "export interface SampleBookPage {",
    "  number: number;",
    "  content: string;",
    "  imageUrl: string;",
    "}",
    "",
    "export interface SampleBook {",
    "  id: string;",
    "  /** 그 책의 언어 (ADR-0052) — 편지·부록·쪽번호가 이걸 따른다. */",
    "  language: string;",
    "  title: string;",
    "  /** 표지 바이라인의 «어린 작가» */",
    "  authorName: string;",
    "  heroName: string;",
    "  theme: string;",
    "  /** 부록 낱말 선택의 입력 — selectAppendixWords 가 theme와 함께 본다. */",
    "  background: string;",
    "  branch: number;",
    "  /** 사람이 읽는 화풍 라벨 */",
    "  styleLabel: string;",
    "  /**",
    "   * 표지로 쓴 본문 쪽 번호. 기본은 COVER_SOURCE_PAGE(3)이고 데모가 다른 쪽을 고를 수 있다.",
    "   *",
    "   * ⚠️ **화면은 이 값을 안 읽는다** — 표지는 `coverImageUrl`·`coverThumbUrl`로 그린다.",
    "   *    이 필드는 «그 두 경로가 정말 이 쪽에서 나왔는가»를 `sampleBooks.test.ts`가 잠그기",
    "   *    위해 있다. 소비부가 없다고 지우면 그 계약이 함께 사라진다.",
    "   */",
    "  coverPage: number;",
    "  /** 팝업 안에서 쓰는 표지 원본(1024). */",
    "  coverImageUrl: string;",
    "  /** 랜딩 표지 스택이 쓰는 썸네일(528) — 첫 화면 무게 때문에 원본을 안 건다. */",
    "  coverThumbUrl: string;",
    "  pages: SampleBookPage[];",
    "}",
    "",
    "export const SAMPLE_BOOKS: SampleBook[] = [",
  ].join(NL);

  const out = header + NL + body + NL + "];" + NL + NL +
    "export function sampleBookById(id: string): SampleBook | undefined {" + NL +
    "  return SAMPLE_BOOKS.find((b) => b.id === id);" + NL + "}" + NL;
  const outPath = resolve(ROOT, "src/lib/sampleBooks.ts");
  writeFileSync(outPath, out);
  console.log("[emit] " + outPath + " — " + metas.length + "권 · " + metas.reduce((n, m) => n + m.pages.length, 0) + "쪽");
}

/**
 * `--retitle` — **제목만** 다시 고른다. 그림도 본문도 안 건드린다.
 *
 * 왜 있나: 제목 후보를 바꾸려고 `--all`을 돌리면 삽화 30장이 통째로 재롤된다(Gemini 콜 ·
 * 그림이 달라진다 · 승인본이 날아간다). 조립은 결정론이라 네트워크 0회로 제목만 다시 뽑을 수 있다.
 * 그래서 «후보 번호를 바꾼다»가 그림을 인질로 잡지 않는다.
 */
if (retitleOnly) {
  const metaDir = resolve(ROOT, "docs/content/sample-books");
  for (const b of targets) {
    const f = `${metaDir}/${b.id}.json`;
    if (!existsSync(f)) { console.error(`🔴 ${b.id}.json 없음`); process.exit(1); }
    const meta = JSON.parse(readFileSync(f, "utf8")) as { title: string };
    const next = assemble(b).titleSuggestions[b.titleIdx ?? 0];
    console.log(`${b.id}: 《${meta.title}》 → 《${next}》${meta.title === next ? "  (그대로)" : ""}`);
    meta.title = next;
    writeFileSync(f, JSON.stringify(meta, null, 2));
  }
  process.exit(0);
}
if (thumbsOnly) { for (const b of targets) makeThumb(b); process.exit(0); }
if (emitOnly) { emitTable(); process.exit(0); }

for (const b of targets) await buildOne(b);
