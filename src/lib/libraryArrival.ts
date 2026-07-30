/**
 * [S18 · 감사 E-1] 책장 "입고" 판정 — 순수 (node:test 가능).
 *
 * 완성 책이 처음 책장에 들어온 순간에만 1회 연출한다. 매 방문 반짝이면 연출이 아니라
 * 소음이므로, 이미 본 책 id를 localStorage에 남겨 **새 책만** 고른다.
 * (실패해도 여정은 그대로 — 스토리지 접근 실패 시 "신규 없음"으로 조용히 폴백.)
 */
export const LIBRARY_SEEN_KEY = "lt_library_seen_books";

function readSeen(storage: Pick<Storage, "getItem"> | undefined): string[] {
  try {
    const raw = storage?.getItem(LIBRARY_SEEN_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

/**
 * 이번 렌더에서 "입고 연출" 대상인 책 id 집합.
 *
 * **첫 책도 축하한다**(사용자 결정 2026-07-31 — "첫책을 축하해야해").
 * 초안은 첫 방문(기록 없음)을 통째로 건너뛰었는데, 그러면 아이가 처음 완성한
 * 단 한 권이 조용히 들어오고 **두 번째 책부터** 반짝이는 뒤집힌 순서가 된다.
 *
 * 다만 "전 권이 동시에 반짝이면 난장판"이라는 원래 우려는 유효하므로 상한을 둔다:
 * 기록이 없는 첫 방문에는 **가장 최근 책 1권만** 축하한다.
 * 축하받을 자격이 있는 건 "방금 만든 그 책"이지 책장 전체가 아니다.
 *
 * ⚠️ 스토리지가 **항상 실패하는 환경**(구형 프라이빗 모드·quota 0)에서는 기록이 영속되지
 * 않아 매 방문 1권이 반복 축하된다. 의도된 트레이드오프다 — 반대쪽(기존 동작)은 그런
 * 환경에서 축하가 영원히 0건이었고, 반복 발화의 손해는 ring+shimmer 1회뿐이다.
 */
export const FIRST_VISIT_CELEBRATE_LIMIT = 1;

export function newlyArrivedBookIds(
  /** ⚠️ **최신순 정렬 전제** — 첫 방문 축하 대상을 index 0으로 고른다.
   *  호출부(MyLibrary)는 `.order("last_saved_at", { ascending: false })` 결과를 넘긴다.
   *  정렬이 바뀌면 에러 없이 엉뚱한 책이 축하되므로, 비정렬 배열을 넘기지 말 것. */
  bookIds: readonly string[],
  storage: Pick<Storage, "getItem"> | undefined,
): string[] {
  const seen = readSeen(storage);
  if (seen.length === 0) return bookIds.slice(0, FIRST_VISIT_CELEBRATE_LIMIT);
  const seenSet = new Set(seen);
  return bookIds.filter((id) => !seenSet.has(id));
}

/** 현재 목록을 "봤음"으로 기록 — 다음 방문부터 이 책들은 신규가 아니다. */
export function markBooksSeen(
  bookIds: readonly string[],
  storage: Pick<Storage, "getItem" | "setItem"> | undefined,
): void {
  try {
    const merged = Array.from(new Set([...readSeen(storage), ...bookIds]));
    storage?.setItem(LIBRARY_SEEN_KEY, JSON.stringify(merged));
  } catch {
    /* 기록 실패 = 다음에 한 번 더 반짝일 뿐 — 여정 영향 0 */
  }
}
