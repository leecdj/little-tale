import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PARENTING_TYPES } from './parentingTest.ts';

/**
 * [2026-10-18 리드 마그넷] `/parenting-test` 퍼널 배선 — **producer(화면) ↔ consumer(서버 화이트리스트·계기판 라벨·쿼리)** 정합.
 *
 * 어긋나면 `track-funnel`이 **조용히 400**을 준다(2026-08-01 실사고, `funnelStageParity.test.ts`와 같은 그물).
 * 이 테스트가 지키는 질문은 편집장이 광고비를 쓰기 전에 보겠다고 한 다섯 지표 자체다 —
 * 시작률·완주율·결과 페이지 전환율이 한 칸이라도 비면 「테스트가 체험으로 이어지나」를 판정할 수 없다.
 */

const FRONT = readFileSync('src/lib/funnelClient.ts', 'utf8');
const SERVER = readFileSync('supabase/functions/_shared/clientFunnelStages.ts', 'utf8');
const PAGE = readFileSync('src/pages/ParentingTest.tsx', 'utf8');
const ADMIN = readFileSync('src/lib/adminDashboard.ts', 'utf8');
const DASHBOARD = readFileSync('docs/DASHBOARD.md', 'utf8');
const APP = readFileSync('src/App.tsx', 'utf8');

const STAGES = ['ptest_view', 'ptest_started', 'ptest_done', 'ptest_cta_clicked', ...PARENTING_TYPES.map((t) => `ptest_type_${t}`)];

test('🔴 ptest_* 여덟 단계가 프런트 타입·서버 화이트리스트·계기판 라벨 셋에 다 있다', () => {
  for (const s of STAGES) {
    assert.ok(FRONT.includes(`'${s}'`), `프런트 타입에 ${s} 없음`);
    assert.ok(SERVER.includes(`"${s}"`), `서버 화이트리스트에 ${s} 없음 — 조용한 400`);
    assert.ok(ADMIN.includes(`${s}:`), `STAGE_LABEL에 ${s} 없음`);
  }
});

test('화면이 다섯 지표의 네 단계를 실제로 쏜다(유형은 템플릿 리터럴로)', () => {
  for (const s of ['ptest_view', 'ptest_started', 'ptest_done', 'ptest_cta_clicked']) {
    assert.ok(PAGE.includes(`trackFunnel('${s}')`), `화면에 ${s} 발화 없음 — producer 0`);
  }
  assert.ok(PAGE.includes('trackFunnel(`ptest_type_${result.type}`)'), '유형 발화 없음');
});

test('DASHBOARD ⑤-1 쿼리가 네 단계와 유형 접두를 읽는다 — consumer 0이면 orphan', () => {
  for (const s of ['ptest_view', 'ptest_started', 'ptest_done', 'ptest_cta_clicked']) assert.ok(DASHBOARD.includes(`'${s}'`), `DASHBOARD에 ${s} 없음`);
  assert.ok(DASHBOARD.includes("LIKE 'ptest_type_%'"));
});

test('라우트가 있다 — 하이픈 있는 주소와 붙여 쓴 주소 둘 다', () => {
  assert.ok(APP.includes('path="/parenting-test"'));
  assert.ok(APP.includes('path="/parentingtest"'));
});

test('🔴 출처 꼬리표를 세션에 담는다 — 광고 → 테스트 → 랜딩이 같은 source 로 이어지려면', () => {
  assert.ok(PAGE.includes('captureFunnelSource(location.search)'));
});

test('연락처를 받지 않는다 — 입력 칸은 아이 이름(선택) 하나뿐 · 이메일·전화 칸·전송이 없다(처리방침 §2·LEGAL_VERSION 재동의 비용)', () => {
  const code = PAGE.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/<textarea|type="email"|type="tel"|mailto:/i.test(code));
  /* [2026-10-22 v2 D6-A] 동화 주인공 이름 칸 하나 — 세션에만 두고 서버로 안 보낸다(childReport 이름 절과 같은 키). */
  assert.equal((code.match(/<input/g) ?? []).length, 1, '입력 칸이 이름 하나보다 많다');
  assert.ok(code.includes('maxLength={CHILD_NAME_MAX}') && code.includes('saveChildName(sessionStorage'), '이름 칸이 세션 이름 규칙을 안 따른다');
  assert.ok(!/invoke\([^)]*childName|trackFunnel\([^)]*childName/.test(code), '이름이 서버 호출로 나간다');
});

