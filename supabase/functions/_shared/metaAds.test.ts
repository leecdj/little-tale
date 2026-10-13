import test from "node:test";
import assert from "node:assert/strict";
import { srcFromAd, derived, toRow, adInfoFrom, linkOf, liveAdsWithoutInsights } from "./metaAds.ts";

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

test("[2026-10-13] 소재 정보 — 영상·랜딩 판(lp)·문구·상태, 메타 이미지 주소만 받는다", () => {
  const v = adInfoFrom({ id: "1", effective_status: "ACTIVE", created_time: "2026-10-13T02:00:00+0900", creative: {
    thumbnail_url: "https://scontent-ssn1-1.xx.fbcdn.net/v/t15/abc.jpg", video_id: "99",
    object_story_spec: { video_data: { title: "엄마표 영어", message: "  영어 선생님\n안 해도 돼요 ", call_to_action: { value: { link: "https://littletale.co.kr/?lp=e&src=t8e" } } } },
  } });
  assert.equal(v.format, "video");
  assert.equal(v.lp, "e");
  assert.equal(v.headline, "엄마표 영어");
  assert.equal(v.body, "영어 선생님 안 해도 돼요");
  assert.equal(v.status, "ACTIVE");
  assert.ok(v.thumb?.includes("fbcdn.net"));
  const i = adInfoFrom({ id: "2", creative: { thumbnail_url: "https://evil.example/x.jpg", object_story_spec: { link_data: { link: "https://littletale.co.kr/?src=t7a", name: "아이가 먼저", child_attachments: [{}, {}] } } } });
  assert.equal(i.format, "carousel");
  assert.equal(i.lp, null, "lp 없으면 기본 랜딩");
  assert.equal(i.thumb, null, "메타 밖 이미지 주소는 버린다");
  assert.equal(linkOf({ asset_feed_spec: { link_urls: [{ website_url: "https://littletale.co.kr/?src=t9" }] } }), "https://littletale.co.kr/?src=t9");
  const r = toRow({ ad_id: "2", spend: "1" }, new Map(), new Map([["2", i]]));
  assert.equal(r.info?.format, "carousel");
  assert.equal(toRow({ ad_id: "3" }, new Map()).info, null);
});

test("막 켠·검토 중 광고는 성과가 없어도 광고비 0 줄로 — 꺼진 옛 광고·이미 있는 광고는 빼고", () => {
  const ads = [
    { id: "1", name: "L10 · a · t9a", effective_status: "ACTIVE", adset: { name: "세트" }, campaign: { name: "캠페인" } },
    { id: "2", name: "L10 · b · t9b", effective_status: "PENDING_REVIEW" },
    { id: "3", name: "T6", effective_status: "PAUSED" },
    { id: "4", name: "L10 · c · t9c", effective_status: "ACTIVE" },
  ];
  const out = liveAdsWithoutInsights(ads, new Set(["4"]));
  assert.deepEqual(out.map((r) => r.ad_id), ["1", "2"]);
  assert.equal(out[0].adset_name, "세트");
  assert.equal(out[0].spend, "0");
});
