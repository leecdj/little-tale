import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { testFunnel, testSources, testTypes, testsBySource, TEST_STEPS, type TestsFunnelRow } from './testsFunnel.ts';

/** [2026-10-22 계기판 회신 B] «두 테스트» 탭 계산 — 앞 칸은 테스트 숫자 그대로, 책 완성·결제는 그 테스트를 본 출처로만 잇는다. */
const R = (source: string, stage: string, total: number): TestsFunnelRow => ({ source, stage, total });
const rows = [
  R('creport', 'creport_view', 10), R('creport', 'creport_done', 6), R('creport', 'creport_cta_quick', 3), R('creport', 'creport_cta_clicked', 1),
  R('creport', 'creport_landed', 3), R('creport', 'quick_book_ready', 2), R('creport', 'payment_confirmed', 1),
  R('metaa', 'creport_view', 5), R('metaa', 'quick_book_ready', 4),
  R('direct', 'quick_book_ready', 50), R('direct', 'payment_confirmed', 9),
  R('ptest', 'ptest_view', 4), R('ptest', 'ptest_cta_clicked', 1), R('ptest', 'ptest_landed', 1),
  R('creport', 'creport_type_observer', 4), R('creport', 'creport_type_artist', 2), R('creport', 'creport_fit_yes', 3), R('creport', 'creport_fit_no', 1),
];

test('앞 칸은 테스트 숫자 그대로 · 책 완성·결제는 그 테스트를 본 출처만(direct 손님은 안 섞인다)', () => {
  const f = Object.fromEntries(testFunnel(rows, 'creport').map((s) => [s.key, s]));
  assert.equal(f.view.n, 15);
  assert.equal(f.cta.n, 4, '1분 + 15분 합');
  assert.equal(f.landed.n, 3);
  assert.equal(f.book.n, 6, 'creport 2 + metaa 4 — direct 50 은 안 섞인다');
  assert.equal(f.paid.n, 1);
  assert.equal(f.cta.pct, 67, '동화 버튼 ÷ 앞 칸(끝 6)');
  assert.equal(f.done.pct, null, '앞 칸(첫 장면)이 0 이면 % 를 안 그린다');
  assert.deepEqual([...testSources(rows, 'ptest')].sort(), ['ptest']);
});

test('유형 분포·맞아요 · 답이 없으면 null', () => {
  const t = testTypes(rows, 'creport');
  assert.equal(t.types.find((x) => x.key === 'observer')?.n, 4);
  assert.equal(t.fitYesPct, 75);
  assert.equal(testTypes(rows, 'ptest').fitYesPct, null);
});

test('출처별 표 — 테스트를 본 출처만, 봄 순', () => {
  const s = testsBySource(rows);
  assert.deepEqual(s.map((x) => x.source), ['creport', 'metaa', 'ptest']);
  assert.equal(s.find((x) => x.source === 'metaa')?.book, 4);
});

test('🔴 배선 — 단계는 RPC 허용 목록·프런트 타입·서버 화이트리스트·계기판 라벨에 다 있다(없으면 조용히 0)', () => {
  const sql = readFileSync('supabase/migrations/20261022140000_admin_tests_funnel.sql', 'utf8');
  const front = readFileSync('src/lib/funnelClient.ts', 'utf8');
  const server = readFileSync('supabase/functions/_shared/clientFunnelStages.ts', 'utf8');
  const admin = readFileSync('src/lib/adminDashboard.ts', 'utf8');
  for (const st of TEST_STEPS) for (const stage of [...st.stages.creport, ...st.stages.ptest]) assert.ok(sql.includes(`'${stage}'`), `RPC 허용 목록에 ${stage} 없음`);
  for (const s of ['creport_landed', 'ptest_landed', 'creport_shared', 'ptest_shared']) {
    assert.ok(front.includes(`'${s}'`) && server.includes(`"${s}"`) && admin.includes(`${s}:`), `${s} 세 곳 중 빠진 곳`);
  }
  assert.ok(server.includes('"creport", "ptest"'), '서버 출처 목록에 시스템 출처 둘이 없다 — other 로 접힌다');
  const qh = readFileSync('src/pages/QuestHome.tsx', 'utf8');
  assert.ok(qh.includes("trackFunnel(h.from === 'ptest' ? 'ptest_landed' : 'creport_landed')"), '랜딩 도착 producer 없음');
  for (const [page, src] of [['ChildReport', 'creport'], ['ParentingTest', 'ptest']] as const) {
    const code = readFileSync(`src/pages/${page}.tsx`, 'utf8');
    const a = code.indexOf('captureFunnelSource(location.search)'); const b = code.indexOf(`captureFunnelSource('?src=${src}')`);
    assert.ok(a >= 0 && b > a, `${page}: 광고 꼬리표를 먼저 잡고 그다음 시스템 출처 — 순서가 바뀌면 광고 귀속을 덮는다`);
  }
});
