import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  AXIS_EDGE,
  PTEST_AXIS_STAGES,
  PTEST_ITEM_STAGES,
  PTEST_MIN_SAMPLE,
  PTEST_SCORE_MAX,
  PTEST_SCORE_MIN,
  PTEST_SCORE_STAGES,
  PARENTING_AXES,
  PARENTING_QUESTIONS,
  PARENTING_REPORTS,
  PARENTING_TYPES,
  QUADRANT,
  SUBSCALE_AXIS,
  WARM_MIN,
  buildParentingResult,
  decideParentingType,
  parentingAxisScores,
  parentingTotalScore,
  polePercent,
  ptestAxisStage,
  ptestItemStage,
  ptestSampleSize,
  ptestScoreStage,
  ptestTopPercent,
  type ParentingAnswer,
  type ParentingAnswers,
  type ParentingAxis,
  type ParentingSubscale,
} from './parentingTest.ts';

/** 모든 문항을 같은 **유효 점수**로 두되 `overrides`의 축만 다르게(역채점·상황형은 그 점수가 나오는 답을 고른다). */
function answersBy(base: ParentingAnswer, overrides: Partial<Record<ParentingAxis, ParentingAnswer>> = {}): ParentingAnswers {
  const out: Record<string, ParentingAnswer> = {};
  for (const q of PARENTING_QUESTIONS) {
    const v = overrides[SUBSCALE_AXIS[q.subscale]] ?? base;
    out[q.id] = q.reverse ? ((6 - v) as ParentingAnswer) : v;
  }
  return out;
}

test('16문항 · 자율 4 상황 2 대화 4 실천 2 공감 4 · id 중복 없음 — 결정 2-A', () => {
  assert.equal(PARENTING_QUESTIONS.length, 16);
  assert.equal(new Set(PARENTING_QUESTIONS.map((q) => q.id)).size, 16);
  const expect: Record<ParentingSubscale, number> = { autonomy: 4, situation: 2, dialogue: 4, practice: 2, empathy: 4 };
  for (const [sub, n] of Object.entries(expect)) {
    assert.equal(PARENTING_QUESTIONS.filter((q) => q.subscale === sub).length, n, `${sub} 문항 수`);
  }
  // 축 구성: 주도권 6 · 마음 대화 6 · 공감 4
  const byAxis: Record<ParentingAxis, number> = { lead: 0, talk: 0, empathy: 0 };
  for (const q of PARENTING_QUESTIONS) byAxis[SUBSCALE_AXIS[q.subscale]]++;
  assert.deepEqual(byAxis, { lead: 6, talk: 6, empathy: 4 });
});

test('같은 하위척도가 연달아 나오지 않는다 — 「같은 걸 또 묻네」 방지', () => {
  for (let i = 1; i < PARENTING_QUESTIONS.length; i++) {
    assert.notEqual(PARENTING_QUESTIONS[i].subscale, PARENTING_QUESTIONS[i - 1].subscale, `${i}번째와 ${i + 1}번째가 같은 하위척도`);
  }
});

test('보기는 언제나 다섯 · 문항은 한 문장 · 상황형은 점수 1~5가 한 번씩 섞여 있고 점수 순이 아니다(정답이 안 보이게)', () => {
  for (const q of PARENTING_QUESTIONS) {
    assert.ok(q.text.endsWith('.'), `${q.id} 마침표`);
    assert.equal(q.text.split('.').filter(Boolean).length, 1, `${q.id} 두 문장: ${q.text}`);
    if (q.options) {
      assert.equal(q.options.length, 5, `${q.id} 보기 수`);
      assert.deepEqual([...q.options.map((o) => o.score)].sort(), [1, 2, 3, 4, 5], `${q.id} 점수가 한 번씩이 아니다`);
      const scores = q.options.map((o) => o.score);
      assert.notDeepEqual(scores, [1, 2, 3, 4, 5], `${q.id} 보기가 점수 순 — 정답이 보인다`);
      assert.notDeepEqual(scores, [5, 4, 3, 2, 1], `${q.id} 보기가 역순 — 정답이 보인다`);
      assert.ok(!q.reverse, `${q.id} 상황형은 역채점이 없다(보기가 점수를 든다)`);
    } else {
      assert.ok((q.scale ?? []).length === 0 || q.scale!.length === 5, `${q.id} 보기 수`);
    }
  }
  // 역채점은 빈도형 하위척도마다 하나 — 「그렇다」 흐름을 끊는다
  for (const sub of ['autonomy', 'empathy', 'dialogue'] as const) {
    assert.equal(PARENTING_QUESTIONS.filter((q) => q.subscale === sub && q.reverse).length, 1, `${sub} 역채점 수`);
  }
});

test('역채점 — 「내가 먼저 해결해 주는 편이다」에 5를 주면 주도권 축은 1로 센다', () => {
  assert.equal(parentingAxisScores({ a3: 5 }).lead, 1);
  assert.equal(parentingAxisScores({ a3: 1 }).lead, 5);
});

