/**
 * [살아 있는 무대] 보드의 한 칸이 **지금 차 있는가** — ADR-0060.
 *
 * 🔴 왜 함수로 뺐나 (편집장 2026-10-01):
 *    「이야기 조각이 날아가기 전에 채워져 있더라 — 날아가면서 채워져야 하는데」.
 *
 *    보드는 `theaterPiecesFromMessages(messages)` 의 **순수한 함수**였다. 아이의 답이
 *    목록에 들어가는 **그 순간** 칸이 찬다. 날아가는 연출(`MomentReward`)은 **별개 장치**라
 *    그 칸의 좌표를 재서 조각을 보내는데, 도착했을 때 **이미 차 있으니 바뀌는 게 없다** —
 *    아이 눈에는 「왜 날아가지?」가 된다. 착지가 아무것도 열지 않는 것이다.
 *
 *    고치는 자리는 보드가 **「지금 날아오는 중인 칸」을 아는 것** 하나다.
 *
 * 🔴 **칸이 영영 비는 경로가 없어야 한다.** 연출이 안 끝나도(감속·탭 이탈·애니 콜백 유실)
 *    `StoryStudio` 의 안전망 타이머가 `landPiece` 를 강제로 불러 `moment` 를 null 로 만든다.
 *    그러면 `pendingSlot` 이 null 이 되어 이 함수가 곧바로 「찼다」를 돌려준다 —
 *    즉 **대기 상태는 그 타이머보다 오래 못 산다.** 그 계약이 이 파일의 테스트에 들어 있다.
 */

export interface BoardSlotInput {
  /** 이 칸에 꽂힐 카드가 **목록에** 있는가(= 아이가 이미 골랐는가). */
  hasPiece: boolean;
  /** 이 칸의 번호(0-based). */
  index: number;
  /**
   * 지금 **조각이 날아오고 있는** 칸. 없으면 null.
   * `StoryStudio` 의 `moment !== null ? momentSlot : null` 이 그대로 들어온다 —
   * 연출이 끝나면(또는 안전망이 걷으면) `moment` 가 null 이 되어 여기도 null 이 된다.
   */
  pendingSlot: number | null;
}

/**
 * 이 칸을 **채워 그릴 것인가.**
 *
 * 날아오는 중인 칸은 **잠긴 채로 둔다** — 그래야 착지가 «자물쇠가 열리는 순간»이 된다.
 * (고른 카드가 이미 꽂혀 있으면 조각이 도착해도 화면이 안 바뀐다.)
 */
export function boardSlotFilled({ hasPiece, index, pendingSlot }: BoardSlotInput): boolean {
  if (!hasPiece) return false;
  if (pendingSlot === null || !Number.isFinite(pendingSlot)) return true;
  return index !== pendingSlot;
}

/**
 * 그 칸의 상태 이름 — 화면·테스트가 같은 말을 쓰게 한다(`data-slot-state`).
 *
 * `arriving` 은 **보이기엔 `locked` 와 같다.** 다른 이름을 주는 이유는 ⑴테스트가 «대기»와
 * «아직 안 고름»을 구분해야 하고 ⑵나중에 착지 직전 연출(빛남 등)을 붙일 자리가 여기여서다.
 * 🔴 지금 **새 연출을 넣지 않는다** — 편집장이 고른 적 없는 그림을 내 판단으로 더하지 않는다.
 */
export type BoardSlotState = "locked" | "arriving" | "filled";

export function boardSlotState(input: BoardSlotInput): BoardSlotState {
  if (boardSlotFilled(input)) return "filled";
  return input.hasPiece ? "arriving" : "locked";
}
