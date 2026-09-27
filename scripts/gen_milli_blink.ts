/**
 * gen_milli_blink.ts — 깜빡임 패치 한 장.
 *
 * 왜 필요한가: 깜빡임이 없으면 캐릭터가 「robotic or zombie-eyed」로 읽힌다.
 *   조사 결론은 «깜빡임이 입 개선보다 우선»이었다(입모양은 이후 폐기됐다).
 *
 * 🔴 두 가지 함정이 여기 박혀 있다:
 *
 *   ① 눈 감은 그림을 **따로 정규화하면 눈이 어긋난다.** bbox 가 미세하게 달라지기 때문.
 *      → `12-talk-shut` 이 받았던 crop/scale 을 **그대로** 적용해야 픽셀이 맞는다.
 *
 *   ② 모델은 「눈만 바꿔라」를 시켜도 **전체를 다시 그린다.** 차분을 그대로 bbox 로 쓰면
 *      인물 전체가 잡힌다(실측: 변화 픽셀의 80%가 y 321~396 눈 밴드, 나머지는 안티앨리어싱).
 *      → 차이가 «큰» 곳(>150)만 보고, 그 세로 밴드 안에서만 가로 범위를 잰다.
 *
 * 쓰는 법: GEMINI_API_KEY=... node --experimental-strip-types scripts/gen_milli_blink.ts
 *   입력  /tmp/milli-stage-raw/12-talk-shut.png
 *   출력  public/characters/milli-stage/blink.webp  +  좌표는 stdout 에 찍는다
 *
 * 비용: $0.24 한 장.
 */
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, unlinkSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = process.cwd();
const SRC = process.env.MILLI_OUT ?? "/tmp/milli-stage-raw";
const MODEL = "gemini-3-pro-image-preview";

/* normalize_milli_stage.ts 와 같은 값이어야 한다 — 여기만 바꾸면 패치가 어긋난다 */
const WORK_H = 1400, FIG_H = 1100, PAD_X = 90, FOOT_PAD = 20, EXPORT_H = 920;
const CW = Math.round(FIG_H * 0.92) + PAD_X * 2, CH = FIG_H + FOOT_PAD * 2;
const K = EXPORT_H / CH;

function apiKey(): string {
  const direct = process.env.GEMINI_API_KEY;
  if (direct) return direct;
  const line = readFileSync(resolve(ROOT, ".env"), "utf8").split("\n").find((l) => l.startsWith("GEMINI_API_KEY="));
  if (!line) throw new Error("GEMINI_API_KEY 없음");
  return line.slice("GEMINI_API_KEY=".length).trim().replace(/^["']|["']$/g, "");
}
const run = (c: string) => execSync(c, { encoding: "utf8" });
const raw = (p: string, tmp: string) => { run(`ffmpeg -v error -y -i "${p}" -vf format=rgba -pix_fmt rgba -f rawvideo "${tmp}"`); return readFileSync(tmp); };

async function generate(key: string, base: string, out: string) {
  const ref = { mimeType: "image/png", data: readFileSync(base).toString("base64") };
  const prompt = `Reproduce the reference image EXACTLY — pixel for pixel — with ONE single change:
her EYES ARE CLOSED in a relaxed blink. Draw each closed eye as a simple downward-curving
brown lash line where the open eye used to be, with the same eyelashes, and keep the eyebrows
in exactly the same position and shape as the reference.

EVERYTHING ELSE MUST BE IDENTICAL: identical pose, identical arms and hands, identical hair
curls and volume, identical yellow raincoat with white dotted trim, identical bare legs and red
boots, identical white sticker outline, identical closed-mouth smile, identical framing,
identical camera distance, identical figure height, identical position in the frame.
Do not move her. Do not redraw her. Only close the eyes.

BACKGROUND: the same single flat solid #7FC7C0 teal, completely empty.
ABSOLUTELY NOTHING UNDER HER FEET — no ground line, no shadow, no ellipse.`;
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ inlineData: ref }, { text: prompt }] }],
      generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "3:4", imageSize: "4K" } },
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  const json = await res.json() as { candidates?: Array<{ content?: { parts?: Array<Record<string, { data?: string }>> } }> };
  const part = (json?.candidates?.[0]?.content?.parts ?? []).find((p) => p?.inlineData?.data || p?.inline_data?.data);
  const data = part?.inlineData?.data || part?.inline_data?.data;
  if (!data) throw new Error("이미지 파트 없음");
  writeFileSync(out, Buffer.from(data, "base64"));
}

