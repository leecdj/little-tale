/**
 * [피하기 판정] 스프라이트 실루엣 실측 — `dodgeEngine.ts`의 코어 폭 상수를 만드는 자.
 *
 * ## 왜 이 스크립트가 있나 (2026-09-01)
 * 피하기 게임의 충돌 판정은 오랫동안 `HIT_HALF_W = 7`(화면 폭 고정)이었는데, 그림은
 * **스프라이트 종횡비 × 화면 세로**로 그려진다. 폰 390×844에서 실제 겹침 반경은 36.9%p —
 * 판정의 5.3배다. 그래서 잎더미가 몸을 0.95초 관통해도 아무 일이 없고, 다 지나간 뒤에야
 * 피격이 났다(편집장 시연 영상 3편 판정 2026-09-01).
 *
 * 판정을 그림에서 가져오려면 **그림의 어디까지가 «부딪히는 부분»인지**를 알아야 한다.
 * bbox 전폭은 과하다 — 잎더미의 가장자리는 발목 높이라 스쳐도 부딪힘이 아니고,
 * 주인공 bbox에는 머리카락·팔이 들어간다. 그래서 두 코어를 **실측**한다:
 *
 * - **장애물 코어** = 실루엣 높이가 bbox 높이의 `CORE_H` 이상인 x열들의 좌우 extent.
 *   근거: 점프로 «넘어야» 하는 건 그 장애물의 높은 부분이다. 낮은 자락은 넘는 대상이 아니다.
 * - **주인공 코어** = bbox 하단 `LEG_BAND` 구간에 픽셀이 있는 x열들의 extent.
 *   근거: 낮은 장애물에 부딪히는 부위는 다리다. 어깨·머리는 바위에 안 닿는다.
 *
 * extent(좌우 끝 간격)를 쓰고 열 개수를 안 쓰는 이유: 충돌은 **연속된 폭**의 문제다.
 * 가운데가 비어도 좌우 끝이 벌어져 있으면 그 사이를 통과할 수는 없다.
 *
 * ## 쓰는 법
 *   node scripts/measure_dodge_silhouette.mjs
 * 출력한 표를 `dodgeEngine.ts`의 `SPRITE_CORE`에 옮겨 적는다. 스프라이트를 새로 뽑거나
 * 교체하면 **다시 돌린다** — 안 돌리면 판정이 옛 그림을 보고 있게 된다.
 *
 * ⚠️ webp를 직접 못 읽으므로 `sips`로 BMP를 거친다(macOS 기본 도구, 의존성 0).
 *    512px로 줄여 재는데, 코어 «비율»만 쓰므로 해상도는 결과에 영향이 없다.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/** 이 높이를 넘는 부분만 «넘어야 하는 장애물»로 본다(bbox 높이 대비) */
const CORE_H = 0.5;
/** 주인공 bbox 하단 이 몫이 «다리» — 낮은 장애물에 실제로 닿는 부위 */
const LEG_BAND = 0.35;
/** 배경(시드색)에서 이 거리를 넘으면 실루엣으로 본다. `spriteCutoutCore`의 허용치 대역과 같은 계열 */
const ON_DIST = 40;

const OBSTACLES = [
  "rock", "gate", "book-cart",
  "leaf-pile", "jelly-mound", "water-jet",
  "spellbook-pile", "curtain-fold", "pebble-cluster", "seesaw-low",
];
/** 주인공 기준 초상 — 랜딩 시연이 태우는 바로 그 그림(`gameHero.ts` MILLI_HERO_RUNNING) */
const HERO = "choice-cards/adventure.advance.2";

const work = mkdtempSync(join(tmpdir(), "dodge-silhouette-"));

