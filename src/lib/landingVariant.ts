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
/** 이번 페이지 로드에서 정한 판 — 사이트 안 화면 이동(새로고침 없음)은 `document.referrer`가 처음 들어온 곳 그대로라 다시 판정하지 않는다. */
let decided: LandingVariant | null = null;
/** 테스트용 — 새 페이지 로드처럼. */
export function resetLandingVariantForTest() { decided = null; }

export function readLandingVariant(
  search: string = typeof window !== 'undefined' ? window.location.search : '',
  referrer: string = typeof document !== 'undefined' ? document.referrer : '',
  origin: string = typeof window !== 'undefined' ? window.location.origin : '',
): LandingVariant {
  let v: string | null = null;
  try { v = new URLSearchParams(search).get('lp'); } catch { /* 주소를 못 읽으면 저장된 값 */ }
  if (v === 'e') {
    try { sessionStorage.setItem(KEY, 'english'); } catch { /* 저장 못 해도 이번 화면은 영어 판 */ }
    return (decided = 'english');
  }
  if (decided) return decided;
  /* [2026-10-13 편집장 «라이브가 영어로 바뀐 것 같다»] 주소를 직접 치거나 밖에서 들어오면(이전 페이지가 우리 사이트가 아니면)
     기본 랜딩으로 되돌린다 — 영어 판은 우리 사이트 안에서 오갈 때만(책 보고 뒤로 등) 이어진다. */
  const internal = !!referrer && !!origin && referrer.startsWith(origin);
  if (!internal) {
    try { sessionStorage.removeItem(KEY); } catch { /* 없음 */ }
    return (decided = 'base');
  }
  try { if (sessionStorage.getItem(KEY) === 'english') return (decided = 'english'); } catch { /* 없음 */ }
  return (decided = 'base');
}