async function main() {
  const base = resolve(SRC, "12-talk-shut.png");
  if (!existsSync(base)) throw new Error(`먼저 gen_milli_stage.ts 를 돌려라 — ${base} 없음`);
  const blinkRaw = "/tmp/_blink_raw.png";
  if (!existsSync(blinkRaw)) { console.log("눈 감은 그림을 굽는다 ($0.24)…"); await generate(apiKey(), base, blinkRaw); }

  /* ① talk-shut 의 bbox 를 그대로 재계산 */
  const [w0, h0] = run(`ffprobe -v error -show_entries stream=width,height -of csv=p=0 "${base}"`).trim().split(",").map(Number);
  const w = Math.round(w0 * (WORK_H / h0)), h = WORK_H;
  run(`ffmpeg -v error -y -i "${base}" -vf "scale=${w}:${h},colorkey=0x7FC7C0:0.13:0.0,format=rgba" -pix_fmt rgba -f rawvideo /tmp/_bk.bin`);
  const d = readFileSync("/tmp/_bk.bin");
  let t = -1, b = -1, l = w, r = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (d[(y * w + x) * 4 + 3] > 24) { if (t < 0) t = y; b = y; if (x < l) l = x; if (x > r) r = x; }
  }
  const bw = r - l + 1, bh = b - t + 1, k = FIG_H / bh;

  /* ② 그 파라미터를 눈 감은 그림에 «그대로» — 따로 정규화하면 눈이 어긋난다 */
  const vf = `scale=${w}:${h},colorkey=0x7FC7C0:0.13:0.0,format=rgba,crop=${bw}:${bh}:${l}:${t},scale=${Math.round(bw * k)}:${FIG_H}`;
  run(`ffmpeg -v error -y -i "${blinkRaw}" -vf "${vf}" -frames:v 1 /tmp/_blink_fig.png`);
  run(`ffmpeg -v error -y -f lavfi -i "color=c=0x00000000:s=${CW}x${CH},format=rgba" -i /tmp/_blink_fig.png ` +
      `-filter_complex "[0][1]overlay=(W-w)/2:${CH - FOOT_PAD - FIG_H}" -frames:v 1 /tmp/_blink_aligned.png`);
  /* talk-shut 도 같은 공정으로 한 번 더 (정규화본과 같은 좌표계에서 비교하려고) */
  run(`ffmpeg -v error -y -i "${base}" -vf "${vf}" -frames:v 1 /tmp/_shut_fig.png`);
  run(`ffmpeg -v error -y -f lavfi -i "color=c=0x00000000:s=${CW}x${CH},format=rgba" -i /tmp/_shut_fig.png ` +
      `-filter_complex "[0][1]overlay=(W-w)/2:${CH - FOOT_PAD - FIG_H}" -frames:v 1 /tmp/_shut_aligned.png`);

  /* ③ «큰» 차이만 본다 — 전체 재렌더의 안티앨리어싱을 걸러낸다 */
  const A = raw("/tmp/_shut_aligned.png", "/tmp/_d1.bin"), B = raw("/tmp/_blink_aligned.png", "/tmp/_d2.bin");
  const rowHits = new Array<number>(CH).fill(0);
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
    const i = (y * CW + x) * 4;
    const diff = Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) + Math.abs(A[i + 3] - B[i + 3]);
    if (diff > 150) rowHits[y]++;
  }
  /* 가장 hit 가 몰린 세로 밴드 하나 */
  let bandTop = -1, bandBot = -1, best = 0, curTop = -1, cur = 0;
  for (let y = 0; y <= CH; y++) {
    const on = y < CH && rowHits[y] > 4;
    if (on) { if (curTop < 0) curTop = y; cur += rowHits[y]; }
    else if (curTop >= 0) { if (cur > best) { best = cur; bandTop = curTop; bandBot = y - 1; } curTop = -1; cur = 0; }
  }
  if (bandTop < 0) throw new Error("눈 밴드를 못 찾았다 — 생성본이 너무 다르다. 다시 구워라");

  let L2 = 1e9, R2 = -1;
  for (let y = bandTop; y <= bandBot; y++) for (let x = 0; x < CW; x++) {
    const i = (y * CW + x) * 4;
    const diff = Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) + Math.abs(A[i + 3] - B[i + 3]);
    if (diff > 150) { if (x < L2) L2 = x; if (x > R2) R2 = x; }
  }

  const M = 14;
  const px = L2 - M, py = bandTop - M, pw = R2 - L2 + 1 + M * 2, ph = bandBot - bandTop + 1 + M * 2;
  run(`ffmpeg -v error -y -i /tmp/_blink_aligned.png -vf "crop=${pw}:${ph}:${px}:${py}" -frames:v 1 /tmp/_blink_patch.png`);
  const out = resolve(ROOT, "public/characters/milli-stage/blink.webp");
  run(`cwebp -quiet -q 95 -alpha_q 100 /tmp/_blink_patch.png -o "${out}"`);
  unlinkSync("/tmp/_blink_patch.png");

  const meta = { x: Math.round(px * K), y: Math.round(py * K), w: Math.round(pw * K), h: Math.round(ph * K), canvasH: EXPORT_H };
  console.log(`눈 밴드 y ${bandTop}~${bandBot} · x ${L2}~${R2}`);
  console.log(`출력 ${out}`);
  console.log(`좌표(962×920 기준): ${JSON.stringify(meta)}`);
  console.log(`🔴 이 패치는 12-talk-shut 에서만 맞는다 — 다른 포즈에 얹지 말 것`);
}

await main();
