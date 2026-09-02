/**
 * gen_object_shots.ts — **사물 샷을 미리 구워 둔다** (2026-09-02 · 편집장 「API 비용 아끼려면」).
 *
 * ## 왜 미리 굽나 — 비용보다 품질이 앞선다
 *
 * 사물 샷(10장 책의 p2·p8 중 `focus`가 저작된 쪽)에는 **아이 것이 하나도 없다.**
 * 아이 캐릭터도 이름도 선택의 결과도 화면에 없다. 같은 테마·시드·분기를 고른 두 아이는
 * 이미 같은 무대·같은 소품·같은 본문을 본다 — 사물 쪽은 원래부터 «아이 것이 아닌 부분»이라
 * 얼려도 개인화에서 잃는 것이 없다.
 *
 * 그런데 **지금은 아이마다 주사위를 던진다.** 2026-09-02 하루에만 실렌더가 게이트가 못 잡은
 * 결함을 다섯 번 냈다(곰 잔존·이끼 카펫·롭이어·별 얼굴·지도 두 장). 미리 구우면 사람이
 * **한 번 보고, 마음에 안 들면 다시 굽고, 확정한다** — 힌트 카드 823장·부록 321장이 이미 그 방식이다.
 * 비용 절감(권당 0.65쪽)은 그다음이다. 다만 p2는 **무료 구간**이라 결제 안 하는 방문자에게도
 * 나가던 돈이라, 체감은 숫자보다 크다.
 *
 * ## 무엇이 이미지를 정하나 — 그리고 무엇을 뺐나
 *
 * 프롬프트는 **운영과 같은 조립부**(`buildSceneSpecForPage` → `buildPageImagePrompt`)를 그대로 쓴다.
 * 베끼지 않는다 — 베끼면 운영이 바뀌는 날 이 스크립트만 낡는다.
 *
 * 다만 두 가지를 다르게 둔다. 둘 다 **아이에 따라 달라지는 축**이라, 그대로 두면 «미리 구울 수
 * 있다»는 전제가 깨진다:
 *
 *   ⑴ **SCENE ACTION에서 토큰 줄을 뺀다.** 산문의 `%APPROACH_ACT%` 줄은 아이가 고른 접근 방식
 *      («살금살금 다가갔어요» / «쪼그려 앉았어요»…)이다. 그런데 그 쪽엔 **인물이 없으므로**
 *      그 줄은 그림에 그릴 것이 없다 — 빼면 이미지가 정적 데이터만의 함수가 된다.
 *   ⑵ **초상을 첨부하지 않는다.** 아이 캐릭터 초상은 아이마다 다르다. 사물 샷에서 초상은 이미
 *      «화풍 표본»으로만 쓰이므로(`image.ts`의 STYLE SAMPLE ONLY 블록), 글로 적힌 `artStyle`만으로
 *      같은 자리를 채운다. 실측(2026-09-02): 초상 없이 구운 것과 붙여 구운 것이 같은 결이었다.
 *
 * ## 왜 화풍 3벌인가
 *
 * 화풍은 아이가 고르는 것이 아니라 **무작위 배정**이다(3종). 실측(2026-09-02, 같은 책 같은 쪽을
 * 셋으로 구움): 인물 쪽의 차이는 작지만 **사물 쪽에서는 ①이 3D 렌더에 가깝고 ③이 확실히 그림에
 * 가깝다.** 그래서 한 장으로 갈음할 수 없다 — 쪽마다 3벌을 굽는다.
 * (💡 셋의 차이가 «크레용 질감»·«셀 셰이딩»이라 부를 만큼은 아니었다. 화풍 체계 자체의 문제라
 *    여기서 다루지 않는다 — BACKLOG 별건.)
 *
 * ## 쓰는 법
 *
 *   npx tsx scripts/gen_object_shots.ts                 # 전수(미저작·기존 파일은 건너뜀)
 *   npx tsx scripts/gen_object_shots.ts magic           # 그 테마만
 *   npx tsx scripts/gen_object_shots.ts magic 2 B 2     # 테마·시드·분기·쪽 한 장
 *   npx tsx scripts/gen_object_shots.ts --force         # 이미 있어도 다시 굽는다
 *   npx tsx scripts/gen_object_shots.ts --list          # 굽지 않고 대상만 센다(무료)
 *
 * 🔴 **이미 있는 파일은 덮지 않고 `.new.webp`로 낸다** — 육안 승인 전에 원본이 사라지면
 *    되돌릴 것이 없다(`gen_appendix_art.ts`와 같은 규율).
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { execSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildPageImagePrompt } from "../supabase/functions/_shared/prompts/image.ts";
import { buildSceneSpecForPage, OBJECT_PAGES_BY_COUNT } from "../supabase/functions/_shared/prompts/companionSceneSpec.ts";
import { sceneColumnsFor, bookPaletteFor } from "../supabase/functions/_shared/prompts/companionSceneColumns.ts";
import { sceneExtrasFor } from "../supabase/functions/_shared/prompts/companionSceneExtras.ts";
import { STORYBOOK_PAGE_COUNT } from "../supabase/functions/_shared/storyPageCount.ts";
import { getImageModelUrl, PAGE_MODEL_PRIMARY } from "../supabase/functions/_shared/imageModels.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const OUT = resolve(ROOT, "public/assets/object-shots");
const PROSE_DIR = resolve(ROOT, "docs/content/book-prose-candidates");

const THEMES = ["adventure", "family", "friendship", "growth", "magic", "nature"] as const;

/* 🔴 화풍 3종은 **프런트 원본을 그대로 가져온다**(베끼지 않는다).
   실사고 2026-09-02: 처음엔 이 파일에 사본을 두었는데 크레용 판이 한 줄 어긋나 있었다
   (원본엔 「Keep the character design clear and readable…」가 더 있다). 이번 건은 그 줄이
   **캐릭터 디자인**에 관한 것이고 사물 샷엔 인물이 없어 그림에 영향이 없었지만, 사본은
   언제든 그렇게 조용히 낡는다 — 굽는 것과 화면이 쓰는 것이 다르면 사전 생성의 전제가 깨진다.
   ⚠️ 이미 구운 ③ 31장은 사본으로 구웠고 **편집장 승인을 받았다.** 다시 굽지 말 것 —
      승인된 그림을 «영향 없는 차이» 때문에 버리는 것이 더 나쁘다(다시 구우면 다른 그림이 나온다). */
