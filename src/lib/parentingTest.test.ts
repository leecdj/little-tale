import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import {
  AXIS_CUT,
  AXIS_EDGE,
  POLE_SCORE,
  PTEST_AXIS_MAX,
  PTEST_AXIS_MIN,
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
} from './parentingTest.ts';
import { askNames } from './childReport.ts';

/**
 * 축마다 「오른쪽 극을 고른 장면 수」로 답을 만든다 — 장면 순서대로 앞의 n 개가 오른쪽.
 * 기본은 전부 왼쪽(엄마가 먼저 · 아직 · 연습 중).
 */
function answersBy(rights: Partial<Record<ParentingAxis, number>>): ParentingAnswers {
  const out: Record<string, ParentingAnswer> = {};
  const seen: Record<ParentingAxis, number> = { lead: 0, talk: 0, empathy: 0 };
  for (const q of PARENTING_QUESTIONS) {
    out[q.id] = seen[q.axis] < (rights[q.axis] ?? 0) ? 5 : 1;
    seen[q.axis] += 1;
  }
  return out;
}

test('🔴 [결정 1-A v2] 12장면 · 주도권 5 · 마음 대화 5 · 공감 2 · id 중복 없음', () => {
  assert.equal(PARENTING_QUESTIONS.length, 12);
  assert.equal(new Set(PARENTING_QUESTIONS.map((q) => q.id)).size, 12);
  const byAxis: Record<ParentingAxis, number> = { lead: 0, talk: 0, empathy: 0 };
  for (const q of PARENTING_QUESTIONS) byAxis[q.axis]++;
  assert.deepEqual(byAxis, { lead: 5, talk: 5, empathy: 2 });
  // 한 축이 홀수라 동률이 없다 — 컷 3.0 은 평균으로 안 나온다
  assert.equal(byAxis.lead % 2, 1);
  assert.equal(byAxis.talk % 2, 1);
});

test('같은 축이 연달아 나오지 않는다 — 「같은 걸 또 묻네」 방지', () => {
  for (let i = 1; i < PARENTING_QUESTIONS.length; i++) {
    assert.notEqual(PARENTING_QUESTIONS[i].axis, PARENTING_QUESTIONS[i - 1].axis, `${i}번째와 ${i + 1}번째가 같은 축`);
  }
});

test('보기는 언제나 둘 · 극이 하나씩 · 오른쪽 극의 자리가 늘 같지 않다(정답이 안 보이게) · 장면은 두세 문장·보기는 해요체 한 문장 · 그림 파일 실재', () => {
  let rightBelow = 0;
  for (const q of PARENTING_QUESTIONS) {
    assert.equal(q.options.length, 2, `${q.id} 보기 수`);
    assert.deepEqual([...q.options.map((o) => o.pole)].sort(), ['left', 'right'], `${q.id} 극이 하나씩이 아니다`);
    if (q.options[1].pole === 'right') rightBelow += 1;
    assert.ok(q.scene.length >= 30 && q.scene.length <= 90, `${q.id} 장면 ${q.scene.length}자 — 두세 문장으로 상황이 보여야 하고(≥30) 카드에서 넘치면 안 된다(≤90)`);
    assert.ok(/[.!?…]$/.test(q.scene), `${q.id} 장면이 문장으로 끝나지 않는다`);
    for (const o of q.options) assert.ok(o.label.length >= 12 && o.label.length <= 45, `${q.id} 보기 ${o.label.length}자 — 엄마가 하는 말·행동 한 문장이어야 한다: ${o.label}`);
    for (const o of q.options) assert.ok(o.label.endsWith('요'), `${q.id} 보기가 해요체로 끝나지 않는다: ${o.label}`);
    assert.match(q.img, /^\/assets\/parenting-test\/q\d\d\.webp$/);
    assert.ok(existsSync(`public${q.img}`), `${q.img} 파일 없음`);
  }
  assert.ok(rightBelow >= 4 && rightBelow <= 8, `오른쪽 극이 아래 보기인 장면 ${rightBelow}/12 — 한쪽으로 쏠리면 자리가 정답을 말한다`);
});

test('극 점수 — 왼쪽 1 · 오른쪽 5 · 축 평균은 1·1.8·2.6·3.4·4.2·5 중 하나', () => {
  assert.deepEqual(POLE_SCORE, { left: 1, right: 5 });
  for (let n = 0; n <= 5; n++) {
    const s = parentingAxisScores(answersBy({ lead: n }));
    assert.equal(s.lead, Math.round((1 + (4 * n) / 5) * 100) / 100);
  }
});

