/**
 * 결제 후 만족도 서베이 — 답변 → funnel stage 키 변환 (F10, 2026-07-29 마케팅 감사).
 *
 * 원칙은 funnelCounter와 동일한 계약:
 * - PII 0 — 스테이지 키에는 문항 키와 점수만 들어간다. 유저ID·스토리ID·자유입력 텍스트가
 *   들어갈 경로 자체가 없다(자유입력 문항 금지 — 텍스트는 PII 유입 통로가 된다).
 * - 서버가 키를 만든다 — 클라이언트가 보낸 문자열을 스테이지 키로 쓰지 않는다.
 *   클라이언트는 알려진 문항의 정수 점수만 보낸다.
 * - 집계는 funnel_events(일자×단계 카운터)에 그대로 편승 — 새 테이블 없음.
 *
 * 키 형식: survey_{문항}_{점수} (예: survey_book_5) — increment_funnel_stage의
 * ^[a-z0-9_]{1,40}$ 검증을 통과하는 형태로 고정한다.
 */

/** 문항 키 — 클라 UI(SURVEY_QUESTIONS)와 어긋나면 wiring 테스트가 잡는다. */
export const SURVEY_KEYS = ["book", "child", "reco", "again"] as const;
export type SurveyKey = (typeof SURVEY_KEYS)[number];

/**
 * 🔴 [2026-10-15 · ADR-0068 · T4] `again`(「다음 책도 만들까요?」)은 **선택**이다.
 *
 * 왜 선택인가 — 종전 검증이 `keys.length !== SURVEY_KEYS.length` 라 **개수가 정확히 맞아야**
 * 통과했다. 문항을 넷으로 늘리면서 그대로 두면, **옛 번들을 쥔 브라우저**(캐시·열어 둔 탭)가
 * 3개를 보내 **전부 400** 이 된다. 그 실패는 화면에 안 보이고 설문만 조용히 0이 된다 —
 * 이 리포가 「조용한 400」으로 두 번 당한 바로 그 모양이다(`clientFunnelStages.ts` 동기화 주석).
 *
 * 그래서 **없어도 받고, 있으면 센다.** 느슨해진 것은 「빠진 키」뿐이고 **모르는 키는 그대로
 * 거부**한다(쓰레기 키로 카운터를 더럽히지 않는다는 원래 계약은 유지).
 */
export const SURVEY_OPTIONAL_KEYS = ["again"] as const;

export const SURVEY_MIN_SCORE = 1;
export const SURVEY_MAX_SCORE = 5;

/**
 * 요청 바디 검증 + 스테이지 키 생성. 유효하지 않으면 null(호출측이 400).
 *
 * - **필수 문항**(`SURVEY_KEYS` − `SURVEY_OPTIONAL_KEYS`)은 전부 있어야 한다.
 * - **선택 문항**은 없어도 통과하고, 있으면 함께 센다(위 주석 — 옛 번들이 조용히 죽지 않게).
 * - **모르는 키는 거부**한다 — 쓰레기 키로 카운터를 더럽히지 않는다(원래 계약 유지).
 */
export function surveyStages(body: unknown): string[] | null {
  if (typeof body !== "object" || body === null) return null;
  const rec = body as Record<string, unknown>;
  const known = new Set<string>(SURVEY_KEYS);
  for (const k of Object.keys(rec)) if (!known.has(k)) return null;
  const optional = new Set<string>(SURVEY_OPTIONAL_KEYS);
  const stages: string[] = [];
  for (const key of SURVEY_KEYS) {
    const v = rec[key];
    if (v === undefined && optional.has(key)) continue;
    if (typeof v !== "number" || !Number.isInteger(v)) return null;
    if (v < SURVEY_MIN_SCORE || v > SURVEY_MAX_SCORE) return null;
    stages.push(`survey_${key}_${v}`);
  }
  /* 필수 문항이 하나라도 빠졌으면 위 루프가 null 로 끝난다 — 여기 오면 최소 필수 수만큼은 있다. */
  return stages;
}
