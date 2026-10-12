import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseAdName, groupByLanding } from "./adTests.ts";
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
