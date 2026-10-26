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
  childSubject,
  askNames,
  childCallName,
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
  /* [E2-A] 이름은 두 단어 그대로, 「푹 빠지는」은 키워드 마지막 칸으로 옮겼다. */
  assert.equal(r.title, '꼬마 탐험가형'); /* [2026-10-26] 이름 끝에 «형» — «서아는 깊은 관찰가형» */
  assert.equal(r.keywords.at(-1), '한 번 빠지면 오래 해요');
  const s = childAxisScores(answersBy({ approach: 3 }));
  assert.ok(s.approach > CHILD_AXIS_CUT && s.approach - CHILD_AXIS_CUT <= 0.5);
  assert.equal(childAxisScores({}).approach, 3);
});

test('네 유형 문안이 다 있고 그림이 실재한다 · 오늘 밤 질문은 둘', () => {
  for (const t of CHILD_TYPES) {
    const r = CHILD_REPORTS[t];
    for (const k of ['label', 'blurb', 'strength', 'practice'] as const) assert.ok(r[k].length > 5, `${t}.${k}`);
    assert.match(r.label, /^\S+ \S+$/, `${t} 유형 이름이 두 단어가 아니다(벤치마크 회신 E2-A)`);
    assert.equal(r.keywords.length, 6, `${t} 키워드 여섯`);
    assert.equal(r.traits.length, 3); assert.equal(r.tips.length, 3);
    assert.ok(['adventure', 'magic', 'friendship', 'family', 'growth', 'nature'].includes(r.grow.theme), `${t} 이어 줄 주제가 STORY_THEMES 값이 아니다`);
    /* [견본 3 C1-A] 오늘 밤 이음매 — 왜 → 동화 질문 → 아이 질문 → 보이는 것. 이름이 있든 없든 문장이 선다. */
    assert.ok(r.tonight.why.length > 10 && r.tonight.hear.length > 5, `${t} 이음매 빈 칸`);
    for (const name of ['서아', '민준', '']) {
      const n = askNames(name);
      for (const q of [r.tonight.askBook(n), r.tonight.askChild(n)]) {
        assert.ok(q.endsWith('?'), `${t} 질문이 물음표로 안 끝난다: ${q}`);
        assert.ok(!/undefined|«|»|[「」『』]/.test(q), `${t} 질문에 빈 이름·괄호 인용: ${q}`);
      }
    }
    assert.ok(!/«|»/.test(r.tonight.why + r.tonight.hear), `${t} 이음매에 « » — 인용 상자로 대신한다`);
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

test('[견본 3] 오늘 밤 질문의 이름 꼴 — 받침으로 조사, 이름이 없으면 동화 속은 주인공 · 아이에게는 너', () => {
  const m = askNames('민준'); const s = askNames('서아'); const none = askNames('  ');
  assert.equal(m.hero('는'), '민준이는'); assert.equal(m.hero('가'), '민준이가'); assert.equal(m.you('도'), '민준이도');
  assert.equal(s.hero('는'), '서아는'); assert.equal(s.hero('가'), '서아가'); assert.equal(s.you('는'), '서아는');
  assert.equal(none.hero('는'), '주인공은'); assert.equal(none.hero('가'), '주인공이'); assert.equal(none.you('도'), '너도');
  assert.equal(childCallName('민준'), '민준이'); assert.equal(childCallName('서아'), '서아'); assert.equal(childCallName(''), '');
});

test('[패널 D1-A] 주격 — 민준이가 · 서아가 · 빈 이름은 우리 아이가', () => {
  assert.equal(childSubject('민준'), '민준이가');
  assert.equal(childSubject('서아'), '서아가');
  assert.equal(childSubject(''), '우리 아이가');
});

test('[패널 D2-A] 네 유형 모두 자주 듣는 말 / 대신 해 줄 말이 있고 괄호 인용·금지어가 없다', () => {
  for (const t of CHILD_TYPES) {
    const r = CHILD_REPORTS[t];
    for (const v of [r.oftenSaid, r.insteadSay]) {
      assert.ok(v.length > 3, t);
      assert.ok(!/[「」『』\[\]]/.test(v), `${t}: 괄호 인용`);
      assert.ok(!/느린|예민|산만|ADHD|발달|진단|검사/.test(v), `${t}: 금지어`);
    }
  }
});

test('[PR2 #4] 고른 답 다시 보기 — 기운 쪽을 고른 장면을 축마다 하나, 문장 첫 토막 + 보기', async () => {
  const { childQuotes } = await import('./childReport.ts');
  const all1 = Object.fromEntries(CHILD_QUESTIONS.map((q) => [q.id, 1 as const]));
  const qs = childQuotes(all1);
  assert.equal(qs.length, 2);
  assert.equal(qs[0].scene, '처음 간 놀이터');
  assert.equal(qs[0].choice, '손 꼭 잡고 한참 보다가 천천히 가요');
});

test('[2026-10-26 문안 깊이 판] 네 유형 모두 이런 아이 셋 · 도와주세요 셋(굵은 줄 + 설명) · 키울 마음 이유 · 왜 이 동화가 있고, 이름은 «~형»', () => {
  for (const t of CHILD_TYPES) {
    const r = CHILD_REPORTS[t];
    assert.ok(r.label.endsWith('형'), `${t} 이름이 «형»으로 안 끝난다`);
    assert.equal(r.traits.length, 3); assert.equal(r.help.length, 3); assert.equal(r.bookPoints(askNames('서아')).length, 3);
    for (const p of [...r.traits, ...r.help]) {
      assert.ok(p.lead.length > 8 && p.body.length > 40, `${t} 굵은 줄·설명이 비었거나 짧다 — ${p.lead}`);
      /* 편집장 회신: 비유 금지 — 옛 문안의 은유 낱말이 돌아오지 않게. */
      assert.ok(!/문턱|작은 문|다음 계단|다음 걸음|길을 닦|깊이가 자라/.test(p.lead + p.body), `${t}: 비유 — ${p.lead}`);
    }
    for (const v of [...r.traits.flatMap((p) => [p.lead, p.body]), ...r.help.flatMap((p) => [p.lead, p.body]), r.grow.need, r.mindWhy, ...['서아', ''].flatMap((nm) => r.bookPoints(askNames(nm)).flatMap((p) => [p.lead, p.body]))]) {
      assert.ok(v.length > 4, `${t} 빈 문안`);
      assert.ok(!/[«»「」『』%]|느린|예민|산만|ADHD|발달|진단|검사|문제|과학적|좋아져요|늘어요/.test(v), `${t}: 괄호 인용·금지어·효과 장담 — ${v}`);
    }
  }
});
