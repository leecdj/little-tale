import { supabase } from "@/integrations/supabase/client";
import { withCacheBust } from "./cacheBust";
import { encodeImageForUpload } from "./imageEncode";

export type UploadResult = { ok: true; publicUrl: string } | { ok: false; error: string };

/**
 * 업로드마다 유니크 세그먼트를 경로에 넣어 재사용 경로 덮어쓰기를 없애고(CDN이
 * max-age=3600에 묶였던 원인 — PR #97 캐시버스트 경위), 그 대가로 장기 캐시를 켠다.
 * 경로가 절대 재사용되지 않으므로 `Cache-Control: max-age=<1년>`이 안전(=immutable급).
 */
const LONG_CACHE_CONTROL_SECONDS = "31536000";

/**
 * 완성 동화책 페이지 이미지(dataURL)를 'story-images' 버킷에 업로드 → public URL.
 * 업로드 직전 WebP로 재인코딩(quality~0.82, 미지원 브라우저는 PNG 폴백 — imageEncode.ts).
 * Path: {userId}/{storyId}/page-{pageNumber}-{uploadId}.{ext} (character-portraits와 동일 RLS 패턴).
 * 자동 retry 3회(지수 백오프), upsert=true.
 */
export async function uploadStoryImage(
  dataUrl: string,
  userId: string,
  storyId: string,
  pageNumber: number,
): Promise<UploadResult> {
  return uploadDataUrlToStoryImages(dataUrl, `${userId}/${storyId}/page-${pageNumber}`);
}

/**
 * Q4 티저(미리보기 표지) dataURL을 같은 'story-images' 버킷에 업로드 → public URL.
 * base64를 세션/localStorage/DB messages에 그대로 실으면 quota·row 폭증을 유발하므로
 * 생성 즉시 URL로 치환하는 것이 목적. Path: {userId}/{storyKey}/preview-cover-{uploadId}.{ext}.
 */
export async function uploadPreviewCover(
  dataUrl: string,
  userId: string,
  storyKey: string,
): Promise<UploadResult> {
  return uploadDataUrlToStoryImages(dataUrl, `${userId}/${storyKey}/preview-cover`);
}

/**
 * 캐릭터 시각앵커(dataURL 폴백)를 업로드 → public URL.
 * 절대룰 #8 보강: quota 압박 시 앵커를 '제거'하는 대신 URL로 치환해 20페이지
 * 캐릭터 일관성 레퍼런스를 보존하기 위함. Path: {userId}/{storyKey}/anchor-{uploadId}.{ext}.
 */
export async function uploadAnchorImage(
  dataUrl: string,
  userId: string,
  storyKey: string,
): Promise<UploadResult> {
  return uploadDataUrlToStoryImages(dataUrl, `${userId}/${storyKey}/anchor`);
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

async function uploadDataUrlToStoryImages(dataUrl: string, pathBase: string): Promise<UploadResult> {
  if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:")) {
    return { ok: false, error: "Invalid dataURL" };
  }

  let encoded: Awaited<ReturnType<typeof encodeImageForUpload>>;
  try {
    encoded = await encodeImageForUpload(dataUrl);
  } catch {
    return { ok: false, error: "Failed to parse/encode dataURL" };
  }

  const uploadId = crypto.randomUUID();
  const path = `${pathBase}-${uploadId}.${encoded.ext}`;

  let lastError = "Unknown";
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, 500 * Math.pow(2, attempt - 1)));
    }
    try {
      const { error } = await withTimeout(
        supabase.storage.from("story-images").upload(path, encoded.blob, {
          contentType: encoded.contentType,
          upsert: true,
          cacheControl: LONG_CACHE_CONTROL_SECONDS,
        }),
        UPLOAD_ATTEMPT_TIMEOUT_MS,
      );

      if (!error) {
        const { data } = supabase.storage.from("story-images").getPublicUrl(path);
        const publicUrl = data?.publicUrl;
        if (typeof publicUrl === "string" && publicUrl.length > 0) {
          // 경로가 이제 업로드마다 유니크(uploadId)해 신규 URL엔 캐시버스트가 불필요하지만,
          // 레거시 경로 재열람 호환을 보수적으로 유지(PR #97). 제거는 별도 cleanup.
          return { ok: true, publicUrl: withCacheBust(publicUrl) };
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
