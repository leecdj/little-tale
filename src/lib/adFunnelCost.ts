/**
 * adFunnelCost.ts — «광고별 단계당 광고비» 표의 계산. 순수 모듈(`node --test` 그물 안).
 *
 * [2026-10-13 편집장 «광고로 들어와 결제창까지 오는 데 1명당 얼마 들었나 — cost per 결제창, cost per 동화책…
 *  퍼널별로 표로 쭉, 광고별 성과도 한눈에»]
 *
 * 줄 = 퍼널 단계(광고 노출 → … → 결제 완료), 칸 = 광고(링크 꼬리표 `?src=` 하나 = 한 칸) + 맨 앞 «광고 전체».
 * 칸마다: 그 단계까지 온 사람 수 · 1명 오는 데 든 광고비(= 그 광고 광고비 ÷ 사람 수) · 앞 단계에서 넘어온 비율.
 *
 * - 노출·클릭은 메타 숫자, 방문부터는 우리 기록(세션 1회 단계 — `admin_source_funnel`).
 * - 사람이 0이면 비용은 «—»(0원이 아니다).
 * - «광고 전체»의 광고비 = 쓴 돈 전부(꼬리표 없는 광고 포함) — 우리 기록과 못 이은 돈도 빼지 않는다(덜 들어 보이지 않게).
 */
import type { AdInfo, MetaAdRow } from './metaAdsClient';
import type { SourceFunnelRow } from './sourceFunnel';

export type StageKey =
  | 'impressions' | 'clicks' | 'visits' | 'cta' | 'start' | 'quick_ready' | 'paywall' | 'pay_started' | 'paid';

export interface StageDef { key: StageKey; label: string; hint: string; meta?: boolean }

export const AD_FUNNEL_STAGES: readonly StageDef[] = [
  { key: 'impressions', label: '광고 노출', hint: '메타가 광고를 보여 준 횟수', meta: true },
  { key: 'clicks', label: '광고 클릭', hint: '메타가 센 링크 클릭', meta: true },
  { key: 'visits', label: '광고 방문', hint: '그 광고 꼬리표로 랜딩을 연 사람 — 메타 링크 클릭을 넘지 않게 자른다(지표 사전 adVisits)' },
  { key: 'cta', label: '만들기 버튼', hint: '«우리 아이 동화 만들기» 등 시작 버튼을 누른 사람' },
  { key: 'start', label: '1분·15분 고름', hint: '★3에서 1분·15분 중 하나를 고른 사람(«만들기 시작»=★1과 다르다 — 지표 사전 methodPicked)' },
  { key: 'quick_ready', label: '동화책 완성', hint: '1분 길에서 미리보기 책이 만들어진 사람' },
  { key: 'paywall', label: '결제창', hint: '결제 화면(1분 잠금·결제창·챗 결제벽)을 본 사람' },
  { key: 'pay_started', label: '결제 버튼', hint: '결제창에서 결제를 누른 사람' },
  { key: 'paid', label: '결제 완료', hint: '돈이 들어온 결제(건)' },
];

export interface AdColumn {
  key: string;
  /** 표 머리 — 광고 이름(여럿이면 «외 n»). */
  title: string;
  /** 메타 광고 이름들(꼬리표 하나에 광고가 여럿일 수 있다). */
  names: string[];
  /** 첫 광고의 소재 정보·캠페인·광고 세트 — 무슨 광고인지 보여 줄 때. */
  info: AdInfo | null;
  campaign: string;
  adset: string;
  src: string | null;
  spend: number;
  revenue: number;
  /** 우리 기록과 이어졌나(꼬리표가 방문 기록에 있었나). 아니면 방문부터는 «못 이음». */
  joined: boolean;
  /** 자르기 전 꼬리표 방문(메타 검토 접속 포함). `counts.visits`는 메타 링크 클릭으로 자른 «광고 방문»이다. */
  rawVisits?: number;
  counts: Record<StageKey, number>;
}

const zero = (): Record<StageKey, number> =>
  ({ impressions: 0, clicks: 0, visits: 0, cta: 0, start: 0, quick_ready: 0, paywall: 0, pay_started: 0, paid: 0 });

function ours(s: SourceFunnelRow, c: Record<StageKey, number>) {
  c.visits = s.visits; c.cta = s.cta; c.start = s.start; c.quick_ready = s.quick_ready ?? 0;
  c.paywall = s.paywall; c.pay_started = s.pay_started; c.paid = s.paid;
}

