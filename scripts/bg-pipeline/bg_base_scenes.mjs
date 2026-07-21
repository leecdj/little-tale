/** 도입(base) 씬 결손분 생성 — adventure 시드2·growth 전 시드 (Stage 0 감사에서 확인된 결손, BACKLOG §선택 반영 배경).
 * 사용: node bg_base_scenes.mjs <sceneKey…>   (sceneKey = adventure-6 | growth-6 | growth-7 | growth-8 | growth-9)
 * 씬 번호 6+인 이유: 기존 1~5(질문-순환 플립 자산)를 안 건드리고 SEED_SCENE_MAP이 문자열 키로 참조(클램프 우회).
 * 규격은 goal 파이프라인과 동일: 모바일 flash 3:4 / 데스크탑 flash 16:9 → 2× 업스케일(bg_gen_from_spec.mjs 헤더 참조).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const ENV = fileURLToPath(new URL("../../.env", import.meta.url));
const SC = fileURLToPath(new URL("../../public/assets/scenes", import.meta.url));
const key = () => { for (const l of readFileSync(ENV, "utf8").split("\n")) { const m = l.match(/^GEMINI_API_KEY=["']?([^"'\n]+)["']?/); if (m) return m[1]; } throw new Error("no key"); };

const STYLE_BASE = `Children's picture-book BACKGROUND illustration for a kids app (ages 4-8).
Use the SAME flat art style, gentle pastel palette and soft lighting as the attached reference image — but paint a COMPLETELY DIFFERENT PLACE described below (do NOT copy the reference's landscape or objects; only its art style).
This is a calm ESTABLISHING WIDE VIEW of the place — inviting, storybook-cozy, at eye level.
NO people, NO children, NO faces on characters or objects except a smiling sun/moon if the sky is visible. NO text, NO letters, NO numbers anywhere (book covers and spines are plain colours, signs are blank).
Full bleed edge-to-edge, calm and readable behind chat UI.`;

/** 도입 씬 = 그 시드 이야기의 '장소'만 (목표-중립, D2). 팔레트 시드 장소 주석과 1:1. */
export const BASE_SPEC = {
  // adventure 시드2 (초록 언덕) — "바람에 날아온 지도" (bi0=지도 조각 모으기 / bi1=연 되찾기): 바람 부는 초록 언덕.
  "adventure-6": {
    ref: "adventure-1",
    world: "breezy bright-green rolling grassy hills under a warm sky — a soft winding dirt path climbing up the biggest hill, gentle wind shown by a few curved swirl-lines and drifting leaves, a small colourful diamond kite flying high in the sky with a long wavy tail, scattered wildflowers and round bushes, a smiling sun peeking from a fluffy cloud, fresh cheerful morning light",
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
};

async function one(aspect, refFile, prompt, out) {
  const parts = [{ inlineData: { mimeType: "image/webp", data: readFileSync(`${SC}/${refFile}`).toString("base64") } }, { text: prompt }];
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent`, {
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
  const prompt = `${STYLE_BASE}\n\nTHE PLACE TO PAINT: ${spec.world}`;
  await one("3:4", `${spec.ref}.webp`, prompt, `p-${k}-m.png`);
  await one("16:9", `${spec.ref}-wide.webp`, prompt, `p-${k}-d.png`);
}
console.log("done");
