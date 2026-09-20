/**
 * gen_milli_sprite.ts — PNG를 읽고 쓰고 **배경을 벗기는 연장**.
 *
 * ⚠️ 이 파일의 `main()`(밀리 «얼굴» 한 장 떠내기)은 **더 이상 제품 경로가 아니다.**
 *    편집장 지시 2026-09-17 「얼굴 동동 뜬 거 말고 다양한 밀리 몸」으로, 숨은 밀리는
 *    전신 자세 열두 벌을 쓴다 → `gen_milli_poses.ts`. 그쪽이 여기의 디코더·인코더·
 *    섬 고르기·축소를 그대로 가져다 쓴다. 얼굴 컷이 다시 필요하면 `main()`이 아직 돈다.
 *
 * ## 왜 런타임이 아니라 여기인가
 * 숨은 밀리는 아이가 **찾아야 하는 것**이다. 그러니 「밀리가 그 쪽에 있다」가 100%여야 한다 —
 * 「찾아보세요」라고 써 놓고 없는 쪽이 나오는 것이 이 기능의 최악의 실패다. 그래서
 * 생성 모델에게 「숨겨 달라」고 부탁하지 않고(그쪽은 확률이다), 우리가 가진 밀리 얼굴을
 * **배경만 벗겨** 화면에서 얹는다. 굽는 것은 한 번, 사람이 보고 확정한 것만 나간다.
 * (힌트 카드·사물 샷이 이미 같은 방식이다.)
 *
 * ## 무엇을 하나
 * `public/characters/author-face.webp`(크림 단색 배경, 알파 없음)에서 **모서리에서 이어진
 * 배경색만** 지우고 알파를 넣어 `public/characters/milli-sprite.png`로 쓴다.
 *
 * 🔴 **연결성으로 지운다**(모서리에서 flood fill) — 색만 보고 지우면 얼굴 안의 비슷한 색
 *    (볼 홍조·옷 노랑)까지 뚫린다. `spriteCutoutCore.ts`의 `uniformBg`가 같은 이유로 같은
 *    규율을 쓴다: 몸 안에 갇힌 배경색은 모서리와 단절이라 안 지워진다.
 *
 * 🔴 **초과 제거 가드** — 지운 비율이 상한을 넘으면 **아무것도 안 쓰고 실패한다.** 밀리가
 *    반쯤 뚫린 스프라이트가 조용히 커밋되는 것보다 낫다(파스텔 잠식 사고와 같은 계열).
 *
 * ## 왜 PNG 코덱을 직접 쓰나
 * 리포에 이미지 라이브러리가 없다(`sharp`·`jimp`·`imagescript` 전부 없음). 스프라이트 한 장
 * 때문에 의존을 들이는 것보다, PNG(= zlib + 스캔라인 필터)를 여기서 읽고 쓰는 편이 싸다.
 * 8bit RGB/RGBA·비인터레이스만 다룬다 — `sips`가 내는 것이 그것이다.
 *
 * ## 쓰는 법
 *   sips -s format png public/characters/author-face.webp --out /tmp/milli.png
 *   npx tsx scripts/gen_milli_sprite.ts /tmp/milli.png
 */
import { readFileSync, writeFileSync } from "node:fs";
import { inflateSync, deflateSync } from "node:zlib";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "public/characters/milli-sprite.png");

/** 모서리 배경색과 이 거리 안이면 배경으로 본다. `spriteCutoutCore`의 관용치(28)와 같은 눈금. */
const TOLERANCE = 28;
/** 지운 비율 상한 — 넘으면 «배경이 아니라 몸을 지웠다»로 보고 실패한다. */
const MAX_REMOVED = 0.80;
/** 네 모서리끼리 이 거리 안이어야 «단색 배경»으로 인정한다. */
const CORNER_AGREEMENT = 24;

type Img = { w: number; h: number; rgba: Uint8ClampedArray };

