import type { PortraitAppearance } from "./bookTypes.ts";
import { sanitizeFaceBox } from "./faceCrop.ts";

/** 문자열 값을 가진 키만 — `faceBox`는 좌표라 아래 루프의 계약(문자열)에 안 맞는다. */
type AppearanceTextKey = Exclude<keyof PortraitAppearance, "faceBox">;

const APPEARANCE_KEYS: AppearanceTextKey[] = [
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
  /**
   * 얼굴 상자는 **문자열이 아니라 좌표**라 위 루프가 못 잡는다(전부 ""로 뭉갰다).
   * 여기가 그 유일한 소비 지점이고, 모델 출력이므로 프런트에서 한 번 더 거른다
   * (Edge의 `sanitizeFaceBoxRaw`는 저장 전 1차 방어 — 두 겹인 이유는 이 값이 이야기와 함께
   * 영구 저장되기 때문이다).
   */
  const faceBox = sanitizeFaceBox(r.faceBox);
  if (faceBox) out.faceBox = faceBox;

  // 상자만 오고 묘사가 비었으면 그것도 쓸모가 있다 — 아바타는 상자만으로 선다.
  return hasAny || faceBox ? out : undefined;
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
