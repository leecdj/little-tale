import test from "node:test";
import assert from "node:assert/strict";
import { reviewVisitCount, withoutReviewVisits } from "./reviewVisits.ts";
import type { SourceFunnelRow } from "./sourceFunnel.ts";

const s = (source: string, visits: number) => ({ source, visits } as unknown as SourceFunnelRow);
const m = (src: string, clicks: number, spend = 100) => ({ adId: src, adName: src, adsetName: "", campaignName: "", src, spend, impressions: spend, reach: 0, clicks });

test("검토·미리보기 방문 = adnoclk 전부 + 광고 꼬리표의 메타 클릭 초과분 — 무료 꼬리표·직접은 안 건드림", () => {
  const sources = [s("adnoclk", 4), s("t8a", 20), s("t8b", 12), s("igbio", 30), s("direct", 50)];
  assert.equal(reviewVisitCount(sources, [m("t8a", 0, 0), m("t8b", 10)]), 4 + 20 + 2, "안 나간 t8a는 전부, t8b는 클릭 초과분");
  assert.equal(reviewVisitCount([s("t6a", 48)], [m("t6a", 0, 15000)]), 0, "나갔는데 링크 클릭이 0으로 오면 자르지 않는다");
  assert.equal(reviewVisitCount(sources, null), 4, "메타 숫자가 없으면 adnoclk만");
});

test("첫 화면·머묾에서만 빼고 0 아래로 안 내린다", () => {
  const rows = [{ stage: "landing_view", total: 100, rank: 1 }, { stage: "landing_engaged", total: 10, rank: 2 }, { stage: "landing_cta_clicked", total: 5, rank: 5 }];
  assert.deepEqual(withoutReviewVisits(rows, 26).map((r) => r.total), [74, 0, 5]);
});
