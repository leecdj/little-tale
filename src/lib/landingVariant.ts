/**
 * landingVariant — 같은 랜딩의 «메시지 다른 판». 광고 세트마다 다른 랜딩을 동시에 시험한다.
 *
 * [2026-10-13 편집장 «제품은 그대로(영어도 되는 구조), 영어를 앞세운 랜딩 메시지·광고를 따로 —
 *  랜딩 두 개를 동시에 테스트, 새 광고 세트는 새 랜딩으로»]
 *
 * - [2026-10-13] 기본 = 엄마표 영어 메인(L10). `?lp=a` = 옛 가치 랜딩(L7 보관). `?lp=e`는 옛 광고 링크 호환(= 기본).
 * - 한 번 들어오면 그 탭이 닫힐 때까지 같은 판(sessionStorage) — 만들기 중에 메시지가 바뀌지 않게.
 * - 꼬리표 없는 손님·기존 광고는 지금 랜딩(L7) 그대로.
 */
/**
 * [2026-10-21 편집장 결정 1-A·2-A·3-A] `korean` = L11 한국어 «마음 듣기» 랜딩(`?lp=k`) — 양육 테스트(/parenting-test)의 착지.
 * L7 골격 + 챗 시연(한국어·토글) + «영어로도» 한 칸. 기본(`/`)은 그대로 L10(3-A) — L11 은 꼬리표로만 열린다.
 */
export type LandingVariant = 'base' | 'english' | 'korean';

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
  /* [2026-10-13 편집장 «엄마표 영어로 밀어붙이자»] 기본 = 새 메인(영어 판, L10). 옛 가치 랜딩은 `?lp=a`로만.
     `?lp=a`로 연 손님은 사이트 안에서 오가는 동안 그 판을 유지하고, 주소를 직접 치거나 밖에서 들어오면 기본으로. */
  let v: string | null = null;
  try { v = new URLSearchParams(search).get('lp'); } catch { /* 주소를 못 읽으면 기본 */ }
  if (v === 'a') {
    try { sessionStorage.setItem(KEY, 'base'); } catch { /* 저장 못 해도 이번 화면은 옛 판 */ }
    return (decided = 'base');
  }
  if (v === 'k') {
    try { sessionStorage.setItem(KEY, 'korean'); } catch { /* 저장 못 해도 이번 화면은 L11 */ }
    return (decided = 'korean');
  }
  if (v === 'e') {
    try { sessionStorage.removeItem(KEY); } catch { /* 없음 */ }
    return (decided = 'english');
  }
  if (decided) return decided;
  const internal = !!referrer && !!origin && referrer.startsWith(origin);
  if (!internal) {
    try { sessionStorage.removeItem(KEY); } catch { /* 없음 */ }
    return (decided = 'english');
  }
  try {
    const kept = sessionStorage.getItem(KEY);
    if (kept === 'base' || kept === 'korean') return (decided = kept);
  } catch { /* 없음 */ }
  return (decided = 'english');
}
