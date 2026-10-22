import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHILD_TYPES } from './childReport.ts';

/**
 * [2026-10-20 · ADR-0070 → 2026-10-21 ADR-0071 무료화] `/child-report` 퍼널 배선 — **producer(화면·착지) ↔ consumer(서버 화이트리스트·계기판 라벨·
 * 관리자 RPC 허용목록·쿼리)** 정합. 어긋나면 `track-funnel` 이 조용히 400 을 주거나 RPC 가 걸러 0 으로 그린다 —
 * 그 0 위에 판정 숫자(결제 ≥3%)가 서면 안 된다. `parentingTestFunnelWiring.test.ts` 와 같은 그물.
 */
const FRONT = readFileSync('src/lib/funnelClient.ts', 'utf8');
const SERVER = readFileSync('supabase/functions/_shared/clientFunnelStages.ts', 'utf8');
const PAGE = readFileSync('src/pages/ChildReport.tsx', 'utf8');
const SUCCESS = readFileSync('src/pages/PaymentSuccess.tsx', 'utf8');
const ADMIN = readFileSync('src/lib/adminDashboard.ts', 'utf8');
const DASHBOARD = readFileSync('docs/DASHBOARD.md', 'utf8');
const RPC = readFileSync('supabase/migrations/20261020120000_admin_funnel_child_report.sql', 'utf8');
const APP = readFileSync('src/App.tsx', 'utf8');
const SHEET = readFileSync('src/components/CheckoutSheet.tsx', 'utf8');

const FUNNEL = ['creport_view', 'creport_started', 'creport_done', 'creport_paywall', 'creport_paid'];
const STAGES = [...FUNNEL, ...CHILD_TYPES.map((t) => `creport_type_${t}`), 'creport_fit_yes', 'creport_fit_no'];

test('🔴 creport_* 전 단계가 프런트 타입·서버 화이트리스트·계기판 라벨에 다 있다', () => {
  for (const s of STAGES) {
    assert.ok(FRONT.includes(`'${s}'`), `프런트 타입에 ${s} 없음`);
    assert.ok(SERVER.includes(`"${s}"`), `서버 화이트리스트에 ${s} 없음 — 조용한 400`);
    assert.ok(ADMIN.includes(`${s}:`), `STAGE_LABEL에 ${s} 없음`);
  }
});

test('🔴 관리자 RPC 허용목록이 다섯 칸을 안다 — 없으면 여정이 0으로 그려진다', () => {
  for (const s of FUNNEL) {
    assert.ok(RPC.includes(`'${s}'`), `RPC 허용목록에 ${s} 없음`);
    assert.ok(new RegExp(`WHEN '${s}'\\s+THEN \\d+`).test(RPC), `RPC 순위에 ${s} 없음`);
  }
});

test('[ADR-0071] 화면이 세 단계 + 동화 CTA 를 쏘고(유형은 템플릿), 결제 단계는 더 쏘지 않는다 — producer 0 금지', () => {
  for (const s of ['creport_view', 'creport_started', 'creport_done']) {
    assert.ok(PAGE.includes(`trackFunnel('${s}')`), `화면에 ${s} 발화 없음`);
  }
  /* [2026-10-22 v2 D4-A] 카카오 잠금을 뺐다 — 잠금 세 단계는 더 쏘지 않는다(화이트리스트·계기판엔 지난 숫자를 읽으려 남긴다). */
  for (const s of ['creport_gate_shown', 'creport_login_clicked', 'creport_unlocked']) {
    assert.ok(!PAGE.includes(`trackFunnel('${s}')`), `잠금을 뺐는데 ${s} 를 쏜다`);
  }
  assert.ok(!PAGE.includes('startKakaoForQuickPay'), '[D4-A] 결과 화면에 카카오 로그인이 남아 있다');
  assert.ok(PAGE.includes("'creport_cta_clicked' : 'creport_cta_quick'"), '책 버튼 둘(15분·1분) 발화 없음');
  assert.ok(PAGE.includes('creportTypeStage('), '유형 발화 없음');
  assert.ok(PAGE.includes("'creport_fit_yes'") && PAGE.includes("'creport_fit_no'"), '수용도 발화 없음');
  assert.ok(!PAGE.includes("trackFunnel('creport_paywall')"), '무료 리포트가 결제벽 단계를 쏜다');
  assert.ok(!PAGE.includes('CheckoutSheet'), '무료 리포트에 결제 시트가 남아 있다');
  assert.ok(PAGE.includes("CHILD_REPORT_CTA_PATH = '/'"), '[E1-A] 동화 CTA 가 기본 랜딩(직접 만드는 동화책)이 아니다');
  /* P1 기간에 결제한 세션이 돌아올 착지는 그대로 둔다(되돌리기 쉬움). */
  assert.ok(SUCCESS.includes('trackFunnel("creport_paid")'));
});

test('🔴 리드 마그넷 단계가 프런트 타입·서버 화이트리스트·계기판 라벨·DASHBOARD 쿼리에 다 있다', () => {
  for (const s of ['creport_cta_clicked', 'creport_cta_quick', 'creport_gate_shown', 'creport_login_clicked', 'creport_unlocked']) {
    assert.ok(FRONT.includes(`'${s}'`), `프런트 타입에 ${s} 없음`);
    assert.ok(SERVER.includes(`"${s}"`), `서버 화이트리스트에 ${s} 없음 — 조용한 400`);
    assert.ok(ADMIN.includes(`${s}:`), `STAGE_LABEL 에 ${s} 없음`);
    assert.ok(DASHBOARD.includes(`'${s}'`), `DASHBOARD 에 ${s} 없음 — consumer 0`);
  }
});

test('DASHBOARD ⑤-2 쿼리가 다섯 단계와 유형 접두를 읽는다 — consumer 0이면 orphan', () => {
  for (const s of FUNNEL) assert.ok(DASHBOARD.includes(`'${s}'`), `DASHBOARD에 ${s} 없음`);
  assert.ok(DASHBOARD.includes("LIKE 'creport_type_%'"));
  assert.ok(DASHBOARD.includes("product_key = 'report'"), '결제 원장 쪽 대조 쿼리 없음');
});

test('라우트 · 결제 시트는 리포트 상품을 아직 안다(P1 기간 주문 원장 호환)', () => {
  assert.ok(APP.includes('path="/child-report"'), '라우트 없음');
  assert.ok(SHEET.includes('REPORT_CHECKOUT_PRODUCT'), '시트가 리포트 상품을 모른다');
});
