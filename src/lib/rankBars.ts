/**
 * rankBars — 순위 가로 막대의 **폭 계산**만 담는 순수 모듈.
 *
 * 왜 파일을 따로 뺐나: `adminDashboard.ts`는 supabase 클라이언트를 import하므로
 * `node --test`에서 못 읽는다(같은 이유로 `funnelChain.ts`가 떨어져 있다).
 * 폭 계산은 "0건이 0으로 보이는가" 같은 **눈에 보이는 거짓**을 만드는 자리라
 * 소스 문자열 가드가 아니라 **실행되는 테스트**로 묶는다.
 */

/**
 * 큰 값부터. **순서가 곧 메시지**라 눈이 먼저 읽는 것이 1등이어야 한다 —
 * 오름차순으로 뒤집혀도 화면은 멀쩡해 보이므로(reviewer 변이 L) 여기서 실행 검증한다.
 * 원본 배열을 건드리지 않는다.
 */
export function rankBarSort<T extends { value: number }>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => b.value - a.value);
}

/** 막대의 기준값(가장 긴 막대). 전부 0이거나 비어 있어도 0으로 나누지 않는다. */
export function rankBarTop(values: number[]): number {
  let top = 0;
  for (const v of values) if (Number.isFinite(v) && v > top) top = v;
  return top;
}

/**
 * 막대 폭(%).
 *
 * 🔴 `value === 0`이면 **0%** — 종전 `Math.max(2, …)`는 0건에도 2% 조각을 그려
 *    "없음"을 "조금 있음"으로 보이게 했다(reviewer 2026-10-07 지적).
 * 🔴 0보다 크면 최소 2% — 250 중 1건이 폭 0.4%로 사라지면 그 줄이 비어 보인다.
 */
export function rankBarWidth(value: number, top: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (!Number.isFinite(top) || top <= 0) return 0;
  return Math.min(100, Math.max(2, (value / top) * 100));
}