test('🔴 [결정 1-A] 총점 단계·분포 읽기 — producer(화면)·writer(track-funnel 화이트리스트)·reader(parenting-test-stats) 셋이 다 있다', () => {
  assert.ok(PAGE.includes("trackFunnel(ptestScoreStage(totalScore), 'ptest_score')"), '총점 발화 없음(또는 세션 1회 키 누락)');
  /* [2026-10-22 v2 D5-A] 화면은 «상위 %»를 내렸고 분포도 더 읽지 않는다 — 읽기 함수(parenting-test-stats)는 계기판·되돌리기용으로 남는다. */
  assert.ok(!PAGE.includes("supabase.functions.invoke('parenting-test-stats'"), '[D5-A] 상위 %를 뺐는데 분포를 읽는다');
  assert.ok(FRONT.includes('`ptest_score_${number}`'), '프런트 타입에 총점 단계 없음');
  assert.ok(SERVER.includes('PTEST_SCORE_STAGES'), '서버가 총점 단계를 모른다');
  const edge = readFileSync('supabase/functions/parenting-test-stats/index.ts', 'utf8');
  assert.ok(edge.includes('.like("stage", "ptest_score_%")'), '읽기 함수가 총점 단계를 안 읽는다');
  assert.ok(edge.includes('.range('), 'PostgREST 1000행 상한 — 페이지로 읽어야 한다');
  // [검수 2차 심각] 페이지 정렬은 PK 전 컬럼 — 하나라도 빠지면 경계에서 행이 겹치거나 빠져 합계가 조용히 틀어진다.
  for (const col of ['day', 'hour', 'stage', 'source', 'variant', 'market', 'book_lang']) {
    assert.ok(edge.includes(`.order("${col}"`), `페이지 정렬에 PK 컬럼 ${col} 없음`);
  }
  assert.ok(edge.includes('cached = { at: Date.now(), body }'), 'isolate 메모리 캐시 없음 — POST라 HTTP 캐시는 효과가 없다');
  const toml = readFileSync('supabase/config.toml', 'utf8');
  assert.ok(toml.includes('[functions.parenting-test-stats]'), 'config.toml에 함수 없음 — verify_jwt 기본이 갈린다');
  assert.ok(DASHBOARD.includes("LIKE 'ptest_score_%'"), 'DASHBOARD가 분포를 읽지 않는다');
});

test('[검수 W2] 메타 픽셀이 광고 착지 경로를 허용한다 — 아니면 착지 PageView가 0', () => {
  const paths = readFileSync('src/lib/metaPixelPaths.ts', 'utf8');
  assert.ok(paths.includes("'/parenting-test'") && paths.includes("'/parentingtest'"));
});

test('🔴 [결정 1-A·2-A 품질 게이트] 장면·축·맞아요 카운터 — producer(화면)와 서버 생성 목록이 짝이 맞는다', () => {
  assert.ok(PAGE.includes('trackFunnel(ptestItemStage(q.id, v), `ptest_item_${q.id}`)'), '장면 분포 발화 없음(또는 장면당 세션 1회 키 누락)');
  assert.ok(PAGE.includes("ptestAxisStage('lead'") && PAGE.includes("ptestAxisStage('talk'"), '축 분포 발화 없음');
  assert.ok(PAGE.includes("'ptest_fit_yes' : 'ptest_fit_no', 'ptest_fit'"), '맞아요/아니에요 발화 없음');
  for (const s of ['ptest_fit_yes', 'ptest_fit_no']) {
    assert.ok(FRONT.includes(`'${s}'`) && SERVER.includes(`"${s}"`) && ADMIN.includes(`${s}:`), `${s} 세 곳 중 빠진 곳이 있다`);
  }
  for (const t of ['`ptest_item_${string}_${number}`', '`ptest_lead_${number}`', '`ptest_talk_${number}`']) assert.ok(FRONT.includes(t), `프런트 타입 ${t} 없음`);
  assert.ok(DASHBOARD.includes("LIKE 'ptest_item_%'") && DASHBOARD.includes("'ptest_fit_yes'"), 'DASHBOARD가 문항 분포·맞아요를 읽지 않는다');
});
