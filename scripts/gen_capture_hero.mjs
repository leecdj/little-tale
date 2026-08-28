/**
 * gen_capture_hero.mjs — 랜딩 게임 시연 캡처용 주인공 초상 1장 (Gemini)
 * 설계: docs/superpowers/specs/2026-08-29-landing-game-demo-design.md §6
 *
 * ## 왜 필요한가
 * 랜딩 영상의 설득력 절반이 **"내 주인공이 저기서 뛴다"**인데, 리포에 생성된 캐릭터 초상
 * 자산이 0건이다 — `public/characters/`엔 브랜드 얼굴 하나, `public/assets/character-art/`는
 * 조립 부품(망토·왕관·여우)이다. 실제 초상은 스토리별로 Supabase Storage에 산다.
 *
 * ## 🔴 배경은 반드시 순백이어야 한다
 * `cutoutPortraitSprite`가 `"auto"` 모드로 **배경을 자가 판별**한다(spriteCutout.ts:141):
 *   - 순백/파스텔 단색 → `uniformBg` — 파스텔 몸통 원천 보호 + 초과 제거 가드
 *   - 그라데이션      → `gradient`  — 다운스케일 소프트 엣지를 디딤돌 삼아 **몸 안으로 잠식**
 * 배경이 순백이 아니면 뒤쪽 경로로 떨어져 2026-08-06에 고친 사고 계열로 되돌아간다.
 * 그래서 프롬프트는 `generate-character-images/index.ts`의 `GLOBAL_RULES`를 그대로 베낀다.
 * 뽑은 뒤 **좌상단 픽셀을 실제로 검사**한다(아래 자가 검증).
 *
 * ## 왜 public/이 아닌가
 * `public/`에 두면 프로덕션 번들로 복사돼 아무도 안 쓰는 파일이 실린다. 캡처는 dev에서만
 * 일어나므로 `capture_game.mjs`가 playwright `route.fulfill({ path })`로 이 파일을 물린다.
 *
 * 사용: node scripts/gen_capture_hero.mjs          (GEMINI_API_KEY 필요 — .env)
 *       node scripts/gen_capture_hero.mjs --check  (생성 없이 기존 파일 배경만 검사)
 * 출력: scripts/capture/hero.png
 */
import { writeFileSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const OUT_DIR = resolve(ROOT, "scripts/capture");
const OUT = resolve(OUT_DIR, "hero.png");
/** 캡처가 실제로 물리는 파일. png는 1MB라 webp로 줄여 리포에 남긴다(품질 92 = 모서리 순백 유지) */
const OUT_WEBP = resolve(OUT_DIR, "hero.webp");

// .env는 gitignore 대상 — 절대 커밋 금지(절대룰 #4). 워크트리엔 없을 수 있어 상위까지 탐색.
function apiKey() {
  const p = [resolve(ROOT, ".env"), resolve(ROOT, "../../.env")].find(existsSync);
  if (!p) throw new Error(".env를 찾지 못함 (repo 루트 또는 ../../)");
  const env = Object.fromEntries(
    readFileSync(p, "utf8")
      .split("\n")
      .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
      .map((l) => [
        l.slice(0, l.indexOf("=")).trim(),
        l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, ""),
      ]),
  );
  if (!env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY 없음");
  return env.GEMINI_API_KEY;
}

/** imageModels.ts 주석 근거: preview 모델은 503·45s 타임아웃이 잦아 stable GA를 쓴다. */
const MODEL = "gemini-2.5-flash-image";

/**
 * 규약은 `generate-character-images`의 GLOBAL_RULES 그대로. 캐릭터 묘사만 우리가 정한다.
 * 화풍은 3종 중 3D Pixar — 세 편의 게임 배경(들판·새벽 오솔길·소풍 언덕)이 전부 밝은
 * 야외라 부드러운 3D가 가장 덜 튄다.
 */
const PROMPT = `
GLOBAL NON-NEGOTIABLE RULES (must follow exactly):
1) CANVAS & POSE
- Vertical portrait 1024x1792 (NOT square/landscape)
- FULL BODY, head-to-toe, centered, upright standing (NOT rotated)
- Feet near bottom edge, head near top edge; character fills ~80% of frame
2) SINGLE SUBJECT
- EXACTLY ONE character only (no duplicates, no repeated figures)
3) BACKGROUND
- Simple white background only (plain white #FFFFFF). No gradients, no patterns, no texture, no grid.
- No objects, no scenery, no vignette, no studio backdrop, no spotlight
- NEVER use black, dark gray, navy, or any dark background color
4) FORBIDDEN LAYOUT / EXTRAS
- NO frame, border, panel, card, poster, template, or UI layout. NO text or letters anywhere.

CHARACTER (STRICT - do not change):
A cheerful 6-year-old child adventurer. Short dark brown hair, round friendly face,
big warm eyes. Mustard-yellow raincoat, teal shorts, red rain boots, small brown backpack.
Standing upright facing the viewer, arms relaxed at sides, gentle smile.

STYLE:
3D Pixar-style children's picture book illustration. Soft rounded shapes, warm soft lighting,
pastel palette, no hard outlines.
`.trim();

/**
 * 자가 검증 — 네 모서리가 순백에 가까운가. `classifyBackground`가 실제로 쓰는 판정과 같은 축이다
 * (그쪽은 모서리 3×3 패치 평균이 서로 CORNER_UNIFORM_MAX=24 안인지 본다).
 * ffmpeg으로 각 모서리 8×8을 rawvideo로 뽑아 평균을 낸다 — 새 의존성 없이 픽셀을 본다.
 */
function cornerMeans(file) {
  const probe = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0",
    "-show_entries", "stream=width,height", "-of", "csv=p=0:s=x", file]).toString().trim();
  const [w, h] = probe.split("x").map(Number);
  const S = 8;
  const spots = [[0, 0], [w - S, 0], [0, h - S], [w - S, h - S]];
  return spots.map(([x, y]) => {
    const buf = execFileSync("ffmpeg", ["-v", "error", "-i", file,
      "-vf", `crop=${S}:${S}:${x}:${y}`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
      { maxBuffer: 1 << 20 });
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < buf.length; i += 3) { r += buf[i]; g += buf[i + 1]; b += buf[i + 2]; }
    const n = buf.length / 3;
    return [r / n, g / n, b / n].map((v) => Math.round(v));
  });
}

