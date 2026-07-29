/**
 * 결제 후 3문항 만족도 서베이 — 답변 → funnel stage 키 변환 (F10, 2026-07-29 마케팅 감사).
 *
 * 원칙은 funnelCounter와 동일한 계약:
 * - PII 0 — 스테이지 키에는 문항 키와 점수만 들어간다. 유저ID·스토리ID·자유입력 텍스트가
 *   들어갈 경로 자체가 없다(자유입력 문항 금지 — 텍스트는 PII 유입 통로가 된다).
 * - 서버가 키를 만든다 — 클라이언트가 보낸 문자열을 스테이지 키로 쓰지 않는다.
 *   클라이언트는 {book,child,reco}의 정수 점수만 보낸다.
 * - 집계는 funnel_events(일자×단계 카운터)에 그대로 편승 — 새 테이블 없음.
 *
 * 키 형식: survey_{문항}_{점수} (예: survey_book_5) — increment_funnel_stage의
 * ^[a-z0-9_]{1,40}$ 검증을 통과하는 형태로 고정한다.
 */

/** 문항 키 3개 — 클라 UI(SURVEY_QUESTIONS)와 어긋나면 wiring 테스트가 잡는다. */
export const SURVEY_KEYS = ["book", "child", "reco"] as const;
export type SurveyKey = (typeof SURVEY_KEYS)[number];

export const SURVEY_MIN_SCORE = 1;
export const SURVEY_MAX_SCORE = 5;

/**
 * 요청 바디 검증 + 스테이지 키 생성. 유효하지 않으면 null(호출측이 400).
 * 정확히 3개 문항 키만 허용 — 여분 키는 거부한다(쓰레기 키로 카운터 오염 방지).
 */
export function surveyStages(body: unknown): string[] | null {
  if (typeof body !== "object" || body === null) return null;
  const rec = body as Record<string, unknown>;
  const keys = Object.keys(rec);
  if (keys.length !== SURVEY_KEYS.length) return null;
  const stages: string[] = [];
  for (const key of SURVEY_KEYS) {
    const v = rec[key];
    if (typeof v !== "number" || !Number.isInteger(v)) return null;
    if (v < SURVEY_MIN_SCORE || v > SURVEY_MAX_SCORE) return null;
    stages.push(`survey_${key}_${v}`);
  }
  return stages;
}
