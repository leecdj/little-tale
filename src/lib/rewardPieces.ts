/**
 * [게임화 · 보상 순간 B] 이야기 조각(gem) 진행 — 색·개수 단일소스.
 * 장면 완성마다 조각 하나가 중앙에서 '팡' 터져 하단 트래커에 꽂힌다. 채울수록 색이 진행하고
 * 커지고 연결·발광이 강해진다(화려함 escalation). **조각은 5개** — Q2/4/6/8이 1~4, **5번째(gold)는
 * Q10에서 채워지며 조각들이 수렴해 책이 태어난다**(빵빠레). 채울 자리 5개가 처음부터 보인다.
 * 색은 토큰만(새 hex 금지, 스펙 §6): sky→mint→peach→coral→gold.
 */

export const TOTAL_PIECES = 5;

/** 장면별 조각 색 토큰(0-기반). 진행할수록 톤이 따뜻해진다(하늘→민트→피치→코랄→금빛 피날레). */
const SCENE_TOKENS = ["--sky", "--mint", "--peach", "--primary", "--gold"] as const;

/** 피날레(5번째 조각 수렴→책) 색 = 마지막 조각 색과 동일. */
export const FINALE_TOKEN = "--gold";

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