test('안 푼 축은 3(가운데) — 빈 막대를 그리지 않는다', () => {
  const s = parentingAxisScores({});
  for (const ax of PARENTING_AXES) assert.equal(s[ax.id], 3);
});

test('🔴 [결정 1-A] 사분면 — 주도권 × 마음 대화 네 조합이 네 유형에 하나씩', () => {
  assert.equal(buildParentingResult(answersBy(4, { lead: 2, talk: 4 })).type, 'care');
  assert.equal(buildParentingResult(answersBy(4, { lead: 4, talk: 4 })).type, 'empathy');
  assert.equal(buildParentingResult(answersBy(4, { lead: 2, talk: 2 })).type, 'effort');
  assert.equal(buildParentingResult(answersBy(4, { lead: 4, talk: 2 })).type, 'autonomy');
  assert.deepEqual(PARENTING_TYPES, ['care', 'empathy', 'effort', 'autonomy']);
  assert.deepEqual(new Set(Object.values(QUADRANT).flatMap((r) => Object.values(r))), new Set(PARENTING_TYPES));
});

test('공감은 유형을 가르지 않는다 — 같은 사분면에서 공감만 달라도 유형은 같고 「따뜻한」만 붙는다', () => {
  const cold = buildParentingResult(answersBy(4, { lead: 2, talk: 4, empathy: 2 }));
  const warm = buildParentingResult(answersBy(4, { lead: 2, talk: 4, empathy: 5 }));
  assert.equal(cold.type, warm.type);
  assert.equal(cold.warm, false);
  assert.equal(warm.warm, true);
  assert.equal(warm.title, '따뜻한 밀착 케어형');
  assert.equal(cold.title, '밀착 케어형');
  assert.ok(WARM_MIN > 3);
});

test('컷 3.0은 오른쪽 극(아이 먼저·충분) · 경계 |평균−3|<0.25 는 edges 에 들어간다 · 결정적', () => {
  const v = decideParentingType({ lead: 3, talk: 3, empathy: 3 });
  assert.equal(v.type, 'empathy');
  assert.deepEqual(v.edges, ['lead', 'talk']);
  const clear = decideParentingType({ lead: 2, talk: 4.2, empathy: 3 });
  assert.deepEqual(clear.edges, []);
  assert.equal(decideParentingType({ lead: 3.2, talk: 2, empathy: 3 }).edges.length, 1);
  assert.ok(AXIS_EDGE > 1 / 6, '여섯 문항에서 한 칸 차이(0.167)는 경계여야 한다');
  const a = answersBy(3);
  assert.equal(buildParentingResult(a).type, buildParentingResult(a).type);
});

test('2순위 = 경계에 더 가까운 축을 넘긴 이웃 — 가로(주도권) 또는 세로(마음 대화)', () => {
  // 주도권이 2.9(경계), 마음 대화 4.5(또렷) → 주도권을 넘긴 이웃: care(엄마·충분) ↔ empathy(아이·충분)
  const v1 = decideParentingType({ lead: 2.9, talk: 4.5, empathy: 3 });
  assert.equal(v1.type, 'care');
  assert.equal(v1.second, 'empathy');
  // 마음 대화가 3.1(경계), 주도권 1.5(또렷) → 세로 이웃: care ↔ effort
  const v2 = decideParentingType({ lead: 1.5, talk: 3.1, empathy: 3 });
  assert.equal(v2.type, 'care');
  assert.equal(v2.second, 'effort');
  assert.notEqual(v1.second, v1.type);
});

test('극 비율 — 1→0% · 3→50% · 5→100%', () => {
  assert.equal(polePercent(1), 0);
  assert.equal(polePercent(3), 50);
  assert.equal(polePercent(5), 100);
  assert.equal(polePercent(3.68), 67);
});

test('유형 네 개 모두 리포트가 있고, 오늘 밤 질문은 둘이다', () => {
  for (const t of PARENTING_TYPES) {
    const r = PARENTING_REPORTS[t];
    assert.ok(r.label && r.headline && r.strength && r.practice && r.bridge, `${t} 빈 칸`);
    assert.equal(r.tonight.questions.length, 2);
    for (const q of r.tonight.questions) assert.ok(q.endsWith('?'), `${t} 질문이 물음표로 안 끝난다: ${q}`);
  }
});

