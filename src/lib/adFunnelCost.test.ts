import test from "node:test";
import assert from "node:assert/strict";
import { buildAdColumns, costPer, stepRate } from "./adFunnelCost.ts";
import type { MetaAdRow } from "./metaAdsClient.ts";
import type { SourceFunnelRow } from "./sourceFunnel.ts";

const ad = (adId: string, src: string | null, spend: number, impressions: number, clicks: number): MetaAdRow => ({
  adId, adName: `광고 ${adId}`, adsetName: "", campaignName: "", src, spend, impressions, reach: 0, clicks,
});
const row = (source: string, p: Partial<SourceFunnelRow> = {}): SourceFunnelRow => ({
  source, visits: 0, engaged: 0, demo: 0, cta: 0, form: 0, start: 0, paywall: 0, pay_started: 0, paid: 0,
  revenue: 0, first_seen: null, ...p,
});

test("꼬리표 같은 광고는 한 칸으로 합치고, 맨 앞 «광고 전체»는 쓴 돈 전부를 더한다", () => {
  const cols = buildAdColumns(
    [ad("1", "t6a", 10000, 5000, 50), ad("2", "t6a", 5000, 2000, 20), ad("3", "t6m", 9000, 4000, 30), ad("4", null, 1000, 300, 2)],
    [row("t6a", { visits: 40, cta: 8, start: 5, quick_ready: 4, paywall: 3, pay_started: 1, paid: 1, revenue: 9900 }), row("t6m", { visits: 25 }), row("direct", { visits: 999 })],
  );
  assert.deepEqual(cols.map((c) => c.key), ["__all", "t6a", "t6m", "ad:4"]);
  const [all, a] = cols;
  assert.equal(all.spend, 25000);
  assert.equal(all.counts.visits, 65, "꼬리표 없는 방문(direct)은 광고 전체에 안 들어간다");
  assert.equal(a.title, "광고 1 외 1");
  assert.equal(costPer(a, "paywall"), 5000, "결제창 1명당 = 15,000 ÷ 3");
  assert.equal(costPer(a, "impressions"), 2143, "노출은 1,000번당");
  assert.equal(costPer(a, "quick_ready"), 3750);
});

test("사람이 0이면 비용은 null(«—»), 못 이은 광고는 joined=false", () => {
  const cols = buildAdColumns([ad("1", "t9x", 3000, 100, 3)], []);
  const c = cols[1];
  assert.equal(c.joined, false);
  assert.equal(costPer(c, "paid"), null);
  assert.equal(stepRate(c, 0), null);
  assert.equal(stepRate(c, 1), 3);
});

test("돈도 노출도 없는 광고는 빼고, 아무 광고도 없으면 빈 표", () => {
  assert.deepEqual(buildAdColumns([ad("1", "t1", 0, 0, 0)], [row("t1", { visits: 3 })]), []);
});
