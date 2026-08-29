/** 샷 스펙 → 배경 생성 파이프라인. 사용: node bg_gen_from_spec.mjs <theme.seed> <mobile|desktop|both> [goal(0|1)] [act(a2|a3)]
 * [Phase 0 결정 2026-07-21] 데스크탑도 flash(16:9). Nano Banana Pro는 화풍 드리프트(1/2 렌더가 flat→outlined,
 *   push-in 샷 무시)라 폐기 — flash가 참조 화풍(painterly)·샷을 일관되게 따른다(설계 D4). flash 16:9=1344×768이라
 *   배치 후 2× 업스케일 필요: `sips --resampleWidth 2688 p-*-d.png --out up.png && cwebp -q 82 up.png -o {name}-wide.webp`.
 *   모바일 3:4는 그대로 flash → cwebp(업스케일 불요, 864×1184 충분). 출력 p-*.png는 육안 게이트용. */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SHOT_SPEC } from "./bg_shot_spec.mjs";
import { PAGE_MODEL_PRIMARY } from "../../supabase/functions/_shared/imageModels.ts";
// 리포 루트 기준(스크립트 = scripts/bg-pipeline/) — 절대경로 하드코딩 제거(포터블).
const ENV = fileURLToPath(new URL("../../.env", import.meta.url));
const SC = fileURLToPath(new URL("../../public/assets/scenes", import.meta.url));
const key = () => { for (const l of readFileSync(ENV, "utf8").split("\n")) { const m = l.match(/^GEMINI_API_KEY=["']?([^"'\n]+)["']?/); if (m) return m[1]; } throw new Error("no key"); };

const STYLE_BASE = `Children's picture-book BACKGROUND illustration for a kids app (ages 4-8).
Use the SAME flat art style, gentle pastel palette and cozy WORLD as the attached reference image.
CRITICAL: do NOT copy the reference's wide symmetric framing — use the NEW SHOT (camera) described below so this looks like a genuinely different picture.
Do NOT show faces or front-facing people. If — and ONLY if — the SUBJECT explicitly asks for children, show them ONLY from BEHIND (backs of heads, no face visible at all); otherwise show NO people. Small toy/plush/creature props described in SUBJECT are allowed. NO text, NO letters.
Full bleed edge-to-edge, calm and readable behind chat UI.`;

const [specKey, which = "both", onlyGoal, onlyAct] = process.argv.slice(2);
const spec = SHOT_SPEC[specKey];
if (!spec) { console.error("no spec for", specKey); process.exit(1); }
const [theme, seed] = specKey.split(".");

async function one(model, aspect, refFile, prompt, out) {
  const cfg = { aspectRatio: aspect };
  if (model.includes("pro")) cfg.imageSize = "2K";
  const parts = [{ inlineData: { mimeType: "image/webp", data: readFileSync(`${SC}/${refFile}`).toString("base64") } }, { text: prompt }];
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key() },
    body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseModalities: ["IMAGE"], imageConfig: cfg } }),
    signal: AbortSignal.timeout(120000),
  });
  if (!res.ok) { console.error("FAIL", out, res.status, (await res.text()).slice(0, 150)); return; }
  const img = (await res.json())?.candidates?.[0]?.content?.parts?.find((p) => p?.inlineData?.data);
  if (!img) { console.error("FAIL", out, "no image"); return; }
  writeFileSync(out, Buffer.from(img.inlineData.data, "base64"));
  console.log("OK", out);
}

for (const [g, goal] of Object.entries(spec.goals)) {
  if (onlyGoal !== undefined && g !== onlyGoal) continue;
  for (const act of ["a2", "a3"]) {
    if (onlyAct && act !== onlyAct) continue;
    const s = goal[act];
    const prompt = `${STYLE_BASE}\n\nWORLD: ${spec.world}\nSHOT: ${s.shot}\nSUBJECT: ${s.subject}`;
    const base = `p-${theme}-s${seed}-g${g}-${act}`;
    if (which === "mobile" || which === "both") await one(PAGE_MODEL_PRIMARY, "3:4", `${spec.ref}.webp`, prompt, `${base}-m.png`);
    if (which === "desktop" || which === "both") await one(PAGE_MODEL_PRIMARY, "16:9", `${spec.ref}-wide.webp`, prompt, `${base}-d.png`); // Phase 0: Pro 드리프트 → flash 16:9 + 2× 업스케일
  }
}
console.log("done", specKey, which);