// ── PNG 읽기 ────────────────────────────────────────────────
function decodePng(buf: Buffer): Img {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error("PNG가 아니다");
  let p = 8;
  let w = 0, h = 0, bitDepth = 0, colorType = 0, interlace = 0;
  const idat: Buffer[] = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p);
    const type = buf.toString("ascii", p + 4, p + 8);
    const data = buf.subarray(p + 8, p + 8 + len);
    if (type === "IHDR") {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4);
      bitDepth = data[8]!; colorType = data[9]!; interlace = data[12]!;
    } else if (type === "IDAT") idat.push(Buffer.from(data));
    else if (type === "IEND") break;
    p += 12 + len;
  }
  if (bitDepth !== 8) throw new Error(`8bit만 다룬다 (bitDepth=${bitDepth})`);
  if (interlace !== 0) throw new Error("인터레이스는 안 다룬다");
  const channels = colorType === 2 ? 3 : colorType === 6 ? 4 : 0;
  if (!channels) throw new Error(`RGB/RGBA만 다룬다 (colorType=${colorType})`);

  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * channels;
  const out = new Uint8ClampedArray(w * h * 4);
  const prev = new Uint8Array(stride);
  const cur = new Uint8Array(stride);
  let q = 0;
  for (let y = 0; y < h; y++) {
    const filter = raw[q++]!;
    for (let i = 0; i < stride; i++) cur[i] = raw[q + i]!;
    q += stride;
    for (let i = 0; i < stride; i++) {
      const a = i >= channels ? cur[i - channels]! : 0;
      const b = prev[i]!;
      const c = i >= channels ? prev[i - channels]! : 0;
      let v = cur[i]!;
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[i] = v & 0xff;
    }
    for (let x = 0; x < w; x++) {
      const s = x * channels, d = (y * w + x) * 4;
      out[d] = cur[s]!; out[d + 1] = cur[s + 1]!; out[d + 2] = cur[s + 2]!;
      out[d + 3] = channels === 4 ? cur[s + 3]! : 255;
    }
    prev.set(cur);
  }
  return { w, h, rgba: out };
}

// ── PNG 쓰기 (RGBA · Paeth 필터) ────────────────────────────
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}
/**
 * Paeth(필터 4)로 쓴다 — 필터 None으로 쓰면 같은 그림이 **3배 무겁다**(실측 439KB → 아래 참조).
 * 이 스프라이트는 책 첫 쪽에서 같이 내려오므로 무게가 곧 아이의 대기다.
 */
function encodePng({ w, h, rgba }: Img): Buffer {
  const stride = w * 4;
  const raw = Buffer.alloc(h * (1 + stride));
  const prev = new Uint8Array(stride);
  for (let y = 0; y < h; y++) {
    const base = y * (1 + stride);
    raw[base] = 4;
    for (let i = 0; i < stride; i++) {
      const x = rgba[y * stride + i]!;
      const a = i >= 4 ? rgba[y * stride + i - 4]! : 0;
      const b = prev[i]!;
      const c = i >= 4 ? prev[i - 4]! : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      raw[base + 1 + i] = (x - pred) & 0xff;
    }
    for (let i = 0; i < stride; i++) prev[i] = rgba[y * stride + i]!;
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ── 배경 벗기기 ─────────────────────────────────────────────
function dist(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number) {
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}

function cutout(img: Img): { img: Img; removed: number; bg: [number, number, number] } {
  const { w, h, rgba } = img;
  const at = (x: number, y: number) => (y * w + x) * 4;
  const corners: Array<[number, number, number]> = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]]
    .map(([x, y]) => {
      const d = at(x as number, y as number);
      return [rgba[d]!, rgba[d + 1]!, rgba[d + 2]!] as [number, number, number];
    });
  for (let i = 1; i < corners.length; i++) {
    const [r, g, b] = corners[i]!; const [r0, g0, b0] = corners[0]!;
    if (dist(r, g, b, r0, g0, b0) > CORNER_AGREEMENT) {
      throw new Error(`모서리 색이 제각각이다 — 단색 배경이 아니다. 이 방식으로는 못 벗긴다.`);
    }
  }
  const bg = corners[0]!;

  // 모서리에서 이어진 것만 지운다(연결성) — 얼굴 안에 갇힌 비슷한 색은 살린다.
  const out = new Uint8ClampedArray(rgba);
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  const push = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = y * w + x;
    if (seen[i]) return;
    seen[i] = 1;
    const d = i * 4;
    if (dist(rgba[d]!, rgba[d + 1]!, rgba[d + 2]!, bg[0], bg[1], bg[2]) > TOLERANCE) return;
    out[d + 3] = 0;
    stack.push(x, y);
  };
  push(0, 0); push(w - 1, 0); push(0, h - 1); push(w - 1, h - 1);
  while (stack.length) {
    const y = stack.pop()!, x = stack.pop()!;
    push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
  }

  let removed = 0;
  for (let i = 3; i < out.length; i += 4) if (out[i] === 0) removed++;
  return { img: { w, h, rgba: out }, removed: removed / (w * h), bg };
}

