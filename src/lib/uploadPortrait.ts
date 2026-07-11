import { supabase } from "@/integrations/supabase/client";
import { encodeImageForUpload } from "@/lib/imageEncode";

export type UploadPortraitResult =
  | { ok: true; publicUrl: string }
  | { ok: false; error: string };

/**
 * 업로드마다 유니크 세그먼트를 경로에 넣어 재사용 경로 덮어쓰기를 없애고(스토리 이미지
 * CDN이 max-age=3600에 묶였던 원인 — PR #97 캐시버스트 경위), 그 대가로 장기 캐시를 켠다.
 * 경로가 절대 재사용되지 않으므로 `Cache-Control: max-age=<1년>`이 안전(=immutable급).
 */
const LONG_CACHE_CONTROL_SECONDS = "31536000";

/**
 * Step 2 캐릭터 portrait dataURL을 'character-portraits' 버킷에 업로드.
 * 업로드 직전 WebP로 재인코딩(quality~0.82, 미지원 브라우저는 PNG 폴백 — imageEncode.ts) —
 * 원가 절감(BACKLOG 💰 이미지 PNG→WebP). 확장자는 실제 인코딩 결과를 따른다.
 * 자동 retry 3회 (지수 백오프 500ms / 1000ms).
 * upsert=true — 같은 path 재업로드 허용(재시도 전용 — 실제 호출 간에는 path가 항상 유니크).
 *
 * Path: ${userId}/${characterUuid}/portrait-${variantIdx}-${uploadId}.${ext}
 * (uploadId = 호출마다 새 crypto.randomUUID() — immutable 장기캐시 전제)
 * Bucket: 'character-portraits' (public read, RLS: own folder write)
 */
export async function uploadPortraitToStorage(
  dataUrl: string,
  userId: string,
  characterUuid: string,
  variantIdx: number,
): Promise<UploadPortraitResult> {
  if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:")) {
    return { ok: false, error: "Invalid dataURL format" };
  }

  let encoded: Awaited<ReturnType<typeof encodeImageForUpload>>;
  try {
    encoded = await encodeImageForUpload(dataUrl);
  } catch {
    return { ok: false, error: "Failed to parse/encode dataURL" };
  }

  const uploadId = crypto.randomUUID();
  const path = `${userId}/${characterUuid}/portrait-${variantIdx}-${uploadId}.${encoded.ext}`;

  let lastError = "Unknown";
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, 500 * Math.pow(2, attempt - 1)));
    }

    const { error: uploadError } = await supabase.storage
      .from("character-portraits")
      .upload(path, encoded.blob, {
        contentType: encoded.contentType,
        upsert: true,
        cacheControl: LONG_CACHE_CONTROL_SECONDS,
      });

    if (!uploadError) {
      const { data } = supabase.storage
        .from("character-portraits")
        .getPublicUrl(path);
      const publicUrl = data?.publicUrl;
      if (typeof publicUrl === "string" && publicUrl.length > 0) {
        return { ok: true, publicUrl };
      }
      return { ok: false, error: "Upload succeeded but publicUrl missing" };
    }

    lastError = uploadError.message || String(uploadError);
  }

  return { ok: false, error: `Upload failed after 3 retries: ${lastError}` };
}
