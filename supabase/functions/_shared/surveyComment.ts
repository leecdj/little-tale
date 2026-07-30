/**
 * 결제 후 서베이 **선택 자유서술** — 검증 + 연락처 제거 (2026-07-31 편집장 요청).
 *
 * ## 왜 이 모듈이 따로 있나
 * 기존 F10 서베이는 정수 점수만 받아 `funnel_events` 카운터로 집계했고, 그래서
 * "자유입력 문항 금지(PII 통로)"가 계약이었다. 자유서술을 받는 순간 그 계약이 깨지므로
 * **깨진 만큼을 코드로 되메운다** — 이 모듈이 그 방어선이다.
 *
 * ## 계약
 * 1. **저장물에 사람 식별자를 남기지 않는다** — 저장 row에는 글과 날짜뿐. user_id·story_id
 *    컬럼이 애초에 없다(있으면 언젠가 채워진다).
 * 2. **연락처는 서버에서 지운다** — 이메일·전화·주민번호꼴·URL은 `[삭제됨]`으로 치환한다.
 *    클라이언트 검증은 우회 가능하므로 신뢰하지 않는다. UI가 "연락처는 저장되지 않아요"를
 *    미리 고지하므로 조용한 변조가 아니다.
 * 3. **날짜만 남긴다** — 초 단위 타임스탬프는 `payment_orders` 등 다른 표와 대조해
 *    작성자를 역추적할 실마리가 된다. 저장은 date 단위(마이그레이션에서 강제).
 * 4. **길이 상한** — 장문은 사연·개인사가 섞일 확률이 올라간다. 상한 초과는 거부(400).
 */

/** 저장 허용 최대 길이(자). UI maxLength와 같은 값이어야 한다 — 어긋나면 wiring 테스트가 잡는다. */
export const COMMENT_MAX_LENGTH = 300;

/** 연락처 자리에 남기는 표식 — 원문 길이를 노출하지 않도록 고정 문자열. */
export const REDACTION_MARK = "[삭제됨]";

/**
 * 연락처·식별자로 보이는 조각을 지운다.
 *
 * 순서가 중요하다: URL을 먼저 지우지 않으면 `http://a.com/x@y.z`의 이메일 부분만 지워져
 * 도메인이 남는다. 넓은 패턴 → 좁은 패턴 순으로 적용한다.
 */
export function redactContacts(text: string): string {
  return text
    // URL (스킴 있는 것 + www. 로 시작하는 것)
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, REDACTION_MARK)
    // 이메일
    .replace(/\b[^\s@]+@[^\s@]+\.[^\s@]+\b/g, REDACTION_MARK)
    // 주민등록번호꼴 (6-7자리) — 전화번호보다 먼저 지운다(뒷자리가 전화 패턴과 겹친다)
    .replace(/\b\d{6}\s*-\s*\d{7}\b/g, REDACTION_MARK)
    // 전화번호 — 하이픈/공백 있는 형태와 붙여 쓴 10~11자리
    .replace(/\b(?:\+?82[-\s]?)?0?1[0-9][-\s]?\d{3,4}[-\s]?\d{4}\b/g, REDACTION_MARK)
    .replace(/\b0\d{1,2}[-\s]\d{3,4}[-\s]\d{4}\b/g, REDACTION_MARK)
    // 그 외 9자리 이상 연속 숫자(카드·계좌 등)
    .replace(/\b\d{9,}\b/g, REDACTION_MARK);
}

export type CommentResult =
  | { ok: true; comment: string | null }
  | { ok: false; reason: "too_long" | "invalid_type" };

/**
 * 요청 바디의 `comment` 필드를 저장 가능한 형태로 만든다.
 *
 * - 없음/빈 문자열/공백만 → `{ok:true, comment:null}` (선택 항목이라 정상)
 * - 문자열 아님 → 거부
 * - 상한 초과 → 거부(잘라서 저장하지 않는다 — 뜻이 잘린 글은 오독을 만든다)
 * - 그 외 → 연락처 제거 후 trim
 */
export function normalizeComment(raw: unknown): CommentResult {
  if (raw === undefined || raw === null) return { ok: true, comment: null };
  if (typeof raw !== "string") return { ok: false, reason: "invalid_type" };

  const trimmed = raw.trim();
  if (trimmed === "") return { ok: true, comment: null };
  if (trimmed.length > COMMENT_MAX_LENGTH) return { ok: false, reason: "too_long" };

  const redacted = redactContacts(trimmed).trim();
  // 전부 연락처였던 글은 남길 내용이 없다 — 저장하지 않는다(표식만 있는 row 방지).
  if (redacted === "" || redacted === REDACTION_MARK) return { ok: true, comment: null };
  return { ok: true, comment: redacted };
}
