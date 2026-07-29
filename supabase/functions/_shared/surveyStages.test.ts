import { test } from "node:test";
import assert from "node:assert/strict";
import { surveyStages, SURVEY_KEYS } from "./surveyStages.ts";

test("[F10] 정상 답변 → survey_{문항}_{점수} 키 3개", () => {
  assert.deepEqual(surveyStages({ book: 5, child: 4, reco: 3 }), [
    "survey_book_5",
    "survey_child_4",
    "survey_reco_3",
  ]);
});

test("[F10] 생성된 키는 전부 funnel RPC 검증(^[a-z0-9_]{1,40}$)을 통과한다", () => {
  const re = /^[a-z0-9_]{1,40}$/;
  for (let s = 1; s <= 5; s++) {
    const stages = surveyStages({ book: s, child: s, reco: s });
    assert.ok(stages);
    for (const key of stages!) assert.match(key, re);
  }
});

test("[F10] 무효 입력 거부 — 결측·범위 밖·정수 아님·여분 키·비객체", () => {
  assert.equal(surveyStages(null), null);
  assert.equal(surveyStages("book=5"), null);
  assert.equal(surveyStages({ book: 5, child: 4 }), null); // 결측
  assert.equal(surveyStages({ book: 0, child: 4, reco: 3 }), null); // 범위 밖
  assert.equal(surveyStages({ book: 6, child: 4, reco: 3 }), null);
  assert.equal(surveyStages({ book: 4.5, child: 4, reco: 3 }), null); // 정수 아님
  assert.equal(surveyStages({ book: "5", child: 4, reco: 3 }), null); // 문자열
  assert.equal(surveyStages({ book: 5, child: 4, reco: 3, extra: 1 }), null); // 여분 키
  assert.equal(surveyStages({ book: 5, child: 4, hack: 3 }), null); // 키 바꿔치기
});

test("[F10] PII 차단 — 클라 문자열이 키에 들어갈 경로가 없다(점수 숫자만 소비)", () => {
  // 문항 키는 서버 상수(SURVEY_KEYS)에서만 나온다 — 입력 키 이름은 조회에만 쓰인다.
  const stages = surveyStages({ book: 1, child: 1, reco: 1 });
  assert.ok(stages!.every((k) => k.startsWith("survey_")));
  assert.equal(SURVEY_KEYS.length, 3);
});
