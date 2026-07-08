import { supabase } from "@/integrations/supabase/client";

export type UploadResult = { ok: true; publicUrl: string } | { ok: false; error: string };

/**
 * 완성 동화책 페이지 이미지(dataURL)를 'story-images' 버킷에 업로드 → public URL.
 * Path: {userId}/{storyId}/page-{pageNumber}.webp (character-portraits와 동일 RLS 패턴).
 * 자동 retry 3회(지수 백오프), upsert=true.
 */
export async function uploadStoryImage(
  dataUrl: string,
  userId: string,
  storyId: string,
  pageNumber: number,
): Promise<UploadResult> {
  return uploadDataUrlToStoryImages(dataUrl, `${userId}/${storyId}/page-${pageNumber}.webp`);
}

/**
 * Q4 티저(미리보기 표지) dataURL을 같은 'story-images' 버킷에 업로드 → public URL.
 * base64를 세션/localStorage/DB messages에 그대로 실으면 quota·row 폭증을 유발하므로
 * 생성 즉시 URL로 치환하는 것이 목적. Path: {userId}/{storyKey}/preview-cover.webp.
 */
export async function uploadPreviewCover(
  dataUrl: string,
  userId: string,
  storyKey: string,
): Promise<UploadResult> {
  return uploadDataUrlToStoryImages(dataUrl, `${userId}/${storyKey}/preview-cover.webp`);
}

async function uploadDataUrlToStoryImages(dataUrl: string, path: string): Promise<UploadResult> {
  if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:")) {
    return { ok: false, error: "Invalid dataURL" };
  }

  let blob: Blob;
  try {
    blob = await (await fetch(dataUrl)).blob();
  } catch {
    return { ok: false, error: "Failed to parse dataURL" };
  }

  const contentType = blob.type || "image/webp";

  let lastError = "Unknown";
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, 500 * Math.pow(2, attempt - 1)));
    }
    const { error } = await supabase.storage
      .from("story-images")
      .upload(path, blob, { contentType, upsert: true });

    if (!error) {
      const { data } = supabase.storage.from("story-images").getPublicUrl(path);
      const publicUrl = data?.publicUrl;
      if (typeof publicUrl === "string" && publicUrl.length > 0) {
        return { ok: true, publicUrl };
      }
      return { ok: false, error: "Upload succeeded but publicUrl missing" };
    }
    lastError = error.message || String(error);
  }

  return { ok: false, error: `Upload failed after 3 retries: ${lastError}` };
}
