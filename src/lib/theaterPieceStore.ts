/**
 * [조각 극장] 조각의 **책 단위 보관** — 결제 후·재열람에서도 아이의 조각이 무대에 남게 한다.
 *
 * ## 왜 필요한가 (2026-08-05 편집장 보고)
 * `theaterPiecesFromMessages`의 원천은 `sessionStorage.storyCreationData.messages`인데, 이건
 * **챗 직후 경로에만** 있다. 결제가 끝나면 화면은 `/preview/:id`로 오고 그 분기는 `storyData`를
 * 아예 채우지 않는다(`PreviewStory` DB 로드 주석). 그래서 **삽화가 가장 오래 도는 구간
 * (결제 후 나머지 전부)에서 조각이 0장**이 되고, 회귀 방지용 폴백이던 옛 `ImageGenLoader`가
 * 그 구간을 통째로 차지했다 — 아이는 무료 3장에서만 자기 조각을 보고, 돈 낸 뒤엔 못 봤다.
 *
 * ## 왜 DB가 아니라 localStorage인가
 * DB 재열람 select는 `messages`(아이 발화 원문)를 **의도적으로 화이트리스트에서 뺐다**
 * (`PreviewStory`의 ADR-0019 주석). 그 결정을 되돌리지 않고 필요한 것만 남긴다.
 *
 * ## 무엇을 저장하나 — **카드 id만**
 * `label`은 아이가 고른 카드의 표시 문구인데 무대에 렌더되는 곳이 없다(`PieceTheaterLoader`
 * 헤더 주석: 편집장이 심장 위 문구를 뺀 뒤로 소비처 0). 화면이 안 쓰는 문자열을 굳이
 * 브라우저에 남기지 않는다 — 저장은 우리 팔레트의 아트 키(`choice-cards/{id}.webp`) 뿐이다.
 *
 * 실패는 전부 무해하게 삼킨다: 사파리 프라이빗·용량 초과 등으로 못 쓰면 조각 0장 →
 * 기존 `ImageGenLoader` 폴백이 그대로 받는다(회귀 0).
 */
import { THEATER_MAX_PIECES, type TheaterPiece } from "./pieceTheater.ts";

const KEY_PREFIX = "lt-theater-pieces:";

const keyFor = (storyId: string) => `${KEY_PREFIX}${storyId}`;

/**
 * 조각을 이 책의 키로 저장한다. 빈 목록은 쓰지 않는다 — 챗 경로가 아직 안 채워진 순간에
 * 덮어쓰면 이미 저장된 조각이 지워진다(빈 값이 실제 값을 이기면 안 된다).
 */
export function saveTheaterPieces(storyId: string | null | undefined, pieces: readonly TheaterPiece[]): void {
  if (!storyId || pieces.length === 0) return;
  const ids = pieces
    .slice(0, THEATER_MAX_PIECES)
    .map((p) => p.id)
    .filter((id): id is string => typeof id === "string" && id.length > 0);
  if (ids.length === 0) return;
  try {
    localStorage.setItem(keyFor(storyId), JSON.stringify(ids));
  } catch {
    /* 저장 불가 = 조각 0장 폴백 — 화면은 계속 동작한다 */
  }
}

/** 저장된 조각 복원. 없으면 빈 배열 = 호출부(BookPages)가 기존 로더로 폴백한다. */
export function loadTheaterPieces(storyId: string | null | undefined): TheaterPiece[] {
  if (!storyId) return [];
  try {
    const raw = localStorage.getItem(keyFor(storyId));
    if (!raw) return [];
    const ids = JSON.parse(raw) as unknown;
    if (!Array.isArray(ids)) return [];
    return ids
      .filter((id): id is string => typeof id === "string" && id.length > 0)
      .slice(0, THEATER_MAX_PIECES)
      // label은 저장하지 않는다(모듈 주석) — 무대는 id만 읽으므로 빈 문자열로 채운다.
      .map((id) => ({ id, label: "" }));
  } catch {
    return [];
  }
}
