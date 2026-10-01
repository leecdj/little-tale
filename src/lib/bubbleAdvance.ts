/**
 * [살아 있는 무대] **다음 줄은 아이가 연다** — 자동으로 열리지 않는다.
 *
 * 🔴 왜 생겼나 (편집장 2026-10-01, **두 번째 지적**):
 *    「톡을 클릭해야 다음 버블이 나오는 거고」. 세션 초반에도 같은 말을 들었는데
 *    (「나는 버블마다 톡 누르면 다음 버블 나오는 걸 생각했는데」) 내가 「톡! = 기다리지 않고
 *    건너뛰기」로 만들고 넘어갔다. 무대가 붙으면서 그 차이가 **눈에 보이게** 됐다 —
 *    「톡!」이 떠 있는데 안 눌러도 말이 넘어가면, 그 버튼은 **장식**이다.
 *
 * ⚠️ 무대에서만 바뀐다(`stageOn`). 무대가 꺼져 있으면 이 함수는 **항상 false** 를 돌려주고
 *    종전 자동 진행이 한 글자도 안 바뀐다(절대룰 #6 — flag OFF 경로 불변).
 *
 * 🔴 **첫 줄과 마지막 뒤는 기다리지 않는다.**
 *    · 첫 줄: 밀리가 스스로 입을 연다. 여기서 탭을 요구하면 **아무 말도 없는 화면**에
 *      「톡!」만 떠 있게 되고, 4세는 그게 무엇인지 배울 단서가 없다.
 *    · 마지막 줄 뒤: 다음은 줄이 아니라 **카드**다. 카드는 저절로 열린다(「톡!」도 그때 사라진다 —
 *      `StageTapCue visible={!choicesReady}`). 여기까지 탭을 요구하면 질문을 읽고도
 *      한 번 더 눌러야 선택지가 나와 «막혔다»로 읽힌다.
 */
export interface BubbleAdvanceInput {
  /** 살아 있는 무대인가 — 꺼져 있으면 종전 자동 진행. */
  stageOn: boolean;
  /** 지금 열려는 줄의 번호(0-based). 0 = 턴의 첫 줄. */
  nextIndex: number;
  /** 이 턴의 총 줄 수. */
  total: number;
}

/**
 * 이 줄을 열기 전에 **아이의 탭을 기다리나**.
 *
 * `false` 면 종전대로 소리·타이머가 알아서 연다.
 */
export function waitsForTap({ stageOn, nextIndex, total }: BubbleAdvanceInput): boolean {
  if (!stageOn) return false;
  if (!Number.isFinite(nextIndex) || !Number.isFinite(total)) return false;
  if (nextIndex <= 0) return false;        // 첫 줄은 밀리가 연다
  if (nextIndex >= total) return false;    // 마지막 뒤 = 카드, 저절로 열린다
  return true;
}

/**
 * 한 턴에서 아이가 눌러야 하는 **횟수** — 화면 설계·검수용.
 * 줄이 3개면 2번, 4개면 3번. (첫 줄은 공짜, 마지막 뒤는 카드.)
 */
export function tapsNeededForTurn(opts: { stageOn: boolean; total: number }): number {
  if (!opts.stageOn || !Number.isFinite(opts.total)) return 0;
  return Math.max(0, Math.floor(opts.total) - 1);
}