function checkWhite(file) {
  const corners = cornerMeans(file);
  console.log("모서리 평균 RGB:", corners.map((c) => c.join(",")).join("  |  "));
  const dist = (c) => Math.hypot(255 - c[0], 255 - c[1], 255 - c[2]);
  const worst = Math.max(...corners.map(dist));
  // 순백에서 거리 24 = classifyBackground의 CORNER_UNIFORM_MAX와 같은 눈금.
  // 이 안이면 uniformBg 경로가 열린다(= 파스텔 몸통 보호).
  const ok = worst <= 24;
  console.log(`순백에서 가장 먼 모서리 거리 = ${worst.toFixed(1)} (기준 ≤24) → ${ok ? "✅ 통과" : "❌ 실패"}`);
  if (!ok) console.log("   배경이 순백이 아니다 — 다시 생성해야 한다(Gemini는 재시도로 갈린다).");
  return ok;
}

if (process.argv.includes("--check")) {
  process.exit(checkWhite(OUT_WEBP) ? 0 : 1);
}

mkdirSync(OUT_DIR, { recursive: true });
const res = await fetch(
  `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
  {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey() },
    body: JSON.stringify({ contents: [{ parts: [{ text: PROMPT }] }] }),
  },
);
if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
const json = await res.json();
const part = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
if (!part) throw new Error(`이미지 파트 없음 — ${JSON.stringify(json).slice(0, 250)}`);
writeFileSync(OUT, Buffer.from(part.inlineData.data, "base64"));
console.log(`✓ ${OUT.replace(ROOT + "/", "")}`);
// 캡처가 물리는 것은 webp다 — png(≈1MB)를 리포에 남기지 않기 위해서. 검사도 webp로 한다:
// 압축이 모서리를 흐리면 uniformBg 판정이 뒤집힐 수 있으므로 **변환 후**를 재는 것이 맞다.
// ⚠️ ffmpeg으로 하지 않는다 — 이 기계의 ffmpeg 8.1.2에는 libwebp 인코더가 없다(실측 2026-08-29).
//    cwebp는 있으므로 그걸 쓴다. 없으면 png를 그대로 쓰면 되지만 리포에 1MB가 남는다.
execFileSync("cwebp", ["-quiet", "-q", "92", OUT, "-o", OUT_WEBP]);
console.log(`✓ ${OUT_WEBP.replace(ROOT + "/", "")}`);
if (!checkWhite(OUT_WEBP)) process.exit(1);
