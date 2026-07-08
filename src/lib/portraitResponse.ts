import type { PortraitAppearance } from "./bookTypes.ts";

const APPEARANCE_KEYS: Array<keyof PortraitAppearance> = [
  "hair", "eyes", "face", "build", "outfit", "accessories", "signature", "fullDescription",
];

function coerceAppearance(raw: unknown): PortraitAppearance | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const out = {} as PortraitAppearance;
  let hasAny = false;
  for (const k of APPEARANCE_KEYS) {
    const v = r[k];
    out[k] = typeof v === "string" ? v : "";
    if (typeof v === "string" && v.trim()) hasAny = true;
  }
  return hasAny ? out : undefined;
}

/** generate-character-images 응답(단일 {image,appearance} / 배치 {images,appearances}) 파싱. */
export function parsePortraitResponse(
  data: unknown,
  styleIdx: number,
): { imageDataUrl?: string; appearance?: PortraitAppearance } {
  if (!data || typeof data !== "object") return {};
  const d = data as Record<string, unknown>;
  const single = typeof d.image === "string" ? d.image : undefined;
  const batch = Array.isArray(d.images) ? (d.images[styleIdx] as unknown) : undefined;
  const imageDataUrl = single ?? (typeof batch === "string" ? batch : undefined);

  const appRaw = d.appearance ?? (Array.isArray(d.appearances) ? d.appearances[styleIdx] : undefined);
  const appearance = coerceAppearance(appRaw);

  return { ...(imageDataUrl ? { imageDataUrl } : {}), ...(appearance ? { appearance } : {}) };
}