/**
 * **가장 큰 덩어리만 남긴다.**
 *
 * 배경에 옅은 얼룩(원본의 은은한 그림자)이 있으면 허용치 밖이라 안 지워지고, 모서리와도
 * 이어져 있지 않아 flood fill이 못 닿는다. 원본 크기로는 안 보이지만 **스프라이트는 그림의
 * 9%로 줄어드므로**, 그 얼룩이 밀리 옆에 떠다니는 티끌이 되고 아이가 그걸 밀리로 착각한다.
 * 밀리는 하나의 덩어리이므로, 가장 큰 섬만 남기면 얼룩은 이름을 부를 필요도 없이 사라진다.
 */
function largestIsland({ w, h, rgba }: Img): { img: Img; dropped: number } {
  const label = new Int32Array(w * h).fill(-1);
  const sizes: number[] = [];
  const stack: number[] = [];
  const opaque = (i: number) => rgba[i * 4 + 3]! > 8;

  for (let start = 0; start < w * h; start++) {
    if (label[start] !== -1 || !opaque(start)) continue;
    const id = sizes.length;
    let size = 0;
    label[start] = id;
    stack.push(start);
    while (stack.length) {
      const i = stack.pop()!;
      size++;
      const x = i % w, y = (i / w) | 0;
      const nbrs = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
      for (const n of nbrs) {
        if (n < 0 || label[n] !== -1 || !opaque(n)) continue;
        label[n] = id;
        stack.push(n);
      }
    }
    sizes.push(size);
  }
  if (!sizes.length) throw new Error("불투명 픽셀이 하나도 없다");

  let best = 0;
  for (let i = 1; i < sizes.length; i++) if (sizes[i]! > sizes[best]!) best = i;

  const out = new Uint8ClampedArray(rgba);
  let dropped = 0;
  for (let i = 0; i < w * h; i++) {
    if (label[i] !== -1 && label[i] !== best) { out[i * 4 + 3] = 0; dropped++; }
  }
  return { img: { w, h, rgba: out }, dropped };
}

/** 투명 테두리를 잘라낸다 — 스프라이트가 작게 얹히므로 여백이 곧 «못 맞추는 크기»가 된다. */
function trim({ w, h, rgba }: Img): Img {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (rgba[(y * w + x) * 4 + 3]! > 8) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) throw new Error("전부 투명하다 — 벗기기가 몸까지 먹었다");
  const nw = x1 - x0 + 1, nh = y1 - y0 + 1;
  const out = new Uint8ClampedArray(nw * nh * 4);
  for (let y = 0; y < nh; y++) {
    for (let x = 0; x < nw; x++) {
      const s = ((y + y0) * w + (x + x0)) * 4, d = (y * nw + x) * 4;
      out[d] = rgba[s]!; out[d + 1] = rgba[s + 1]!; out[d + 2] = rgba[s + 2]!; out[d + 3] = rgba[s + 3]!;
    }
  }
  return { w: nw, h: nh, rgba: out };
}

