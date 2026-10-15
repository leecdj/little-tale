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
  /* 🔴 개수를 손으로 적지 않는다 — 지키는 것은 「키가 **서버 상수에서만** 나온다」이지
     「몇 개냐」가 아니다. 2026-10-15 에 `again` 이 붙으면서 이 줄이 가짜로 빨개졌다. */
  assert.ok(SURVEY_KEYS.every((k) => /^[a-z]{3,10}$/.test(k)), "문항 키가 서버 상수 모양이 아니다");
  /* 🔴 **선택 문항이 빠져도 받는다** — 옛 번들이 3개를 보내도 조용한 400 이 되지 않게
     (`surveyStages.ts` 의 `SURVEY_OPTIONAL_KEYS` 주석). 필수가 빠지면 여전히 거부한다. */
  assert.ok(surveyStages({ book: 1, child: 1, reco: 1 }) !== null, "옛 번들(필수 3개)이 거부된다 — 설문이 조용히 0이 된다");
  assert.equal(surveyStages({ book: 1, child: 1 }), null, "필수 문항이 빠졌는데 통과한다");
  assert.equal(surveyStages({ book: 1, child: 1, reco: 1, again: 9 }), null, "선택 문항의 범위를 안 본다");
  const withOpt = surveyStages({ book: 1, child: 1, reco: 1, again: 5 });
  assert.ok(withOpt?.includes("survey_again_5"), "선택 문항을 보냈는데 세지 않는다");
});
