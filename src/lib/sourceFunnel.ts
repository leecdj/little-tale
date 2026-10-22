/**
 * sourceFunnel.ts — 「광고별로 어디서 새나」의 판정. 순수 모듈(`node --test` 그물 안).
 *
 * [2026-10-09 데이터 정합 감사] 편집장 «메타 광고로 계속 분석할 건데 GA4 수준으로 어디가 병목인지
 * 다 나와 있나». 종전 유입경로 표는 방문·책 열림·결제 셋뿐이라 **광고별로 어느 칸에서 새는지**가
 * 안 보였고, 새 소재 꼬리표는 `other`로 뭉쳐 어느 광고인지도 안 보였다.
 *
 * 여기서 정하는 것:
 *   · 꼬리표 → 채널(메타 광고 / 인스타·스레드 무료 / 직접 / 공유 / 새 꼬리표 / 기타)
 *   · 한 줄의 «가장 큰 구멍» — 차례 = 방문 → 머묾 → 시작 → 챗 결제벽 → 결제
 * 칸은 전부 «세션 1회» 단계라 서로 나눌 수 있다(`admin_source_funnel` 주석).
 */

export interface SourceFunnelRow {
  source: string; visits: number; engaged: number; demo: number; cta: number; form: number;
  start: number; paywall: number; pay_started: number; paid: number; revenue: number;
  first_seen: string | null;
  /** [2026-10-10 지시서 1-4] 1분 길 칸 — `paywall`은 이제 두 길 합(챗 결제벽 + 1분 결제창). */
  quick_chosen?: number; together_chosen?: number; quick_ready?: number; quick_paywall?: number; chat_paywall?: number;
  /** [2026-10-10 T4] 이름 적음 · 샘플 읽고 시작 · 1분 결제창에서 카카오 누름 · 새 가입. */
  name_entered?: number; demo_start?: number; kakao?: number; signup?: number;
}

export type ChannelId = 'meta' | 'adcheck' | 'organic' | 'direct' | 'share' | 'tests' | 'new' | 'other';

export const CHANNEL_LABEL: Record<ChannelId, string> = {
  meta: '메타 광고',
  adcheck: '광고 꼬리표지만 광고 클릭 표시 없음 — 메타 검토·미리보기로 추정',
  organic: '인스타·스레드 (무료)',
  direct: '직접 (꼬리표 없음)',
  share: '공유 링크',
  /** [2026-10-22 계기판 B] 꼬리표 없이 두 테스트로 들어온 방문 — 테스트 화면이 붙이는 시스템 출처(creport · ptest). */
  tests: '두 테스트 (꼬리표 없이)',
  new: '새 꼬리표 — 어느 링크인지 확인',
  other: '기타 (목록 밖·상한 초과)',
};

const CHANNEL_ORDER: readonly ChannelId[] = ['meta', 'adcheck', 'organic', 'direct', 'share', 'tests', 'new', 'other'];

/**
 * 🔴 메타 광고 꼬리표는 이 목록 **또는** 이름 규칙(`meta*`·`t숫자*`)으로 잡는다 —
 *    소재를 새로 걸 때마다 여기 고치는 걸 잊어도 「새 꼬리표」 칸이 아니라 광고 칸에 선다.
 *    규칙에 안 맞는 새 광고 꼬리표는 「새 꼬리표」로 떠서 눈에 띈다(조용히 사라지지 않는다).
 */
const META_TAGS = new Set(['metaa', 'metab', 'metac', 'metad', 't3sok', 't3dong', 'igad', 'fb']);
const ORGANIC_TAGS = new Set(['igbio', 'igstory', 'igreel', 'igdm', 'threads', 'cardnews', 'insta']);

/**
 * [2026-10-10 Aside «광고를 게시하기 전·검토 중(Preparing)인데 t4 방문이 늘었다 — 메타 검토 접속 추정»]
 * 광고 꼬리표가 붙었는데 광고 클릭 표시(`fbclid` — 메타가 실제 클릭에 붙인다)가 없는 방문은 이 꼬리표로 따로 센다.
 * 진짜 광고 손님(메타 광고 칸)과 섞지 않는다. 클라 `captureFunnelSource`가 붙인다.
 */
export const AD_NO_CLICK_TAG = 'adnoclk';
/** 돈을 내는 광고 꼬리표인가 — 메타 광고 칸과 같은 판정(`channelOf`). */
export function isPaidAdTag(source: string): boolean {
  return META_TAGS.has(source) || /^meta[a-z0-9]*$/.test(source) || /^t\d[a-z0-9]*$/.test(source);
}

export function channelOf(source: string, firstSeen: string | null): ChannelId {
  if (source === AD_NO_CLICK_TAG) return 'adcheck';
  if (META_TAGS.has(source) || /^meta[a-z0-9]*$/.test(source) || /^t\d[a-z0-9]*$/.test(source)) return 'meta';
  if (ORGANIC_TAGS.has(source)) return 'organic';
  if (source === 'direct') return 'direct';
  if (source === 'share') return 'share';
  if (source === 'creport' || source === 'ptest') return 'tests';
  if (source === 'other') return 'other';
  return firstSeen ? 'new' : 'other';
}