/**
 * 광고 방문 자르기(지표 사전 adVisits) — 셋으로 가른다:
 *   ① 아직 안 나간 광고(광고비·노출 0) → 방문 전부가 메타 검토·미리보기 → 0
 *   ② 나갔고 메타가 링크 클릭을 셌다 → min(방문, 클릭)
 *   ③ 나갔는데 링크 클릭이 0으로 온다(목표에 따라 메타가 링크 클릭을 안 줄 때) → 자르지 않는다
 * [2026-10-13 편집장 «한국어 시절 광고비 6만 원인데 방문 0명 — 이거 아니잖아»] ③을 «클릭 0 → 방문 0»으로 잘랐었다.
 */
export function capAdVisits(visits: number, spend: number, impressions: number, clicks: number): number {
  if (spend <= 0 && impressions <= 0) return 0;
  if (clicks > 0) return Math.min(visits, clicks);
  return visits;
}

/** 광고 칸들 — 광고비 많은 순. 맨 앞은 «광고 전체». */
export function buildAdColumns(meta: readonly MetaAdRow[], sources: readonly SourceFunnelRow[]): AdColumn[] {
  const bySrc = new Map<string, AdColumn & { names: string[] }>();
  const loose: AdColumn[] = [];
  for (const m of meta) {
    /* 돈 안 쓴 줄은 빼되, 막 켰거나 검토 중인 광고는 남긴다(관리자 «새 광고가 안 보인다»). */
    if (m.spend <= 0 && m.impressions <= 0 && !/^(ACTIVE|.*PENDING.*|IN_PROCESS|PREAPPROVED)$/.test(m.info?.status ?? '')) continue;
    if (!m.src) {
      const counts = zero(); counts.impressions = m.impressions; counts.clicks = m.clicks;
      loose.push({ key: `ad:${m.adId}`, title: m.adName, names: [m.adName], info: m.info ?? null, campaign: m.campaignName, adset: m.adsetName, src: null, spend: m.spend, revenue: 0, joined: false, counts });
      continue;
    }
    const col = bySrc.get(m.src) ?? { key: m.src, title: '', names: [], info: m.info ?? null, campaign: m.campaignName, adset: m.adsetName, src: m.src, spend: 0, revenue: 0, joined: false, counts: zero() };
    col.names.push(m.adName); col.spend += m.spend;
    col.counts.impressions += m.impressions; col.counts.clicks += m.clicks;
    bySrc.set(m.src, col);
  }
  for (const s of sources) {
    const col = bySrc.get(s.source);
    if (!col) continue;
    ours(s, col.counts); col.revenue = s.revenue; col.joined = true;
    /* [2026-10-13 지표 사전 adVisits] 광고 방문 = min(꼬리표 방문, 메타 링크 클릭) — 게시 전 메타 검토 접속을 뺀다. */
    col.rawVisits = s.visits; col.counts.visits = capAdVisits(s.visits, col.spend, col.counts.impressions, col.counts.clicks);
  }
  const cols: AdColumn[] = [...bySrc.values()].map(({ names, ...c }) => ({
    ...c, names, title: names.length > 1 ? `${names[0]} 외 ${names.length - 1}` : names[0] ?? c.key,
  }));
  const all = [...cols, ...loose].sort((a, b) => b.spend - a.spend);
  if (all.length === 0) return [];
  const total: AdColumn = { key: '__all', title: '광고 전체', names: [], info: null, campaign: '', adset: '', src: null, spend: 0, revenue: 0, joined: all.some((c) => c.joined), counts: zero() };
  for (const c of all) {
    total.spend += c.spend; total.revenue += c.revenue;
    for (const st of AD_FUNNEL_STAGES) total.counts[st.key] += c.counts[st.key];
  }
  return [total, ...all];
}

/** 1명(노출은 1,000번) 오는 데 든 광고비 — 분모 0이면 null. */
export function costPer(col: AdColumn, key: StageKey): number | null {
  const n = col.counts[key];
  if (n <= 0 || col.spend <= 0) return null;
  return key === 'impressions' ? Math.round((col.spend / n) * 1000) : Math.round(col.spend / n);
}

/** 앞 단계에서 넘어온 비율(%) — 첫 단계·앞 단계 0이면 null. */
export function stepRate(col: AdColumn, index: number): number | null {
  if (index <= 0) return null;
  const prev = col.counts[AD_FUNNEL_STAGES[index - 1].key];
  const cur = col.counts[AD_FUNNEL_STAGES[index].key];
  if (prev <= 0) return null;
  return Math.round((cur / prev) * 1000) / 10;
}
