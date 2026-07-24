/**
 * [게임 프로토타입] 캐릭터 배경 제거 — Canvas 모서리 flood fill
 * 스펙: docs/superpowers/specs/2026-07-18-story-game-prototype.md §3.3
 *
 * ## 왜 이게 필요한가
 * 캐릭터를 원형으로 크롭하면 **실루엣이 파괴**돼 "원 안에 든 그림"(UI 아바타·매치3 젬 문법)이 된다.
 * 실루엣은 캐릭터 정체성이고, 2D 액션/러너에서 원형 마스크로 플레이어를 보여주는 사례는 찾지 못했다.
 *   근거: https://bigredillustration.com/articles/importance-of-silhouette-in-character-design/
 *
 * ## 왜 flood fill인가 (다른 방법을 기각한 이유)
 * - `@imgly/background-removal`: fp16 모델 **84MB** 다운로드, WebGPU 없으면 CPU ~2,000ms.
 *   4-8세 모바일 첫 로드에서 탈락. 근거: https://img.ly/blog/browser-background-removal-using-onnx-runtime-webgpu/
 * - WebGL 크로마키: 배경이 단색일 때만. 우리 카드 배경은 그라데이션.
 * - **모서리 시드 flood fill**: 카드가 "부드러운 배경 + 캐릭터 주위 흰 아웃라인" 구조라
 *   배경이 색으로 분리되고 아웃라인이 자연스러운 stop edge가 된다 = 이 기법의 이상 조건.
 *   근거: https://github.com/binarymax/floodfill.js/
 *
 * 런타임 매 프레임이 아니라 **1회 전처리 후 캐시**한다.
 */

/**
 * 색 거리 허용치. 62로 시작했더니 흰 아웃라인을 뚫고 캐릭터 내부까지 먹어
 * 파편만 남았다(2026-07-18 브라우저 검증). 보수적으로 낮춘다 — 배경이 조금 남는 편이
 * 캐릭터가 사라지는 것보다 낫다.
 */
const TOLERANCE = 26;
/** 시드(모서리) 색에서 이만큼 벗어나면 배경이 아니다 — 그라데이션 추적의 폭주를 막는 안전벨트 */
const SEED_MAX_DRIFT = 96;
/**
 * 이 비율 이상 지워지면 캐릭터까지 먹은 것으로 보고 실패 처리(기본값).
 * ⚠️ 이 가드는 **카드 캐릭터 초상**(프레임을 꽉 채움) 기준이다. 얇은 게임 장애물
 *    (시소 판 등)은 배경 green이 정당하게 90%+라 이 값을 넘겨 **오판으로 실패**한다
 *    (2026-07-21 시소 94% 실측). 그래서 호출부가 스프라이트별로 덮을 수 있게 인자화했다.
 */
const MAX_REMOVED_RATIO = 0.86;
/** 경계 소프트닝 폭(px) — 계단현상 완화 */
const FEATHER = 2;

const cache = new Map<string, Promise<CutoutResult>>();

export type CutoutResult = {
  /** 배경이 제거되고 여백이 트림된 PNG data URL. 실패 시 원본 src */
  src: string;
  /** 트림 후 종횡비(w/h) — 스프라이트 박스를 캐릭터 비율에 맞추는 데 쓴다 */
  aspect: number;
  ok: boolean;
};

