/**
 * Gemini generateContent용 참조 초상(캐릭터 일관성) — data URL 또는 http(s) URL → inlineData
 */
import { fetchWithTimeout } from "./fetchWithTimeout.ts";

/**
 * [보안 P1-9] 참조 이미지 URL을 **자사 Storage 호스트로만** 제한한다 (SSRF).
 *
 * 이전에는 스킴(`^https?://`)만 검사해, 무인증 경로(`generate-images` verify_jwt=false)에서
 * 임의 호스트를 Edge가 대신 GET했다 — 내부망·메타데이터 엔드포인트 스캐닝 표면이었다.
 * 정상 흐름의 참조 이미지는 전부 자사 Supabase Storage 공개 URL이라(uploadStoryImage 등)
 * allowlist로 잃는 기능이 없다.
 *
 * 판정 규칙
 *  - https만 (자사 Storage는 https다 — http는 다운그레이드 경로라 제외)
 *  - 호스트가 SUPABASE_URL의 호스트와 정확히 일치
 *  - `supabaseUrl`이 없거나 파싱 불가면 **fail-closed**(전부 거부)
 *
 * ⚠️ 이 검사만으로는 부족하다 — 허용 호스트가 302를 반환하면 임의 호스트로 이동한다.
 * 호출부가 `redirect: "manual"`을 함께 걸어야 실제로 닫힌다(fetchRemoteImageAsBase64 참조).
 */
export function pickAllowedImageUrl(u: unknown, supabaseUrl: string | undefined | null): string | null {
  if (typeof u !== "string") return null;
  const t = u.trim();
  if (!/^https:\/\//i.test(t)) return null;
  let allowedHost = "";
  try {
    allowedHost = new URL(supabaseUrl ?? "").host;
  } catch {
    return null;
  }
  if (!allowedHost) return null;
  try {
    return new URL(t).host === allowedHost ? t : null;
  } catch {
    return null;
  }
}

export type GeminiInlineImagePart = {
  inlineData: { mimeType: string; data: string };
};

const MAX_DECODED_BYTES = 4_500_000;

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const t = dataUrl.trim();
  const m = /^data:([^;]+);base64,([\s\S]+)$/i.exec(t);
  if (!m) return null;
  const mimeType = m[1].trim();
  const data = m[2].replace(/\s/g, "");
  if (!data || mimeType.length < 3) return null;
  const approx = Math.floor((data.length * 3) / 4);
  if (approx > MAX_DECODED_BYTES) {
    console.warn("referenceImageForGemini: data URL too large, skip", approx);
    return null;
  }
  return { mimeType, data };
}

function uint8ToBase64(buf: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < buf.length; i++) {
    binary += String.fromCharCode(buf[i]!);
  }
  return btoa(binary);
}

async function fetchRemoteImageAsBase64(url: string): Promise<{ mimeType: string; data: string } | null> {
  try {
    const res = await fetchWithTimeout(url, {
      method: "GET",
      headers: { Accept: "image/*" },
      timeoutMs: 25_000,
      // [보안 P1-9] 리다이렉트를 따라가지 않는다. 기본값 `follow`면 호스트 allowlist가
      // **허용 호스트의 302 한 번으로 우회**된다(allowlist 통과 → 임의 호스트로 이동).
      // ⚠️ 전역(fetchWithTimeout 기본값)이 아니라 **이 SSRF 지점에만** 건다 —
      // OpenAI·Gemini·Typecast 호출까지 바꾸면 폭발 반경이 불필요하게 커진다.
      redirect: "manual",
    });
    if (!res.ok) {
      console.warn("referenceImageForGemini: fetch failed", res.status, url.slice(0, 80));
      return null;
    }
    const ab = await res.arrayBuffer();
    if (ab.byteLength > MAX_DECODED_BYTES) {
      console.warn("referenceImageForGemini: remote image too large");
      return null;
    }
    const buf = new Uint8Array(ab);
    const data = uint8ToBase64(buf);
    const mimeType = (res.headers.get("content-type") || "image/png").split(";")[0].trim() || "image/png";
    return { mimeType, data };
  } catch (e) {
    console.warn("referenceImageForGemini: fetch error", e);
    return null;
  }
}

/**
 * 우선순위: referenceImageDataUrl → referenceImageUrl(data:) → storyBible.visualAnchor.selectedImageUrl(data:)
 * http(s)는 referenceImageUrl 또는 storyBible URL
 */
export async function resolveReferenceImageInlinePart(input: {
  referenceImageDataUrl?: unknown;
  referenceImageUrl?: unknown;
  storyBible?: unknown;
}): Promise<GeminiInlineImagePart | null> {
  const tryDataString = (s: unknown): GeminiInlineImagePart | null => {
    if (typeof s !== "string") return null;
    const t = s.trim();
    if (!t.startsWith("data:")) return null;
    const p = parseDataUrl(t);
    return p ? { inlineData: { mimeType: p.mimeType, data: p.data } } : null;
  };

  const fromExplicit = tryDataString(input.referenceImageDataUrl);
  if (fromExplicit) return fromExplicit;

  const fromRefUrl = tryDataString(input.referenceImageUrl);
  if (fromRefUrl) return fromRefUrl;

  const sb = input.storyBible as { visualAnchor?: { selectedImageUrl?: string } } | undefined;
  const vaUrl = sb?.visualAnchor?.selectedImageUrl;
  const fromBible = tryDataString(vaUrl);
  if (fromBible) return fromBible;

  const httpsPick = (u: unknown): string | null =>
    pickAllowedImageUrl(u, Deno.env.get("SUPABASE_URL"));

  const remote =
    httpsPick(input.referenceImageUrl) ||
    httpsPick(vaUrl) ||
    null;
  if (remote) {
    const p = await fetchRemoteImageAsBase64(remote);
    if (p) return { inlineData: { mimeType: p.mimeType, data: p.data } };
  }

  return null;
}
