/**
 * PreviewStory 페이지 → `stories.pages` 직렬화 (순수).
 *
 * ## 왜 별도 파일인가
 * 여기가 [T4] 결함의 현장이었다. `data:` URL은 DB row에 실을 수 없어 **null로 떨어뜨리는데**,
 * 결제창으로 떠나기 전 백업(backupPagesBeforeCheckout)이 이 함수를 그대로 쓰는 바람에
 * **이미지에 대해선 백업이 아무것도 하지 않았다.** 그래서 결제를 취소하고 돌아오면
 * DB pages에 imageUrl이 없어 무료 4장을 처음부터 다시 그렸다(장당 ~55원, 게다가 아이가
 * 보고 결제한 그림과 다른 그림이 나온다).
 *
 * 수정은 "떠나기 전에 Storage로 올린 URL"을 `uploadedUrls`로 주입받는 것 —
 * 호출부가 map 후처리로 덮어쓰면 이 계약이 다시 눈에서 사라지므로 시그니처에 박아둔다.
 */

export type SerializableStoryPage = {
  number: number;
  content: string;
  imagePrompt?: string;
  imageUrl?: string;
};

export type SerializedDbPage = {
  pageNumber: number;
  content: string;
  /** 재방문 self-heal용 — 누락 페이지 재생성에 쓰인다 */
  imagePrompt: string | null;
  imageUrl: string | null;
};

function isPersistableUrl(url: string | undefined): url is string {
  // base64(data:)는 row에 실으면 JSONB가 폭증한다 — Storage 업로드 후의 https URL만 싣는다.
  return typeof url === "string" && url.length > 0 && !url.startsWith("data:");
}

/**
 * @param uploadedUrls 방금 Storage에 올려 확보한 pageNumber→publicUrl.
 *   메모리 state가 아직 `data:`여도 이 값이 이기므로, 업로드 직후 곧바로 직렬화해도 안전하다.
 */
export function serializePagesForDb(
  pages: ReadonlyArray<SerializableStoryPage>,
  uploadedUrls?: ReadonlyMap<number, string>,
): SerializedDbPage[] {
  return pages.map((p) => ({
    pageNumber: p.number,
    content: p.content,
    imagePrompt: p.imagePrompt ?? null,
    imageUrl: uploadedUrls?.get(p.number) ?? (isPersistableUrl(p.imageUrl) ? p.imageUrl : null),
  }));
}
