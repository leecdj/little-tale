import test from "node:test";
import assert from "node:assert/strict";
import { currentCombos, summarize, funnelSteps, verdictOf, tagGen } from "./adTestPeriods.ts";
import { buildAdColumns } from "./adFunnelCost.ts";
import type { MetaAdRow } from "./metaAdsClient.ts";
import type { SourceFunnelRow } from "./sourceFunnel.ts";

const info = (status: string) => ({ format: "video" as const, thumb: null, headline: null, body: null, link: null, lp: null, status, created: null });
const ad = (id: string, name: string, src: string, spend: number, status = "ACTIVE", clicks = 1000): MetaAdRow => ({ adId: id, adName: name, adsetName: "", campaignName: "", src, spend, impressions: spend > 0 ? 100 : 0, reach: 0, clicks, info: info(status) });
const src = (source: string, visits: number, cta: number, start: number, quick_ready: number, paywall: number, paid: number): SourceFunnelRow =>
  ({ source, visits, engaged: 0, demo: 0, cta, form: 0, start, paywall, pay_started: 0, paid, revenue: paid * 9900, first_seen: null, quick_ready });

test("지금 광고 = 꼬리표 t8 이상·켜짐 — 꺼진 옛 광고(t6·meta)는 리셋 날 광고비가 섞여도 뺀다", () => {
  assert.equal(tagGen("t8ib"), 8);
  assert.equal(tagGen("metaa"), null);
  const cols = buildAdColumns([ad("1", "엄마표 A", "t8a", 100), ad("2", "이름책", "t8ib", 50, "PAUSED"), ad("3", "T6", "t6a", 300, "PAUSED"), ad("4", "메타A", "metaa", 10, "PAUSED")], []);
  assert.deepEqual(currentCombos(cols).map((c) => c.col.src), ["t8a", "t8ib"]);
});

test("광고 방문 — 안 나간 광고는 0(검토 접속), 클릭이 오면 클릭까지, 클릭 0으로 오면 그대로", () => {
  const cols = buildAdColumns([ad("1", "a", "t8a", 0, "PENDING_REVIEW", 0), ad("2", "b", "t8b", 500, "ACTIVE", 7), ad("3", "c", "t8c", 900, "ACTIVE", 0)],
    [src("t8a", 20, 0, 0, 0, 0, 0), src("t8b", 12, 2, 1, 1, 0, 0), src("t8c", 30, 5, 2, 1, 0, 0)]);
  const combos = currentCombos(cols);
  assert.deepEqual(combos.map((c) => [c.col.src, c.col.counts.visits, c.pre]), [["t8c", 30, 0], ["t8b", 7, 5], ["t8a", 0, 20]]);
  assert.equal(summarize(combos).preVisits, 25);
});

test("합계·1명당 비용·퍼널(큰 % = 방문 대비, 작은 % = 앞 단계)·판정", () => {
  const cols = buildAdColumns([ad("1", "a", "t8a", 12000), ad("2", "b", "t8b", 6000)],
    [src("t8a", 120, 30, 25, 20, 6, 1), src("t8b", 60, 12, 10, 8, 2, 0)]);
  const combos = currentCombos(cols);
  const s = summarize(combos);
  assert.equal(s.spend, 18000);
  assert.equal(s.counts.visits, 180);
  assert.equal(s.perPaywall, 2250);
  assert.equal(s.perPaid, 18000);
  const steps = funnelSteps(s.counts);
  assert.deepEqual(steps.map((x) => x.ofVisits), [100, 23.3, 19.4, 15.6, 4.4, 0.6]);
  assert.deepEqual(steps.map((x) => x.pass), [null, 23, 83, 80, 29, 13]);
  assert.equal(steps.find((x) => x.worst)?.key, "cta");
  assert.deepEqual(verdictOf(combos, steps), { state: "wait", fewest: 60, adName: "b" });
  assert.deepEqual(verdictOf([], []), { state: "no_ads" });
});
