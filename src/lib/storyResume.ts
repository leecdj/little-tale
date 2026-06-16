/**
 * storyResume.ts — 순수 로직 (런타임 import 없음 → node:test 가능).
 * 복원 시 캐시(sessionStorage/localStorage) vs DB 중 어느 쪽을 쓸지 결정.
 */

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
