/**
 * normalize_milli_stage.ts — 4K 원본을 «쓸 수 있는 스프라이트»로.
 *
 * 하는 일 넷:
 *   ① 민트 배경 제거 (colorkey 0.13 — 🔴 0.32 는 살색·노랑까지 먹는다, 실측)
 *   ② 발밑 «바닥선» 제거 — 인물과 끊긴 채 맨 아래에 있는 띠를 지운다
 *   ③ 발끝선 정렬 + 인물 높이 통일 (실측 편차 17% → 0)
 *   ④ 공통 캔버스로 출력 — 포즈를 갈아끼워도 밀리가 커졌다 작아지지 않는다
 *
 * 🔴 ③④ 가 이 스크립트의 존재 이유다. 원본을 그대로 쓰면 포즈마다 키가 달라
 *    무대에서 밀리가 «숨 쉬듯 커졌다 작아진다»(2026-09-24 실측 69% 편차).
 *
 * 쓰는 법: node --experimental-strip-types scripts/normalize_milli_stage.ts
 *   입력  /tmp/milli-stage-raw/*.png   (MILLI_OUT 로 바꿀 수 있다)
 *   출력  public/characters/milli-stage/*.webp   (962×920 공통 캔버스)
 *
 * 필요한 것: ffmpeg · ffprobe · cwebp
 */
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, existsSync, unlinkSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = process.cwd();
const SRC = process.env.MILLI_OUT ?? "/tmp/milli-stage-raw";
const OUT = resolve(ROOT, "public/characters/milli-stage");

/**
 * 🔴 목록이 **하드코딩**이라, 포즈를 더하면 여기도 같이 더해야 한다. 안 더하면 4K 원본이
 *    /tmp 에 멀쩡히 있는데 스프라이트가 안 나온다 — 조용히 빠진다(생성 비용은 이미 쓴 뒤다).
 *    ③④(발끝선 정렬·높이 통일)를 안 거친 포즈를 무대에 쓰면 밀리가 «커졌다 작아진다».
 */
const NAMES = ["01-greet","02-wonder","03-resolve","04-invite","05-surprised","06-walk","07-brave",
               "08-cheer","09-rest","10-hesitate","11-talk-open","12-talk-shut","13-delight",
               /* ── 몸짓 12장 (편집장 승인 2026-09-30) ── */
               "14-jump","15-spin","16-run","17-slump","18-stepback","19-reachout",
               "20-wavebye","21-shrug","22-crouch","23-highfive","24-peek","25-carry"];

/** 작업 해상도 — 최종 스프라이트 높이의 여유분. */
const WORK_H = 1400;
/** 공통 캔버스: 인물 «키»를 이 높이로 맞추고, 발끝을 바닥에서 이만큼 띄운다. */
const FIG_H = 1100, PAD_X = 90, FOOT_PAD = 20;
/** 최종 내보내기 높이 — 962×920 이 나온다(= CANVAS_W/CANVAS_H 비율 1.046). */
const EXPORT_H = 920;

interface Img { w: number; h: number; d: Buffer }

function rgbaOf(png: string): Img {
  const tmp = "/tmp/_milli_norm.bin";
  const info = execSync(`ffprobe -v error -show_entries stream=width,height -of csv=p=0 "${png}"`).toString().trim();
  const [w0, h0] = info.split(",").map(Number);
  const w = Math.round(w0 * (WORK_H / h0)), h = WORK_H;
  execSync(`ffmpeg -v error -y -i "${png}" -vf "scale=${w}:${h},colorkey=0x7FC7C0:0.13:0.0,format=rgba" -pix_fmt rgba -f rawvideo "${tmp}"`);
  return { w, h, d: readFileSync(tmp) };
}

const alphaAt = (img: Img, x: number, y: number) => img.d[(y * img.w + x) * 4 + 3];

function rowCounts(img: Img): number[] {
  const c = new Array<number>(img.h).fill(0);
  for (let y = 0; y < img.h; y++) {
    let n = 0;
    for (let x = 0; x < img.w; x++) if (alphaAt(img, x, y) > 24) n++;
    c[y] = n;
  }
  return c;
}

