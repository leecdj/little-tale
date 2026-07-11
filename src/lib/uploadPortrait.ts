import { supabase } from "@/integrations/supabase/client";
import { encodeImageForUpload } from "@/lib/imageEncode";

export type UploadPortraitResult =
  | { ok: true; publicUrl: string }
  | { ok: false; error: string };

/**
 * Step 2 캐릭터 portrait dataURL을 'character-portraits' 버킷에 업로드.
 * 업로드 직전 WebP로 재인코딩(quality~0.82, 미지원 브라우저는 PNG 폴백 — imageEncode.ts) —
 * 원가 절감(BACKLOG 💰 이미지 PNG→WebP). 확장자는 실제 인코딩 결과를 따른다.
 * 자동 retry 3회 (지수 백오프 500ms / 1000ms).
 * upsert=true — 같은 path 재업로드 허용.
 *
 * Path: ${userId}/${characterUuid}/portrait-${variantIdx}.${ext} (ext = webp 또는 png 폴백)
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

  const path = `${userId}/${characterUuid}/portrait-${variantIdx}.${encoded.ext}`;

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
