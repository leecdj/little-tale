/**
 * 무대 말풍선 본문 대비 전수 실측 — DESIGN.md §7.12 수치의 재현 스크립트.
 *
 * 실행:  node scripts/measure_stage_contrast.mjs
 * 필요:  `dwebp`(webp 디코더, `brew install webp`) — 씬 에셋이 .webp라서.
 *
 * ⚠️ **언제 다시 돌리는가**: `.stage-air`(채도·밝기) · `BACKDROP_OPACITY` ·
 *    `.stage-scrim` 알파 · `material-thick` 알파 중 **하나라도 만지면 반드시.**
 *    이 네 겹은 한 세트라 하나를 바꾸면 본문 대비가 함께 움직인다 — 배경을 어둡게 하면
 *    반투명 말풍선도 어두워진다(2026-08-02: 대비 −0.09). 아래 상수를 실제 값과 맞춘 뒤 실행할 것.
 *
 * 재현하는 합성 순서 (StageBackdrop → index.css):
 *   1. 씬 이미지에 .stage-air 필터            saturate(s) brightness(b)   [sRGB, 좌→우]
 *   2. 불투명도 0.92 로 페이지 아이보리 위 합성  --background 40 30% 97%
 *   3. .stage-scrim 알파를 y 위치별로 덧댐      상 .46 → 40% 0 → 74% 0 → 하 .42
 *   4. 말풍선 material-thick = 흰색 0.74 + 뒤 0.26 (backdrop blur 20px ≈ 블록 평균)
 *   5. 본문색 rgb(59,50,43) 과 WCAG 대비 계산
 *
 * 블록 평균(=blur 근사)으로 화면을 16×32 로 나눠 전 구간을 훑고, 말풍선이 앉을 수 있는
 * y 구간(8~78%)에서 **최악(최저) 대비**를 그 씬의 점수로 삼는다.
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, unlinkSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const REPO = dirname(dirname(fileURLToPath(import.meta.url)));
const SCENES = join(REPO, "public/assets/scenes");
const TMP = join(tmpdir(), "lt-stage-contrast-probe.ppm");

const IVORY = [249.6, 248.1, 245.1]; // hsl(40 30% 97%)
const CARD = [255, 255, 255];
const TEXT = [59, 50, 43];
const BACKDROP_OPACITY = 0.92;
const MATERIAL_ALPHA = 0.74;
const BAND = [0.08, 0.78]; // 말풍선이 앉을 수 있는 세로 구간
const ROWS = 32, COLS = 16;

const srgbToLin = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const lum = ([r, g, b]) => 0.2126 * srgbToLin(r) + 0.7152 * srgbToLin(g) + 0.0722 * srgbToLin(b);
const contrast = (a, b) => { const [x, y] = [lum(a) + 0.05, lum(b) + 0.05]; return x > y ? x / y : y / x; };
const clamp = (v) => Math.max(0, Math.min(255, v));

function saturate(px, s) {
  const [r, g, b] = px;
  return [
    clamp((0.213 + 0.787 * s) * r + (0.715 - 0.715 * s) * g + (0.072 - 0.072 * s) * b),
    clamp((0.213 - 0.213 * s) * r + (0.715 + 0.285 * s) * g + (0.072 - 0.072 * s) * b),
    clamp((0.213 - 0.213 * s) * r + (0.715 - 0.715 * s) * g + (0.072 + 0.928 * s) * b),
  ];
}
const brightness = (px, k) => px.map((c) => clamp(c * k));
const over = (fg, bg, a) => fg.map((c, i) => c * a + bg[i] * (1 - a));

/** .stage-scrim 알파 (세로 위치 t=0..1) */
function scrimAlpha(t) {
  if (t <= 0.40) return 0.46 * (1 - t / 0.40);
  if (t >= 0.74) return 0.42 * ((t - 0.74) / 0.26);
  return 0;
}