/**
 * 맨 아래에 인물과 «끊긴 채» 붙어 있는 띠(= 그려진 바닥선)를 지운다.
 * 🔴 연결요소(largest island)로 지우려 했다가 실패했다 — 흰 스티커 외곽선이
 *    바닥선과 장화를 이어 버려 컴포넌트가 1개가 된다. 그래서 «기하»로 판정한다.
 */
function stripGroundLine(img: Img, counts: number[]): { bottom: number; stripped?: number } | null {
  let y = img.h - 1;
  while (y >= 0 && counts[y] === 0) y--;
  if (y < 0) return null;
  const bandBottom = y;
  while (y >= 0 && counts[y] > 0) y--;
  const bandTop = y + 1;
  const gapTop = y;
  if (gapTop < 0) return { bottom: bandBottom };
  const bandH = bandBottom - bandTop + 1;
  let z = gapTop; while (z >= 0 && counts[z] === 0) z--;
  const gap = gapTop - z;
  const wide = Math.max(...counts.slice(bandTop, bandBottom + 1)) > img.w * 0.25;
  if (bandH <= img.h * 0.02 && gap >= 2 && wide) {
    for (let yy = bandTop; yy <= bandBottom; yy++)
      for (let x = 0; x < img.w; x++) img.d[(yy * img.w + x) * 4 + 3] = 0;
    return { bottom: z, stripped: bandH };
  }
  return { bottom: bandBottom };
}

function bbox(img: Img) {
  let t = -1, b = -1, l = img.w, r = -1;
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    if (alphaAt(img, x, y) > 24) { if (t < 0) t = y; b = y; if (x < l) l = x; if (x > r) r = x; }
  }
  return { t, b, l, r, w: r - l + 1, h: b - t + 1 };
}

function main() {
  mkdirSync(OUT, { recursive: true });
  const heights: number[] = [];
  const cw = Math.round(FIG_H * 0.92) + PAD_X * 2, ch = FIG_H + FOOT_PAD * 2;

  for (const name of NAMES) {
    const png = resolve(SRC, `${name}.png`);
    if (!existsSync(png)) { console.log(`  ⏭  ${name} 없음`); continue; }
    const img = rgbaOf(png);
    const g = stripGroundLine(img, rowCounts(img));
    const bb = bbox(img);
    heights.push(bb.h);

    const k = FIG_H / bb.h;
    const cropped = `/tmp/_milli_${name}.png`;
    const canvas = `/tmp/_milli_${name}_canvas.png`;
    execSync(`ffmpeg -v error -y -i "${png}" -vf "scale=${img.w}:${img.h},colorkey=0x7FC7C0:0.13:0.0,format=rgba,crop=${bb.w}:${bb.h}:${bb.l}:${bb.t},scale=${Math.round(bb.w * k)}:${FIG_H}" -frames:v 1 "${cropped}"`);
    execSync(`ffmpeg -v error -y -f lavfi -i "color=c=0x00000000:s=${cw}x${ch},format=rgba" -i "${cropped}" -filter_complex "[0][1]overlay=(W-w)/2:${ch - FOOT_PAD - FIG_H}" -frames:v 1 "${canvas}"`);
    execSync(`ffmpeg -v error -y -i "${canvas}" -vf "scale=-1:${EXPORT_H}" -frames:v 1 "${cropped}"`);
    execSync(`cwebp -quiet -q 92 -alpha_q 100 "${cropped}" -o "${resolve(OUT, `${name}.webp`)}"`);
    unlinkSync(cropped); unlinkSync(canvas);
    console.log(`  ✅ ${name.padEnd(14)} 인물 ${String(bb.h).padStart(4)}px → ${FIG_H}  ${g?.stripped ? `바닥선 ${g.stripped}px 제거` : "—"}`);
  }

  if (heights.length) {
    const spread = Math.round((Math.max(...heights) / Math.min(...heights) - 1) * 100);
    console.log(`\n정규화 전 인물 높이 ${Math.min(...heights)}~${Math.max(...heights)}px (편차 ${spread}%)`);
    console.log(`정규화 후 전부 ${FIG_H}px · 발끝 동일 · 캔버스 동일 → 편차 0%`);
  }
  console.log(`출력: ${OUT}`);
  console.log(`🔺 깜빡임 패치(blink.webp)는 별도다 — scripts/gen_milli_blink.ts 참고`);
}

main();
