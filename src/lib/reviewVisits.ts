/**
 * reviewVisits.ts — 메타 검토·미리보기 방문을 «사람 방문»에서 뺀다. **순수**(`node --test` 그물 안).
 *
 * [2026-10-13 편집장 «t8은 게시도 안 했는데 방문이 떴다 — 데이터가 다 꼬였다, 정의부터»]
 * 광고 꼬리표가 붙은 방문 중 두 가지는 사람이 아니다:
 *   ① 광고 클릭 표시(fbclid)조차 없는 방문 — 이미 `adnoclk` 꼬리표로 따로 쌓인다.
 *   ② fbclid는 있지만 메타가 센 링크 클릭을 넘는 방문 — 게시 전 검토·미리보기(«지금 테스트»의 광고 방문 정의와 같다).
 * 개요·일일 점검·고객 여정·단계 상세가 **같은 방문 수**를 쓰도록 여기 한 곳에서 센다.
 */
import type { MetaAdRow } from './metaAdsClient';
import { capAdVisits } from './adFunnelCost.ts';
import { AD_NO_CLICK_TAG, isPaidAdTag, type SourceFunnelRow } from './sourceFunnel.ts';
import type { FunnelStageRow } from './funnelChain';

/** 사람이 아닌 광고 방문 수. 메타 숫자가 없으면(연결 전·실패) ①만 센다. */
export function reviewVisitCount(sources: readonly SourceFunnelRow[], meta: readonly MetaAdRow[] | null): number {
  const agg = new Map<string, { spend: number; imp: number; clicks: number }>();
  for (const m of meta ?? []) {
    if (!m.src) continue;
    const a = agg.get(m.src) ?? { spend: 0, imp: 0, clicks: 0 };
    a.spend += m.spend; a.imp += m.impressions; a.clicks += Math.max(0, m.clicks);
    agg.set(m.src, a);
  }
  let n = 0;
  for (const s of sources) {
    if (s.source === AD_NO_CLICK_TAG) { n += s.visits; continue; }
    if (meta && isPaidAdTag(s.source)) {
      const a = agg.get(s.source) ?? { spend: 0, imp: 0, clicks: 0 };
      n += s.visits - capAdVisits(s.visits, a.spend, a.imp, a.clicks);
    }
  }
  return n;
}

/** 첫 화면·10초 머묾에서 그만큼 뺀다(검토 접속은 둘 다 찍고 그 뒤로는 안 간다). 0 아래로 안 내린다. */
export const REVIEW_STAGES = ['landing_view', 'landing_engaged'] as const;
export function withoutReviewVisits(rows: readonly FunnelStageRow[], n: number): FunnelStageRow[] {
  if (n <= 0) return [...rows];
  return rows.map((r) => ((REVIEW_STAGES as readonly string[]).includes(r.stage) ? { ...r, total: Math.max(0, (Number(r.total) || 0) - n) } : r));
}
