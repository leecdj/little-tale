/**
 * adTestPeriods.ts — 관리자 «지금 테스트»·«테스트 비교»의 단위. **순수**(`node --test` 그물 안).
 *
 * [2026-10-13 편집장 «어드민이 보기 어렵다 — 모든 정보가 섞여 있다. 실제 마케팅 대시보드처럼 쉽고 직관적으로»]
 * 날짜로 자르면 옛 랜딩·옛 광고·테스트 방문이 한 화면에 섞인다. 광고 대시보드들(메타 «결과 1개당 비용» ·
 * Triple Whale 요약 한 장 · Amplitude 묶음별 퍼널)처럼 **무엇을 시험 중인지**를 먼저 고르고, 그 안에서
 * 숫자 넷 + 퍼널 하나 + 켜진 광고만 본다.
 *
 * 테스트 = 랜딩 버전 하나가 기본으로 걸려 있던 기간 × 그 랜딩 이름(L번호)을 단 광고들.
 * 숫자는 우리 DB가 **하루(UTC) 단위**로 쌓으므로 기간도 하루 단위로 당겨 오고, 광고 꼬리표(?src=)로 거른다 —
 * 같은 날 다른 테스트의 방문은 꼬리표가 달라 섞이지 않는다.
 */
import type { AdColumn, StageKey } from './adFunnelCost';
import { groupByLanding, type TestCombo } from './adTests.ts';

export interface TestPeriod {
  id: string;
  /** 광고 이름의 L번호(`adTests.ts` 랜딩 버전) — 이 테스트에 묶이는 광고. */
  landing: string;
  label: string;
  /** 시작·끝(한국 시각 ISO). 끝이 null이면 진행 중. */
  from: string;
  to: string | null;
  note: string;
}

/** 새 테스트(랜딩 교체·광고 새로 켬)를 시작하면 맨 앞에 한 줄 — Claude가 랜딩을 바꿀 때 같이 적는다. */
export const TESTS: readonly TestPeriod[] = [
  { id: 'L10', landing: 'L10', label: 'L10 영어 랜딩', from: '2026-10-13T17:29:00+09:00', to: null, note: '엄마표 영어 메인 · 새 광고 켠 시각부터' },
  { id: 'L7', landing: 'L7', label: 'L7 가치 랜딩', from: '2026-10-12T23:45:00+09:00', to: '2026-10-13T16:30:00+09:00', note: '«잔소리 대신» · 대화 카드 · 1분 주황 카드' },
  { id: 'L6', landing: 'L6', label: 'L6 · T6 광고', from: '2026-10-12T21:20:00+09:00', to: '2026-10-12T23:45:00+09:00', note: '광고 첫 줄을 랜딩 맨 위에 · 클릭 0 → 랜딩 개편' },
];

/** 판정 기준 — 광고 하나당 방문 이만큼 모이기 전엔 «아직 판단 이름». */
export const VERDICT_MIN_VISITS = 100;

const utcDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** 테스트가 걸친 날(UTC, 우리 집계·메타 모두 이 단위). 진행 중이면 오늘까지. */
export function testDayRange(t: TestPeriod, now: Date = new Date()): { from: string; to: string } {
  const from = utcDay(Date.parse(t.from));
  const to = t.to ? utcDay(Date.parse(t.to)) : utcDay(now.getTime());
  return { from, to: to < from ? from : to };
}

