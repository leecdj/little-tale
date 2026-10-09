/**
 * 초상의 **흰 바탕만** 투명하게 — 밤하늘 위에 주인공을 세우기 위해(2026-10-09 편집장 «캐릭터 등장할 때
 * 배경이 흰색이라 이상하다 — 밤하늘색으로»).
 *
 * 초상은 흰 단색 바탕으로 그려진다. 바탕을 «흰색 전부»로 지우면 눈·옷의 흰 부분까지 구멍이 나므로,
 * **가장자리에서 이어진 흰 영역만** 지운다(가장자리에서 시작하는 범람 채우기). 경계의 옅은 테두리는
 * 밝기에 비례해 반투명으로 풀어 계단을 줄인다.
 *
 * 순수 함수(`knockoutEdgeWhite`)와 브라우저 배선(`knockoutPortraitUrl`)을 나눴다 — 앞의 것만 테스트한다.
 */
const HARD = 222; // 이 밝기 이상 + 무채색이면 바탕(발밑 옅은 회색 그림자까지 — 238이면 그림자가 흰 얼룩으로 남았다, 실측)
const SOFT = 192; // 바탕과 맞닿은 이 구간은 반투명으로

function isWhitish(d: Uint8ClampedArray, i: number, min: number): boolean {
  const r = d[i], g = d[i + 1], b = d[i + 2];
  return r >= min && g >= min && b >= min && Math.max(r, g, b) - Math.min(r, g, b) < 24;
}

/** RGBA 버퍼를 제자리에서 고친다. 지운 픽셀 수를 돌려준다. */
export function knockoutEdgeWhite(d: Uint8ClampedArray, w: number, h: number): number {
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  const push = (x: number, y: number) => {
    const p = y * w + x;
    if (seen[p]) return;
    seen[p] = 1;
    if (isWhitish(d, p * 4, HARD)) stack.push(p);
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  let cleared = 0;
  while (stack.length) {
    const p = stack.pop()!;
    d[p * 4 + 3] = 0;
    cleared++;
    const x = p % w, y = (p - x) / w;
    if (x > 0) push(x - 1, y);
    if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < h - 1) push(x, y + 1);
  }
  // 테두리 풀기 — 지운 픽셀과 맞닿은 옅은 픽셀을 밝기에 비례해 반투명으로.
  for (let p = 0; p < w * h; p++) {
    if (d[p * 4 + 3] === 0) continue;
    const x = p % w, y = (p - x) / w;
    const nearCleared =
      (x > 0 && d[(p - 1) * 4 + 3] === 0) || (x < w - 1 && d[(p + 1) * 4 + 3] === 0) ||
      (y > 0 && d[(p - w) * 4 + 3] === 0) || (y < h - 1 && d[(p + w) * 4 + 3] === 0);
    if (!nearCleared || !isWhitish(d, p * 4, SOFT)) continue;
    const lum = (d[p * 4] + d[p * 4 + 1] + d[p * 4 + 2]) / 3;
    d[p * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0, (HARD - lum) / (HARD - SOFT))));
  }
  return cleared;
}

/** 브라우저 배선 — 실패(교차 출처·디코드)하면 null, 호출부는 원본을 쓴다. */
export async function knockoutPortraitUrl(url: string, maxSide = 720): Promise<string | null> {
  try {
    const img = new Image();
    if (!url.startsWith("data:")) img.crossOrigin = "anonymous";
    img.src = url;
    await img.decode();
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h);
    knockoutEdgeWhite(data.data, w, h);
    ctx.putImageData(data, 0, 0);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}
