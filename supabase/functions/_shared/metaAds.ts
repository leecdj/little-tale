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

/**
 * [2026-10-13 편집장 «광고 제목만 봐선 무슨 광고인지 모른다 — 광고 종류·랜딩 종류·소재가 한눈에»]
 * 광고 소재에서 화면에 보여 줄 것만 뽑는다. 메타 응답 모양이 소재 종류마다 달라(링크·영상·다이내믹) 여러 자리를 차례로 본다.
 */
export interface AdInfo {
  /** video 영상 · image 이미지 · carousel 여러 장 · unknown */
  format: "video" | "image" | "carousel" | "unknown";
  thumb: string | null;
  headline: string | null;
  body: string | null;
  /** 광고가 보내는 주소(우리 랜딩) — `lp`(랜딩 판)·`src`(꼬리표)를 여기서 읽는다. */
  link: string | null;
  /** 링크의 `?lp=` 값(예: "e" = 엄마표 영어 판). 없으면 null = 기본 랜딩. */
  lp: string | null;
  /** 메타의 지금 상태(ACTIVE · PAUSED · …). */
  status: string | null;
  created: string | null;
}

type Creative = {
  thumbnail_url?: string; image_url?: string; object_type?: string; video_id?: string;
  title?: string; body?: string; url_tags?: string;
  asset_feed_spec?: { titles?: { text?: string }[]; bodies?: { text?: string }[]; link_urls?: { website_url?: string }[]; videos?: unknown[] };
  object_story_spec?: {
    link_data?: { link?: string; message?: string; name?: string; child_attachments?: unknown[] };
    video_data?: { message?: string; title?: string; image_url?: string; call_to_action?: { value?: { link?: string } } };
  };
};
export type MetaAdObject = { id: string; name?: string; effective_status?: string; created_time?: string; creative?: Creative; adset?: { name?: string }; campaign?: { name?: string } };

const clip = (v: unknown, n: number): string | null => {
  if (typeof v !== "string") return null;
  const t = v.replace(/\s+/g, " ").trim();
  return t ? t.slice(0, n) : null;
};

/** 소재가 보내는 링크 — 링크 광고 · 영상 버튼 · 다이내믹 소재 순. */
export function linkOf(c: Creative | undefined): string | null {
  const spec = c?.object_story_spec;
  return spec?.link_data?.link ?? spec?.video_data?.call_to_action?.value?.link ?? c?.asset_feed_spec?.link_urls?.[0]?.website_url ?? null;
}

export function adInfoFrom(a: MetaAdObject): AdInfo {
  const c = a.creative;
  const spec = c?.object_story_spec;
  const link = linkOf(c);
  let lp: string | null = null;
  if (link) { try { lp = (new URL(link).searchParams.get("lp") ?? "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) || null; } catch { /* 링크가 URL이 아니면 기본 랜딩 */ } }
  const isVideo = !!(c?.video_id || spec?.video_data || (c?.asset_feed_spec?.videos?.length ?? 0) > 0 || c?.object_type === "VIDEO");
  const isCarousel = (spec?.link_data?.child_attachments?.length ?? 0) > 1;
  const thumb = c?.thumbnail_url ?? c?.image_url ?? spec?.video_data?.image_url ?? null;
  return {
    format: isVideo ? "video" : isCarousel ? "carousel" : c ? "image" : "unknown",
    /* 🔴 메타 이미지 주소(fbcdn)만 받는다 — 다른 곳 주소가 관리자 화면에 실리지 않게. */
    thumb: thumb && /^https:\/\/[a-z0-9.-]+\.(fbcdn\.net|facebook\.com)\//i.test(thumb) ? thumb : null,
    headline: clip(c?.title ?? spec?.link_data?.name ?? spec?.video_data?.title ?? c?.asset_feed_spec?.titles?.[0]?.text, 80),
    body: clip(c?.body ?? spec?.link_data?.message ?? spec?.video_data?.message ?? c?.asset_feed_spec?.bodies?.[0]?.text, 160),
    link: clip(link, 300),
    lp,
    status: clip(a.effective_status, 30),
    created: clip(a.created_time, 40),
  };
}

export interface MetaAdRow {
  adId: string; adName: string; adsetName: string; campaignName: string;
  src: string | null;
  spend: number; impressions: number; reach: number; clicks: number;
  info?: AdInfo | null;
}

/** 파생 지표 — 분모 0이면 null(0으로 나누지 않는다). 원(KRW) 계정 기준. */
export function derived(r: Pick<MetaAdRow, "spend" | "impressions" | "clicks">) {
  const cpm = r.impressions > 0 ? Math.round((r.spend / r.impressions) * 1000) : null;
  const ctr = r.impressions > 0 ? Math.round((r.clicks / r.impressions) * 10000) / 100 : null;
  const cpc = r.clicks > 0 ? Math.round(r.spend / r.clicks) : null;
  return { cpm, ctr, cpc };
}

/** 메타 insights 한 줄(문자열 숫자)을 우리 모양으로. */
export function toRow(ins: Record<string, unknown>, srcByAd: Map<string, string | null>, infoByAd?: Map<string, AdInfo>): MetaAdRow {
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
    info: infoByAd?.get(adId) ?? null,
  };
}

/**
 * [2026-10-13 편집장 «새 광고 켰는데 admin에서 안 보인다»] 성과(insights)는 돈을 쓴 광고만 돌려준다 —
 * 막 켰거나 검토 중인 광고는 빠진다. 그런 광고를 광고비 0인 줄로 채워 넣을 insights 모양을 만든다.
 * 켜짐·검토 중만(꺼진 옛 광고는 다시 끌어오지 않는다).
 */
export function liveAdsWithoutInsights(ads: readonly MetaAdObject[], insightAdIds: ReadonlySet<string>): Record<string, unknown>[] {
  const live = (s?: string) => s === "ACTIVE" || /PENDING|IN_PROCESS|PREAPPROVED/.test(s ?? "");
  return ads
    .filter((a) => a.id && !insightAdIds.has(a.id) && live(a.effective_status))
    .map((a) => ({ ad_id: a.id, ad_name: a.name ?? "", adset_name: a.adset?.name ?? "", campaign_name: a.campaign?.name ?? "", spend: "0", impressions: "0", reach: "0", inline_link_clicks: "0" }));
}
