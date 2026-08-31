/**
 * chatTurn.ts — 챗 문구가 **이야기의 어느 대목**에 나오는가.
 *
 * ## 왜 필요한가 (편집장 지적 2026-08-31)
 * 한 줄씩 떼어 보면 옳은데 **그 자리에서는 틀린** 번역이 있다:
 *   Q10(작별)의 「이마를 콩 맞대고 **인사**하자」 → `say hi` ❌ (거기선 작별이니 `say goodbye`)
 * 「인사」만 보면 hi가 맞다. **턴이 뜻을 정한다.**
 *
 * 그래서 번역·감사가 «이 줄이 어느 대목인가»를 알아야 한다. 판정은 키 이름으로 한다
 * (렌더러가 에피소드를 통째로 지역화해서 «턴별 조회 키»로는 못 나눈다 — 실측 확인).
 * 표시·검수용이라 어긋나도 버그가 아니고, 모르는 것은 0(그 밖)으로 모인다.
 */
export function turnOf(key: string): number {
  const k = key.replace(/^[a-z]+\./, "");                 // 테마 접두 제거
  const ep = k.replace(/^episodes\.\d+\./, "");           // 에피소드 접두 제거
  if (/^(greetings|greetingsChat|invite|inviteChat)/.test(k) || /^play\.\d/.test(k)) return 1;
  if (/^(sense|senseChat|senseQuestion|approaches)/.test(ep) || /^explore\./.test(k) || /^ep\d+\.approach/.test(k)) return 2;
  if (/^(situation|situationChat|situationChatByExplore|goalQuestion)/.test(ep) || /^goal\.\d/.test(k)) return 3;
  if (/^(goalResults|goalResultsChat)/.test(ep) || /^helper\.\d/.test(k) || /^frames\.helper/.test(k)) return 4;
  if (/^obstaclePlay\./.test(ep) || /^ep\d+\.obstacle\./.test(k)) return 5;
  if (/^(glimpses|glimpseChat|mids|midQuestions)/.test(ep) || /^advance\.\d/.test(k) || /^ep\d+\.mid\d/.test(k)) return 6;
  if (/^(challengeSets|cs\d)/.test(k) || /^crisisIntros/.test(ep)) return 7;
  if (/^(climaxes|climaxChat)/.test(ep) || /^frames\.celebrate/.test(k) || /^celebrate\.\d/.test(k)) return 8;
  if (/^(echoes|echoChat)/.test(ep) || /^closing\.rest/.test(ep) || /^frames\.rest/.test(k) || /^rest\.\d/.test(k) || /^ep\d+\.rest\d/.test(k)) return 9;
  if (/farewell/i.test(k) || /^closing\.farewell/.test(ep) || /^ep\d+\.bye\d/.test(k)) return 10;
  if (/^backgrounds\./.test(k)) return 1;
  return 0;
}

/** 그 대목이 이야기에서 하는 일 — 번역·감사 프롬프트가 그대로 읽는다. */
export const TURN_ROLE: Record<number, { name: string; en: string }> = {
  1: { name: "Q1 · 인사와 초대", en: "OPENING. Milli meets the child, says hello, and invites them to play. Greetings here are HELLO." },
  2: { name: "Q2 · 낌새", en: "A HINT of something odd. Nothing is explained yet — the child picks where to look." },
  3: { name: "Q3 · 상황과 목표", en: "THE PROBLEM IS REVEALED, and the child chooses which mission to take." },
  4: { name: "Q4 · 조력자", en: "TWO HELPERS ARRIVE and the child picks who comes along. The mission has just begun." },
  5: { name: "Q5 · 걸림돌 놀이", en: "A SMALL SNAG — a funny obstacle, one beat of laughter. Not the real crisis." },
  6: { name: "Q6 · 나아가기", en: "MOVING ON toward the goal, with the next danger showing on the horizon." },
  7: { name: "Q7 · 큰 위기", en: "THE BIG CRISIS. The hardest moment; the chosen helper does something brave." },
  8: { name: "Q8 · 절정", en: "THEY DID IT. The goal is reached and everyone celebrates." },
  9: { name: "Q9 · 여운", en: "AFTERGLOW. The reward is in hand and everyone rests. The story is winding down." },
  10: { name: "Q10 · 작별", en: "SAYING GOODBYE. 🔴 Any 인사 / greeting word here means GOODBYE, never hello. They are parting." },
  0: { name: "그 밖", en: "Shared lines that can appear at several points. Keep them neutral about position." },
};