function readPPM(file) {
  execFileSync("dwebp", ["-quiet", file, "-ppm", "-o", TMP]);
  const buf = readFileSync(TMP);
  // P6\n<w> <h>\n255\n
  let p = 0, fields = [];
  while (fields.length < 4) {
    while (buf[p] === 32 || buf[p] === 10 || buf[p] === 13 || buf[p] === 9) p++;
    if (buf[p] === 35) { while (buf[p] !== 10) p++; continue; }
    let s = p; while (buf[p] !== 32 && buf[p] !== 10 && buf[p] !== 13 && buf[p] !== 9) p++;
    fields.push(buf.toString("ascii", s, p));
  }
  p++;
  const w = +fields[1], h = +fields[2];
  return { w, h, data: buf.subarray(p) };
}

/** 씬 하나의 블록 평균 격자 (blur 근사) */
function blockGrid(file) {
  const { w, h, data } = readPPM(file);
  const grid = [];
  for (let ry = 0; ry < ROWS; ry++) {
    const y0 = Math.floor((ry * h) / ROWS), y1 = Math.floor(((ry + 1) * h) / ROWS);
    const row = [];
    for (let rx = 0; rx < COLS; rx++) {
      const x0 = Math.floor((rx * w) / COLS), x1 = Math.floor(((rx + 1) * w) / COLS);
      let r = 0, g = 0, b = 0, n = 0;
      for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) {
        const i = (y * w + x) * 3;
        r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
      }
      row.push([r / n, g / n, b / n]);
    }
    grid.push(row);
  }
  return grid;
}

/** 한 씬의 최악 본문 대비 */
function worstContrast(grid, s, bness) {
  let worst = Infinity, at = null;
  for (let ry = 0; ry < ROWS; ry++) {
    const t = (ry + 0.5) / ROWS;
    if (t < BAND[0] || t > BAND[1]) continue;
    for (let rx = 0; rx < COLS; rx++) {
      let px = brightness(saturate(grid[ry][rx], s), bness);
      px = over(px, IVORY, BACKDROP_OPACITY);
      px = over(IVORY, px, scrimAlpha(t));
      const bubble = over(CARD, px, MATERIAL_ALPHA);
      const c = contrast(TEXT, bubble);
      if (c < worst) { worst = c; at = { t: +t.toFixed(2), x: rx }; }
    }
  }
  return { worst, at };
}

const files = readdirSync(SCENES).filter((f) => f.endsWith(".webp"));
const PARAMS = { "옛값 .72/1.05": [0.72, 1.05], "현행 .50/.88": [0.5, 0.88] };

const results = {};
for (const label of Object.keys(PARAMS)) results[label] = [];

let n = 0;
for (const f of files) {
  const grid = blockGrid(join(SCENES, f));
  for (const [label, prm] of Object.entries(PARAMS)) {
    if (!prm) continue;
    const { worst } = worstContrast(grid, prm[0], prm[1]);
    results[label].push({ f, worst });
  }
  if (++n % 40 === 0) process.stderr.write(`  …${n}/${files.length}\n`);
}
try { unlinkSync(TMP); } catch { /* noop */ }

const AAA = 7, AA = 4.5;
console.log(`씬 파일 ${files.length}장 · 블록 ${ROWS}×${COLS} · 밴드 ${BAND[0] * 100}~${BAND[1] * 100}%\n`);
for (const [label, rows] of Object.entries(results)) {
  if (!rows.length) continue;
  const v = rows.map((r) => r.worst).sort((a, b) => a - b);
  const med = v[Math.floor(v.length / 2)];
  const failAAA = rows.filter((r) => r.worst < AAA);
  const failAA = rows.filter((r) => r.worst < AA);
  console.log(`${label}`);
  console.log(`  최악 ${v[0].toFixed(2)}:1 · 중앙값 ${med.toFixed(2)}:1 · 최선 ${v[v.length - 1].toFixed(2)}:1`);
  console.log(`  AAA(7:1) 미달 ${failAAA.length}장 · AA(4.5:1) 미달 ${failAA.length}장`);
  if (failAAA.length) console.log(`  미달 예: ${failAAA.slice(0, 5).map((r) => `${r.f} ${r.worst.toFixed(2)}`).join(", ")}`);
  console.log();
}