/**
 * 화면에 얹히는 크기까지 줄인다 — 스프라이트는 그림 폭의 9% 남짓(폰에서 ~40px, 큰 화면에서도
 * 100px을 잘 안 넘는다)이라 원본 795px은 전부 낭비다. 그리고 이 파일은 **책 첫 쪽과 같이**
 * 내려온다(무게 = 아이의 대기).
 *
 * 🔴 **알파를 곱해서 평균낸다.** 투명 픽셀도 RGB는 크림색을 그대로 들고 있어서, 그냥 평균내면
 *    가장자리에 **크림색 테**가 생긴다(전형적인 헤일로 결함). 색은 알파로 가중해 섞고 마지막에
 *    되나눈다.
 */
function downscale({ w, h, rgba }: Img, maxDim: number): Img {
  const scale = Math.min(1, maxDim / Math.max(w, h));
  if (scale >= 1) return { w, h, rgba };
  const nw = Math.max(1, Math.round(w * scale));
  const nh = Math.max(1, Math.round(h * scale));
  const out = new Uint8ClampedArray(nw * nh * 4);
  for (let y = 0; y < nh; y++) {
    const sy0 = Math.floor((y * h) / nh), sy1 = Math.max(sy0 + 1, Math.floor(((y + 1) * h) / nh));
    for (let x = 0; x < nw; x++) {
      const sx0 = Math.floor((x * w) / nw), sx1 = Math.max(sx0 + 1, Math.floor(((x + 1) * w) / nw));
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let sy = sy0; sy < sy1; sy++) {
        for (let sx = sx0; sx < sx1; sx++) {
          const s = (sy * w + sx) * 4;
          const av = rgba[s + 3]! / 255;
          r += rgba[s]! * av; g += rgba[s + 1]! * av; b += rgba[s + 2]! * av;
          a += rgba[s + 3]!; n++;
        }
      }
      const d = (y * nw + x) * 4;
      const aMean = a / n;
      const wsum = (aMean / 255) * n;
      out[d] = wsum > 0 ? r / wsum : 0;
      out[d + 1] = wsum > 0 ? g / wsum : 0;
      out[d + 2] = wsum > 0 ? b / wsum : 0;
      out[d + 3] = aMean;
    }
  }
  return { w: nw, h: nh, rgba: out };
}

/** 화면 최대 표시 크기(~100px)의 두 배 — 레티나까지 덮고 그 이상은 낭비다. */
const TARGET_MAX_DIM = 320;

function main() {
  const src = process.argv[2];
  if (!src) {
    console.error("쓰는 법: npx tsx scripts/gen_milli_sprite.ts <author-face를 png로 바꾼 파일>");
    process.exit(1);
  }
  const decoded = decodePng(readFileSync(src));
  console.log(`원본 ${decoded.w}×${decoded.h}`);

  const { img, removed, bg } = cutout(decoded);
  console.log(`배경색 rgb(${bg.join(", ")}) · 지운 비율 ${(removed * 100).toFixed(1)}%`);
  if (removed > MAX_REMOVED) {
    console.error(`🔴 ${(removed * 100).toFixed(1)}% 를 지웠다 — 상한 ${MAX_REMOVED * 100}% 초과.`);
    console.error(`   배경이 아니라 몸을 먹었을 가능성이 높다. 아무것도 쓰지 않는다.`);
    process.exit(1);
  }

  const { img: solo, dropped } = largestIsland(img);
  console.log(`가장 큰 덩어리만 남김 — 떨어져 나간 얼룩 ${dropped}px`);

  const trimmed = trim(solo);
  console.log(`트림 후 ${trimmed.w}×${trimmed.h}`);

  const small = downscale(trimmed, TARGET_MAX_DIM);
  console.log(`축소 후 ${small.w}×${small.h}`);
  writeFileSync(OUT, encodePng(small));
  console.log(`✅ ${OUT}`);
  console.log(`\n🔴 사람이 눈으로 볼 것 — 얼굴 안이 뚫렸는지, 테두리에 크림색이 남았는지.`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();

export { decodePng, encodePng, cutout, trim, largestIsland, downscale };
