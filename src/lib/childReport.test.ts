import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  CHILD_AXIS_CUT,
  CHILD_POLE_SCORE,
  CHILD_QUESTIONS,
  CHILD_REPORTS,
  CHILD_TYPES,
  CHILD_QUADRANT,
  CREPORT_MIN_SAMPLE,
  buildChildResult,
  childAxisScores,
  creportSampleSize,
  creportTypeShare,
  decideChildType,
  readChildAnswers,
  saveChildAnswers,
  takeChildReportPayReturn,
  markChildReportPayReturn,
  CHILD_NAME_MAX,
  childTopic,
  normalizeChildName,
  readChildName,
  saveChildName,
  type ChildAnswer,
  type ChildAnswers,
  type ChildAxis,
} from './childReport.ts';

/** 축마다 「오른쪽 극을 고른 장면 수」로 답을 만든다 — 장면 순서대로 앞의 n 개가 오른쪽. 기본은 전부 왼쪽. */
function answersBy(rights: Partial<Record<ChildAxis, number>>): ChildAnswers {
  const out: Record<string, ChildAnswer> = {};
  const seen: Record<ChildAxis, number> = { approach: 0, express: 0, focus: 0 };
  for (const q of CHILD_QUESTIONS) {
    out[q.id] = seen[q.axis] < (rights[q.axis] ?? 0) ? 5 : 1;
    seen[q.axis] += 1;
  }
  return out;
}

test('🔴 [ADR-0070] 12장면 · 새로운 것 5 · 마음 표현 5 · 몰입 2 · id 중복 없음 · 두 축은 홀수(동률 없음)', () => {
  assert.equal(CHILD_QUESTIONS.length, 12);
  assert.equal(new Set(CHILD_QUESTIONS.map((q) => q.id)).size, 12);
  const byAxis: Record<ChildAxis, number> = { approach: 0, express: 0, focus: 0 };
  for (const q of CHILD_QUESTIONS) byAxis[q.axis]++;
  assert.deepEqual(byAxis, { approach: 5, express: 5, focus: 2 });
  assert.equal(byAxis.approach % 2, 1);
  assert.equal(byAxis.express % 2, 1);
});

test('같은 축이 연달아 나오지 않는다', () => {
  for (let i = 1; i < CHILD_QUESTIONS.length; i++) {
    assert.notEqual(CHILD_QUESTIONS[i].axis, CHILD_QUESTIONS[i - 1].axis, `${i}번째와 ${i + 1}번째가 같은 축`);
  }
});

test('보기는 둘 · 극이 하나씩 · 오른쪽 극의 자리가 늘 같지 않다 · 장면마다 그림 파일이 실재한다', () => {
  let rightBelow = 0;
  for (const q of CHILD_QUESTIONS) {
    assert.equal(q.options.length, 2);
    assert.deepEqual(q.options.map((o) => o.pole).sort(), ['left', 'right'], `${q.id} 극이 하나씩이 아니다`);
    if (q.options[1].pole === 'right') rightBelow++;
    assert.ok(q.options[0].label !== q.options[1].label);
    assert.ok(existsSync(`public${q.img}`), `${q.id} 그림 없음: ${q.img}`);
  }
  assert.ok(rightBelow > 2 && rightBelow < 10, `오른쪽 극이 아래인 장면 ${rightBelow}/12 — 자리가 한쪽으로 몰렸다(정답이 보인다)`);
  assert.equal(CHILD_POLE_SCORE.left, 1);
  assert.equal(CHILD_POLE_SCORE.right, 5);
});