function colorDist(d: Uint8ClampedArray, a: number, b: number): number {
  const dr = d[a] - d[b];
  const dg = d[a + 1] - d[b + 1];
  const db = d[a + 2] - d[b + 2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * 네 모서리에서 시드해 배경을 지운다.
 * 그라데이션 배경을 따라가야 하므로 **시드 색이 아니라 직전 픽셀 색과 비교**한다.
 */
function removeBackground(ctx: CanvasRenderingContext2D, w: number, h: number, maxRemoved: number): boolean {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const visited = new Uint8Array(w * h);
  const stack: number[] = [];

  /** 시드 색들 — 모서리에서 채취. 이 색들에서 너무 멀어지면 확장을 멈춘다 */
  const seeds: number[] = [];

  const push = (x: number, y: number, fromIdx: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const p = y * w + x;
    if (visited[p]) return;
    // ① 직전 픽셀과 가까울 것 (그라데이션 추적)
    if (colorDist(d, p * 4, fromIdx * 4) > TOLERANCE) return;
    // ② 그래도 시드 색에서 너무 멀어지지 않을 것 (폭주 방지 — 캐릭터 내부로 못 넘어간다)
    if (!seeds.some((s0) => colorDist(d, p * 4, s0 * 4) <= SEED_MAX_DRIFT)) return;
    visited[p] = 1;
    stack.push(p);
  };

  for (const [sx, sy] of [
    [0, 0],
    [w - 1, 0],
    [0, h - 1],
    [w - 1, h - 1],
  ]) {
    const p = sy * w + sx;
    seeds.push(p);
    if (!visited[p]) {
      visited[p] = 1;
      stack.push(p);
    }
  }

  while (stack.length) {
    const p = stack.pop() as number;
    const x = p % w;
    const y = (p / w) | 0;
    push(x + 1, y, p);
    push(x - 1, y, p);
    push(x, y + 1, p);
    push(x, y - 1, p);
  }

  // 너무 많이 지워졌으면 캐릭터까지 먹은 것 — 원본을 보존하고 실패를 알린다
  let removed = 0;
  for (let p = 0; p < w * h; p++) if (visited[p]) removed++;
  if (removed / (w * h) > maxRemoved) return false;

  // 알파 0 처리 + 경계 페더링 — 지워진 픽셀에 인접한 남은 픽셀의 알파를 낮춘다
  for (let p = 0; p < w * h; p++) if (visited[p]) d[p * 4 + 3] = 0;
  for (let pass = 0; pass < FEATHER; pass++) {
    const soft: number[] = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        if (d[p * 4 + 3] === 0) continue;
        const neighborsClear =
          d[(p - 1) * 4 + 3] === 0 || d[(p + 1) * 4 + 3] === 0 || d[(p - w) * 4 + 3] === 0 || d[(p + w) * 4 + 3] === 0;
        if (neighborsClear) soft.push(p);
      }
    }
    for (const p of soft) d[p * 4 + 3] = Math.round(d[p * 4 + 3] * 0.55);
  }

  ctx.putImageData(img, 0, 0);
  return true;
}

/** 불투명 픽셀의 바운딩 박스 — 여백을 잘라 스프라이트가 박스를 꽉 채우게 한다 */
function opaqueBounds(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const d = ctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

/**
 * 캐릭터 이미지에서 배경을 제거한 알파 스프라이트를 만든다.
 * 실패(CORS·미지원·전부 지워짐)하면 원본 src를 그대로 돌려준다 — 게임은 계속된다.
 */
export function cutoutSprite(src: string, maxRemoved: number = MAX_REMOVED_RATIO): Promise<CutoutResult> {
  const key = `${src}|${maxRemoved}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const task = new Promise<CutoutResult>((resolve) => {
    const fallback: CutoutResult = { src, aspect: 1, ok: false };
    if (typeof document === "undefined") return resolve(fallback);

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      // 실패 폴백은 원본을 **자연 비율**로 넘긴다 — aspect:1로 뭉개면 캐릭터가 찌그러져 "깨짐"으로 보인다
      // (호출부가 ok=false면 배경째 둥근 스티커 프레임으로 깔끔히 감싼다). 로스터 전 게임 공통 개선.
      const natFallback: CutoutResult = { src, aspect: img.width && img.height ? img.width / img.height : 1, ok: false };
      try {
        // 처리 비용은 픽셀 수에 비례 — 긴 변 320px로 다운스케일(스프라이트 표시 크기의 2배면 충분)
        const scale = Math.min(1, 320 / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const cv = document.createElement("canvas");
        cv.width = w;
        cv.height = h;
        const ctx = cv.getContext("2d", { willReadFrequently: true });
        if (!ctx) return resolve(natFallback);
        ctx.drawImage(img, 0, 0, w, h);

        if (!removeBackground(ctx, w, h, maxRemoved)) return resolve(natFallback);
        const b = opaqueBounds(ctx, w, h);
        // 캐릭터가 통째로 지워졌거나 거의 안 지워졌으면 실패로 본다
        if (!b || b.w < w * 0.15 || b.h < h * 0.15 || (b.w > w * 0.98 && b.h > h * 0.98)) {
          return resolve(natFallback);
        }

        const out = document.createElement("canvas");
        out.width = b.w;
        out.height = b.h;
        const octx = out.getContext("2d");
        if (!octx) return resolve(natFallback);
        octx.drawImage(cv, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
        resolve({ src: out.toDataURL("image/png"), aspect: b.w / b.h, ok: true });
      } catch {
        resolve(natFallback);
      }
    };
    img.onerror = () => resolve(fallback);
    img.src = src;
  });

  cache.set(key, task);
  return task;
}
