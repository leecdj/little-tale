/**
 * gen_book_cover.ts — 성장 책(StoryBook) 표지 래스터 4장 생성 (universal, 6테마 공통).
 *
 * 왜: StoryBook 표지의 "이야기 풍경 쌓기"(해→언덕→길→나무→완성)를 플랫 파스텔 그림책 래스터로.
 *    조각을 모을수록 표지에 요소가 하나씩 늘어난다(state 1..4). state 0(빈 표지)은 그림 없음.
 * 화풍 일관성: gen_choice_cards.ts와 동일 파이프라인(같은 이미지 모델 + 참조 첨부).
 *   모델명은 여기 적지 않는다 — `_shared/imageModels.ts`의 PAGE_MODEL_PRIMARY가 진실이고,
 *   두 스크립트가 그 하나를 본다. 이름을 문서에 복제하면 교체 때 또 어긋난다.
 *    **체인 생성** — state1은 씬 배경(flat 세계·팔레트 앵커)을 참조, state2..4는 직전 .new.webp를
 *    참조로 "같은 장면에 요소 하나만 추가" → 증분 일관성(선택카드가 캐릭터 유지하는 원리).
 * 안전: 라이브(book-cover-N.webp)를 덮지 않고 book-cover-N.new.webp로 낸다 → 육안 승인 후 교체.
 *
 * 사용: node scripts/gen_book_cover.ts            (1→2→3→4 전량 체인)
 *       node scripts/gen_book_cover.ts 3          (state 3만 재롤 — 참조는 라이브 book-cover-2.webp
 *                                                  또는 없으면 book-cover-2.new.webp)
 *   (GEMINI_API_KEY 필요 — .env 또는 ../../.env)
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PAGE_MODEL_PRIMARY } from "../supabase/functions/_shared/imageModels.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const COVERS = resolve(ROOT, "public/assets/covers");
// 화풍 시드 앵커 — 참조 없는 순수 생성은 외곽선·해 모양이 드리프트하고, 씬 배경(언덕 포함)을 쓰면
// "빈 첫 페이지"가 안 나온다. 그래서 state1은 이 플랫 파스텔 시드를 앵커로 쓰되 내용은 "다 지운" 지시.
// 기본값 = 씬 배경(adventure-1, 항상 존재) → fresh checkout에서도 전량 체인이 돈다(순환참조 없음).
// covers/book-cover-4.webp(완성본)가 있으면 그걸 우선(더 정합) — 재생성 시 화풍이 기존 세트와 붙는다.
const STYLE_SEED = existsSync(resolve(COVERS, "book-cover-4.webp"))
  ? resolve(COVERS, "book-cover-4.webp")
  : resolve(ROOT, "public/assets/scenes/adventure-1.webp");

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

// 플랫 파스텔 그림책 STYLE — gen_choice_cards.ts:35-39 변형(스티커 테두리 대신 풍경이 프레임을 채움).
const STYLE =
  `Soft rounded children's-book cartoon illustration with thick clean rounded outlines and flat gentle cel shading. ` +
  `Warm pastel palette (soft coral, warm peach, buttery cream, sage mint green, gentle sky blue, soft lilac; never navy, never dark brown, never neon). ` +
  `A tiny cozy storybook landscape that fills a square frame edge to edge, no border, no character, no people, no animals. ` +
  `Cheerful, cozy, for ages 4-8. Absolutely no text, no letters, no words, no captions anywhere in the image.`;

const CHAIN = `Use the attached reference image; keep the exact same scene, style, palette and composition, add ONLY the described element. `;

/** state → { 참조 결정, add 프롬프트 }. state1은 화풍 시드 앵커, 2..4는 직전 표지 체인. 모두 참조 첨부. */
const STEPS: Record<number, { add: string; refFor: (n: number) => string }> = {
  1: {
    // 화풍 시드(STYLE_SEED)를 앵커로 화풍·선·색만 빌려오고 내용은 "다 지우고 빈 첫 페이지"로 지시.
    // 순환참조 회피: 직전 표지(state0)가 없으므로 시드는 완성본 or 씬 배경(둘 다 항상 존재).
    add: `${STYLE} Use the attached reference image ONLY as a guide for art style, line weight, outline color and pastel palette — do NOT copy its scenery. Make this the blank FIRST page of a story: ONLY a soft pastel sky with one bright round smiling sun in the upper right, and a low flat pale-green grass strip along the very bottom. NO hills, NO trees, NO flowers, NO path, NO mountains — mostly empty sky.`,
    refFor: () => STYLE_SEED,
  },
  2: {
    add: `${CHAIN}Add ONLY: soft rolling green hills across the lower half and a gentle winding pale path.`,
    refFor: (n) => refCover(n - 1),
  },
  3: {
    add: `${CHAIN}Add ONLY: one round leafy pastel tree standing on the left side.`,
    refFor: (n) => refCover(n - 1),
  },
  4: {
    add: `${CHAIN}Add ONLY: a few small cheerful flowers along the path and a soft pale rainbow arc in the sky; make the scene feel finished, lush and complete.`,
    refFor: (n) => refCover(n - 1),
  },
};

