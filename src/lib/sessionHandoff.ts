/**
 * sessionHandoff.ts — 제목 확정 → PreviewStory 핸드오프의 안전한 sessionStorage 기록.
 *
 * 배경(2026-07-08 진단): Q4 티저 이미지가 base64 dataURL(~2.4M자)로 messages에 실려,
 * 제목 클릭 시 storyCreationData 기록이 sessionStorage 5MB quota를 초과 →
 * setItem throw → navigate 미도달 → 미리보기 이동이 통째로 막혔다.
 *
 * 원칙:
 *  1. 어떤 경우에도 throw하지 않는다 — 이동(navigate)은 기록 결과와 무관하게 진행돼야 한다.
 *  2. 용량 초과 시 무거운 필드를 단계적으로 떨어뜨린다(덜 중요한 것부터):
 *     ① messages의 dataURL 티저(표지는 previewCoverImageUrl 키가 1차 소스)
 *     ② previewCoverImageUrl 폴백 키(표지 상실 감수)
 *     ③ visualAnchor의 dataURL(캐릭터 일관성 앵커 — 절대룰 #8, 최후에만)
 *  3. storyGenRequestBase(텍스트 생성 필수 바디)가 최우선 — 실패 시 표지를 비워서라도 기록.
 *
 * 순수 로직(스토리지 주입) — node --test 대상.
 */

export interface HandoffWriteResult {
  wroteBase: boolean;
  wroteCreation: boolean;
  /** 용량 확보를 위해 적용한 축소 단계 목록(로깅용) */
  dropped: string[];
}

type MinimalStorage = Pick<Storage, "setItem" | "removeItem" | "getItem">;

const isDataUrl = (v: unknown): v is string => typeof v === "string" && v.startsWith("data:");

/** messages에서 base64 previewImageUrl만 제거한 새 배열 (https URL·다른 필드는 보존, 원본 비변형) */
export function stripDataUrlPreviews<T extends { previewImageUrl?: string }>(
  messages: readonly T[],
): T[] {
  return messages.map((m) =>
    isDataUrl(m.previewImageUrl) ? { ...m, previewImageUrl: undefined } : m,
  );
}

/** storyBible류에서 visualAnchor.selectedImageUrl이 dataURL이면 제거한 clone (아니면 원본 그대로) */
export function stripVisualAnchorDataUrl<T>(bible: T): T {
  if (!bible || typeof bible !== "object") return bible;
  const b = bible as Record<string, unknown>;
  const va = b.visualAnchor as Record<string, unknown> | undefined;
  if (!va || typeof va !== "object" || !isDataUrl(va.selectedImageUrl)) return bible;
  return { ...b, visualAnchor: { ...va, selectedImageUrl: undefined } } as T;
}

function trySet(storage: MinimalStorage, key: string, value: string): boolean {
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function hasAnchorDataUrl(v: unknown): boolean {
  if (!v || typeof v !== "object") return false;
  const va = (v as Record<string, unknown>).visualAnchor as
    | Record<string, unknown>
    | undefined;
  return !!va && isDataUrl(va.selectedImageUrl);
}

/**
 * storyGenRequestBase(있으면) + storyCreationData를 quota 안전하게 기록.
 * requestBase=null이면 레거시(flag OFF) 경로 — creationData만 기록.
 */
export function writeStoryHandoff(
  storage: MinimalStorage,
  requestBase: Record<string, unknown> | null,
  creationData: Record<string, unknown>,
): HandoffWriteResult {
  const dropped: string[] = [];

  // 1) 필수 바디 우선 — 실패 시 표지 폴백을 비워 공간 확보 후 1회 재시도
  let wroteBase = false;
  if (requestBase) {
    const baseJson = JSON.stringify(requestBase);
    wroteBase = trySet(storage, "storyGenRequestBase", baseJson);
    if (!wroteBase && storage.getItem("previewCoverImageUrl") != null) {
      storage.removeItem("previewCoverImageUrl");
      dropped.push("previewCoverImageUrl");
      wroteBase = trySet(storage, "storyGenRequestBase", baseJson);
    }
    if (!wroteBase) dropped.push("storyGenRequestBase");
  }

  // 2) creationData — 단계적 축소
  let creation = creationData;
  let wroteCreation = trySet(storage, "storyCreationData", JSON.stringify(creation));

  if (!wroteCreation && Array.isArray(creation.messages)) {
    creation = {
      ...creation,
      messages: stripDataUrlPreviews(
        creation.messages as Array<{ previewImageUrl?: string }>,
      ),
    };
    dropped.push("storyCreationData.messages.previewImageUrl(dataURL)");
    wroteCreation = trySet(storage, "storyCreationData", JSON.stringify(creation));
  }

  if (!wroteCreation && storage.getItem("previewCoverImageUrl") != null) {
    storage.removeItem("previewCoverImageUrl");
    dropped.push("previewCoverImageUrl");
    wroteCreation = trySet(storage, "storyCreationData", JSON.stringify(creation));
  }

  if (
    !wroteCreation &&
    (hasAnchorDataUrl(creation.visualAnchorBible) || hasAnchorDataUrl(creation.storyBible))
  ) {
    creation = {
      ...creation,
      ...(creation.visualAnchorBible !== undefined
        ? { visualAnchorBible: stripVisualAnchorDataUrl(creation.visualAnchorBible) }
        : {}),
      ...(creation.storyBible !== undefined
        ? { storyBible: stripVisualAnchorDataUrl(creation.storyBible) }
        : {}),
    };
    dropped.push("visualAnchorBible.selectedImageUrl(dataURL)");
    wroteCreation = trySet(storage, "storyCreationData", JSON.stringify(creation));
  }

  if (!wroteCreation) dropped.push("storyCreationData");

  return { wroteBase, wroteCreation, dropped };
}
