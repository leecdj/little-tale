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

/** 오퍼 카드 문구 — 조력자 추출 성공 시 개인화, 실패 시 제네릭(기존 문구 그대로). */
export function buildPreviewOfferText(q4Answer: string | undefined | null): string {
  const phrase = helperPhraseFromAnswer(q4Answer);
  return phrase
    ? `${withRang(phrase)} 함께 떠나기 전에, 지금까지 만든 이야기를 그림 한 장으로 볼까?`
    : "지금까지 만든 이야기를 그림 한 장으로 미리 볼까?";
}