/** 병목을 재는 차례. 데모·폼·결제 시작은 옆 칸으로만 보여 준다(모두가 거치지 않거나 결제와 거의 같다). */
export const SOURCE_STEPS = [
  { key: 'visits', label: '방문' },
  { key: 'engaged', label: '머묾' },
  { key: 'start', label: '시작' },
  { key: 'paywall', label: '결제창' },
  { key: 'paid', label: '결제' },
] as const;
type StepKey = (typeof SOURCE_STEPS)[number]['key'];

/** 이 표본보다 방문이 적으면 구멍을 지목하지 않는다 — 방문 3명에서 «100% 그만둠»은 정보가 아니다. */
export const MIN_VISITS_FOR_VERDICT = 20;

export interface Bottleneck { from: string; to: string; lostPct: number }

/**
 * 한 줄의 가장 큰 구멍. `measured`에 없는 칸(아직 배포 전이라 전원 0인 칸)은 건너뛴다 —
 * 안 그러면 배포 첫날 「방문 → 머묾 100% 그만둠」이 모든 줄에 뜬다.
 */
export function rowBottleneck(row: SourceFunnelRow, measured: ReadonlySet<StepKey>): Bottleneck | null {
  if (row.visits < MIN_VISITS_FOR_VERDICT) return null;
  const steps = SOURCE_STEPS.filter((s) => s.key === 'visits' || measured.has(s.key));
  let worst: Bottleneck | null = null;
  for (let i = 0; i < steps.length - 1; i++) {
    const a = row[steps[i].key];
    const b = row[steps[i + 1].key];
    if (a <= 0) continue;
    const lostPct = ((a - b) / a) * 100;
    if (lostPct <= 0) continue;
    if (!worst || lostPct > worst.lostPct) worst = { from: steps[i].label, to: steps[i + 1].label, lostPct };
  }
  return worst;
}

/** 전 줄을 통틀어 값이 하나라도 있는 칸 — «잰 칸». */
export function measuredSteps(rows: readonly SourceFunnelRow[]): Set<StepKey> {
  const out = new Set<StepKey>();
  for (const s of SOURCE_STEPS) if (rows.some((r) => r[s.key] > 0)) out.add(s.key);
  return out;
}

const ZERO: Omit<SourceFunnelRow, 'source' | 'first_seen'> = {
  visits: 0, engaged: 0, demo: 0, cta: 0, form: 0, start: 0, paywall: 0, pay_started: 0, paid: 0, revenue: 0,
  quick_chosen: 0, together_chosen: 0, quick_ready: 0, quick_paywall: 0, chat_paywall: 0,
  name_entered: 0, demo_start: 0, kakao: 0, signup: 0,
};

export function sumRows(source: string, rows: readonly SourceFunnelRow[]): SourceFunnelRow {
  const t: SourceFunnelRow = { source, first_seen: null, ...ZERO };
  for (const r of rows) {
    for (const k of Object.keys(ZERO) as (keyof typeof ZERO)[]) t[k] += Number(r[k]) || 0;
  }
  return t;
}

export interface ChannelGroup { channel: ChannelId; label: string; total: SourceFunnelRow; rows: SourceFunnelRow[] }

/** 채널로 묶고, 채널 안은 방문 많은 순. 빈 채널은 내지 않는다. */
export function groupByChannel(rows: readonly SourceFunnelRow[]): ChannelGroup[] {
  const by = new Map<ChannelId, SourceFunnelRow[]>();
  for (const r of rows) {
    const c = channelOf(r.source, r.first_seen);
    by.set(c, [...(by.get(c) ?? []), r]);
  }
  return CHANNEL_ORDER.filter((c) => by.has(c)).map((c) => {
    const list = [...by.get(c)!].sort((a, b) => b.visits - a.visits || a.source.localeCompare(b.source));
    return { channel: c, label: CHANNEL_LABEL[c], total: sumRows(CHANNEL_LABEL[c], list), rows: list };
  });
}

/** 방문 → 시작 비율(%) — 랜딩의 성적표. 방문 0이면 null. */
export const startRate = (r: SourceFunnelRow): number | null =>
  r.visits > 0 ? Math.round((r.start / r.visits) * 1000) / 10 : null;

/**
 * [2026-10-10 편집장 «4일 동안 랜딩을 안 바꾼다 — 광고별로 어느 칸에서 새는지 KPI로»] 광고 한 줄의 핵심 비율.
 * 분모는 전부 **방문**이다(광고끼리 비교하려면 같은 자로 재야 한다). 단, «결제창 → 결제»만은 결제창이 분모 — 가격·결제 흐름의 자.
 * 방문 0이면 비율은 null(«—»로 적는다 · 0%로 적으면 전원 이탈로 읽힌다).
 */
export interface AdKpis {
  visits: number; paid: number; revenue: number;
  engagedPct: number | null; startPct: number | null; bookPct: number | null; paywallPct: number | null;
  payPct: number | null; paywallToPayPct: number | null;
}
const pctOf = (n: number, d: number): number | null => (d > 0 ? Math.round((n / d) * 1000) / 10 : null);
export function adKpis(r: SourceFunnelRow): AdKpis {
  return {
    visits: r.visits, paid: r.paid, revenue: r.revenue,
    engagedPct: pctOf(r.engaged, r.visits),
    startPct: pctOf(r.start, r.visits),
    bookPct: pctOf(r.quick_ready ?? 0, r.visits),
    paywallPct: pctOf(r.paywall, r.visits),
    payPct: pctOf(r.paid, r.visits),
    paywallToPayPct: pctOf(r.paid, r.paywall),
  };
}
