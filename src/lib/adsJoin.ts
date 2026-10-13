/**
 * adsJoin.ts — 메타 광고 숫자 ↔ 우리 링크 꼬리표 숫자 잇기. «광고» 탭과 «한눈에» 한 줄 요약이 **같은 계산**을 쓴다(지표 사전 `costPerPaid`·`roas`).
 * 결제·매출은 **광고 꼬리표로 들어온 손님 것만** 센다 — 광고와 이어지지 않은 결제를 광고 성과에 넣지 않는다.
 */
import type { MetaAdRow } from "@/lib/metaAdsClient";
import type { SourceFunnelRow } from "@/lib/sourceFunnel";
import { capAdVisits } from "@/lib/adFunnelCost";

export interface Joined {
  key: string; names: string[]; src: string | null;
  /** 우리 방문 기록에 이 꼬리표가 있었나 — 없으면 0이 아니라 «못 이음». */
  joined?: boolean;
  spend: number; impressions: number; clicks: number;
  visits: number; start: number; paid: number; revenue: number;
}

export function joinRows(meta: MetaAdRow[], sources: SourceFunnelRow[]): Joined[] {
  const bySrc = new Map<string, Joined>();
  const loose: Joined[] = [];
  for (const m of meta) {
    /* 돈 안 쓴 줄은 빼되, 막 켰거나 검토 중인 광고는 남긴다(관리자 «새 광고가 안 보인다»). */
    if (m.spend <= 0 && m.impressions <= 0 && !/^(ACTIVE|.*PENDING.*|IN_PROCESS|PREAPPROVED)$/.test(m.info?.status ?? '')) continue;
    if (!m.src) {
      loose.push({ key: m.adId, names: [m.adName], src: null, spend: m.spend, impressions: m.impressions, clicks: m.clicks, visits: 0, start: 0, paid: 0, revenue: 0 });
      continue;
    }
    const j = bySrc.get(m.src) ?? { key: m.src, names: [], src: m.src, spend: 0, impressions: 0, clicks: 0, visits: 0, start: 0, paid: 0, revenue: 0 };
    j.names.push(m.adName); j.spend += m.spend; j.impressions += m.impressions; j.clicks += m.clicks;
    bySrc.set(m.src, j);
  }
  for (const s of sources) {
    const j = bySrc.get(s.source);
    /* [2026-10-13 지표 사전 adVisits] 광고 방문은 메타 링크 클릭으로 자른다 — «지금 테스트»와 같은 숫자. */
    if (j) { j.visits = j.src ? capAdVisits(s.visits, j.spend, j.impressions, j.clicks) : s.visits; j.start = s.start; j.paid = s.paid; j.revenue = s.revenue; j.joined = true; }
  }
  return [...bySrc.values(), ...loose].sort((a, b) => b.spend - a.spend);
}


export function adTotals(rows: readonly Joined[]) {
  const sum = (k: "spend" | "impressions" | "clicks" | "paid" | "revenue") => rows.reduce((a, r) => a + r[k], 0);
  const spend = sum("spend"), paid = sum("paid"), revenue = sum("revenue");
  return {
    spend, impressions: sum("impressions"), clicks: sum("clicks"), paid, revenue,
    costPerPaid: paid > 0 ? Math.round(spend / paid) : null,
    roas: spend > 0 ? Math.round((revenue / spend) * 100) : null,
  };
}
