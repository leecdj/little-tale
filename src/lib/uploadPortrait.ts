import { supabase } from "@/integrations/supabase/client";

export type UploadPortraitResult =
  | { ok: true; publicUrl: string }
  | { ok: false; error: string };

/**
 * Step 2 캐릭터 portrait dataURL을 'character-portraits' 버킷에 업로드.
 * 자동 retry 3회 (지수 백오프 500ms / 1000ms).
 * upsert=true — 같은 path 재업로드 허용.
 *
 * Path: ${userId}/${characterUuid}/portrait-${variantIdx}.png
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

  const blob = await dataUrlToBlob(dataUrl);
  if (!blob) {
    return { ok: false, error: "Failed to parse dataURL" };
  }

  const path = `${userId}/${characterUuid}/portrait-${variantIdx}.png`;
  const contentType = blob.type || "image/png";

  let lastError = "Unknown";
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, 500 * Math.pow(2, attempt - 1)));
    }

    const { error: uploadError } = await supabase.storage
      .from("character-portraits")
      .upload(path, blob, {
        contentType,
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

async function dataUrlToBlob(dataUrl: string): Promise<Blob | null> {
  try {
    const res = await fetch(dataUrl);
    return await res.blob();
  } catch {
    return null;
  }
}