test('🔴 문안 계약 — 부정 꼬리표·백분위·심리 진단 약속·과학적 근거 주장이 없다', () => {
  const banned = ['헬리콥터', '방임', '상위', '%', '하위', '진단해', '검증', '심리를', '연구에 따르면', '과학적', '전문가가'];
  const texts: string[] = [];
  for (const t of PARENTING_TYPES) {
    const r = PARENTING_REPORTS[t];
    texts.push(r.label, r.headline, r.strength, r.practice, r.tonight.lead, ...r.tonight.questions, r.bridge);
  }
  for (const q of PARENTING_QUESTIONS) {
    texts.push(q.text);
    for (const o of q.options ?? []) texts.push(o.label);
  }
  for (const s of texts) for (const b of banned) assert.ok(!s.includes(b), `금지어 「${b}」: ${s}`);
});

test('「놓치기 쉬운 점」 어조 — 연습 문안에 「못한다·안 한다·문제」가 없다', () => {
  for (const t of PARENTING_TYPES) {
    const p = PARENTING_REPORTS[t].practice;
    for (const b of ['못하', '안 하', '문제', '부족한 엄마', '잘못']) assert.ok(!p.includes(b), `${t}: 「${b}」`);
  }
});

test('강점 문단은 사분면 위치와 모순되지 않는다 — 「엄마가 먼저」 유형이 기다려 준다고 말하지 않는다', () => {
  for (const t of ['care', 'effort'] as const) assert.ok(!PARENTING_REPORTS[t].strength.includes('기다려'), `${t} 강점이 자율을 주장한다`);
  for (const t of ['effort', 'autonomy'] as const) assert.ok(!PARENTING_REPORTS[t].strength.includes('대화도'), `${t} 강점이 대화를 주장한다`);
});

test('총점 = 역채점 반영 16문항 합 · 16~80', () => {
  assert.equal(parentingTotalScore(answersBy(1)), PTEST_SCORE_MIN);
  assert.equal(parentingTotalScore(answersBy(5)), PTEST_SCORE_MAX);
  assert.equal(parentingTotalScore(answersBy(3)), 48);
  assert.equal(parentingTotalScore({}), 48);
});

test('🔴 생성 단계(총점·문항·축)는 서버 화이트리스트와 같은 범위 — 어긋나면 조용한 400', () => {
  assert.equal(PTEST_SCORE_STAGES.length, 65);
  assert.equal(PTEST_SCORE_STAGES[0], 'ptest_score_16');
  assert.equal(PTEST_SCORE_STAGES[64], 'ptest_score_80');
  assert.equal(ptestScoreStage(48), 'ptest_score_48');
  assert.equal(ptestScoreStage(999), 'ptest_score_80');
  assert.equal(PTEST_ITEM_STAGES.length, 80);
  assert.equal(ptestItemStage('s1', 4), 'ptest_item_s1_4');
  assert.equal(PTEST_AXIS_STAGES.length, 50);
  assert.equal(ptestAxisStage('lead', answersBy(5)), 'ptest_lead_30');
  assert.equal(ptestAxisStage('talk', answersBy(1)), 'ptest_talk_6');
  const server = readFileSync('supabase/functions/_shared/clientFunnelStages.ts', 'utf8');
  assert.ok(server.includes(`PTEST_SCORE_MIN = ${PTEST_SCORE_MIN}`), '서버 총점 하한이 다르다');
  assert.ok(server.includes(`PTEST_SCORE_MAX = ${PTEST_SCORE_MAX}`), '서버 총점 상한이 다르다');
  assert.ok(server.includes('PTEST_AXIS_MIN = 6') && server.includes('PTEST_AXIS_MAX = 30'), '서버 축 범위가 다르다');
  for (const q of PARENTING_QUESTIONS) assert.ok(server.includes(`"${q.id}"`), `서버 문항 id 목록에 ${q.id} 없음`);
  assert.ok(server.includes('...PTEST_SCORE_STAGES, ...PTEST_ITEM_STAGES, ...PTEST_AXIS_STAGES'), '서버가 생성 단계를 받지 않는다');
  assert.ok(server.includes('"ptest_fit_yes"') && server.includes('"ptest_fit_no"'), '맞아요/아니에요 단계 없음');
});

test('🔴 상위 % = (나보다 높은 사람 + 나) / (전체 + 1) 올림 — 1등은 0%가 아니고 꼴찌는 100%', () => {
  const dist = { '30': 10, '40': 10, '50': 10 };
  assert.equal(ptestSampleSize(dist), 30);
  assert.equal(ptestTopPercent(80, dist), 4);
  assert.equal(ptestTopPercent(50, dist), 4);
  assert.equal(ptestTopPercent(45, dist), 36);
  assert.equal(ptestTopPercent(16, dist), 100);
  assert.equal(ptestTopPercent(80, {}), 100);
  assert.ok(PTEST_MIN_SAMPLE >= 30);
});

test('분포의 이상한 키·음수는 무시한다 — 서버 응답을 그대로 믿지 않는다', () => {
  const dist = { '50': 20, abc: 5, '40': -3, '45': 15 } as unknown as Record<string, number>;
  assert.equal(ptestSampleSize(dist), 35);
  assert.equal(ptestTopPercent(45, dist), 59);
});
