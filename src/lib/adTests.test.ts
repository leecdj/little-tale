import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseAdName, groupByLanding, landingMismatch, liveSummary, statusChanges, isLiveStatus } from "./adTests.ts";
import { buildAdColumns } from "./adFunnelCost.ts";
import type { MetaAdRow } from "./metaAdsClient.ts";

const ad = (adId: string, adName: string, src: string | null, spend: number): MetaAdRow => ({
  adId, adName, adsetName: "", campaignName: "", src, spend, impressions: 100, reach: 0, clicks: 5,
});

test("광고 이름 «L7 · 소재 · 꼬리표»에서 랜딩·소재를 읽는다 — 구분자는 · / | -", () => {
  assert.deepEqual(parseAdName("L7 · 아이가먼저 · t7a", "t7a"), { landing: "L7", creative: "아이가먼저" });
  assert.deepEqual(parseAdName("l8 / 엄마 공감 영상 / t8m", "t8m"), { landing: "L8", creative: "엄마 공감 영상" });
  assert.deepEqual(parseAdName("아이가먼저 - L9", null), { landing: "L9", creative: "아이가먼저" });
});

test("이름에 L이 없으면 옛 꼬리표 표(t6a→L6), 그것도 없으면 L?", () => {
  assert.equal(parseAdName("T6 아이가 먼저", "t6a").landing, "L6");
  assert.equal(parseAdName("새 광고", "t9z").landing, "L?");
});

test("랜딩별로 묶고 최신 랜딩이 먼저, 「광고 전체」 칸은 빠진다", () => {
  const groups = groupByLanding(buildAdColumns(
    [ad("1", "T6 아이가 먼저", "t6a", 1000), ad("2", "L7 · 아이가먼저 · t7a", "t7a", 500), ad("3", "L7 · 엄마공감 · t7m", "t7m", 800)], [],
  ));
  assert.deepEqual(groups.map((g) => g.landing), ["L7", "L6"]);
  assert.deepEqual(groups[0].combos.map((c) => c.creative), ["엄마공감", "아이가먼저"]);
});

test("🔴 테스트 기록 표는 admin_tasks와 같은 관문 — DEFINER 함수 0개, RLS는 is_admin_human()", () => {
  const sql = readFileSync("supabase/migrations/20261013010000_ad_test_log.sql", "utf8")
    .split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  assert.ok(!/SECURITY DEFINER/.test(sql), "새 DEFINER 함수를 만들면 안 된다");
  assert.ok(!/assert_admin\s*\(/.test(sql));
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /FOR ALL TO authenticated\s+USING \(public\.is_admin_human\(\)\)\s+WITH CHECK \(public\.is_admin_human\(\)\)/);
  assert.match(sql, /REVOKE ALL ON public\.ad_test_log FROM PUBLIC, anon/);
  assert.match(sql, /REVOKE TRUNCATE/);
});

test("[2026-10-13] 랜딩은 이름 L번호 → 링크 ?lp= → 옛 꼬리표 → 만든 때 순으로 정한다", async () => {
  const { landingOf, landingLabel } = await import("./adTests.ts");
  const info = (lp: string | null, created: string | null) => ({ format: "video" as const, thumb: null, headline: null, body: null, link: null, lp, status: "ACTIVE", created });
  assert.equal(landingOf("L9", info("e", null), "t9"), "L9", "이름이 가장 앞");
  assert.equal(landingOf(null, info("e", null), "t8e"), "L9E", "?lp=e → 엄마표 영어 판 최신");
  assert.equal(landingOf(null, info(null, null), "t6a"), "L6");
  assert.equal(landingOf(null, info(null, "2026-10-13T09:00:00+0900"), "t9a"), "L7", "만든 때의 기본 랜딩");
  assert.equal(landingOf(null, info(null, "2026-10-01T09:00:00+0900"), "t1"), "L6", "목록보다 이르면 가장 옛판");
  assert.equal(landingOf(null, null, "zz"), "L?");
  assert.equal(landingLabel("L9E"), "B 엄마표 영어 (영어 전용)");
});

const withInfo = (r: MetaAdRow, status: string, lp: string | null = null): MetaAdRow => ({ ...r, info: { format: "video", thumb: null, headline: null, body: null, link: null, lp, status, created: null } });

test("켜진 광고가 링크로는 다른 랜딩에 가면 경고 — [ADR-0071] 꼬리표 없는 L10 광고는 이제 L12(기본 복귀)로 간다", () => {
  const info = (status: string, lp: string | null) => ({ format: "video" as const, thumb: null, headline: null, body: null, link: null, lp, status, created: null });
  assert.equal(landingMismatch("L7", info("ACTIVE", null)), "L12");
  assert.equal(landingMismatch("L7", info("ACTIVE", "a")), null);
  assert.equal(landingMismatch("L7", info("PAUSED", null)), null);
  assert.equal(landingMismatch("L10", info("ACTIVE", null)), "L12", "꼬리표 없는 L10 광고 = 섞인다는 경고");
  assert.equal(landingMismatch("L10", info("ACTIVE", "e")), null, "?lp=e 면 L10 그대로");
  assert.equal(landingMismatch("L12", info("ACTIVE", null)), null);
  assert.equal(parseAdName("가치 광고", "t7z", info("ACTIVE", "a")).landing, "L7");
  assert.ok(isLiveStatus("PENDING_REVIEW") && !isLiveStatus("CAMPAIGN_PAUSED"));
});

test("지금 진행 중 요약은 켜진 광고만 더한다", () => {
  const cols = buildAdColumns([withInfo(ad("1", "L10 · a · t9a", "t9a", 1000), "ACTIVE"), withInfo(ad("2", "T6 · t6a", "t6a", 5000), "PAUSED")], []);
  const s = liveSummary(cols);
  assert.equal(s.ads, 1);
  assert.equal(s.spend, 1000);
  assert.equal(s.perPaid, null);
});

test("메타 켬·끔 자동 기록 — 기록 없으면 처음, 마지막 기록과 다르면 바뀜, 같으면 없음", () => {
  const cols = buildAdColumns([withInfo(ad("1", "L10 · a · t9a", "t9a", 1000), "ACTIVE"), withInfo(ad("2", "T6", "t6a", 500), "ADSET_PAUSED"), withInfo(ad("3", "L10 · b · t9b", "t9b", 10), "PENDING_REVIEW")], []);
  assert.deepEqual(statusChanges(cols, []), [{ target: "t9a", kind: "ad_on", first: true }, { target: "t6a", kind: "ad_off", first: true }]);
  const log = [{ at: "2026-10-13T01:00:00Z", kind: "ad_on", target: "t6a" }, { at: "2026-10-12T01:00:00Z", kind: "ad_off", target: "t6a" }, { at: "2026-10-13T02:00:00Z", kind: "ad_on", target: "t9a" }];
  assert.deepEqual(statusChanges(cols, log), [{ target: "t6a", kind: "ad_off", first: false }]);
});

test("[2026-10-21 결정 1-A] ?lp=k 는 L11 — 이름에 L이 없어도 링크로 정해지고, 지금도 L11 로 간다", async () => {
  const { landingOf, liveLandingOf, LANDING_VERSIONS } = await import("./adTests.ts");
  const info = { format: "video" as const, thumb: null, headline: null, body: null, link: null, lp: "k", status: "ACTIVE", created: null };
  assert.equal(landingOf(null, info, "t12p"), "L11");
  assert.equal(liveLandingOf(info), "L11");
  assert.ok(LANDING_VERSIONS.some((v) => v.id === "L11" && v.lp === "k"), "랜딩 목록에 L11 없음");
});
