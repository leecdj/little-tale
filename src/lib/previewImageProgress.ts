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

// ── 완성(완독) 카드 게이트 ────────────────────────────────────────────────────

export type CompletionCardInput = {
  hasPaidDigital: boolean;
  /** 결제했는데 본문이 0장 — 복구 카드의 소관이라 완성 카드는 비켜준다 */
  bookIsEmpty: boolean;
  /** 유료 스코프(=totalPages) 기준 삽화 완성 수 */
  imagesDone: number;
  totalPages: number;
  /** 마지막 배치가 **유료 스코프**에서 시작됐나 (무료 4장 배치의 종료 상태를 물려받지 않기 위한 표식) */
  batchPaidScope: boolean;
  /** 그 배치가 재시도 예약 없이 끝났나 (= 더 만들 계획이 없다) */
  batchExhausted: boolean;
};

/** null = 카드 숨김 · complete = 20장 전부 · partial = 배치 포기 후 일부만 */
export type CompletionCardState = null | { kind: "complete" } | { kind: "partial"; imagesDone: number };

/**
 * 완성 카드는 **"다 읽었다"가 아니라 "삽화가 전부 그려졌다"** 를 말하는 카드다(CEO 확정 2026-07-30).
 *
 * 🔴 구 게이트 `imageGenStats.status !== "running"`가 거짓말의 원인이었다:
 *   무료 4장 배치가 끝나며 status가 `"done"`으로 굳고, 결제 후 유료 16장 배치가 `"running"`을
 *   다시 찍기 전까지 그 창이 열린 채로 남아 **이미지가 하나도 없는데 "완성됐어요"** 가 떴다.
 *   배치 상태는 프록시다 — 계약(존재=목표)은 `imagesDone >= totalPages` 하나뿐이므로 그걸 쓴다.
 *
 * 폴백(partial)이 필요한 이유: Gemini 503 등으로 몇 장이 영구 실패하면 imagesDone이 영원히
 * totalPages에 못 닿아 **돈 낸 사람의 책장·PDF·공유 진입로가 전부 막힌다.** 그래서 "더 만들
 * 계획이 없음(batchExhausted)"이 확정되면 정직한 다른 문구로 카드를 연다.
 * `batchPaidScope`가 없으면 무료 배치의 종료 상태를 물려받아 결제 직후 또 거짓말을 한다.
 */
export function computeCompletionCard(input: CompletionCardInput): CompletionCardState {
  const { hasPaidDigital, bookIsEmpty, imagesDone, totalPages, batchPaidScope, batchExhausted } = input;
  if (!hasPaidDigital || bookIsEmpty) return null;
  if (totalPages > 0 && imagesDone >= totalPages) return { kind: "complete" };
  if (batchPaidScope && batchExhausted && imagesDone > 0) return { kind: "partial", imagesDone };
  return null;
}
