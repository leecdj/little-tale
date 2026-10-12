/**
 * landingVariant — 같은 랜딩의 «메시지 다른 판». 광고 세트마다 다른 랜딩을 동시에 시험한다.
 *
 * [2026-10-13 편집장 «제품은 그대로(영어도 되는 구조), 영어를 앞세운 랜딩 메시지·광고를 따로 —
 *  랜딩 두 개를 동시에 테스트, 새 광고 세트는 새 랜딩으로»]
 *
 * - 광고 링크에 `?lp=e`가 붙으면 «엄마표 영어» 판(관리자 비교 차트에선 랜딩 L7E).
 * - 한 번 들어오면 그 탭이 닫힐 때까지 같은 판(sessionStorage) — 만들기 중에 메시지가 바뀌지 않게.
 * - 꼬리표 없는 손님·기존 광고는 지금 랜딩(L7) 그대로.
 */
export type LandingVariant = 'base' | 'english';

const KEY = 'lt_lp';

export function readLandingVariant(search: string = typeof window !== 'undefined' ? window.location.search : ''): LandingVariant {
  let v: string | null = null;
  try { v = new URLSearchParams(search).get('lp'); } catch { /* 주소를 못 읽으면 저장된 값 */ }
  if (v === 'e') {
    try { sessionStorage.setItem(KEY, 'english'); } catch { /* 저장 못 해도 이번 화면은 영어 판 */ }
    return 'english';
  }
  try { if (sessionStorage.getItem(KEY) === 'english') return 'english'; } catch { /* 없음 */ }
  return 'base';
}
