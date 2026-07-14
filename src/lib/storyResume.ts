/**
 * storyResume.ts — 순수 로직 (런타임 import 없음 → node:test 가능).
 * 복원 시 캐시(sessionStorage/localStorage) vs DB 중 어느 쪽을 쓸지 결정.
 */

/** 새로고침 자동 복원 마커의 sessionStorage 키 — {locationKey, storyId} JSON */
export const AUTO_RESUME_MARKER_KEY = 'studio_auto_resume_v1';

/**
 * 새로고침 자동 복원 판정 — 같은 history 엔트리의 리로드일 때만 storyId 반환.
 * location.key(내비게이션마다 고유, 새로고침엔 history.state로 유지)와
 * sessionStorage 마커의 locationKey가 일치 = 진행 중 화면의 새로고침.
 * 불일치 = 새 이야기 진입(캐릭터 선택 경유) — 이전 스토리 하이재킹 금지.
 */
export function resolveAutoResumeStoryId(
  locationKey: string | undefined,
  rawMarker: string | null,
): string | null {
  if (!locationKey || !rawMarker) return null;
  // 'default' = 하드 내비게이션(직접 URL 진입)의 공통 key — 서로 다른 진입끼리
  // 구분이 불가능해 마커가 일치해도 신뢰할 수 없다 → 항상 새 시작 (하이재킹 방지)
  if (locationKey === 'default') return null;
  try {
    const m = JSON.parse(rawMarker) as { locationKey?: unknown; storyId?: unknown };
    if (typeof m.locationKey !== 'string' || typeof m.storyId !== 'string') return null;
    return m.locationKey === locationKey ? m.storyId : null;
  } catch {
    return null;
  }
}

/** 캐시 vs DB 중 어느 쪽으로 복원할지. */
export function pickResumeSource(
  cache: { cacheUpdatedAt: number } | null,
  db: { dbUpdatedAt: number } | null,
): 'cache' | 'db' | 'none' {
  if (!cache && !db) return 'none';
  if (!cache) return 'db';
  if (!db) return 'cache';
  // 동률이면 세션 내 캐시 신뢰 (방금 입력했을 수 있음)
  return cache.cacheUpdatedAt >= db.dbUpdatedAt ? 'cache' : 'db';
}
