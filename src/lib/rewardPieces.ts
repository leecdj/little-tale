/**
 * [게임화 · 보상 순간 B] 이야기 조각(gem) 진행 — 색·개수 단일소스.
 * 장면 완성마다 조각 하나가 중앙에서 '팡' 터져 하단 트래커에 꽂힌다. 채울수록 색이 진행하고
 * 커지고 연결·발광이 강해진다(화려함 escalation). **조각은 5개** — Q2/4/6/8이 1~4, **5번째(gold)는
 * Q10에서 채워지며 조각들이 수렴해 책이 태어난다**(빵빠레). 채울 자리 5개가 처음부터 보인다.
 * 색은 토큰만(새 hex 금지, 스펙 §6): 빨→주→노→초→파(무지개 순).
 */

export const TOTAL_PIECES = 5;

/**
 * 장면별 조각 색 토큰(0-기반) — **무지개 순**(편집장 확정 2026-08-05).
 *
 * 🔴 순서가 바뀐 이력과 그 대가를 남긴다.
 *    이전: `sky → mint → peach → primary → gold` — "진행할수록 따뜻해진다(금빛 피날레)"는
 *          **온도 상승**이 클라이맥스를 만들던 배치였다.
 *    지금: `primary(빨) → peach(주) → gold(노) → mint(초) → sky(파)` — 다섯이 **진행**이 아니라
 *          **나란한 다섯**으로 읽힌다. 부록 낱말 다섯이 서로 병렬이라 그쪽에는 이 편이 맞고,
 *          챗 조각은 진행이라 **온도가 거꾸로 식는다**(피날레가 금빛에서 하늘색이 된다).
 *    ⚠️ 그래서 이 배열은 **부록만의 결정이 아니다.** 같은 함수를 챗 조각 트래커·장면 보상·
 *       Q10 책 탄생이 함께 쓴다(`PieceTracker`·`MomentReward`·`SceneInterstitial`).
 *       되돌리려면 이 배열 한 줄만 뒤집으면 된다 — 그러라고 여기 한 곳에 둔다.
 *
 * 신규 토큰 0개다(편집장 D2-A): 무지개 "남·하"에 해당하는 토큰이 우리에게 없고, 조각은
 * 다섯이라 빨주노초파로 채워진다. 새 hex를 만들지 않는 것이 이 선택의 조건이었다.
 */
const SCENE_TOKENS = ["--primary", "--peach", "--gold", "--mint", "--sky"] as const;

/**
 * 피날레(5번째 조각 수렴→책) 색 = **마지막 조각 색과 동일**.
 *
 * ⚠️ 값을 적어 두지 않고 배열에서 끌어온다 — 종전엔 `"--gold"`가 상수로 박혀 있어서,
 *    위 배열 순서를 바꾸는 순간 "피날레 = 마지막 조각"이라는 계약이 **조용히** 깨졌다.
 *    (2026-08-05 무지개 재배열에서 실제로 어긋났다.) 파생시키면 다시는 어긋나지 않는다.
 */
export const FINALE_TOKEN = SCENE_TOKENS[SCENE_TOKENS.length - 1];

/** 조각 인덱스(0~4) → CSS 색 문자열. 범위 밖은 클램프. */
export function pieceColor(index: number): string {
  const i = Math.min(SCENE_TOKENS.length - 1, Math.max(0, Math.trunc(index)));
  return `hsl(var(${SCENE_TOKENS[i]}))`;
}

/** 조각 인덱스 → 발광용 반투명 색(그림자). completed가 많을수록 호출부에서 blur를 키운다. */
export function pieceGlow(index: number): string {
  const i = Math.min(SCENE_TOKENS.length - 1, Math.max(0, Math.trunc(index)));
  return `hsl(var(${SCENE_TOKENS[i]}) / 0.8)`;
}

/** gem(조각) SVG path — 결정(crystal shard). facet 라인은 컴포넌트에서 흰색으로. */
export const GEM_PATH = "M12 2l7 6-7 14L5 8z";

/**
 * 질문 Q에 도달했을 때 이미 채워진 조각 수 = 답한 짝수(장면 완성) 개수 = floor((Q-1)/2), 0~TOTAL 클램프.
 * 이어하기(resume) 복원 시 트래커 초기 채움에 쓴다. (Q1→0, Q3→1, Q5→2, Q10→4)
 */
export function piecesForQuestion(question: number): number {
  return Math.min(TOTAL_PIECES, Math.max(0, Math.floor((question - 1) / 2)));
}