test('안 푼 축은 3(가운데) — 빈 막대를 그리지 않는다', () => {
  const s = parentingAxisScores({});
  for (const ax of PARENTING_AXES) assert.equal(s[ax.id], 3);
});

test('🔴 [결정 1-A] 사분면 — 주도권 × 마음 대화 네 조합이 네 유형에 하나씩', () => {
  assert.equal(buildParentingResult(answersBy({ lead: 1, talk: 4 })).type, 'care');
  assert.equal(buildParentingResult(answersBy({ lead: 4, talk: 4 })).type, 'empathy');
  assert.equal(buildParentingResult(answersBy({ lead: 1, talk: 1 })).type, 'effort');
  assert.equal(buildParentingResult(answersBy({ lead: 4, talk: 1 })).type, 'autonomy');
  assert.deepEqual(PARENTING_TYPES, ['care', 'empathy', 'effort', 'autonomy']);
  assert.deepEqual(new Set(Object.values(QUADRANT).flatMap((r) => Object.values(r))), new Set(PARENTING_TYPES));
});

test('공감은 유형을 가르지 않는다 — 두 장면 다 오른쪽이어야 「따뜻한」, 하나면 안 붙는다', () => {
  const cold = buildParentingResult(answersBy({ lead: 1, talk: 4, empathy: 1 }));
  const warm = buildParentingResult(answersBy({ lead: 1, talk: 4, empathy: 2 }));
  assert.equal(cold.type, warm.type);
  assert.equal(cold.warm, false);
  assert.equal(warm.warm, true);
  assert.equal(warm.title, '따뜻한 밀착 케어형');
  assert.equal(cold.title, '밀착 케어형');
  assert.ok(WARM_MIN > 3 && WARM_MIN <= 5);
});

test('컷 3.0 은 오른쪽 극 · 3:2 (2.6·3.4) 는 경계 · 4:1 (1.8·4.2) 는 또렷 · 결정적', () => {
  assert.equal(AXIS_CUT, 3);
  assert.ok(AXIS_EDGE > 0.4 && AXIS_EDGE <= 1.2, '3:2 는 경계(0.4)이고 4:1 은 아니어야(1.2) 한다');
  assert.deepEqual(decideParentingType(parentingAxisScores(answersBy({ lead: 3, talk: 2 }))).edges, ['lead', 'talk']);
  assert.deepEqual(decideParentingType(parentingAxisScores(answersBy({ lead: 4, talk: 1 }))).edges, []);
  assert.deepEqual(decideParentingType(parentingAxisScores(answersBy({ lead: 3, talk: 5 }))).edges, ['lead']);
  const v = decideParentingType({ lead: 3, talk: 3, empathy: 3 });
  assert.equal(v.type, 'empathy');
  const a = answersBy({ lead: 2, talk: 3 });
  assert.equal(buildParentingResult(a).type, buildParentingResult(a).type);
});

test('2순위 = 경계에 더 가까운 축을 넘긴 이웃 — 가로(주도권) 또는 세로(마음 대화)', () => {
  // 주도권 2:3(2.6, 경계) · 마음 대화 5:0(5, 또렷) → 주도권을 넘긴 이웃: care ↔ empathy
  const v1 = buildParentingResult(answersBy({ lead: 2, talk: 5 }));
  assert.equal(v1.type, 'care');
  assert.equal(v1.second, 'empathy');
  // 마음 대화 3:2(3.4, 경계) · 주도권 0:5(1, 또렷) → 세로 이웃: care ↔ effort
  const v2 = buildParentingResult(answersBy({ lead: 0, talk: 3 }));
  assert.equal(v2.type, 'care');
  assert.equal(v2.second, 'effort');
  for (const t of PARENTING_TYPES) {
    const r = buildParentingResult(answersBy({ lead: t === 'care' || t === 'effort' ? 0 : 5, talk: t === 'care' || t === 'empathy' ? 5 : 0 }));
    assert.equal(r.type, t);
    assert.notEqual(r.second, t);
  }
});

test('극 비율 — 1→0% · 3→50% · 5→100%', () => {
  assert.equal(polePercent(1), 0);
  assert.equal(polePercent(3), 50);
  assert.equal(polePercent(5), 100);
  assert.equal(polePercent(3.4), 60);
});

