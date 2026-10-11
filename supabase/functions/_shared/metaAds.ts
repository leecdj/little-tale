/**
 * metaAds.ts — 메타 광고 «읽기 전용» 숫자를 우리 꼬리표(`?src=`)와 잇는 **순수** 부분.
 * [2026-10-11 편집장 «광고 이름이랑 CPM 등 다 보이게»] 광고비·노출·클릭은 메타에만 있다 — 링크 꼬리표로 우리 방문·결제와 붙인다.
 */

/** 광고 소재의 링크(또는 url_tags)에서 우리 꼬리표 `src`를 꺼낸다. 없으면 null. */
export function srcFromAd(urlTags: string | null | undefined, link: string | null | undefined): string | null {
  const pick = (q: string): string | null => {
    try {
      const v = new URLSearchParams(q.startsWith("?") ? q.slice(1) : q).get("src");
      /* 우리 방문 기록과 **같은 규칙**으로 다듬는다(`funnelClient.captureFunnelSource`: 소문자 · 영숫자만 · 12자) — 안 그러면 안 이어진다. */
      const clean = (v ?? "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12);
      return clean || null;
    } catch { return null; }
  };
  if (urlTags) { const v = pick(urlTags); if (v) return v; }
  if (link) {
    try { const u = new URL(link); const v = pick(u.search); if (v) return v; } catch { /* 링크가 URL이 아니면 건너뛴다 */ }
  }
  return null;
}

export interface MetaAdRow {
  adId: string; adName: string; adsetName: string; campaignName: string;
  src: string | null;
  spend: number; impressions: number; reach: number; clicks: number;
}

/** 파생 지표 — 분모 0이면 null(0으로 나누지 않는다). 원(KRW) 계정 기준. */
export function derived(r: Pick<MetaAdRow, "spend" | "impressions" | "clicks">) {
  const cpm = r.impressions > 0 ? Math.round((r.spend / r.impressions) * 1000) : null;
  const ctr = r.impressions > 0 ? Math.round((r.clicks / r.impressions) * 10000) / 100 : null;
  const cpc = r.clicks > 0 ? Math.round(r.spend / r.clicks) : null;
  return { cpm, ctr, cpc };
}

/** 메타 insights 한 줄(문자열 숫자)을 우리 모양으로. */
export function toRow(ins: Record<string, unknown>, srcByAd: Map<string, string | null>): MetaAdRow {
  const num = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
  const adId = String(ins.ad_id ?? "");
  return {
    adId,
    adName: String(ins.ad_name ?? ""),
    adsetName: String(ins.adset_name ?? ""),
    campaignName: String(ins.campaign_name ?? ""),
    src: srcByAd.get(adId) ?? null,
    spend: num(ins.spend),
    impressions: num(ins.impressions),
    reach: num(ins.reach),
    clicks: num(ins.inline_link_clicks),
  };
}