import { CHARACTER_VISUAL_STYLE_VARIANTS } from "../src/lib/bookTypes.ts";
const STYLE_VARIANTS = CHARACTER_VISUAL_STYLE_VARIANTS;

function loadKey(name: string): string | undefined {
  if (process.env[name]) return process.env[name];
  if (existsSync(resolve(ROOT, ".env"))) {
    for (const line of readFileSync(resolve(ROOT, ".env"), "utf8").split("\n")) {
      const m = line.match(new RegExp(`^${name}=["']?([^"'\\n]+)["']?`));
      if (m) return m[1];
    }
  }
  return undefined;
}

/** 그 책 그 쪽의 산문에서 **아이가 고른 줄만** 뺀다(토큰 줄). 나머지는 저작 그대로. */
function staticProse(theme: string, seed: number, branch: 0 | 1, page: number): string | null {
  const f = `${PROSE_DIR}/${theme}-s${seed}${branch === 0 ? "A" : "B"}-${STORYBOOK_PAGE_COUNT}p.json`;
  try {
    const pages = (JSON.parse(readFileSync(f, "utf8")) as { pages: string[] }).pages;
    const raw = pages[page - 1];
    if (!raw) return null;
    return raw.split("\n").filter((l) => !l.includes("%")).join("\n").trim() || null;
  } catch { return null; }
}

export type ObjectShotTarget = {
  theme: string; seed: number; branch: 0 | 1; page: number; style: number; file: string;
};

