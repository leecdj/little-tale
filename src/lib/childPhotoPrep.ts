/**
 * 아이 사진을 **폰 안에서** 줄이고 다시 그려 보낸다 — 위치·촬영 정보(EXIF)는 다시 그리는 순간 사라진다.
 * 긴 변 1024px · JPEG 0.85. 회전 정보는 그리기 전에 반영한다(`imageOrientation: from-image`).
 */
export const CHILD_PHOTO_MAX_SIDE = 1024;

export function fitWithin(w: number, h: number, max = CHILD_PHOTO_MAX_SIDE): { w: number; h: number } {
  const s = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)) };
}

export async function prepareChildPhoto(file: File): Promise<string> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const { w, h } = fitWithin(bmp.width, bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  return canvas.toDataURL("image/jpeg", 0.85);
}
