/**
 * adTestPeriods.ts — 관리자 «광고» 탭의 계산. **순수**(`node --test` 그물 안).
 *
 * [2026-10-13 편집장 «데이터 다 지우고 지금부터 — 지표부터 정의하고 모든 걸 추적, 중복·불필요 섹션 없애기»]
 * 10/13 리셋 뒤 한 기간만 본다(테스트 고르기 없음). 광고 = 지금 광고(`isCurrentAd`), 방문 = 지표 사전 adVisits,
 * 퍼널 큰 % = 광고 방문 대비(ofVisits) · 작은 글씨 = 앞 단계 대비(stepPass).
 */
import { capAdVisits, type AdColumn, type StageKey } from './adFunnelCost.ts';
import { groupByLanding, isLiveStatus, type TestCombo } from './adTests.ts';

/**
 * 꼬리표 세대 — `t8a`·`t8ib` → 8. 광고를 새로 걸 때마다 숫자를 올리는 규칙(t6 → t7 → t8)이라 «언제 건 광고인가»를 이름보다 정확히 말한다.
 */
export const tagGen = (src: string | null): number | null => { const m = /^t(\d+)/.exec(src ?? ''); return m ? Number(m[1]) : null; };
/** 첫 영어 광고 세대 — 10/13 리셋(측정 시작) 뒤에 건 광고. */
export const CURRENT_GEN = 8;
/**
 * 지금 광고인가 — 꼬리표 t8 이상 · 이름에 L10~L12(리셋 뒤 랜딩) · 지금 켜짐/검토 중.
 * [2026-10-13 편집장 «지금까지 데이터 다 지우고 지금부터»] 리셋 날 메타 광고비는 하루 단위라 그날 오전 옛 광고 돈이 섞인다 — 옛 광고는 빼고 본다.
 */
export const isCurrentAd = (c: TestCombo): boolean =>
  (tagGen(c.col.src) ?? 0) >= CURRENT_GEN || ['L10', 'L11', 'L12'].includes(c.landing) || isLiveStatus(c.col.info?.status);

/** 판정 기준 — 광고 하나당 방문 이만큼 모이기 전엔 «아직 판단 이름». */
export const VERDICT_MIN_VISITS = 100;





/**
 * 🔴 **광고 방문의 정의**(2026-10-13 편집장 «t8 광고는 게시도 안 했는데 방문 20 — 데이터가 다 꼬였다, 정의부터»).
 * 우리 기록은 «광고 꼬리표(?src=) + 메타 클릭 표시(fbclid)가 붙은 첫 화면»을 광고 방문으로 셌다. 그런데 메타 **검토·미리보기**
 * 접속도 fbclid를 단다 — 게시 전 광고에 방문이 쌓였다(머묾 100% · 버튼 0 = 사람이 아닌 모양).
 * 그래서 광고 방문 = min(우리 방문, 메타가 센 링크 클릭). 메타 클릭이 0이면 광고 방문도 0이고, 넘친 만큼은 «검토·미리보기 방문»으로 따로 보인다.
 */
export function adVisitsOf(col: AdColumn): { ad: number; pre: number } {
  const raw = col.rawVisits ?? col.counts.visits;
  const ad = capAdVisits(raw, col.spend, col.counts.impressions, col.counts.clicks);
  return { ad, pre: raw - ad };
}

export interface AdjCombo extends TestCombo {
  /** 메타 클릭을 넘어선 방문(검토·미리보기 추정) — 숫자에선 뺐다. */
  pre: number;
}

/** 지금 광고(`isCurrentAd`)만 — 방문은 지표 사전 adVisits로 고친 값. 광고비 많은 순. */
export function currentCombos(cols: readonly AdColumn[]): AdjCombo[] {
  return groupByLanding(cols).flatMap((g) => g.combos).filter(isCurrentAd).sort((a, b) => b.col.spend - a.col.spend).map((c) => {
    const v = adVisitsOf(c.col);
    return { ...c, pre: v.pre, col: { ...c.col, counts: { ...c.col.counts, visits: v.ad } } };
  });
}

export type FunnelKey = Extract<StageKey, 'visits' | 'cta' | 'start' | 'quick_ready' | 'paywall' | 'paid'>;
export const TEST_FUNNEL: readonly { key: FunnelKey; label: string }[] = [
  { key: 'visits', label: '광고 방문' },
  { key: 'cta', label: '만들기 버튼' },
  { key: 'start', label: '1분·15분 고름' },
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
  const counts = { visits: 0, cta: 0, start: 0, quick_ready: 0, paywall: 0, paid: 0 } as Record<FunnelKey, number>;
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

export interface FunnelStep {
  key: FunnelKey; label: string; value: number;
  /** 방문 대비(%) — 큰 숫자는 늘 이것(지표 사전 ofVisits). 방문 0이면 null. 소수 한 자리. */
  ofVisits: number | null;
  /** 앞 단계 대비 넘어온 비율(%) — 작은 글씨로만(stepPass). 첫 단계·앞 0이면 null. */
  pass: number | null;
  worst: boolean;
}

/** 퍼널 단계 + 가장 많이 그만두는 단계(앞 단계가 `minBase`명 이상일 때만 짚는다 — 적은 숫자는 소음). */
export function funnelSteps(counts: Record<FunnelKey, number>, minBase = 10): FunnelStep[] {
  const steps: FunnelStep[] = TEST_FUNNEL.map((s, i) => {
    const prev = i > 0 ? counts[TEST_FUNNEL[i - 1].key] : 0;
    const v = counts[s.key];
    const base = counts.visits;
    return { key: s.key, label: s.label, value: v, ofVisits: base > 0 ? Math.round((v / base) * 1000) / 10 : null, pass: i > 0 && prev > 0 ? Math.min(100, Math.round((v / prev) * 100)) : null, worst: false };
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


