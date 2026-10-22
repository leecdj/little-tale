/**
 * testsFunnel.ts — 관리자 «두 테스트» 탭의 계산(순수 모듈). 원본 = RPC `admin_tests_funnel`(출처 × 단계 × 합계).
 *
 * [2026-10-22 계기판 회신 B · 편집장 «리포트에서 클릭하여 우리 랜딩으로 오는 것도»]
 * 테스트마다 한 줄 깔때기: 봄 → 첫 장면 → 끝 → 동화 버튼 → **랜딩 도착** → 책 완성 → 결제.
 *
 * 🔴 읽는 법(화면에도 한 줄로 적는다):
 *  - 앞 다섯 칸(봄~랜딩 도착)은 테스트 화면만 쏘는 단계라 **그 테스트의 숫자 그대로**다.
 *  - 뒤 두 칸(책 완성·결제)은 사람 단위로 못 잇는다(계측은 세션 숫자뿐, PII 0). 그래서 **그 테스트를 본 출처**
 *    (꼬리표 없이 온 creport·ptest + 테스트를 본 광고 꼬리표)의 책 완성·결제를 더한다. 광고 꼬리표 하나가
 *    랜딩과 테스트에 같이 쓰이면 그 꼬리표의 책은 둘이 섞인다 — 출처별 표에서 갈라 본다.
 *
 * 이 파일은 `node --test` 그물 안이다 — React·`@/` 별칭을 들이지 않는다.
 */
export interface TestsFunnelRow { source: string; stage: string; total: number }

export type TestId = 'creport' | 'ptest';

export const TEST_LABEL: Readonly<Record<TestId, string>> = { creport: '기질 리포트 (아이)', ptest: '양육 테스트 (엄마)' };

/** 깔때기 한 칸 — `stages` 를 더한다. `downstream` = 출처로만 이어지는 칸(책 완성·결제). */
interface StepDef { key: string; label: string; stages: Readonly<Record<TestId, readonly string[]>>; downstream?: boolean }

export const TEST_STEPS: readonly StepDef[] = [
  { key: 'view', label: '테스트 봄', stages: { creport: ['creport_view'], ptest: ['ptest_view'] } },
  { key: 'started', label: '첫 장면 답함', stages: { creport: ['creport_started'], ptest: ['ptest_started'] } },
  { key: 'done', label: '열두 장면 끝', stages: { creport: ['creport_done'], ptest: ['ptest_done'] } },
  { key: 'cta', label: '동화 버튼 누름', stages: { creport: ['creport_cta_quick', 'creport_cta_clicked'], ptest: ['ptest_cta_clicked'] } },
  { key: 'landed', label: '랜딩 도착', stages: { creport: ['creport_landed'], ptest: ['ptest_landed'] } },
  { key: 'book', label: '책 완성', stages: { creport: ['quick_book_ready', 'together_book_ready'], ptest: ['quick_book_ready', 'together_book_ready'] }, downstream: true },
  { key: 'paid', label: '결제', stages: { creport: ['payment_confirmed'], ptest: ['payment_confirmed'] }, downstream: true },
];

const VIEW: Readonly<Record<TestId, string>> = { creport: 'creport_view', ptest: 'ptest_view' };

const sumOf = (rows: readonly TestsFunnelRow[], stages: readonly string[], sources?: ReadonlySet<string>) =>
  rows.reduce((n, r) => (stages.includes(r.stage) && (!sources || sources.has(r.source)) ? n + (Number(r.total) || 0) : n), 0);

/** 그 테스트를 본 출처들 — 꼬리표 없이 온 시스템 출처(creport·ptest)는 늘 포함. */
export function testSources(rows: readonly TestsFunnelRow[], test: TestId): Set<string> {
  const s = new Set<string>([test]);
  for (const r of rows) if (r.stage === VIEW[test] && Number(r.total) > 0) s.add(r.source);
  return s;
}

export interface TestStepValue { key: string; label: string; n: number; /** 앞 칸 대비 % (첫 칸·앞 칸 0 이면 null) */ pct: number | null; downstream: boolean }

export function testFunnel(rows: readonly TestsFunnelRow[], test: TestId): TestStepValue[] {
  const sources = testSources(rows, test);
  const out: TestStepValue[] = [];
  for (const st of TEST_STEPS) {
    const n = sumOf(rows, st.stages[test], st.downstream ? sources : undefined);
    const prev = out.at(-1)?.n ?? 0;
    out.push({ key: st.key, label: st.label, n, pct: out.length && prev > 0 ? Math.round((n / prev) * 100) : null, downstream: !!st.downstream });
  }
  return out;
}

export const TYPE_LABEL: Readonly<Record<TestId, Readonly<Record<string, string>>>> = {
  creport: { explorer: '꼬마 탐험가', pioneer: '조용한 개척가', artist: '마음 예술가', observer: '깊은 관찰가' },
  ptest: { care: '밀착 케어형', empathy: '공감 대화형', effort: '최선의 노력형', autonomy: '자율 성장형' },
};

/** 유형 분포 + «맞아요» 비율(답한 사람이 0이면 null). */
export function testTypes(rows: readonly TestsFunnelRow[], test: TestId): { types: { key: string; label: string; n: number }[]; fitYesPct: number | null; fitN: number } {
  const types = Object.entries(TYPE_LABEL[test]).map(([key, label]) => ({ key, label, n: sumOf(rows, [`${test}_type_${key}`]) }));
  const yes = sumOf(rows, [`${test}_fit_yes`]);
  const no = sumOf(rows, [`${test}_fit_no`]);
  return { types, fitYesPct: yes + no > 0 ? Math.round((yes / (yes + no)) * 100) : null, fitN: yes + no };
}

/** 출처별 표 — 테스트를 하나라도 본 출처만. 봄(두 테스트 합) · 동화 버튼 · 랜딩 도착 · 책 완성 · 결제. */
export function testsBySource(rows: readonly TestsFunnelRow[]): { source: string; view: number; cta: number; landed: number; book: number; paid: number }[] {
  const bySrc = new Map<string, TestsFunnelRow[]>();
  for (const r of rows) bySrc.set(r.source, [...(bySrc.get(r.source) ?? []), r]);
  const out = [];
  for (const [source, rs] of bySrc) {
    const view = sumOf(rs, ['creport_view', 'ptest_view']);
    if (view === 0 && source !== 'creport' && source !== 'ptest') continue;
    out.push({
      source, view,
      cta: sumOf(rs, ['creport_cta_quick', 'creport_cta_clicked', 'ptest_cta_clicked']),
      landed: sumOf(rs, ['creport_landed', 'ptest_landed']),
      book: sumOf(rs, ['quick_book_ready', 'together_book_ready']),
      paid: sumOf(rs, ['payment_confirmed']),
    });
  }
  return out.sort((a, b) => b.view - a.view || a.source.localeCompare(b.source));
}