test('유형 네 개 모두 카드 문안이 있고, 오늘 밤 이음매가 차 있고, 유형 그림 파일이 실재한다', () => {
  for (const t of PARENTING_TYPES) {
    const r = PARENTING_REPORTS[t];
    assert.ok(r.label && r.headline && r.blurb && r.strength && r.strengths.length === 3 && r.practices.length === 3, `${t} 빈 칸`);
    /* [v2] 카드 제목은 «~편이에요» — «~엄마»로 부르지 않는다. */
    assert.ok(r.headline.endsWith('편이에요'), `${t} 제목이 «~편이에요»가 아니다: ${r.headline}`);
    assert.ok(r.tonight.why.length > 10 && r.tonight.hear.length > 5, `${t} 이음매 빈 칸`);
    for (const name of ['서아', '민준', '']) {
      const n = askNames(name);
      for (const q of [r.tonight.askBook(n), r.tonight.askChild(n)]) {
        assert.ok(q.endsWith('?'), `${t} 질문이 물음표로 안 끝난다: ${q}`);
        assert.ok(!q.includes('undefined'), `${t} 이름 자리가 비었다: ${q}`);
      }
    }
    assert.equal(r.img, `/assets/parenting-test/type-${t}.webp`);
    assert.ok(existsSync(`public${r.img}`), `${r.img} 파일 없음`);
  }
});

test('🔴 문안 계약 — 부정 꼬리표·백분위·심리 진단 약속·과학적 근거 주장·괄호 인용이 없다', () => {
  /* [견본 3 회신] « » 도 쓰지 않는다 — 인용은 화면의 인용 상자로(편집장 «quote 로 대신»). */
  const banned = ['헬리콥터', '방임', '상위', '%', '하위', '진단해', '검증', '심리를', '연구에 따르면', '과학적', '전문가가', '「', '」', '『', '』', '«', '»'];
  const texts: string[] = [];
  for (const t of PARENTING_TYPES) {
    const r = PARENTING_REPORTS[t];
    const n = askNames('서아');
    texts.push(r.label, r.headline, r.blurb, r.strength, ...r.strengths.flatMap((p) => [p.lead, p.body]), ...r.practices.flatMap((p) => [p.lead, p.body]), ...r.bookPoints(n).flatMap((p) => [p.lead, p.body]), r.tonight.why, r.tonight.hear, r.tonight.askBook(n), r.tonight.askChild(n));
  }
  for (const q of PARENTING_QUESTIONS) {
    texts.push(q.scene);
    for (const o of q.options) texts.push(o.label);
  }
  for (const s of texts) for (const b of banned) assert.ok(!s.includes(b), `금지어 ${b}: ${s}`);
});

test('「놓치기 쉬운 점」 어조 — 연습 문안에 「못한다·안 한다·문제」가 없다', () => {
  for (const t of PARENTING_TYPES) {
    const p = PARENTING_REPORTS[t].practices.map((x) => x.lead + x.body).join(' ');
    for (const b of ['못하', '안 하', '문제', '부족한 엄마', '잘못']) assert.ok(!p.includes(b), `${t}: ${b}`);
  }
});

test('강점 문단은 사분면 위치와 모순되지 않는다 — 「엄마가 먼저」 유형이 기다려 준다고 말하지 않는다', () => {
  /* [2026-10-26] 화면에 나가는 강점은 strengths 셋 — 옛 strength 한 문단과 같은 계약을 건다. */
  const said = (t: (typeof PARENTING_TYPES)[number]) => [PARENTING_REPORTS[t].strength, ...PARENTING_REPORTS[t].strengths.map((p) => p.lead + p.body)].join(' ');
  for (const t of ['care', 'effort'] as const) assert.ok(!said(t).includes('기다려'), `${t} 강점이 자율을 주장한다`);
  for (const t of ['effort', 'autonomy'] as const) assert.ok(!/대화도|대화를 나누|마음을 묻/.test(said(t)), `${t} 강점이 대화를 주장한다`);
});

test('총점 = 오른쪽 극을 고른 장면 수 · 0~12', () => {
  assert.equal(PTEST_SCORE_MIN, 0);
  assert.equal(PTEST_SCORE_MAX, 12);
  assert.equal(parentingTotalScore(answersBy({})), 0);
  assert.equal(parentingTotalScore(answersBy({ lead: 5, talk: 5, empathy: 2 })), 12);
  assert.equal(parentingTotalScore(answersBy({ lead: 2, talk: 3, empathy: 1 })), 6);
  assert.equal(parentingTotalScore({}), 0);
});

