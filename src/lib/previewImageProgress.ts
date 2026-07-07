/** PreviewStory 하단 리본 — 본문 삽화(imageUrl) 완성 진행 (표지 coverImageUrl 제외) */

export type PreviewPageImageRow = {
  number: number;
  imageUrl?: string;
  imagePrompt?: string;
  isGeneratingImage?: boolean;
};

export type PreviewImageProgressInput = {
  pages: PreviewPageImageRow[];
  hasPaidDigital: boolean;
  freePreviewPages: number;
  totalPages: number;
  /** generateAllImages 배치 상태 — storyPages derive와 함께 active 판정 */
  imageGenBatchStatus?: "idle" | "running" | "done";
};

export type PreviewImageProgress = {
  imagesDone: number;
  badgeDenom: number;
  /** 항상 totalPages(20) 스케일 — 무료는 최대 free/total (예: 10%) */
  barPct: number;
  lockZonePct: number;
  isActive: boolean;
  showBadge: boolean;
  badgeText: string | null;
};

function hasImageUrl(url: string | undefined): boolean {
  return typeof url === "string" && url.length > 0;
}

/**
 * 삽화 완성 리본 derive — flip 인덱스·imageGenStats.succeeded 대신 storyPages.imageUrl 기준.
 * 무료: 배지 분모 freePreviewPages(2), 바는 20 스케일. 유료: 분모·바 모두 totalPages(20).
 */
export function computePreviewImageProgress(input: PreviewImageProgressInput): PreviewImageProgress {
  const {
    pages,
    hasPaidDigital,
    freePreviewPages,
    totalPages,
    imageGenBatchStatus = "idle",
  } = input;

  const scopeMax = hasPaidDigital ? totalPages : freePreviewPages;
  const scoped = pages.filter((p) => p.number >= 1 && p.number <= scopeMax);
  const imagesDone = scoped.filter((p) => hasImageUrl(p.imageUrl)).length;
  const imagesInFlight = scoped.filter((p) => p.isGeneratingImage).length;

  const barPct = totalPages > 0 ? (imagesDone / totalPages) * 100 : 0;
  const lockZonePct = hasPaidDigital ? 0 : totalPages > 0 ? (freePreviewPages / totalPages) * 100 : 0;

  const scopeComplete = scopeMax > 0 && imagesDone >= scopeMax;
  const hasPendingInScope = scoped.some(
    (p) => !hasImageUrl(p.imageUrl) && (!!p.imagePrompt || p.isGeneratingImage),
  );

  const isActive =
    imageGenBatchStatus === "running" ||
    imagesInFlight > 0 ||
    (!scopeComplete && hasPendingInScope && imageGenBatchStatus !== "done");

  let showBadge = false;
  let badgeText: string | null = null;

  if (isActive) {
    showBadge = true;
    badgeText = `🎨 그림 완성 중 · ${imagesDone}/${scopeMax}`;
  } else if (!hasPaidDigital && scopeComplete) {
    // 무료 2/2 — "완성" 금지(전환 동기), 잠금 CTA만
    showBadge = true;
    badgeText = `🔒 나머지 ${totalPages - freePreviewPages}장 열기`;
  } else if (hasPaidDigital && imagesDone < totalPages) {
    // 유료: 배치 종료·일부 실패 등 — 조용한 카운트 (완성 중 아님)
    showBadge = true;
    badgeText = `🎨 ${imagesDone}/${totalPages}`;
  }

  return {
    imagesDone,
    badgeDenom: scopeMax,
    barPct,
    lockZonePct,
    isActive,
    showBadge,
    badgeText,
  };
}
