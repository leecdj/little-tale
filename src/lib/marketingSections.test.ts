import test from "node:test";
import assert from "node:assert/strict";
import { MKT_TABS, classifyHeading, classifyTopClass, isDropped, isUsableSplit } from "./marketingSections.ts";

test("탭은 명세 v2가 말한 셋이다", () => {
  assert.deepEqual(MKT_TABS.map((t) => t.id), ['today', 'calendar', 'review']);
});

test("🔴 「테스트 보드」가 「테스트」보다 먼저 걸린다 — 순서가 뒤집히면 주간 리뷰 것이 오늘로 샌다", () => {
  assert.equal(classifyHeading('테스트 보드 장부(state/tests.json) 기준'), 'review');
  assert.equal(classifyHeading('테스트 진행 2 · 준비 1'), 'today');
});

test("제목 뒤 부연이 붙어도 걸린다 — 저자가 <span>으로 설명을 단다", () => {
  assert.equal(classifyHeading('오늘 할 일   위에서부터 순서대로'), 'today');
  assert.equal(classifyHeading('마케팅 캘린더 표지 이미지 + 영상 상단 띠 문구'), 'calendar');
  assert.equal(classifyHeading('인스타 피드 미리보기 예약까지 올라가면'), 'calendar');
  assert.equal(classifyHeading('T2 메타 광고 광고 관리자'), 'review');
  assert.equal(classifyHeading('주간 리뷰 월요일에 Aside가 채움'), 'review');
});

test("모르는 제목은 null — 조용히 아무 탭에나 넣지 않는다", () => {
  assert.equal(classifyHeading('새로 생긴 절'), null);
});

test("제목 없는 상단 조각은 「오늘」, 저자의 가짜 탭 띠와 표지는 버린다", () => {
  for (const c of ['focus', 'nums', 'pace']) assert.equal(classifyTopClass(c), 'today');
  assert.equal(classifyTopClass('block'), null);
  assert.ok(isDropped('tabs') && isDropped('cover'));
  assert.ok(!isDropped('block'));
});

test("🔴 한 탭이라도 비면 가르기를 포기한다 — 빈 탭은 「고장났다」로 읽힌다", () => {
  assert.ok(isUsableSplit({ today: 5, calendar: 2, review: 3 }));
  assert.ok(!isUsableSplit({ today: 5, calendar: 0, review: 3 }));
  assert.ok(!isUsableSplit({ today: 0, calendar: 0, review: 0 }));
});
