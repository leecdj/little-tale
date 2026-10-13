import test from "node:test";
import assert from "node:assert/strict";
import { countsOf, entrySplit, stepsOf, SHARED_STEPS, worstDrop, dropPct, ratePct, deltaPct, previousRange } from "./journeyModel.ts";

const rows = (o: Record<string, number>) => Object.entries(o).map(([stage, total]) => ({ stage, total, rank: 0 }));

test("결제창은 로그인 전·뒤를 합친다 — 챗 결제벽은 다른 중복 열쇠라 더하지 않는다", () => {
  const c = countsOf(rows({ quick_lock_shown: 3, paywall_shown: 2, chat_paywall_shown: 1 }));
  assert.equal(c.paywall_seen, 5);
});

test("들어온 버튼 띠 — 그 외 입구·안 누르고 나감이 음수가 되지 않는다", () => {
  const e = entrySplit(countsOf(rows({ landing_view: 100, landing_cta_quick: 10, landing_cta_together: 5, creation_form_started: 18 })));
  assert.deepEqual(e, { visits: 100, quickButton: 10, togetherButton: 5, mainButton: 0, otherEntry: 3, left: 82 });
  /* L10 — 하나짜리 버튼만 있는 랜딩: cta_clicked가 1분·15분 버튼 없이 온다. */
  const e3 = entrySplit(countsOf(rows({ landing_view: 50, landing_cta_clicked: 12, creation_form_started: 9 })));
  assert.deepEqual(e3, { visits: 50, quickButton: 0, togetherButton: 0, mainButton: 12, otherEntry: 0, left: 38 });
  const e2 = entrySplit(countsOf(rows({ landing_view: 3, landing_cta_quick: 4, creation_form_started: 2 })));
  assert.equal(e2.otherEntry, 0);
  assert.equal(e2.left, 0);
});

test("가장 큰 구멍 — 표본이 작은 칸은 판정하지 않는다", () => {
  const c = countsOf(rows({ landing_view: 100, creation_form_started: 20, quest_place_picked: 18, quest_hero_done: 4, story_start_clicked: 3 }));
  const s = stepsOf(c, SHARED_STEPS);
  assert.deepEqual(worstDrop(s), { from: "landing_view", to: "creation_form_started", pct: 80 });
  // 장소 단계는 숨겼다(2026-10-12) — ★1(20)→★2 주인공(4)도 80%라 먼저 나온 첫 화면이 이긴다. 방문이 4명뿐이면 아무 칸도 판정 안 함.
  const tiny = stepsOf(countsOf(rows({ landing_view: 4, creation_form_started: 1 })), SHARED_STEPS);
  assert.equal(worstDrop(tiny), null);
});

test("비율 계산 — 분모 0은 null, 뒤가 더 크면 그만둠 0%", () => {
  assert.equal(dropPct(0, 3), null);
  assert.equal(dropPct(10, 12), 0);
  assert.equal(ratePct(1, 3), 33.3);
  assert.equal(ratePct(1, 0), null);
  assert.equal(deltaPct(12, 10), 20);
  assert.equal(deltaPct(5, 0), null);
});

test("앞 구간 — 같은 길이, 바로 전날까지", () => {
  assert.deepEqual(previousRange("2026-10-11", "2026-10-11"), { from: "2026-10-10", to: "2026-10-10" });
  assert.deepEqual(previousRange("2026-10-08", "2026-10-11"), { from: "2026-10-04", to: "2026-10-07" });
});
