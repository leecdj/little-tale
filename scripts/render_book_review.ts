/**
 * render_book_review.ts — 48권 통독 라운드의 **배치 렌더러**(편집장 결정 2-A·3-A · 2026-09-05).
 *
 * 아이가 결제 후 받는 것과 **같은 경로**로 그린다:
 *   본문   = `buildAuthoredBookOutputs` 결정론 조립 (LLM 0콜)
 *   초상   = 라이브 Edge `generate-character-images`
 *   삽화   = `bookPageRender.ts` (= 랜딩 샘플북과 **같은 조립 모듈**)
 *
 * ## 사용
 *   node scripts/render_book_review.ts --dry                  # 콜 0회 — 스펙·쪽수·정렬만 센다
 *   node scripts/render_book_review.ts family                 # 한 테마 8권 (파일럿)
 *   node scripts/render_book_review.ts all                    # 48권
 *   node scripts/render_book_review.ts family-s1A --pages=3,7 # 그 쪽만 다시
 *   node scripts/render_book_review.ts family-s1A --reroll=3 --pages=7
 *        ↑ 판별 규율 3-A 2단: 같은 프롬프트로 3장 더 뽑아 «재현되는 결함인가»를 본다.
 *          원본을 덮지 않고 `reroll/p07.r1.webp`로 쌓는다.
 *
 * ## 규율
 * - **재개 가능**: 이미 있는 쪽은 건너뛴다(`--force`로 덮어쓰기). 480장을 한 번에 못 끝내도 이어서 돈다.
 * - **초상은 캐시가 정본**: `_portraits/<key>_hero.png`. 다시 굽지 않는다 —
 *   전후 대조에서 초상이 바뀌면 **비교 변수가 둘**이 되어 「지시가 먹혔는가」를 못 읽는다.
 * - **프롬프트 원문을 같이 남긴다**(`prompts/pNN.txt`) — 판별 규율 3-A 1단(원문 대조)이 0원인 이유.
 * - 산출은 **리포 밖**(`~/dev/wonder-words-ai-review-48/`). 480장 webp를 커밋하지 않는다.
 */
