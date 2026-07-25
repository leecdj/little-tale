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
  /** 항상 totalPages(20) 스케일 — 무료는 최대 freePreviewPages/totalPages (예: 4/20 = 20%) */
  barPct: number;
  lockZonePct: number;
  isActive: boolean;
  showBadge: boolean;
  badgeText: string | null;
  /** 무료 미리보기 삽화 전부(=freePreviewPages) 완료 — hero 결제 버튼 표시 */
  showUnlockCta: boolean;
};

function hasImageUrl(url: string | undefined): boolean {
  return typeof url === "string" && url.length > 0;
}

/**
 * 삽화 완성 리본 derive — flip 인덱스·imageGenStats.succeeded 대신 storyPages.imageUrl 기준.
 * 무료: 배지 분모 freePreviewPages, 바는 totalPages 스케일. 유료: 분모·바 모두 totalPages.
 * (실제값은 storyConstants.ts가 진실 — 여기 숫자를 복제하지 않는다.)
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
  let showUnlockCta = false;

  // badgeText는 순수 텍스트만 담는다 — 팔레트 아이콘은 소비처(PreviewStory)가
  // lucide <Palette/>로 렌더한다. DESIGN.md §9 이모지 전면 금지(2026-07-25).
  if (isActive) {
    showBadge = true;
    badgeText = `그림 완성 중 · ${imagesDone}/${scopeMax}`;
  } else if (!hasPaidDigital && scopeComplete) {
    // 무료 미리보기 전부 완성 — pill 배지 대신 UI에서 hero 결제 버튼
    showUnlockCta = true;
  } else if (hasPaidDigital && imagesDone < totalPages) {
    // 유료: 배치 종료·일부 실패 등 — 조용한 카운트 (완성 중 아님)
    showBadge = true;
    badgeText = `${imagesDone}/${totalPages}`;
  }

  return {
    imagesDone,
    badgeDenom: scopeMax,
    barPct,
    lockZonePct,
    isActive,
    showBadge,
    badgeText,
    showUnlockCta,
  };
}
