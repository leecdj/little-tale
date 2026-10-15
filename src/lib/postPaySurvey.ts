/**
 * 결제 후 만족도 서베이 — 프론트 순수 로직 (F10, 2026-07-29 마케팅 감사).
 *
 * 익명 계약(엣지 _shared/surveyStages.ts와 짝):
 * - 클라는 {book,child,reco,again} 정수 점수(1~5)만 보낸다(`again` = 2026-10-15 T4 추가 · 서버는 선택). 자유입력 문항 금지(PII 통로).
 * - 제출 여부만 로컬(localStorage)에 남긴다 — 서버에 유저 연결 저장 없음.
 * - 문항 키는 엣지 SURVEY_KEYS와 어긋나면 wiring 테스트가 잡는다.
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
  /**
   * 🔴 [2026-10-15 · ADR-0068 · T4] **이 한 줄이 10/23 판정의 짝이다.**
   *
   * T3 의 `second_book_paid` 는 「**샀나**」를 센다. 이 문항은 「**사고 싶나**」를 묻는다 —
   * 낯선 부모 10명 규모에서는 실제 재구매가 0~1건이라 그 숫자만으로는 **아무것도 판정할 수
   * 없다.** 의향은 표본이 작아도 방향을 준다(그리고 둘이 갈리면 그 간극이 곧 T5 의 과제다:
   * 사고 싶은데 안 샀다면 **길**이 문제다).
   *
   * 한 권을 공짜로 받은 부모에게도, 결제한 부모에게도 **같은 질문**이라 문항을 가르지 않는다 —
   * 가르면 설문이 둘이 되고 한쪽만 고치는 사고가 난다.
   * 라벨은 한 줄에 들어가게 짧게(위 주석의 규칙 — 감기면 별이 밀린다).
   */
  { key: "again", label: "다음 책도 만들까요?" },
] as const;

export type SurveyKey = (typeof SURVEY_QUESTIONS)[number]["key"];
export type SurveyAnswers = Record<SurveyKey, number>;

/** **모든** 문항을 1~5 정수로 답했는가 — 제출 버튼 활성 조건(문항 수는 `SURVEY_QUESTIONS` 가 정한다). */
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