function load(assetPath) {
  const src = resolve("public/assets", `${assetPath}.webp`);
  const bmp = join(work, `${assetPath.replace(/\//g, "_")}.bmp`);
  execFileSync("sips", ["-s", "format", "bmp", "-Z", "512", src, "--out", bmp], { stdio: "ignore" });
  const b = readFileSync(bmp);
  const off = b.readUInt32LE(10);
  const w = b.readInt32LE(18);
  const hRaw = b.readInt32LE(22);
  const bpp = b.readUInt16LE(28);
  const h = Math.abs(hRaw);
  const topDown = hRaw < 0;
  const bytes = bpp / 8;
  const row = Math.ceil((w * bytes) / 4) * 4;
  const px = (x, y) => {
    const yy = topDown ? y : h - 1 - y;
    const p = off + yy * row + x * bytes;
    return [b[p + 2], b[p + 1], b[p]];
  };
  const seed = px(1, 1);
  const on = (x, y) => {
    const c = px(x, y);
    return Math.hypot(c[0] - seed[0], c[1] - seed[1], c[2] - seed[2]) > ON_DIST;
  };
  return { w, h, on };
}

/** 실루엣 bbox와 열별 높이 프로파일 */
function silhouette({ w, h, on }) {
  let minX = w, maxX = -1, minY = h, maxY = -1;
  const topY = new Array(w).fill(-1);   // 열별 가장 높은 실루엣 픽셀(위에서부터)
  const botY = new Array(w).fill(-1);   // 열별 가장 낮은 실루엣 픽셀
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      if (!on(x, y)) continue;
      if (topY[x] < 0) topY[x] = y;
      botY[x] = y;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  return { minX, maxX, minY, maxY, bw: maxX - minX + 1, bh: maxY - minY + 1, topY, botY };
}

/** 좌우 끝 간격 / bbox 폭 — 조건을 만족하는 열들의 연속 폭 */
function extentRatio(cols, s) {
  const hit = [];
  for (let x = s.minX; x <= s.maxX; x++) if (cols(x)) hit.push(x);
  if (!hit.length) return 0;
  return (hit[hit.length - 1] - hit[0] + 1) / s.bw;
}

const rows = [];
for (const name of OBSTACLES) {
  const img = load(`game/${name}`);
  const s = silhouette(img);
  // 열 x의 실루엣 높이 = (bbox 바닥 − 그 열의 꼭대기). bbox 높이 대비 CORE_H 이상인 열만 코어.
  const core = extentRatio((x) => s.topY[x] >= 0 && (s.maxY - s.topY[x] + 1) >= s.bh * CORE_H, s);
  rows.push({ name, aspect: s.bw / s.bh, core });
}

const heroImg = load(HERO);
const hs = silhouette(heroImg);
const legTop = hs.maxY - Math.round(hs.bh * LEG_BAND);
const heroCore = extentRatio((x) => hs.botY[x] >= legTop, hs);

const pad = (v, n) => String(v).padStart(n);
console.log(`\n장애물 실루엣 (코어 = 높이 ${CORE_H * 100}% 이상 구간의 폭 / bbox 폭)\n`);
console.log("  스프라이트         종횡비   코어비");
for (const r of rows) {
  console.log(`  ${r.name.padEnd(18)} ${pad(r.aspect.toFixed(2), 6)}   ${pad(r.core.toFixed(2), 6)}`);
}
console.log(`\n주인공 초상 (코어 = 하단 ${LEG_BAND * 100}% «다리» 구간의 폭 / bbox 폭)\n`);
console.log(`  ${HERO.padEnd(18)} ${pad((hs.bw / hs.bh).toFixed(2), 6)}   ${pad(heroCore.toFixed(2), 6)}`);

console.log(`\n── dodgeEngine.ts 에 옮겨 적을 형태 ──`);
console.log("const SPRITE_CORE: Record<string, number> = {");
for (const r of rows) console.log(`  ${r.name.replace(/-([a-z])/g, (_, c) => c.toUpperCase())}: ${r.core.toFixed(2)},`);
console.log("};");
console.log(`export const HERO_CORE = ${heroCore.toFixed(2)};`);

rmSync(work, { recursive: true, force: true });
