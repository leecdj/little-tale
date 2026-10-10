import test from "node:test";
import assert from "node:assert/strict";
import {
  channelOf, rowBottleneck, measuredSteps, groupByChannel, startRate, type SourceFunnelRow,
} from "./sourceFunnel.ts";

const row = (source: string, p: Partial<SourceFunnelRow> = {}): SourceFunnelRow => ({
  source, visits: 0, engaged: 0, demo: 0, cta: 0, form: 0, start: 0, paywall: 0, pay_started: 0, paid: 0,
  revenue: 0, first_seen: null, ...p,
});

test("메타 광고 꼬리표는 목록·이름 규칙 둘 다로 잡힌다 — 새 소재가 조용히 「기타」로 가지 않는다", () => {
  for (const t of ["metaa", "metad", "t3sok", "t3dong", "t4abc", "metaz"]) assert.equal(channelOf(t, null), "meta", t);
  assert.equal(channelOf("igbio", null), "organic");
  assert.equal(channelOf("threads", null), "organic");
  assert.equal(channelOf("direct", null), "direct");
  assert.equal(channelOf("share", null), "share");
  assert.equal(channelOf("other", null), "other");
});

test("자동 접수된 꼬리표는 「새 꼬리표」로 뜬다 — 어느 링크인지 확인하라는 표시", () => {
  assert.equal(channelOf("kakaoch", "2026-10-09"), "new");
  assert.equal(channelOf("kakaoch", null), "other");
});

test("구멍 — 감사 실측 모양(메타 광고 방문 345 · 시작 5)에서 방문 → 시작을 지목한다", () => {
  const r = row("metaa", { visits: 345, start: 5, paywall: 3, paid: 0 });
  const d = rowBottleneck(r, measuredSteps([r]));
  assert.equal(d?.from, "방문");
  assert.equal(d?.to, "시작");
  assert.ok(d!.lostPct > 98);
});

test("🔴 배포 전이라 아무도 안 잰 칸(머묾)은 건너뛴다 — 「방문 → 머묾 100%」 가짜 구멍 방지", () => {
  const rows = [row("metaa", { visits: 100, engaged: 0, start: 10 })];
  const d = rowBottleneck(rows[0], measuredSteps(rows));
  assert.notEqual(d?.to, "머묾");
  assert.equal(d?.to, "시작");
});

test("잰 칸이면 0도 진짜 0이다 — 다른 줄에 값이 있으면 이 줄의 머묾 0은 «전원 이탈»", () => {
  const rows = [row("metaa", { visits: 100, engaged: 0, start: 0 }), row("igbio", { visits: 50, engaged: 30, start: 5 })];
  const d = rowBottleneck(rows[0], measuredSteps(rows));
  assert.equal(d?.to, "머묾");
  assert.equal(Math.round(d!.lostPct), 100);
});

test("방문 20 미만이면 구멍을 지목하지 않는다 — 표본이 얇다", () => {
  const r = row("igad", { visits: 16, start: 0 });
  assert.equal(rowBottleneck(r, measuredSteps([r])), null);
});

test("채널로 묶고 합계를 낸다 — 메타 광고 소재 넷이 한 칸으로 합쳐 읽힌다", () => {
  const g = groupByChannel([
    row("metab", { visits: 38, start: 1 }), row("metaa", { visits: 50 }), row("igbio", { visits: 154, start: 6 }),
    row("direct", { visits: 154, start: 26, paid: 4, revenue: 9900 }), row("t3sok", { visits: 120, start: 2 }),
  ]);
  assert.deepEqual(g.map((x) => x.channel), ["meta", "organic", "direct"]);
  assert.equal(g[0].total.visits, 208);
  assert.equal(g[0].total.start, 3);
  assert.deepEqual(g[0].rows.map((r) => r.source), ["t3sok", "metaa", "metab"], "채널 안은 방문 많은 순");
  assert.equal(g[2].total.revenue, 9900);
});

test("방문 → 시작 비율", () => {
  assert.equal(startRate(row("igbio", { visits: 154, start: 6 })), 3.9);
  assert.equal(startRate(row("x")), null);
});

test("[T4] 광고 한 줄 KPI — 분모는 방문, 결제창→결제만 결제창이 분모, 방문 0이면 —", async () => {
  const { adKpis } = await import("./sourceFunnel.ts");
  const k = adKpis({ source: "t4a", visits: 200, engaged: 80, demo: 10, cta: 0, form: 40, start: 20, paywall: 10, pay_started: 3,
    paid: 2, revenue: 19800, first_seen: null, quick_ready: 15 });
  assert.equal(k.engagedPct, 40); assert.equal(k.startPct, 10); assert.equal(k.bookPct, 7.5);
  assert.equal(k.paywallPct, 5); assert.equal(k.payPct, 1); assert.equal(k.paywallToPayPct, 20);
  const z = adKpis({ source: "x", visits: 0, engaged: 0, demo: 0, cta: 0, form: 0, start: 0, paywall: 0, pay_started: 0, paid: 0, revenue: 0, first_seen: null });
  assert.equal(z.startPct, null);
});

test("[Aside 2026-10-10] 광고 클릭 표시 없는 광고 꼬리표는 메타 광고 칸과 섞지 않는다", async () => {
  const { channelOf, isPaidAdTag, AD_NO_CLICK_TAG } = await import("./sourceFunnel.ts");
  assert.equal(channelOf(AD_NO_CLICK_TAG, null), "adcheck");
  for (const t of ["t4a", "t4e", "metaa", "igad"]) assert.equal(isPaidAdTag(t), true, t);
  for (const t of ["igbio", "direct", "share", "threads"]) assert.equal(isPaidAdTag(t), false, t);
});
