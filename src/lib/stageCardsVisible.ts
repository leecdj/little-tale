/**
 * [살아 있는 무대] **선택 카드가 지금 화면에 있는가** — 한 곳에서만 판정한다.
 *
 * 🔴 왜 함수로 뺐나 (검수 FAIL 2026-09-30):
 *    밀리의 물러남을 `choicesReady` 로 걸었더니, **아이가 카드를 탭한 직후** 밀리가
 *    «카드 없이 물러난 채로 얼어» 있었다. `choicesReady` 는 「게이트가 열렸는가」이고
 *    탭 시점에 이미 true 라 값이 안 바뀐다 — 그런데 카드는 `setBranchHintOptions([])` 로
 *    **사라진다.** 그 상태가 AI 응답(최대 45s)이 와서 `choicesReady` 를 false 로 되돌릴
 *    때까지 계속됐다. 화면엔 카드도 로더도 없는데 밀리만 작아져 있다.
 *
 *    ADR-0060 의 계약은 **「카드가 뜰 때만 밀리가 물러난다」**다 — 「게이트가 열릴 때」가 아니다.
 *
 * 🔴 그리고 그 판정을 **카드를 그리는 조건과 같은 식**으로 둔다. 두 곳에 같은 사실을 따로
 *    적으면 한쪽만 고쳐져 또 어긋난다(이 결함이 정확히 그 모양이었다).
 */

export interface StageCardsVisibleInput {
  /** 마지막 버블이 끝나 카드를 띄울 «허가»가 났는가. 허가 ≠ 카드가 있다. */
  choicesReady: boolean;
  /** 카드를 받아오는 중인가 — 이때는 **로더가 그 자리를 채운다**(그것도 「카드 자리」다). */
  fetching: boolean;
  /** 실제로 손에 든 카드 수. 계약은 **2장**이다. */
  optionCount: number;
}

/**
 * 카드 자리에 **무언가 서 있는가**(카드 2장 또는 로더).
 *
 * ⚠️ `optionCount === 2` 인 이유: 카드는 늘 두 장이 한 쌍이다(ADR-0060 「카드는 2열 그리드」).
 *    1장만 온 중간 상태를 「떴다」로 보면 반쪽 그리드가 선 채 밀리가 물러난다.
 */
export function stageCardsVisible({
  choicesReady,
  fetching,
  optionCount,
}: StageCardsVisibleInput): boolean {
  return choicesReady && (fetching || optionCount === 2);
}