/** state n의 참조 표지 경로 — 라이브(.webp) 우선, 없으면 스테이징(.new.webp). */
function refCover(n: number): string {
  const live = resolve(COVERS, `book-cover-${n}.webp`);
  const stg = resolve(COVERS, `book-cover-${n}.new.webp`);
  if (existsSync(live)) return live;
  if (existsSync(stg)) return stg;
  throw new Error(`state ${n} 참조 없음 — book-cover-${n}(.new).webp 먼저 생성 필요`);
}

async function gen(state: number): Promise<string> {
  const step = STEPS[state];
  if (!step) throw new Error(`state는 1..4 (받음: ${state})`);
  const ref = step.refFor(state);
  const out = resolve(COVERS, `book-cover-${state}.new.webp`);
  // 참조 있으면 [이미지, 텍스트], 없으면(state1) 텍스트만 = 순수 text-to-image.
  const parts: Array<{ inlineData?: { mimeType: string; data: string } } | { text: string }> = [];
  if (ref) {
    if (!existsSync(ref)) throw new Error(`참조 없음: ${ref}`);
    parts.push({ inlineData: { mimeType: ref.endsWith(".png") ? "image/png" : "image/webp", data: readFileSync(ref).toString("base64") } });
  }
  parts.push({ text: step.add });
  const t0 = Date.now();
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEY },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "1:1" } },
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 180)}`);
  const json = await res.json();
  const respParts = json?.candidates?.[0]?.content?.parts ?? [];
  const inline = respParts.find((p: { inlineData?: { data?: string }; inline_data?: { data?: string } }) => p?.inlineData?.data || p?.inline_data?.data);
  const b64 = inline?.inlineData?.data || inline?.inline_data?.data;
  if (!b64) throw new Error(`이미지 파트 없음 — ${JSON.stringify(json).slice(0, 200)}`);
  const png = out.replace(/\.webp$/, ".png");
  writeFileSync(png, Buffer.from(b64, "base64"));
  execSync(`cwebp -quiet -q 85 "${png}" -o "${out}"`);
  execSync(`rm -f "${png}"`);
  return `${Math.round(Buffer.from(b64, "base64").length / 1024)}KB ${Date.now() - t0}ms`;
}

const args = process.argv.slice(2).map(Number).filter((n) => n >= 1 && n <= 4);
const states = args.length ? args : [1, 2, 3, 4];
if (!existsSync(COVERS)) execSync(`mkdir -p "${COVERS}"`);

// 체인은 순차 — 앞 state의 .new.webp가 뒤 state의 참조가 되므로 병렬 불가.
for (const s of states.sort((a, b) => a - b)) {
  try { console.log(`✅ book-cover-${s}.new.webp  (${await gen(s)})`); }
  catch (e) { console.log(`❌ state ${s}: ${(e as Error).message}`); break; }
}