test('🔴 생성 단계(총점·장면·축)는 서버 화이트리스트와 같은 범위 — 어긋나면 조용한 400', () => {
  assert.equal(PTEST_SCORE_STAGES.length, 13);
  assert.equal(PTEST_SCORE_STAGES[0], 'ptest_score_0');
  assert.equal(PTEST_SCORE_STAGES[12], 'ptest_score_12');
  assert.equal(ptestScoreStage(6), 'ptest_score_6');
  assert.equal(ptestScoreStage(999), 'ptest_score_12');
  assert.equal(PTEST_ITEM_STAGES.length, 60);
  assert.equal(ptestItemStage('q01', 5), 'ptest_item_q01_5');
  assert.equal(PTEST_AXIS_MIN, 0);
  assert.equal(PTEST_AXIS_MAX, 5);
  assert.equal(PTEST_AXIS_STAGES.length, 12);
  assert.equal(ptestAxisStage('lead', answersBy({ lead: 5 })), 'ptest_lead_5');
  assert.equal(ptestAxisStage('talk', answersBy({ lead: 5 })), 'ptest_talk_0');
  const server = readFileSync('supabase/functions/_shared/clientFunnelStages.ts', 'utf8');
  assert.ok(server.includes(`PTEST_SCORE_MIN = ${PTEST_SCORE_MIN}`), '서버 총점 하한이 다르다');
  assert.ok(server.includes(`PTEST_SCORE_MAX = ${PTEST_SCORE_MAX}`), '서버 총점 상한이 다르다');
  assert.ok(server.includes(`PTEST_AXIS_MIN = ${PTEST_AXIS_MIN}`) && server.includes(`PTEST_AXIS_MAX = ${PTEST_AXIS_MAX}`), '서버 축 범위가 다르다');
  for (const q of PARENTING_QUESTIONS) assert.ok(server.includes(`"${q.id}"`), `서버 장면 id 목록에 ${q.id} 없음`);
  const ids = server.match(/PTEST_ITEM_IDS = \[([^\]]*)\]/)?.[1].match(/"q\d\d"/g) ?? [];
  assert.equal(ids.length, PARENTING_QUESTIONS.length, '서버 장면 id 수가 다르다 — 옛 id 가 남았거나 새 id 가 빠졌다');
  assert.ok(server.includes('...PTEST_SCORE_STAGES, ...PTEST_ITEM_STAGES, ...PTEST_AXIS_STAGES'), '서버가 생성 단계를 받지 않는다');
  assert.ok(server.includes('"ptest_fit_yes"') && server.includes('"ptest_fit_no"'), '맞아요/아니에요 단계 없음');
});

test('🔴 상위 % = (나보다 높은 사람 + 나) / (전체 + 1) 올림 — 1등은 0%가 아니고 꼴찌는 100%', () => {
  const dist = { '4': 10, '7': 10, '10': 10 };
  assert.equal(ptestSampleSize(dist), 30);
  assert.equal(ptestTopPercent(12, dist), 4);
  assert.equal(ptestTopPercent(10, dist), 4);
  assert.equal(ptestTopPercent(8, dist), 36);
  assert.equal(ptestTopPercent(0, dist), 100);
  assert.equal(ptestTopPercent(12, {}), 100);
  assert.ok(PTEST_MIN_SAMPLE >= 30);
});

test('분포의 이상한 키·음수는 무시한다 — 서버 응답을 그대로 믿지 않는다', () => {
  const dist = { '10': 20, abc: 5, '7': -3, '8': 15 } as unknown as Record<string, number>;
  assert.equal(ptestSampleSize(dist), 35);
  assert.equal(ptestTopPercent(8, dist), 59);
});

test('[PR2 #4·#7] 고른 답 다시 보기 · 유형마다 이어 줄 동화 주제', async () => {
  const { parentingQuotes, PARENTING_QUESTIONS, PARENTING_REPORTS } = await import('./parentingTest.ts');
  const all5 = Object.fromEntries(PARENTING_QUESTIONS.map((q) => [q.id, 5 as const]));
  const qs = parentingQuotes(all5);
  assert.equal(qs.length, 2);
  assert.ok(qs.every((x) => x.scene.length > 3 && x.choice.length > 3));
  for (const r of Object.values(PARENTING_REPORTS)) {
    assert.ok(['adventure', 'magic', 'friendship', 'family', 'growth', 'nature'].includes(r.book.theme));
  }
});

test('[2026-10-26 Aside QA] 결과 한 줄(blurb)도 해요체 — «~다.»로 끝나는 문장이 없다', () => {
  for (const t of PARENTING_TYPES) {
    const b = PARENTING_REPORTS[t].blurb;
    assert.ok(!/(다|한다|된다|준다)\.(\s|$)/.test(b), `${t} 결과 한 줄이 반말 «~다»: ${b}`);
    assert.ok(/요\.$/.test(b), `${t} 결과 한 줄이 해요체로 끝나지 않는다: ${b}`);
  }
});
