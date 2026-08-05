/**
 * previewOfferCopy.ts — 티저 오퍼 카피 개인화 (Q4=조력자 답변 반영, 사용자 확정 2026-07-22).
 *
 * Q4는 전 테마 결정론으로 조력자 선택이다(`companionBeats.ts` BEATS_SPROUT q4 src='helper').
 * 오퍼가 Q4 답변 후에 뜨므로 그 답을 카피에 실을 수 있다:
 *   "씩씩한 강아지랑 함께 떠나기 전에, 지금까지 만든 이야기를 그림 한 장으로 볼까?"
 * ⚠️ 카피에만 반영 — **이미지 입력은 여전히 Q1~Q3**(조력자는 그림에 없음). 카피가
 * "지금까지"를 가리키므로 정합이고, 조력자를 생성 입력에 넣으면 참조초상 없는 인물을
 * 모델이 지어내는 동료 종 오류 경로가 열린다(previewSceneSpec hero 단독 게이트와 동일 근거).
 *
 * 추출은 팔레트 저작 규칙("<수식어+명사>(이)랑 함께 가기/하기")에 의존한다 —
 * previewOfferCopy.test.ts가 전 테마 helpers[].value를 전수 대조하는 정적 소스 가드로
 * 저작 규칙 변경 시 CI에서 잡는다. 비해당 답변(폴백 카드 등)은 제네릭 카피로 안전 폴백.
 */

/** `_shared/koreanJosa.ts` josa('이랑/랑')의 FE 미러(소스는 _shared가 진실 — FE 런타임 import 선례 없음).
 *  비한글 종결은 원본과 동일하게 받침형("이랑")으로 폴백한다. */
function withRang(noun: string): string {
  const c = noun.charCodeAt(noun.length - 1);
  const isHangul = c >= 0xac00 && c <= 0xd7a3;
  const noBatchim = isHangul && (c - 0xac00) % 28 === 0;
  return `${noun}${noBatchim ? "랑" : "이랑"}`;
}

/** Q4(조력자) 답변 value에서 친구 명사구 추출 — "씩씩한 강아지랑 함께 가기" → "씩씩한 강아지". 비해당 → null. */
export function helperPhraseFromAnswer(answer: string | undefined | null): string | null {
  if (!answer) return null;
  const m = /^(.+?)(?:이랑|랑)\s*함께\s*(?:가|하)기$/.exec(answer.trim());
  const phrase = m?.[1]?.trim() ?? "";
  return phrase.length >= 2 ? phrase : null;
}

/**
 * 오퍼 카드 문구 — 조력자 추출 성공 시 개인화, 실패 시 제네릭.
 *
 * [2026-08-05 선언형 전환] 옛 문구는 "…볼까?"였다. 아이가 봉투를 탭해야 열리던 시절엔
 * 그 물음에 **버튼이라는 대답**이 있었다. 선택 단계를 없앤 지금(결정 1-C) 물음만 남으면
 * 아이는 답할 곳을 찾다가 편지가 혼자 열리는 걸 본다 — 물음이 아니라 **도착 예고**여야 한다.
 * P1/P9(완결형 서술어)·P6(쉬운 어휘: 그림·편지) 충족, 다음 장면(봉투 착지)과 이어진다.
 */
export function buildPreviewOfferText(q4Answer: string | undefined | null): string {
  const phrase = helperPhraseFromAnswer(q4Answer);
  return phrase
    ? `${withRang(phrase)} 함께 떠나기 전에, 지금까지 만든 이야기를 그림 한 장에 그렸어. 편지로 보낼게!`
    : "지금까지 만든 이야기를 그림 한 장에 그렸어. 편지로 보낼게!";
}
