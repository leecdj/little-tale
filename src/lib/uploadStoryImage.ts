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

/**
 * 캐릭터 시각앵커(dataURL 폴백)를 업로드 → public URL.
 * 절대룰 #8 보강: quota 압박 시 앵커를 '제거'하는 대신 URL로 치환해 20페이지
 * 캐릭터 일관성 레퍼런스를 보존하기 위함. Path: {userId}/{storyKey}/anchor.webp.
 */
export async function uploadAnchorImage(
  dataUrl: string,
  userId: string,
  storyKey: string,
): Promise<UploadResult> {
  return uploadDataUrlToStoryImages(dataUrl, `${userId}/${storyKey}/anchor.webp`);
}

/** 시도당 업로드 상한 — 소켓 정지 시 파이프라인 무한 대기 방지(리뷰 반영). supabase-js upload에는 자체 타임아웃이 없다. */
const UPLOAD_ATTEMPT_TIMEOUT_MS = 20_000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`upload timeout after ${ms}ms`)), ms),
    ),
  ]);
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
    try {
      const { error } = await withTimeout(
        supabase.storage.from("story-images").upload(path, blob, { contentType, upsert: true }),
        UPLOAD_ATTEMPT_TIMEOUT_MS,
      );

      if (!error) {
        const { data } = supabase.storage.from("story-images").getPublicUrl(path);
        const publicUrl = data?.publicUrl;
        if (typeof publicUrl === "string" && publicUrl.length > 0) {
          return { ok: true, publicUrl };
        }
        return { ok: false, error: "Upload succeeded but publicUrl missing" };
      }
      lastError = error.message || String(error);
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
    }
  }

  return { ok: false, error: `Upload failed after 3 retries: ${lastError}` };
}
