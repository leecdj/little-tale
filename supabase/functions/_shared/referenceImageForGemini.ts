/**
 * Gemini generateContent용 참조 초상(캐릭터 일관성) — data URL 또는 http(s) URL → inlineData
 */
import { fetchWithTimeout } from "./fetchWithTimeout.ts";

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

  const httpsPick = (u: unknown): string | null => {
    if (typeof u !== "string") return null;
    const t = u.trim();
    return /^https?:\/\//i.test(t) ? t : null;
  };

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