import { writeFileSync, readFileSync, existsSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { extractCharacterAppearance } from "../supabase/functions/_shared/pipeline/characterLock.ts";
import { buildImageGenerationConfig } from "../supabase/functions/_shared/prompts/imageGenerationConfig.ts";
import { getImageModelUrl, PAGE_MODEL_PRIMARY } from "../supabase/functions/_shared/imageModels.ts";
import { buildHelperPortraitDescription } from "../src/lib/helperPortraitPrompt.ts";
import { buildBookCharacter, buildBookStoryBible, buildBookPagePrompt, PORTRAIT_STYLE_TAG } from "./bookPageRender.ts";
import { buildReviewBook, type ReviewBook } from "./bookReviewAssemble.ts";
import { REVIEW_BOOKS, STYLE_LABEL, type ReviewSpec } from "./bookReviewSpecs.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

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

/** 산출 루트 — 리포 밖(워크북과 같은 관례). */
export const REVIEW_DIR = env.BOOK_REVIEW_DIR ?? resolve(homedir(), "dev/wonder-words-ai-review-48");

const argv = process.argv.slice(2);
const has = (f: string) => argv.includes(f);
const num = (f: string, d: number) => {
  const a = argv.find((x) => x.startsWith(`${f}=`));
  return a ? Number(a.slice(f.length + 1)) : d;
};
const dry = has("--dry");
const force = has("--force");
const reroll = num("--reroll", 0);
const concurrency = num("--concurrency", 4);
const pagesArg = argv.find((a) => a.startsWith("--pages="));
const onlyPages = pagesArg ? new Set(pagesArg.slice(8).split(",").map(Number)) : null;
const targetArg = argv.filter((a) => !a.startsWith("--"))[0] ?? "all";

function selectSpecs(arg: string): ReviewSpec[] {
  if (arg === "all") return REVIEW_BOOKS;
  const keys = arg.split(",").map((s) => s.trim());
  const byKey = REVIEW_BOOKS.filter((b) => keys.includes(b.key));
  if (byKey.length) return byKey;
  const byTheme = REVIEW_BOOKS.filter((b) => keys.includes(b.theme as string));
  if (byTheme.length) return byTheme;
  console.error(`모르는 대상: ${arg}\n테마 또는 권 키(family-s1A)를 준다.`);
  process.exit(1);
}
const targets = selectSpecs(targetArg);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function genImage(body: unknown, attempts = 3): Promise<string> {
  let lastErr: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      const r = await fetch(getImageModelUrl(PAGE_MODEL_PRIMARY), {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY! },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${(await r.text()).slice(0, 160)}`);
      const d = await r.json();
      const b64 = d?.candidates?.[0]?.content?.parts
        ?.find((p: { inlineData?: { data?: string } }) => p?.inlineData?.data)?.inlineData?.data;
      if (!b64) throw new Error("이미지 없음");
      return b64 as string;
    } catch (e) {
      lastErr = e;
      if (i < attempts) await sleep(1500 * i);
    }
  }
  throw lastErr;
}

/** 주인공 초상 = 라이브 Edge. **캐시가 정본** — 있으면 절대 다시 굽지 않는다. */
async function heroPortrait(spec: ReviewSpec) {
  const dir = `${REVIEW_DIR}/_portraits`;
  mkdirSync(dir, { recursive: true });
  const png = `${dir}/${spec.key}_hero.png`;
  const app = `${dir}/${spec.key}_hero.appearance.json`;
  if (existsSync(png) && existsSync(app)) {
    return { b64: readFileSync(png).toString("base64"), appearance: JSON.parse(readFileSync(app, "utf8")) };
  }
  const r = await fetch(`${env.VITE_SUPABASE_URL}/functions/v1/generate-character-images`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY!,
    },
    body: JSON.stringify({
      character: {
        name: spec.hero.name, type: spec.hero.type,
        characterType: spec.world === "human" ? "human" : "animal",
        signatureItem: spec.hero.signatureItem, accentColor: spec.hero.accentColor,
      },
      variantIndex: spec.styleIdx,
    }),
    signal: AbortSignal.timeout(180_000),
  });
  if (!r.ok) throw new Error(`generate-character-images HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const d = await r.json() as { image?: string; appearance?: unknown; error?: string };
  if (!d.image) throw new Error(`초상 없음: ${d.error ?? "unknown"}`);
  const b64 = d.image.replace(/^data:image\/\w+;base64,/, "");
  writeFileSync(png, Buffer.from(b64, "base64"));
  writeFileSync(app, JSON.stringify(d.appearance ?? null, null, 1));
  return { b64, appearance: d.appearance ?? null };
}

/** 조연 초상 — 프로덕션과 같은 순수 함수로 문구를 만든다. 역시 캐시가 정본. */
async function sidePortrait(spec: ReviewSpec, slot: "helper" | "helpee", name: string, trait: string, humanForm?: "kin" | "peer") {
  const dir = `${REVIEW_DIR}/_portraits`;
  mkdirSync(dir, { recursive: true });
  const png = `${dir}/${spec.key}_${slot}.png`;
  const app = `${dir}/${spec.key}_${slot}.appearance.json`;
  if (existsSync(png) && existsSync(app)) {
    return { name, b64: readFileSync(png).toString("base64"), appearance: JSON.parse(readFileSync(app, "utf8")) };
  }
  const desc = buildHelperPortraitDescription(name, trait, {
    world: spec.world, heroSpeciesKo: spec.world === "human" ? "어린이" : spec.hero.typeKo, humanForm,
  });
  const b64 = await genImage({
    contents: [{ role: "user", parts: [{ text: `Full-body character portrait, front-facing, plain solid white background, ${PORTRAIT_STYLE_TAG[spec.styleIdx]} children's book illustration. ${desc} Clear, friendly, centered, no text.` }] }],
    generationConfig: { responseModalities: ["IMAGE"] },
  });
  writeFileSync(png, Buffer.from(b64, "base64"));
  let appearance: unknown = null;
  try { appearance = await extractCharacterAppearance(`data:image/png;base64,${b64}`, name, env.GEMINI_API_KEY!); }
  catch { /* 무해 — 락 없이도 그림은 나온다 */ }
  writeFileSync(app, JSON.stringify(appearance, null, 1));
  return { name, b64, appearance };
}

/** 검수판이 임베드할 작은 판 + 원본 판을 함께 굽는다. */
function writeWebp(pngPath: string, fullPath: string, reviewPath?: string) {
  execFileSync("cwebp", ["-quiet", "-q", "86", pngPath, "-o", fullPath]);
  if (reviewPath) execFileSync("cwebp", ["-quiet", "-q", "72", "-resize", "600", "0", pngPath, "-o", reviewPath]);
}

/** 검수판이 읽는 권 단위 원장. 그림 없이도 이 파일만으로 판이 서야 한다. */
function writeBookJson(spec: ReviewSpec, book: ReviewBook) {
  const dir = `${REVIEW_DIR}/${spec.key}`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/book.json`, JSON.stringify({
    key: spec.key, theme: spec.theme, seed: spec.seed, pick: spec.pick,
    styleIdx: spec.styleIdx, styleLabel: STYLE_LABEL[spec.styleIdx], world: spec.world,
    hero: spec.hero, authorName: spec.authorName,
    title: book.title, background: book.background,
    helper: book.helper ?? null, helpee: book.helpee ?? null,
    pages: book.pages.map((p) => ({
      page: p.page, raw: p.raw, filled: p.filled, alignOk: p.alignOk,
      lines: p.lines,
      shot: p.sceneSpec?.shot ?? null,
      action: p.sceneSpec?.action ?? null,
      cast: p.sceneSpec?.cast?.map((c) => c.ref) ?? [],
    })),
  }, null, 1));
}

async function renderBook(spec: ReviewSpec) {
  const book = buildReviewBook(spec);
  const dir = `${REVIEW_DIR}/${spec.key}`;
  mkdirSync(`${dir}/review`, { recursive: true });
  mkdirSync(`${dir}/prompts`, { recursive: true });
  mkdirSync(`${dir}/_png`, { recursive: true });
  writeBookJson(spec, book);

  const todo = book.pages.filter((p) => {
    if (onlyPages && !onlyPages.has(p.page)) return false;
    if (reroll > 0) return true;
    return force || !existsSync(`${dir}/p${String(p.page).padStart(2, "0")}.webp`);
  });
  if (!todo.length) { console.log(`  ↺ ${spec.key} — 이미 다 있음`); return { ok: 0, fail: 0 }; }

  const hero = await heroPortrait(spec);
  const helper = book.helper ? await sidePortrait(spec, "helper", book.helper.name, book.helper.trait ?? "", book.helper.humanForm) : null;
  const helpee = book.helpee ? await sidePortrait(spec, "helpee", book.helpee.name, book.helpee.trait ?? "") : null;

  const character = buildBookCharacter(spec.key, spec.hero, spec.world);
  const storyBible = buildBookStoryBible(spec.hero, spec.world, spec.styleIdx, hero.appearance);
  const heroPart = { inlineData: { mimeType: "image/png", data: hero.b64 } };

  let ok = 0, fail = 0;
  const queue = [...todo];
  async function worker() {
    let p;
    while ((p = queue.shift())) {
      const pad = String(p.page).padStart(2, "0");
      try {
        const { prompt, needHelper, needHelpee } = buildBookPagePrompt({
          character, page: p.page, spec: p.sceneSpec, storyBible, theme: spec.theme,
          helper: helper ? { name: helper.name, appearance: helper.appearance } : null,
          helpee: helpee ? { name: helpee.name, appearance: helpee.appearance } : null,
        });
        writeFileSync(`${dir}/prompts/p${pad}.txt`, prompt);
        const parts = [
          heroPart,
          ...(needHelper && helper ? [{ inlineData: { mimeType: "image/png", data: helper.b64 } }] : []),
          ...(needHelpee && helpee ? [{ inlineData: { mimeType: "image/png", data: helpee.b64 } }] : []),
          { text: prompt },
        ];
        const rounds = reroll > 0 ? reroll : 1;
        for (let n = 1; n <= rounds; n++) {
          const b64 = await genImage({ contents: [{ role: "user", parts }], generationConfig: buildImageGenerationConfig("page") });
          const png = `${dir}/_png/p${pad}${reroll ? `.r${n}` : ""}.png`;
          writeFileSync(png, Buffer.from(b64, "base64"));
          if (reroll > 0) {
            mkdirSync(`${dir}/reroll`, { recursive: true });
            writeWebp(png, `${dir}/reroll/p${pad}.r${n}.webp`, `${dir}/reroll/p${pad}.r${n}.review.webp`);
          } else {
            writeWebp(png, `${dir}/p${pad}.webp`, `${dir}/review/p${pad}.webp`);
          }
          ok++;
        }
      } catch (e) {
        fail++;
        console.error(`  ✗ ${spec.key} p${p.page}: ${(e as Error).message}`);
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  console.log(`  ✓ ${spec.key} — ${ok}장${fail ? ` · 실패 ${fail}` : ""}`);
  return { ok, fail };
}

// ── 실행 ──
if (dry) {
  let pages = 0, misaligned = 0, dropped = 0;
  for (const spec of targets) {
    const book = buildReviewBook(spec);
    pages += book.pages.length;
    misaligned += book.pages.filter((p) => !p.alignOk).length;
    dropped += book.pages.reduce((a, p) => a + p.lines.filter((l) => l.dropped).length, 0);
    console.log(`${spec.key.padEnd(16)} ${STYLE_LABEL[spec.styleIdx].padEnd(7)} ${spec.world.padEnd(6)} ${spec.hero.name.padEnd(4)} 《${book.title}》`);
  }
  console.log(`\n권 ${targets.length} · 쪽 ${pages} · 정렬실패 ${misaligned} · 드롭된 줄 ${dropped}`);
  console.log(`산출 예정: ${REVIEW_DIR}`);
  process.exit(misaligned ? 1 : 0);
}

if (!env.GEMINI_API_KEY) { console.error("GEMINI_API_KEY 필요 (.env)"); process.exit(1); }
if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_PUBLISHABLE_KEY) { console.error("VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY 필요 (.env)"); process.exit(1); }

const started = Date.now();
let totalOk = 0, totalFail = 0;
for (const spec of targets) {
  const r = await renderBook(spec);
  totalOk += r.ok; totalFail += r.fail;
}
const mins = ((Date.now() - started) / 60000).toFixed(1);
console.log(`\n[done] ${totalOk}장 · 실패 ${totalFail} · ${mins}분 · ${REVIEW_DIR}`);
if (totalFail) process.exit(1);
