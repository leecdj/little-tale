/**
 * sessionHandoff.ts — 제목 확정 → PreviewStory 핸드오프의 안전한 sessionStorage 기록.
 *
 * 배경(2026-07-08 진단): Q4 티저 이미지가 base64 dataURL(~2.4M자)로 messages에 실려,
 * 제목 클릭 시 storyCreationData 기록이 sessionStorage 5MB quota를 초과 →
 * setItem throw → navigate 미도달 → 미리보기 이동이 통째로 막혔다.
 *
 * 원칙:
 *  1. 어떤 경우에도 throw하지 않는다 — 직렬화(JSON.stringify)·스토리지 접근 전부 가드.
 *  2. 용량 초과 시 무거운 필드를 단계적으로 떨어뜨린다(덜 중요한 것부터):
 *     ① messages의 dataURL 초상(portraitUrl) — 실제 있을 때만
 *     ② previewCoverImageUrl 폴백 키 — ⚠️ [ADR-0045] **아무도 쓰지 않는다**(챗이 표지를 굽지
 *        않으므로 이 키는 더 이상 기록되지 않는다). 옛 탭이 남긴 값만 걷는 무해한 단계로 남는다
 *     ③ visualAnchor의 dataURL(캐릭터 일관성 앵커 — 절대룰 #8, 최후에만)
 *  3. storyGenRequestBase(텍스트 생성 필수 바디)가 최우선 — 실패 시 표지를 비워서라도 기록.
 *  4. 끝내 못 쓴 키는 removeItem으로 비운다 — 같은 탭 이전 스토리의 stale 값이 남아
 *     PreviewStory가 엉뚱한(예전) 책을 조용히 재생성하는 사고 방지(리뷰 발견).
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

/** messages에서 base64 portraitUrl만 제거한 새 배열 (https URL·다른 필드는 보존, 원본 비변형) */
export function stripDataUrlPortraits<T extends { portraitUrl?: string }>(
  messages: readonly T[],
): T[] {
  return messages.map((m) =>
    isDataUrl(m?.portraitUrl) ? { ...m, portraitUrl: undefined } : m,
  );
}

/** messages에 제거 대상(base64 portraitUrl)이 실제로 존재하는가 */
export function hasDataUrlPortrait(messages: unknown): boolean {
  return (
    Array.isArray(messages) &&
    messages.some((m) => isDataUrl((m as { portraitUrl?: unknown } | null)?.portraitUrl))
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

/** never-throw 계약: 순환참조/BigInt 등 직렬화 실패는 null 반환 */
function safeStringify(v: unknown): string | null {
  try {
    return JSON.stringify(v);
  } catch {
    return null;
  }
}

function trySet(storage: MinimalStorage, key: string, value: string): boolean {
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeGet(storage: MinimalStorage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeRemove(storage: MinimalStorage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    /* removeItem은 실질적으로 throw하지 않지만 계약(원칙 1) 방어 */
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
 * 끝내 기록 못한 키는 제거(stale 이전 스토리 값 방지) 후 dropped에 표기.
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
    const baseJson = safeStringify(requestBase);
    if (baseJson != null) {
      wroteBase = trySet(storage, "storyGenRequestBase", baseJson);
      if (!wroteBase && safeGet(storage, "previewCoverImageUrl") != null) {
        safeRemove(storage, "previewCoverImageUrl");
        dropped.push("previewCoverImageUrl");
        wroteBase = trySet(storage, "storyGenRequestBase", baseJson);
      }
    }
    if (!wroteBase) {
      dropped.push("storyGenRequestBase");
      safeRemove(storage, "storyGenRequestBase"); // 이전 스토리 stale 값 제거
    }
  }

  // 2) creationData — 단계적 축소. 직렬화 문자열은 내용이 바뀐 단계 이후에만 재계산(멀티MB 재직렬화 낭비 방지).
  let creation = creationData;
  let creationJson = safeStringify(creation);
  let wroteCreation = creationJson != null && trySet(storage, "storyCreationData", creationJson);

  // ① messages의 dataURL 티저 제거 — 실제로 있을 때만 (없으면 byte-동일 재시도 + 오진 라벨이 됨)
  if (!wroteCreation && creationJson != null && hasDataUrlPortrait(creation.messages)) {
    creation = {
      ...creation,
      messages: stripDataUrlPortraits(
        creation.messages as Array<{ portraitUrl?: string }>,
      ),
    };
    dropped.push("storyCreationData.messages.portraitUrl(dataURL)");
    creationJson = safeStringify(creation);
    wroteCreation = creationJson != null && trySet(storage, "storyCreationData", creationJson);
  }

  // ② 표지 폴백 키 제거 — creation은 그대로이므로 직렬화 재사용
  if (!wroteCreation && creationJson != null && safeGet(storage, "previewCoverImageUrl") != null) {
    safeRemove(storage, "previewCoverImageUrl");
    dropped.push("previewCoverImageUrl");
    wroteCreation = trySet(storage, "storyCreationData", creationJson);
  }

  // ③ 최후: visualAnchor dataURL (캐릭터 일관성 앵커 — 절대룰 #8, 끝까지 지킨다)
  if (
    !wroteCreation &&
    creationJson != null &&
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
    creationJson = safeStringify(creation);
    wroteCreation = creationJson != null && trySet(storage, "storyCreationData", creationJson);
  }

  if (!wroteCreation) {
    dropped.push("storyCreationData");
    safeRemove(storage, "storyCreationData"); // 이전 스토리 stale 값 제거
  }

  return { wroteBase, wroteCreation, dropped };
}
