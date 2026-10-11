import test from "node:test";
import assert from "node:assert/strict";
import { srcFromAd, derived, toRow } from "./metaAds.ts";

test("꼬리표는 url_tags 먼저, 없으면 링크에서", () => {
  assert.equal(srcFromAd("src=t4a&utm_source=fb", "https://littletale.co.kr/?src=zzz"), "t4a");
  assert.equal(srcFromAd(null, "https://littletale.co.kr/?src=T4C"), "t4c");
  assert.equal(srcFromAd("", "https://littletale.co.kr/"), null);
  assert.equal(srcFromAd("src=<>", null), null, "글자가 안 남으면 없음");
  assert.equal(srcFromAd("src=Meta_Jiu-1011-extra-long", null), "metajiu1011e", "우리 방문 기록과 같은 규칙(영숫자·12자)");
});

test("CPM·CTR·CPC — 분모 0이면 null", () => {
  assert.deepEqual(derived({ spend: 10000, impressions: 5000, clicks: 50 }), { cpm: 2000, ctr: 1, cpc: 200 });
  assert.deepEqual(derived({ spend: 0, impressions: 0, clicks: 0 }), { cpm: null, ctr: null, cpc: null });
});

test("insights 문자열 숫자를 숫자로, 링크 클릭을 클릭으로", () => {
  const r = toRow({ ad_id: "1", ad_name: "t4a 밀리", spend: "12345", impressions: "6000", reach: "5000", inline_link_clicks: "80" }, new Map([["1", "t4a"]]));
  assert.equal(r.src, "t4a");
  assert.equal(r.spend, 12345);
  assert.equal(r.clicks, 80);
});
