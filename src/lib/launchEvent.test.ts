import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LAUNCH_EVENT_BANNER_COPY, LAUNCH_EVENT_BANNER_HREF, LAUNCH_EVENT_HIDE_FROM_KST,
  isLaunchEventBannerVisible, kstDateString,
} from "./launchEvent.ts";
import { BUSINESS_INFO } from "./businessInfo.ts";

test("[이벤트] 발표일(KST) 00:00에 띠가 사라진다 — 9시간 늦게 사라지면 안 된다", () => {
  // 10/13 23:59 KST = 10/13 14:59 UTC → 아직 보인다(마감일 마지막 하루).
  assert.equal(isLaunchEventBannerVisible(new Date("2026-10-13T14:59:00Z")), true);
  // 10/14 00:00 KST = 10/13 15:00 UTC → 사라진다.
  assert.equal(isLaunchEventBannerVisible(new Date("2026-10-13T15:00:00Z")), false);
  /**
   * 🔴 UTC로 재면 이 시각이 여전히 "10/13"이라 띠가 살아남는다 — 한국의 발표일 아침
   * 9시간(가장 사람이 많은 시간)에 **끝난 이벤트를 파는 문구**가 선다. 그 회귀를 잠근다.
   */
  assert.equal(isLaunchEventBannerVisible(new Date("2026-10-14T00:00:00Z")), false);
  // 런칭일(10/7)엔 당연히 보인다.
  assert.equal(isLaunchEventBannerVisible(new Date("2026-10-07T11:00:00Z")), true);
});

test("[이벤트] KST 날짜 변환이 날짜 경계를 넘긴다", () => {
  assert.equal(kstDateString(new Date("2026-10-06T15:00:00Z")), "2026-10-07"); // 자정 직후 KST
  assert.equal(kstDateString(new Date("2026-10-06T14:59:59Z")), "2026-10-06");
  assert.equal(kstDateString(new Date("2026-01-01T15:00:00Z")), "2026-01-02"); // 0 패딩
});

test("[이벤트] 링크는 BUSINESS_INFO 단일 소스를 쓴다 — 주소를 복제하지 않는다", () => {
  assert.equal(LAUNCH_EVENT_BANNER_HREF, BUSINESS_INFO.instagramUrl);
  assert.match(LAUNCH_EVENT_BANNER_HREF, /^https:\/\/www\.instagram\.com\//);
});

test("[이벤트] 문구가 응모처를 인스타로 가리킨다 — 사이트에 응모 폼은 없다", () => {
  assert.match(LAUNCH_EVENT_BANNER_COPY, /인스타그램/);
  assert.match(LAUNCH_EVENT_BANNER_COPY, /10\/13/);
  // 가격·결제 유인을 이 띠에 섞지 않는다(아이 화면이 아니지만 첫 화면이다).
  for (const banned of ["9,900", "결제", "할인"]) {
    assert.ok(!LAUNCH_EVENT_BANNER_COPY.includes(banned), `띠에 ${banned}가 있다`);
  }
  assert.equal(LAUNCH_EVENT_HIDE_FROM_KST, "2026-10-14");
});
