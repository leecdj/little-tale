import test from "node:test";
import assert from "node:assert/strict";
import {
  FUNNEL_CHAIN, FUNNEL_SIDE_BRANCHES, funnelChainRows, funnelSideRows,
  biggestDropoff, type FunnelStageRow,
} from "./funnelChain.ts";

/**
 * 퍼널의 **차례**를 잠근다.
 *
 * 2026-10-07 편집장이 「시작 누름 → 로그인 벽에 막힘 94% 이탈 — 가장 큰 구멍」을 보고
 * **없는 구멍을 쫓았다.** 로그인 벽에 막힌 사람은 108명 중 6명이었다 — 즉 **적을수록 좋은
 * 수**였는데 화면이 그걸 구멍이라 불렀다. 원인은 DB rank가 샛길을 3번 단계로 박아 둔 것.
 */
const row = (stage: string, total: number, rank = 99): FunnelStageRow => ({ stage, total, rank });

test("🔴 샛길은 차례에 없다 — 있으면 «적을수록 좋은 수»가 «구멍»이 된다", () => {
  for (const s of FUNNEL_SIDE_BRANCHES) {
    assert.ok(!FUNNEL_CHAIN.includes(s), `${s}이 퍼널 차례에 들어 있다`);
  }
});

test("🔴 챗 질문은 차례에 없다 — 사람 수와 답변 수를 한 막대에 섞지 않는다", () => {
  // 2026-10-07에 한 번 섞었다가 「시작 누름 51 → 질문 2 90」으로 드러나 되돌렸다.
  for (let q = 1; q <= 10; q++) {
    assert.ok(!FUNNEL_CHAIN.includes(`chat_q${q}`), `chat_q${q}이 차례에 들어왔다 — 척도가 다르다`);
  }
});

test("🔴 가장 큰 구멍을 샛길에서 찾지 않는다 — 실제로 났던 오판을 재현해 막는다", () => {
  // 2026-10-06 라이브 실측 모양: 시작 108 · 로그인 벽 6 · 첫 답변 90 · 미리보기 1
  const rows = [
    row('landing_view', 251, 1), row('story_start_clicked', 108, 2),
    row('chat_gate_blocked', 6, 3), row('chat_gate_returned', 8, 4),
    row('preview_reached', 1, 7), row('payment_confirmed', 1, 11),
  ];
  const d = biggestDropoff(rows);
  assert.ok(d, "판정이 null이다");
  assert.notEqual(d!.to, 'chat_gate_blocked', "샛길을 구멍으로 지목했다 — 고치려던 바로 그 오판");
  assert.equal(d!.from, 'story_start_clicked');
  assert.equal(d!.to, 'preview_reached');
});

test("샛길 행은 0건이면 안 보여준다 — 빈 줄은 「고장났나」로 읽힌다", () => {
  assert.deepEqual(funnelSideRows([row('chat_gate_blocked', 0, 3)]), []);
  assert.equal(funnelSideRows([row('chat_gate_blocked', 6, 3)]).length, 1);
});

test("차례 밖 단계는 막대에 안 나온다 — 막대는 퍼널이지 전체 로그가 아니다", () => {
  const out = funnelChainRows([row('err_payment', 99), row('landing_view', 10, 1)]);
  assert.deepEqual(out.map((r) => r.stage), ['landing_view']);
});