/** 굽을 것 전수 — `focus`가 저작된 사물 샷 쪽 × 화풍 3벌. */
export function objectShotTargets(): ObjectShotTarget[] {
  const pages = [...(OBJECT_PAGES_BY_COUNT[STORYBOOK_PAGE_COUNT] ?? [])];
  const out: ObjectShotTarget[] = [];
  for (const theme of THEMES) {
    for (let seed = 0; seed < 4; seed++) {
      for (const branch of [0, 1] as const) {
        const cols = sceneColumnsFor(theme, seed, branch, STORYBOOK_PAGE_COUNT);
        if (!cols) continue;
        for (const page of pages) {
          if (!cols[page]?.focus) continue;
          for (let style = 0; style < STYLE_VARIANTS.length; style++) {
            out.push({
              theme, seed, branch, page, style,
              file: `${theme}-s${seed}${branch === 0 ? "A" : "B"}-p${page}-st${style}.webp`,
            });
          }
        }
      }
    }
  }
  return out;
}

/** 운영과 **같은 조립부**로 프롬프트를 만든다 — 베끼지 않는다(베끼면 운영이 바뀌는 날 여기만 낡는다). */
export function objectShotPrompt(t: ObjectShotTarget): string {
  const cols = sceneColumnsFor(t.theme, t.seed, t.branch, STORYBOOK_PAGE_COUNT)!;
  const row = cols[t.page]!;
  const extras = sceneExtrasFor(t.theme, t.seed, t.branch, STORYBOOK_PAGE_COUNT)?.[t.page];
  const prose = staticProse(t.theme, t.seed, t.branch, t.page) ?? "";
  const background = (JSON.parse(
    readFileSync(`${PROSE_DIR}/${t.theme}-s${t.seed}${t.branch === 0 ? "A" : "B"}-${STORYBOOK_PAGE_COUNT}p.json`, "utf8"),
  ) as { background: string }).background;

  const spec = buildSceneSpecForPage(t.page, {
    beat: prose, storyText: prose, emotion: "curious", background,
    heroName: "주인공", theme: t.theme, seed: t.seed, branch: t.branch,
    scenery: row.scenery, props: row.props, focus: row.focus,
    palette: bookPaletteFor(t.theme, t.seed) ?? undefined,
    ...(extras?.length ? { extras } : {}),
  });

  /* 초상은 안 붙인다(위 주석 ⑵). `storyBibleReadyForImagePrompt`를 통과시키려면 description·
     signatureFeatures가 있어야 하지만, 사물 샷 분기는 **artStyle만 쓰고 나머지는 안 싣는다**
     (`buildImageCharacterBlock(..., objectShot)`) — 그래서 여기 값이 그림에 새지 않는다. */
  const bible = {
    characterName: "주인공", characterType: "animal", traits: [], ability: "",
    visualAnchor: {
      description: "(style anchor only — no character on object pages)",
      selectedImageUrl: "", signatureFeatures: ["(style anchor only)"],
      artStyle: STYLE_VARIANTS[t.style], appearance: undefined,
    },
    behaviorRules: [], signatureItem: "", consistencyRules: [],
  };
  return String(buildPageImagePrompt(
    { name: "주인공", species: "animal", description: "(no character on this page)" } as never,
    t.page, prose, undefined, bible as never,
    { sceneSpec: spec as never, theme: t.theme, setting: background, attachedReferencePortrait: false },
  ));
}

