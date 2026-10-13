import test from "node:test";
import assert from "node:assert/strict";
import { TESTS, testDayRange, periodLabel, combosOf, summarize, funnelSteps, verdictOf, costDelta } from "./adTestPeriods.ts";
import { buildAdColumns } from "./adFunnelCost.ts";
import type { MetaAdRow } from "./metaAdsClient.ts";
import type { SourceFunnelRow } from "./sourceFunnel.ts";

const info = (status: string) => ({ format: "video" as const, thumb: null, headline: null, body: null, link: null, lp: null, status, created: null });
const ad = (id: string, name: string, src: string, spend: number, status = "ACTIVE", clicks = 1000): MetaAdRow => ({ adId: id, adName: name, adsetName: "", campaignName: "", src, spend, impressions: 100, reach: 0, clicks, info: info(status) });
const src = (source: string, visits: number, cta: number, quick_ready: number, paywall: number, paid: number): SourceFunnelRow =>
  ({ source, visits, engaged: 0, demo: 0, cta, form: 0, start: 0, paywall, pay_started: 0, paid, revenue: paid * 9900, first_seen: null, quick_ready });

test("테스트 목록은 최신이 먼저, 진행 중은 맨 앞 하나뿐", () => {
  assert.equal(TESTS[0].to, null);
  assert.ok(TESTS.slice(1).every((t) => t.to));
  for (let i = 1; i < TESTS.length; i++) assert.ok(TESTS[i].from < TESTS[i - 1].from);
});

test("기간은 UTC 날 — L10은 10/13 17:29 KST = 10/13 UTC부터 오늘까지", () => {
  assert.deepEqual(testDayRange(TESTS[0], new Date("2026-10-15T03:00:00Z")), { from: "2026-10-13", to: "2026-10-15" });
  assert.deepEqual(testDayRange(TESTS.find((t) => t.id === "L7")!), { from: "2026-10-12", to: "2026-10-13" });
  assert.equal(periodLabel(TESTS[0]), "10/13 17:29 ~ 진행 중");
});

test("L10 이름 광고만 묶고, 합계·1명당 비용·퍼널·판정", () => {
  const cols = buildAdColumns(
    [ad("1", "L10 · 엄마표 · t9a", "t9a", 12000), ad("2", "L10 · 이름 · t9b", "t9b", 6000), ad("3", "T6", "t6a", 9000, "PAUSED")],
    [src("t9a", 120, 30, 20, 6, 1), src("t9b", 60, 12, 8, 2, 0), src("t6a", 48, 0, 0, 0, 0)],
  );
  const combos = combosOf(cols, TESTS[0]);
  assert.equal(combos.length, 2);
  const s = summarize(combos);
  assert.equal(s.spend, 18000);
  assert.equal(s.counts.visits, 180);
  assert.equal(s.perPaywall, 2250);
  assert.equal(s.perPaid, 18000);
  const steps = funnelSteps(s.counts);
  assert.deepEqual(steps.map((x) => x.pass), [null, 23, 67, 29, 13]);
  assert.equal(steps.find((x) => x.worst)?.key, "cta"); // 결제창 8명 → 결제 단계는 표본 부족으로 안 짚는다
  const v = verdictOf(combos, steps);
  assert.deepEqual(v, { state: "wait", fewest: 60, adName: "L10 · 이름 · t9b" });
  assert.equal(costDelta(2250, 3000), -25);
  assert.equal(costDelta(null, 3000), null);
});

test("광고가 없으면 no_ads, 다 100명 넘으면 ready", () => {
  assert.deepEqual(verdictOf([], []), { state: "no_ads" });
  const cols = buildAdColumns([ad("1", "L10 · a · t9a", "t9a", 1000)], [src("t9a", 150, 30, 20, 5, 1)]);
  const combos = combosOf(cols, TESTS[0]);
  const v = verdictOf(combos, funnelSteps(summarize(combos).counts));
  assert.equal(v.state, "ready");
});

test("광고 방문 = min(우리 방문, 메타 링크 클릭) — 게시 전 검토·미리보기 방문은 따로", () => {
  const cols = buildAdColumns([ad("1", "L10 · a · t8a", "t8a", 0, "PENDING_REVIEW", 0), ad("2", "L10 · b · t8b", "t8b", 500, "ACTIVE", 7)],
    [src("t8a", 20, 0, 0, 0, 0), src("t8b", 12, 2, 1, 0, 0)]);
  const combos = combosOf(cols, TESTS[0]);
  assert.deepEqual(combos.map((c) => [c.col.counts.visits, c.pre]), [[7, 5], [0, 20]]);
  const s = summarize(combos);
  assert.equal(s.counts.visits, 7);
  assert.equal(s.preVisits, 25);
});
