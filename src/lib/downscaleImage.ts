/**
 * 참조 이미지용 다운스케일 — Gemini 참조 첨부의 4.5MB 상한 회피 + 페이로드 축소.
 * 참조는 모델이 인물을 "보는" 용도라 풀해상도 불필요.
 * never-throw: 실패·비-data-url·비브라우저면 원본 그대로 반환(참조 소실 방지).
 */

/** 순수: 원본 치수 → maxDim 이하로 비율 유지 축소된 치수. */
export function computeDownscaleDimensions(
  srcW: number,
  srcH: number,
  maxDim: number,
): { width: number; height: number } {
  if (!Number.isFinite(srcW) || !Number.isFinite(srcH) || srcW <= 0 || srcH <= 0) {
    return { width: 0, height: 0 };
  }
  const longest = Math.max(srcW, srcH);
  if (longest <= maxDim) return { width: Math.round(srcW), height: Math.round(srcH) };
  const scale = maxDim / longest;
  return { width: Math.round(srcW * scale), height: Math.round(srcH * scale) };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** 브라우저: data URL 이미지를 maxDim JPEG로 다운스케일. 실패 시 원본 반환. */
export async function downscaleDataUrl(
  dataUrl: string,
  opts: { maxDim?: number; quality?: number } = {},
): Promise<string> {
  const maxDim = opts.maxDim ?? 768;
  const quality = opts.quality ?? 0.85;
  try {
    if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) return dataUrl;
    if (typeof document === "undefined") return dataUrl;
    const img = await loadImage(dataUrl);
    const { width, height } = computeDownscaleDimensions(img.naturalWidth, img.naturalHeight, maxDim);
    if (width <= 0 || height <= 0) return dataUrl;
    if (width === img.naturalWidth && height === img.naturalHeight) return dataUrl;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return dataUrl;
    ctx.drawImage(img, 0, 0, width, height);
    const out = canvas.toDataURL("image/jpeg", quality);
    return typeof out === "string" && out.startsWith("data:image/") ? out : dataUrl;
  } catch {
    return dataUrl;
  }
}
