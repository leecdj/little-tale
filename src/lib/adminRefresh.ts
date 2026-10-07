/**
 * adminRefresh.ts — 「보고 있지 않은 탭은 긁지 않는다」의 순수 규칙.
 *
 * ## 왜 (2026-10-07)
 * 계기판은 60초마다 집계 RPC를 한 묶음으로 쏜다. 「켜 두면 저절로 최신」이 목적이었는데,
 * 탭을 덮어 두고 잊으면 **아무도 안 보는 숫자를 하루 종일** 긁는다. 그 자체가 낭비다.
 * (Supabase Disk IO 경고를 쫓다 발견했다 — 그 경고의 **원인으로 확정된 것은 아니다.**
 *  DB가 0 GB라 이 긁기만으로 디스크를 태우긴 어렵다. 다만 공짜로 줄일 수 있는 부하다.)
 *
 * ## 왜 「돌아오면 무조건 당기기」가 아닌가
 * 사장님은 탭을 자주 오간다. 돌아올 때마다 당기면 **탭 전환이 곧 연타**가 되어,
 * 고치려던 것보다 더 긁게 된다. 그래서 「마지막으로 받은 지 한 주기가 지났을 때만」 당긴다.
 */
export function shouldRefetchOnReturn(fetchedAt: number, now: number, periodMs: number): boolean {
  // 주기가 없으면 아낄 것도 없다.
  if (!(periodMs > 0)) return true;
  // 한 번도 못 받았으면(0·NaN) 당긴다 — 빈 화면을 들고 기다릴 이유가 없다.
  if (!Number.isFinite(fetchedAt) || fetchedAt <= 0) return true;
  return now - fetchedAt >= periodMs;
}
