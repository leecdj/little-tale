import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SURVEY_QUESTIONS,
  isCompleteSurvey,
  surveyDoneStorageKey,
  COMMENT_MAX_LENGTH,
} from "./postPaySurvey.ts";
import { SURVEY_KEYS } from "../../supabase/functions/_shared/surveyStages.ts";
import {
  COMMENT_MAX_LENGTH as EDGE_COMMENT_MAX_LENGTH,
  normalizeComment,
} from "../../supabase/functions/_shared/surveyComment.ts";

test("[F10] 프론트 문항 키 == 엣지 SURVEY_KEYS (양쪽이 어긋나면 서버가 400을 돌린다)", () => {
  assert.deepEqual(
    SURVEY_QUESTIONS.map((q) => q.key),
    [...SURVEY_KEYS],
  );
});

test("[F10] isCompleteSurvey: 3문항 전부 1~5 정수여야 true", () => {
  assert.equal(isCompleteSurvey({ book: 5, child: 4, reco: 3 }), true);
  assert.equal(isCompleteSurvey({ book: 5, child: 4 }), false);
  assert.equal(isCompleteSurvey({}), false);
  assert.equal(isCompleteSurvey({ book: 0, child: 4, reco: 3 }), false);
  assert.equal(isCompleteSurvey({ book: 6, child: 4, reco: 3 }), false);
  assert.equal(isCompleteSurvey({ book: 4.5, child: 4, reco: 3 }), false);
});

test("[F10] 서베이 문항에 자유입력이 없다 — PII 유입 통로 차단(익명 집계 계약)", () => {
  // 문항 정의에 label(표시용)과 key만 존재 — 텍스트 응답 필드 자체가 없다.
  for (const q of SURVEY_QUESTIONS) {
    assert.deepEqual(Object.keys(q).sort(), ["key", "label"]);
  }
  assert.equal(SURVEY_QUESTIONS.length, 3);
});

test("[F10] surveyDoneStorageKey: 스토리 단위, 없으면 기기 폴백", () => {
  assert.equal(surveyDoneStorageKey("abc-123"), "surveyDone:abc-123");
  assert.equal(surveyDoneStorageKey(null), "surveyDone:device");
  assert.equal(surveyDoneStorageKey("  "), "surveyDone:device");
});

test("[선택서술] 프런트 입력 상한 == 엣지 저장 상한 — 어긋나면 UI에서 쓴 글이 400으로 거부된다", () => {
  assert.equal(COMMENT_MAX_LENGTH, EDGE_COMMENT_MAX_LENGTH);
});

test("[선택서술] 엣지가 상한 이내는 받고 초과는 거부 — UI maxLength와 같은 경계", () => {
  const atLimit = "가".repeat(COMMENT_MAX_LENGTH);
  assert.deepEqual(normalizeComment(atLimit), { ok: true, comment: atLimit });
  assert.deepEqual(normalizeComment("가".repeat(COMMENT_MAX_LENGTH + 1)), {
    ok: false,
    reason: "too_long",
  });
});