test('🔴 문안 계약 — 부정 꼬리표·진단 낱말·과학 근거 주장·괄호 인용·상위 n%가 없다', () => {
  const src = readFileSync(new URL('./childReport.ts', import.meta.url), 'utf8');
  // 머리주석은 금지어를 **설명**하므로 코드 본문(문안)만 본다 — 첫 export 뒤부터.
  const body = src.slice(src.indexOf('export type ChildAxis'));
  const banned = ['느린', '예민한', '산만', '문제', 'ADHD', '발달장애', '자폐', '진단', '검사 결과', '과학적', '임상', '상위 ', '하위 '];
  for (const w of banned) assert.ok(!body.includes(w), `문안에 금지어 「${w}」`);
  for (const w of ['「', '」', '『', '』']) {
    const inText = [...body.matchAll(/'([^'\\]*(?:\\.[^'\\]*)*)'/g)].some((m) => m[1].includes(w));
    assert.ok(!inText, `문안에 괄호 인용 ${w}`);
  }
});

test('사분면 — 네 모서리가 네 유형, 각자 다르다', () => {
  assert.deepEqual(new Set(CHILD_TYPES).size, 4);
  assert.equal(decideChildType({ approach: 5, express: 5, focus: 1 }).type, CHILD_QUADRANT.first.show);
  assert.equal(decideChildType({ approach: 5, express: 1, focus: 1 }).type, CHILD_QUADRANT.first.keep);
  assert.equal(decideChildType({ approach: 1, express: 5, focus: 1 }).type, CHILD_QUADRANT.watch.show);
  assert.equal(decideChildType({ approach: 1, express: 1, focus: 1 }).type, CHILD_QUADRANT.watch.keep);
  assert.equal(new Set(Object.values(CHILD_QUADRANT).flatMap((r) => Object.values(r))).size, 4);
});

test('답 → 점수 → 유형 — 3:2 는 경계로 표시되고 둘째 유형은 이웃이다', () => {
  const r = buildChildResult(answersBy({ approach: 3, express: 5, focus: 2 }));
  assert.equal(r.type, 'explorer');
  assert.ok(r.edges.includes('approach'));
  assert.equal(r.second, 'artist');
  assert.equal(r.absorbed, true);
  assert.equal(r.title, '푹 빠지는 먼저 뛰는 꼬마 탐험가');
  const s = childAxisScores(answersBy({ approach: 3 }));
  assert.ok(s.approach > CHILD_AXIS_CUT && s.approach - CHILD_AXIS_CUT <= 0.5);
  assert.equal(childAxisScores({}).approach, 3);
});

test('네 유형 문안이 다 있고 그림이 실재한다 · 오늘 밤 질문은 둘', () => {
  for (const t of CHILD_TYPES) {
    const r = CHILD_REPORTS[t];
    for (const k of ['label', 'blurb', 'strength', 'practice'] as const) assert.ok(r[k].length > 5, `${t}.${k}`);
    assert.match(r.label, /꼬마/, `${t} 유형 이름이 「[수식어] 꼬마 [캐릭터]」 공식이 아니다(편집장 결정 2-A)`);
    assert.equal(r.tonight.questions.length, 2);
    assert.ok(existsSync(`public${r.img}`), `${t} 그림 없음`);
  }
});

test('🔴 같은 유형 % — 30명 미만이면 null, 그 뒤에는 유형 분포에서만(줄 세우지 않는다)', () => {
  assert.equal(creportTypeShare('explorer', { explorer: 10, observer: 10 }), null);
  const counts = { explorer: 40, pioneer: 20, artist: 30, observer: 10 };
  assert.equal(creportSampleSize(counts), 100);
  assert.equal(creportTypeShare('explorer', counts), 40);
  assert.equal(creportTypeShare('observer', counts), 10);
  assert.equal(creportTypeShare('pioneer', { ...counts, pioneer: 0 }), 1, '0명이어도 1% 로 바닥 — 「0%」는 거짓말에 가깝다');
  assert.ok(creportSampleSize({ explorer: 40, junk: 999 }) === 40, '모르는 키는 세지 않는다');
});

test('세션 표식 — 답은 왕복을 넘어 살아남고, 손상된 값은 빈 답으로 접힌다', () => {
  const mem = new Map<string, string>();
  const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); }, removeItem: (k: string) => { mem.delete(k); } };
  const answers = answersBy({ approach: 2, express: 4 });
  saveChildAnswers(store, answers);
  assert.deepEqual(readChildAnswers(store), answers);
  store.setItem('creport_answers_v1', JSON.stringify({ c01: 5, zzz: 5, c02: 3 }));
  assert.deepEqual(readChildAnswers(store), { c01: 5 }, '모르는 장면·모르는 값은 버린다');
  store.setItem('creport_answers_v1', '{broken');
  assert.deepEqual(readChildAnswers(store), {});
  markChildReportPayReturn(store);
  assert.equal(takeChildReportPayReturn(store), true);
  assert.equal(takeChildReportPayReturn(store), false, '한 번 꺼내면 사라진다');
});

test('표본 하한은 양육 테스트와 같은 30', () => {
  assert.equal(CREPORT_MIN_SAMPLE, 30);
});

test('🔴 [결정 1-Y] 아이 이름은 선택·세션에만 — 조사는 받침으로, 비한글·빈 이름은 「우리 아이는」/「는」', () => {
  assert.equal(childTopic('민준'), '민준이는');
  assert.equal(childTopic('서아'), '서아는');
  assert.equal(childTopic(''), '우리 아이는');
  assert.equal(childTopic('  '), '우리 아이는');
  assert.equal(childTopic('Emma'), 'Emma는');
  assert.equal(normalizeChildName('  민  준\u0000 '), '민 준');
  assert.equal(normalizeChildName('가나다라마바사아자차').length, CHILD_NAME_MAX);
  const mem = new Map<string, string>();
  const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); }, removeItem: (k: string) => { mem.delete(k); } };
  saveChildName(store, ' 서아 ');
  assert.equal(readChildName(store), '서아');
  saveChildName(store, '');
  assert.equal(readChildName(store), '', '빈 이름은 지운다');
});

test('🔴 이름은 퍼널 단계로 나가지 않는다 — 단계 이름에 이름 토큰이 없다', () => {
  const src = readFileSync(new URL('./childReport.ts', import.meta.url), 'utf8');
  assert.ok(!/creport_[a-z_]*\$\{/.test(src.replace(/creport_type_\$\{t\}/g, '')), '단계 이름에 보간이 들어갔다 — 이름이 카운터로 샌다');
});

test('🔴 화면(ChildReport.tsx)이 이름을 퍼널·서버 호출 인자로 넘기지 않는다 — 세션에만 산다', () => {
  const page = readFileSync(new URL('../pages/ChildReport.tsx', import.meta.url), 'utf8');
  const calls = [...page.matchAll(/(?:trackFunnel|invoke)\(([^)]*)\)/g)].map((m) => m[1]);
  assert.ok(calls.length >= 6, `호출을 ${calls.length}건만 찾았다 — 파싱이 깨졌다`);
  for (const args of calls) {
    assert.ok(!/childName|\bname\b|childTopic/.test(args), `이름이 호출 인자에 들어갔다: ${args}`);
  }
});