async function bake(t: ObjectShotTarget, apiKey: string, force: boolean): Promise<string> {
  const started = Date.now();
  const exists = existsSync(resolve(OUT, t.file));
  if (exists && !force) return "건너뜀(이미 있음)";
  // 🔴 덮지 않는다 — 육안 승인 전에 원본이 사라지면 되돌릴 것이 없다.
  const stem = exists ? t.file.replace(/\.webp$/, ".new") : t.file.replace(/\.webp$/, "");

  const res = await fetch(getImageModelUrl(PAGE_MODEL_PRIMARY), {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({ contents: [{ parts: [{ text: objectShotPrompt(t) }] }] }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 160)}`);
  const json = await res.json();
  const parts = json?.candidates?.[0]?.content?.parts ?? [];
  const inline = parts.find((p: { inlineData?: { data?: string }; inline_data?: { data?: string } }) =>
    p?.inlineData?.data || p?.inline_data?.data);
  const b64 = inline?.inlineData?.data || inline?.inline_data?.data;
  if (!b64) throw new Error(`이미지 파트 없음 — ${JSON.stringify(json).slice(0, 160)}`);

  mkdirSync(OUT, { recursive: true });
  const png = resolve(OUT, `${stem}.png`);
  writeFileSync(png, Buffer.from(b64, "base64"));
  // 책 쪽 그림은 화면을 채운다 — 모델이 준 해상도를 줄이지 않는다(부록 낱말 512와 다른 쓰임).
  execSync(`cwebp -quiet -q 84 "${png}" -o "${resolve(OUT, `${stem}.webp`)}"`);
  execSync(`rm -f "${png}"`);
  const kb = Math.round(readFileSync(resolve(OUT, `${stem}.webp`)).length / 1024);
  return `${stem}.webp ${kb}KB ${Date.now() - started}ms`;
}

async function main() {
  const args = process.argv.slice(2);
  const flags = args.filter((a) => a.startsWith("--"));
  const pos = args.filter((a) => !a.startsWith("--"));
  const force = flags.includes("--force");
  const listOnly = flags.includes("--list");

  let targets = objectShotTargets();
  if (pos[0]) targets = targets.filter((t) => t.theme === pos[0]);
  if (pos[1]) targets = targets.filter((t) => t.seed === Number(pos[1]));
  if (pos[2]) targets = targets.filter((t) => (t.branch === 0 ? "A" : "B") === pos[2].toUpperCase());
  if (pos[3]) targets = targets.filter((t) => t.page === Number(pos[3]));

  const books = new Set(targets.map((t) => `${t.theme}-s${t.seed}${t.branch ? "B" : "A"}-p${t.page}`));
  console.log(`사물 샷 ${books.size}쪽 × 화풍 ${STYLE_VARIANTS.length}벌 = ${targets.length}장 (장수 ${STORYBOOK_PAGE_COUNT})`);
  if (listOnly) {
    for (const b of [...books].sort()) console.log("  " + b);
    return;
  }

  if (flags.includes("--manifest")) {
    const files = readdirSync(OUT)
      .filter((f: string) => f.endsWith(".webp") && !f.endsWith(".new.webp")).sort();
    const body = `/**\n * objectShotManifest.ts — **생성물이다. 손으로 고치지 말 것.**\n *   npx tsx scripts/gen_object_shots.ts --manifest\n *\n * 화면(\`objectShotArt.ts\`)은 이 목록에 **있는 것만** 미리 구운 그림으로 바꾼다.\n * 목록에 없으면 지금까지처럼 그 자리에서 굽는다 — 그래서 404가 구조적으로 안 난다.\n */\nexport const OBJECT_SHOT_FILES: readonly string[] = [\n${
      files.map((f: string) => `  "${f.replace(/\.webp$/, "")}",`).join("\n")}\n];\n`;
    writeFileSync(resolve(ROOT, "src/lib/objectShotManifest.ts"), body);
    console.log(`매니페스트 ${files.length}장 → src/lib/objectShotManifest.ts`);
    return;
  }

  const apiKey = loadKey("GEMINI_API_KEY");
  if (!apiKey) { console.error("GEMINI_API_KEY 필요"); process.exit(1); }

  let ok = 0, skip = 0;
  const failed: string[] = [];
  for (const t of targets) {
    try {
      const r = await bake(t, apiKey, force);
      if (r.startsWith("건너뜀")) { skip++; continue; }
      ok++;
      console.log(`  ✅ ${t.file}  (${r})`);
    } catch (e) {
      failed.push(`${t.file}: ${(e as Error).message}`);
      console.error(`  ❌ ${t.file} — ${(e as Error).message}`);
    }
  }
  console.log(`\n구움 ${ok} · 건너뜀 ${skip} · 실패 ${failed.length}`);
  if (failed.length) { failed.forEach((f) => console.error("  " + f)); process.exit(1); }
}

/* 🔴 진입 가드 — 이 파일을 `import`만 해도 `main()`이 돌면 **불러오기만 해도 청구서가 나간다**
   (BACKLOG 안전 항목: 검수자가 재현하려다 실제로 85장을 생성한 사고). CLI로 부를 때만 돈다. */
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
