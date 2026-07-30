/**
 * 결제 후 3문항 만족도 서베이 — 프론트 순수 로직 (F10, 2026-07-29 마케팅 감사).
 *
 * 익명 계약(엣지 _shared/surveyStages.ts와 짝):
 * - 클라는 {book,child,reco} 정수 점수(1~5)만 보낸다. 자유입력 문항 금지(PII 통로).
 * - 제출 여부만 로컬(localStorage)에 남긴다 — 서버에 유저 연결 저장 없음.
 * - 문항 키 3개는 엣지 SURVEY_KEYS와 어긋나면 wiring 테스트가 잡는다.
 */

export const SURVEY_MIN_SCORE = 1;
export const SURVEY_MAX_SCORE = 5;

/**
 * 선택 자유서술 입력 상한(자) — 엣지 `_shared/surveyComment.ts`의 같은 이름 상수와
 * **반드시 같아야 한다**(어긋나면 UI에서 쓸 수 있는 글이 서버에서 400으로 거부된다).
 * 값 복제 대신 wiring 테스트가 두 값을 대조한다.
 */
export const COMMENT_MAX_LENGTH = 300;

export const SURVEY_QUESTIONS = [
  // 라벨은 **한 줄에 들어가게** 짧게 — 문항이 감기면 별이 밀려 카드가 다시 길어진다(2026-07-31).
  // 짧은 문항이 응답률에도 유리하다. 의미는 그대로 유지한다.
  { key: "book", label: "책이 마음에 드나요?" },
  { key: "child", label: "아이가 즐거워했나요?" },
  { key: "reco", label: "추천하고 싶으신가요?" },
] as const;

export type SurveyKey = (typeof SURVEY_QUESTIONS)[number]["key"];
export type SurveyAnswers = Record<SurveyKey, number>;

/** 3문항 전부 1~5 정수로 답했는가 — 제출 버튼 활성 조건. */
export function isCompleteSurvey(
  draft: Partial<Record<SurveyKey, number>>,
): draft is SurveyAnswers {
  return SURVEY_QUESTIONS.every(({ key }) => {
    const v = draft[key];
    return (
      typeof v === "number" &&
      Number.isInteger(v) &&
      v >= SURVEY_MIN_SCORE &&
      v <= SURVEY_MAX_SCORE
    );
  });
}

/**
 * 제출 완료 플래그 키 — 스토리 단위(같은 책에 두 번 묻지 않는다).
 * storyId가 없는 레거시 경로는 기기 단위 폴백 키 하나로 수렴.
 */
export function surveyDoneStorageKey(storyId: string | null | undefined): string {
  return `surveyDone:${storyId?.trim() || "device"}`;
}
