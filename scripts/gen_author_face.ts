/**
 * gen_author_face.ts — 채팅 "작가(지은이/아이)" 아바타용 얼굴 초상 1장 생성.
 *
 * 왜: 채팅 오른쪽 작가 말풍선 아바타(핑크 마스코트)를 힌트에 반복 등장하는
 *    뽀글머리 아이의 "얼굴만" 이미지로 교체한다(원형 48px 아바타).
 * 화풍 일관성: gen_choice_cards.ts와 동일한 파이프라인 —
 *    adventure.celebrate.0.webp(정면·웃는 얼굴)를 참조로 첨부해 같은 아이·화풍을 유지하되,
 *    전신 스티커가 아니라 **얼굴 클로즈업 초상**으로 프레이밍만 바꾼다.
 * 안전: 원본을 덮지 않고 public/characters/author-face.new.webp로 낸다 → 육안 승인 후 교체.
 *
 * 사용: node scripts/gen_author_face.ts   (GEMINI_API_KEY 필요 — .env 또는 ../../.env)
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PAGE_MODEL_PRIMARY } from "../supabase/functions/_shared/imageModels.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const REF = resolve(ROOT, "public/assets/choice-cards/adventure.celebrate.0.webp");
const OUT = resolve(ROOT, "public/characters/author-face.new.webp");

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

// 얼굴 아바타 프레이밍 — 원형 48px에 object-cover로 들어가므로 머리가 중앙 원 안에 다 들어오게.
const PROMPT =
  `Soft rounded children's-book cartoon illustration with thick clean rounded outlines and flat gentle cel shading, ` +
  `matching the attached reference exactly in art style and character design. ` +
  `A close-up head-and-shoulders PORTRAIT of the same red-haired curly-haired child from the reference: ` +
  `front-facing, looking straight at the viewer with a big warm cheerful smile, rosy cheeks. ` +
  `The head and face are large and centered, filling the middle of the frame, with a small even margin of ` +
  `background all around the head so the whole head (hair to chin) stays inside a centered circle and nothing is cropped. ` +
  `Simple soft solid pastel background (gentle warm cream), no clouds, no props, no text, only the child's head and a hint of shoulders. ` +
  `Square 1:1 framing, face perfectly centered. Cheerful, cozy, for ages 4-8. ` +
  `Absolutely no text, no letters, no words, no captions anywhere in the image.`;

async function gen(): Promise<string> {
  if (!existsSync(REF)) throw new Error(`참조 없음: ${REF}`);
  const refB64 = readFileSync(REF).toString("base64");
  const t0 = Date.now();
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEY },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ inlineData: { mimeType: "image/webp", data: refB64 } }, { text: PROMPT }] }],
      generationConfig: { responseModalities: ["IMAGE"] },
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 180)}`);
  const json = await res.json();
  const parts = json?.candidates?.[0]?.content?.parts ?? [];
  const inline = parts.find((p: { inlineData?: { data?: string }; inline_data?: { data?: string } }) => p?.inlineData?.data || p?.inline_data?.data);
  const b64 = inline?.inlineData?.data || inline?.inline_data?.data;
  if (!b64) throw new Error(`이미지 파트 없음 — ${JSON.stringify(json).slice(0, 200)}`);
  const png = OUT.replace(/\.webp$/, ".png");
  writeFileSync(png, Buffer.from(b64, "base64"));
  execSync(`cwebp -quiet -q 85 "${png}" -o "${OUT}"`);
  execSync(`rm -f "${png}"`);
  return `${Math.round(Buffer.from(b64, "base64").length / 1024)}KB ${Date.now() - t0}ms`;
}

try { console.log(`✅ author-face.new.webp  (${await gen()})`); }
catch (e) { console.log(`❌ ${(e as Error).message}`); }
