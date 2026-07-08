/**
 * payload용 visualAnchor 축소 — data URL selectedImageUrl은 비우되 appearance(텍스트 LOCK)는 보존.
 *
 * StoryStudio.tsx의 slimStoryBibleForPreviewApi가 인라인으로 구성하던 slimVa를 여기로
 * 추출한 것. 필드 세트·길이 제한(size limit)은 원래 인라인 구현과 동일해야 한다:
 * description(≤2000자), signatureFeatures(≤15개, 각 ≤200자), artStyle(≤800자),
 * selectedImageUrl(trim 후 data: URL은 undefined, 2000자 초과 시 잘림).
 * appearance는 추가 필드(Task 5) — 존재하면 그대로(가공 없이) 보존한다.
 */
export function slimVisualAnchorForApi(
  va: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (!va || typeof va !== "object") return va;

  let selectedImageUrl: string | undefined;
  if (typeof va.selectedImageUrl === "string") {
    const u = va.selectedImageUrl.trim();
    if (u.startsWith("data:")) selectedImageUrl = undefined;
    else if (u.length > 2000) selectedImageUrl = u.slice(0, 2000);
    else if (u.length > 0) selectedImageUrl = u;
  }

  return {
    description: typeof va.description === "string" ? va.description.slice(0, 2000) : undefined,
    signatureFeatures: Array.isArray(va.signatureFeatures)
      ? va.signatureFeatures.slice(0, 15).map((x) => String(x).slice(0, 200))
      : undefined,
    artStyle: typeof va.artStyle === "string" ? va.artStyle.slice(0, 800) : undefined,
    selectedImageUrl,
    ...(va.appearance ? { appearance: va.appearance } : {}),
  };
}
