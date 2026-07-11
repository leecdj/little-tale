/**
 * 업로드 직전 dataURL(현재 생성 파이프라인 산출물 = PNG)을 WebP로 재인코딩.
 * 책당 이미지 30~40MB(PNG)→4~6MB(WebP) 목표(BACKLOG 💰 이미지 원가 절감).
 *
 * canvas.toBlob("image/webp")를 실제로 지원하지 않는 구형 브라우저(구 Safari 등)는
 * 요청한 type을 무시하고 원본 포맷 blob을 그대로 돌려주므로, 반환된 blob.type으로
 * 지원 여부를 판별해 PNG로 안전 폴백한다. document/Image가 없는 환경(Node 등)도
 * 캔버스 경로를 건너뛰고 동일 폴백으로 진행 — throw 없음(업로드 파이프라인 무중단 우선).
 */
export type EncodedImage = {
  blob: Blob;
  ext: "webp" | "png";
  contentType: "image/webp" | "image/png";
};

const DEFAULT_QUALITY = 0.82;

function canvasEncodingSupported(): boolean {
  return typeof document !== "undefined" && typeof Image !== "undefined";
}

export async function encodeImageForUpload(
  dataUrl: string,
  quality: number = DEFAULT_QUALITY,
): Promise<EncodedImage> {
  if (canvasEncodingSupported()) {
    try {
      const canvas = await drawDataUrlToCanvas(dataUrl);
      const webpBlob = await canvasToBlob(canvas, "image/webp", quality);
      if (webpBlob && webpBlob.type === "image/webp") {
        return { blob: webpBlob, ext: "webp", contentType: "image/webp" };
      }
      // toBlob이 요청 type을 무시(webp 미지원)했거나 실패 — 아래 원본 PNG 폴백으로 진행
    } catch {
      // 디코드/인코드 실패 — 아래 원본 PNG 폴백으로 진행
    }
  }

  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return { blob, ext: "png", contentType: "image/png" };
}

function drawDataUrlToCanvas(dataUrl: string): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("2d context unavailable"));
        return;
      }
      ctx.drawImage(img, 0, 0);
      resolve(canvas);
    };
    img.onerror = () => reject(new Error("Image decode failed"));
    img.src = dataUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b), type, quality);
  });
}