/** 한국 시각 «10/13 17:29» 꼴. */
export function kstLabel(iso: string): string {
  const d = new Date(Date.parse(iso) + 9 * 3600_000);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

export function periodLabel(t: TestPeriod): string {
  return t.to ? `${kstLabel(t.from)} ~ ${kstLabel(t.to)}` : `${kstLabel(t.from)} ~ 진행 중`;
}

/**
 * 🔴 **광고 방문의 정의**(2026-10-13 편집장 «t8 광고는 게시도 안 했는데 방문 20 — 데이터가 다 꼬였다, 정의부터»).
 * 우리 기록은 «광고 꼬리표(?src=) + 메타 클릭 표시(fbclid)가 붙은 첫 화면»을 광고 방문으로 셌다. 그런데 메타 **검토·미리보기**
 * 접속도 fbclid를 단다 — 게시 전 광고에 방문이 쌓였다(머묾 100% · 버튼 0 = 사람이 아닌 모양).
 * 그래서 광고 방문 = min(우리 방문, 메타가 센 링크 클릭). 메타 클릭이 0이면 광고 방문도 0이고, 넘친 만큼은 «검토·미리보기 방문»으로 따로 보인다.
 */
export function adVisitsOf(col: AdColumn): { ad: number; pre: number } {
  const raw = col.counts.visits;
  const ad = Math.min(raw, Math.max(0, col.counts.clicks));
  return { ad, pre: raw - ad };
}

export interface AdjCombo extends TestCombo {
  /** 메타 클릭을 넘어선 방문(검토·미리보기 추정) — 숫자에선 뺐다. */
  pre: number;
}

/** 이 테스트에 묶이는 광고(광고 이름의 L번호 기준) — 방문은 위 정의로 고친 값. */
export function combosOf(cols: readonly AdColumn[], t: TestPeriod): AdjCombo[] {
  const combos = groupByLanding(cols).find((g) => g.landing === t.landing)?.combos ?? [];
  return combos.map((c) => {
    const v = adVisitsOf(c.col);
    return { ...c, pre: v.pre, col: { ...c.col, counts: { ...c.col.counts, visits: v.ad } } };
  });
}

export type FunnelKey = Extract<StageKey, 'visits' | 'cta' | 'quick_ready' | 'paywall' | 'paid'>;
export const TEST_FUNNEL: readonly { key: FunnelKey; label: string }[] = [
  { key: 'visits', label: '방문' },
  { key: 'cta', label: '만들기 버튼' },
  { key: 'quick_ready', label: '책 완성' },
  { key: 'paywall', label: '결제창' },
  { key: 'paid', label: '결제' },
];

export interface TestSummary {
  ads: number;
  /** 메타 클릭을 넘어선 방문 합(검토·미리보기 추정) — 아래 숫자엔 안 들어간다. */
  preVisits: number;
  liveAds: number;
  spend: number;
  revenue: number;
  counts: Record<FunnelKey, number>;
  perVisit: number | null;
  perPaywall: number | null;
  perPaid: number | null;
  /** 꼬리표가 방문 기록과 이어진 광고가 하나라도 있나 — 없으면 우리 숫자 0은 «못 이음»이다. */
  joined: boolean;
}

const per = (spend: number, n: number) => (n > 0 && spend > 0 ? Math.round(spend / n) : null);

export function summarize(combos: readonly AdjCombo[]): TestSummary {
  const counts = { visits: 0, cta: 0, quick_ready: 0, paywall: 0, paid: 0 } as Record<FunnelKey, number>;
  let spend = 0, revenue = 0, liveAds = 0, joined = false, preVisits = 0;
  for (const c of combos) {
    preVisits += c.pre;
    spend += c.col.spend; revenue += c.col.revenue;
    if (c.col.info?.status === 'ACTIVE') liveAds += 1;
    if (c.col.joined) joined = true;
    for (const s of TEST_FUNNEL) counts[s.key] += c.col.counts[s.key] ?? 0;
  }
  return {
    ads: combos.length, preVisits, liveAds, spend, revenue, counts, joined,
    perVisit: per(spend, counts.visits), perPaywall: per(spend, counts.paywall), perPaid: per(spend, counts.paid),
  };
}

export interface FunnelStep { key: FunnelKey; label: string; value: number; /** 앞 단계 대비 넘어온 비율(%) — 첫 단계·앞 0이면 null. */ pass: number | null; worst: boolean }

/** 퍼널 단계 + 가장 많이 그만두는 단계(앞 단계가 `minBase`명 이상일 때만 짚는다 — 적은 숫자는 소음). */
export function funnelSteps(counts: Record<FunnelKey, number>, minBase = 10): FunnelStep[] {
  const steps: FunnelStep[] = TEST_FUNNEL.map((s, i) => {
    const prev = i > 0 ? counts[TEST_FUNNEL[i - 1].key] : 0;
    const v = counts[s.key];
    return { key: s.key, label: s.label, value: v, pass: i > 0 && prev > 0 ? Math.min(100, Math.round((v / prev) * 100)) : null, worst: false };
  });
  let wi = -1, wl = -1;
  steps.forEach((s, i) => {
    if (i === 0 || s.pass == null) return;
    if (steps[i - 1].value < minBase) return;
    const lost = 100 - s.pass;
    if (lost > wl) { wl = lost; wi = i; }
  });
  if (wi > 0 && wl > 0) steps[wi].worst = true;
  return steps;
}

export type Verdict =
  | { state: 'no_ads' }
  | { state: 'wait'; fewest: number; adName: string }
  | { state: 'ready'; worst: FunnelStep | null };

/** 한 줄 판정 — 켜진(없으면 전체) 광고 중 방문이 가장 적은 광고가 기준을 넘었나. */
export function verdictOf(combos: readonly TestCombo[], steps: readonly FunnelStep[], min = VERDICT_MIN_VISITS): Verdict {
  if (combos.length === 0) return { state: 'no_ads' };
  const live = combos.filter((c) => c.col.info?.status === 'ACTIVE');
  const pool = live.length > 0 ? live : combos;
  const fewest = pool.reduce((a, c) => (c.col.counts.visits < a.col.counts.visits ? c : a), pool[0]);
  if (fewest.col.counts.visits < min) return { state: 'wait', fewest: fewest.col.counts.visits, adName: fewest.col.names[0] ?? fewest.creative };
  return { state: 'ready', worst: steps.find((s) => s.worst) ?? null };
}

/** 앞 테스트 대비 변화(%) — 둘 다 있을 때만. 비용이라 음수(싸짐)가 좋다. */
export function costDelta(now: number | null, before: number | null): number | null {
  if (now == null || before == null || before <= 0) return null;
  return Math.round(((now - before) / before) * 100);
}
