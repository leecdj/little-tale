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

test("[F10] isCompleteSurvey: **모든** 문항이 1~5 정수여야 true (문항 수를 손으로 적지 않는다)", () => {
  /* ⚠️ 종전엔 `{book,child,reco}` 를 손으로 적어 **문항이 늘자 통째로 빨개졌다**(2026-10-15,
     `again` 추가). 숫자는 `SURVEY_QUESTIONS` 에서 끌어온다 — 그래야 이 테스트가 지키려던 것
     (「전부 답해야 제출된다」·「범위·정수」)이 문항 수와 무관하게 남는다. */
  const all = Object.fromEntries(SURVEY_QUESTIONS.map((q) => [q.key, 4]));
  assert.equal(isCompleteSurvey(all), true);
  assert.equal(isCompleteSurvey({}), false);
  for (const bad of [0, 6, 4.5]) {
    assert.equal(isCompleteSurvey({ ...all, [SURVEY_QUESTIONS[0].key]: bad }), false, `점수 ${bad}`);
  }
  /* 하나라도 빠지면 false — 「전부」가 이 함수의 전부다. */
  const minusOne = { ...all };
  delete (minusOne as Record<string, number>)[SURVEY_QUESTIONS[SURVEY_QUESTIONS.length - 1].key];
  assert.equal(isCompleteSurvey(minusOne), false, "마지막 문항이 빠졌는데 제출 가능으로 읽힌다");
});

test("[F10] 서베이 문항에 자유입력이 없다 — PII 유입 통로 차단(익명 집계 계약)", () => {
  // 문항 정의에 label(표시용)과 key만 존재 — 텍스트 응답 필드 자체가 없다.
  for (const q of SURVEY_QUESTIONS) {
    assert.deepEqual(Object.keys(q).sort(), ["key", "label"]);
  }
  /* 🔴 개수를 손으로 적지 않는다 — 지키는 것은 「문항이 몇 개냐」가 아니라 **「어느 문항에도
     자유입력 필드가 없다」**이다. 위 루프가 그걸 본다. 개수는 서버와의 **정합**으로만 잠근다
     (`surveyStagesWiring` 계열). 2026-10-15 에 문항이 넷이 되면서 이 줄이 가짜로 빨개졌다. */
  assert.ok(SURVEY_QUESTIONS.length >= 3, "문항이 줄었다 — 만족도 세 축은 유지해야 한다");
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
