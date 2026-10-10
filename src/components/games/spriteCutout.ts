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
 * ## 두 진입점 (2026-08-06 파스텔 잠식 수정 — 픽셀 로직·모드 설명은 `spriteCutoutCore.ts`)
 * - `cutoutSprite` = gradient 모드. **카드/정적 에셋**(그라데이션 배경 + 흰 아웃라인) 전용.
 * - `cutoutPortraitSprite` = uniformBg 모드. **캐릭터 초상**(순백 배경, 아웃라인 없음) 전용.
 *   초상을 gradient 모드로 돌리면 파스텔 몸통이 잠식된다 — 히어로 배선을 되돌리지 말 것.
 *
 * 런타임 매 프레임이 아니라 **1회 전처리 후 캐시**한다.
 */

import { classifyBackground, removeBackgroundInPlace, type CutoutMode } from "./spriteCutoutCore";

/**
 * 이 비율 이상 지워지면 캐릭터까지 먹은 것으로 보고 실패 처리(기본값).
 * ⚠️ 이 가드는 **카드 캐릭터 초상**(프레임을 꽉 채움) 기준이다. 얇은 게임 장애물
 *    (시소 판 등)은 배경 green이 정당하게 90%+라 이 값을 넘겨 **오판으로 실패**한다
 *    (2026-07-21 시소 94% 실측). 그래서 호출부가 스프라이트별로 덮을 수 있게 인자화했다.
 */
const MAX_REMOVED_RATIO = 0.86;

const cache = new Map<string, Promise<CutoutResult>>();

export type CutoutResult = {
  /** 배경이 제거되고 여백이 트림된 PNG data URL. 실패 시 원본 src */
  src: string;
  /** 트림 후 종횡비(w/h) — 스프라이트 박스를 캐릭터 비율에 맞추는 데 쓴다 */
  aspect: number;
  ok: boolean;
  /**
   * 캐릭터가 **원판 안에서 차지하던 자리**(0~1 정규화). 트림하면 이 정보가 사라지는데,
   * 「캐릭터를 원래 크기·자리 그대로 두라」(편집장 2026-08-31)를 지키려면 그게 필요하다.
   * 실패(`ok:false`)면 트림이 없으므로 전체 프레임이다.
   */
  box: { x: number; y: number; w: number; h: number };
};

/** 트림 전 = 원판 전체 */
const FULL_BOX = { x: 0, y: 0, w: 1, h: 1 };

/** 불투명 픽셀의 바운딩 박스 — 여백을 잘라 스프라이트가 박스를 꽉 채우게 한다 */
function opaqueBounds(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const d = ctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] > 24) {
        /* [2026-10-10 편집장 «사진 주인공이 오른쪽으로 쏠려 있다»] 실측: 사진 엔진 그림의 **바닥 그림자**(불투명한 옅은 회색)가
           왼쪽 끝까지 깔려 상자 x가 0이 됐다(마법사·요정·고양이 3장 모두) → 상자 가운데에 맞추니 주인공이 오른쪽으로 밀렸다.
           발치(아래 15%)의 **무채색 옅은 회색**만 상자 계산에서 뺀다 — 지팡이·꼬리·신발처럼 색이 있는 것은 그대로 들어온다. */
        if (y > h * 0.85) {
          const r = d[i], g = d[i + 1], b = d[i + 2];
          const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
          if (mx - mn < 18 && mn > 140) continue;
        }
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
 * 처리 해상도 상한(긴 변, px).
 *
 * 🔴 `320`은 **게임 스프라이트** 기준값이다("스프라이트 표시 크기의 2배면 충분"). 리빌 카드는
 *    주인공이 프레임 높이의 0.85를 차지하고(`heroPlacement`) 카드가 최대 320px이라, 3배 DPR
 *    폰에서 실제 필요 픽셀이 ~800이다 — 320으로 깎으면 **2~3배 확대**되어 윤곽이 뭉갠다.
 *    그래서 상한을 호출부가 정한다. 비용은 걱정만큼 크지 않다(실측 537×720 전체 처리 14ms).
 */
const DEFAULT_MAX_DIM = 320;

function cutout(src: string, maxRemoved: number, mode: CutoutMode | "auto", maxDim: number): Promise<CutoutResult> {
  // ⚠️ 해상도도 캐시 키에 들어가야 한다 — 안 넣으면 게임이 먼저 320으로 구운 것을 카드가 그대로 받는다.
  const key = `${src}|${maxRemoved}|${mode}|${maxDim}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const task = new Promise<CutoutResult>((resolve) => {
    const fallback: CutoutResult = { src, aspect: 1, ok: false, box: FULL_BOX };
    if (typeof document === "undefined") return resolve(fallback);

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      // 실패 폴백은 원본을 **자연 비율**로 넘긴다 — aspect:1로 뭉개면 캐릭터가 찌그러져 "깨짐"으로 보인다
      // (호출부가 ok=false면 배경째 둥근 스티커 프레임으로 깔끔히 감싼다). 로스터 전 게임 공통 개선.
      const natFallback: CutoutResult = { src, aspect: img.width && img.height ? img.width / img.height : 1, ok: false, box: FULL_BOX };
      try {
        // 처리 비용은 픽셀 수에 비례 — 긴 변을 `maxDim`으로 다운스케일(기본값 사유는 위 상수 주석)
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const cv = document.createElement("canvas");
        cv.width = w;
        cv.height = h;
        const ctx = cv.getContext("2d", { willReadFrequently: true });
        if (!ctx) return resolve(natFallback);
        ctx.drawImage(img, 0, 0, w, h);

        const imgData = ctx.getImageData(0, 0, w, h);
        const buf = { data: imgData.data, width: w, height: h };
        const resolvedMode = mode === "auto" ? classifyBackground(buf) : mode;
        if (!removeBackgroundInPlace(buf, resolvedMode, maxRemoved)) {
          return resolve(natFallback);
        }
        ctx.putImageData(imgData, 0, 0);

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
        resolve({
          src: out.toDataURL("image/png"),
          aspect: b.w / b.h,
          ok: true,
          // 다운스케일 전 원판 기준으로 정규화 — 호출부는 원본 크기를 몰라도 된다.
          box: { x: b.x / w, y: b.y / h, w: b.w / w, h: b.h / h },
        });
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

/**
 * 카드/정적 에셋에서 배경을 제거한 알파 스프라이트를 만든다(gradient 모드).
 * 실패(CORS·미지원·전부 지워짐)하면 원본 src를 그대로 돌려준다 — 게임은 계속된다.
 */
export function cutoutSprite(src: string, maxRemoved: number = MAX_REMOVED_RATIO): Promise<CutoutResult> {
  return cutout(src, maxRemoved, "gradient", DEFAULT_MAX_DIM);
}

/**
 * **캐릭터 초상**에서 배경을 제거한다 — 배경 유형을 자가 판별(auto)한다.
 * 순백/파스텔 단색 배경(생성 규약) → uniformBg(파스텔 몸통 보호 + 잠식 가드),
 * 그라데이션 배경(데모의 카드 입력·레거시) → 기존 gradient 경로 그대로.
 * 히어로/포털은 반드시 이걸 쓴다. 실패 시 원본 폴백 동일.
 */
export function cutoutPortraitSprite(
  src: string,
  opts?: { maxDim?: number },
): Promise<CutoutResult> {
  return cutout(src, MAX_REMOVED_RATIO, "auto", opts?.maxDim ?? DEFAULT_MAX_DIM);
}
