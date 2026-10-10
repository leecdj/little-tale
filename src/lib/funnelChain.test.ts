import test from "node:test";
import assert from "node:assert/strict";
import {
  FUNNEL_CHAIN, FUNNEL_SIDE_BRANCHES, funnelChainRows, funnelSideRows,
  FUNNEL_CHAIN_QUICK, QUICK_PAYWALL_SEEN, withQuickPaywallSeen,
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
  // [2026-10-09] 차례가 «결제 → 책 화면»으로 바뀌어 시작 다음 칸은 결제다.
  assert.equal(d!.to, 'payment_confirmed');
});

test("🔴 account_created를 구멍으로 고르지 않는다 — 신규 가입만 세는 칸이다", () => {
  // 검수 지적 2026-10-07. Login.tsx 한 곳에서만, **신규 가입 성공 때만** 쏜다.
  // 이미 계정이 있는 사람은 안 거치고 바로 결제로 간다 → 차례에 두면 가짜 구멍이 선다.
  const rows = [
    row('landing_view', 100, 1), row('story_start_clicked', 60, 2),
    row('preview_reached', 20, 7), row('paywall_shown', 10, 8),
    row('account_created', 2, 9), row('payment_started', 5, 10),
    row('payment_confirmed', 4, 11),
  ];
  const d = biggestDropoff(rows);
  assert.ok(d, "판정이 null이다");
  assert.notEqual(d!.from, 'account_created', "가입 칸을 구멍의 출발로 골랐다");
  assert.notEqual(d!.to, 'account_created', "가입 칸을 구멍의 도착으로 골랐다");
  // [2026-10-09] 새 차례에선 시작 60 → 결제 시작 5(91.7%)가 이 표본의 진짜 구멍이다.
  assert.equal(d!.from, 'story_start_clicked');
  assert.equal(d!.to, 'payment_started');
  // 옆길에는 뜬다 — 숨기는 게 아니라 «단계가 아니다»라고 말하는 것이다.
  assert.ok(funnelSideRows(rows).some((r) => r.stage === 'account_created'));
});

test("샛길 행은 0건이면 안 보여준다 — 빈 줄은 「고장났나」로 읽힌다", () => {
  assert.deepEqual(funnelSideRows([row('chat_gate_blocked', 0, 3)]), []);
  assert.equal(funnelSideRows([row('chat_gate_blocked', 6, 3)]).length, 1);
});

test("차례 밖 단계는 막대에 안 나온다 — 막대는 퍼널이지 전체 로그가 아니다", () => {
  const out = funnelChainRows([row('err_payment', 99), row('landing_view', 10, 1)]);
  assert.deepEqual(out.map((r) => r.stage), ['landing_view']);
});

test("🔴 [2026-10-09] 결제는 챗 안에서, 책 화면은 결제 뒤 — 옛 «미리보기 뒤 페이월» 차례로 그리지 않는다", () => {
  const idx = (s: string) => FUNNEL_CHAIN.indexOf(s);
  assert.ok(idx('chat_paywall_shown') > idx('story_start_clicked'), "챗 결제벽이 시작보다 앞이다");
  assert.ok(idx('payment_confirmed') > idx('chat_paywall_shown'), "결제가 결제벽보다 앞이다");
  // [2026-10-10 지시서 1-3] 1분 책은 **결제 전에** 책 화면(무료 장)을 연다 — `preview_reached`는 이제 차례가 아니라 옆길이다.
  assert.ok(!FUNNEL_CHAIN.includes('preview_reached'), "책 화면 열림이 차례에 있다 — 1분 미리보기가 섞여 «결제 뒤» 칸이 아니다");
  assert.ok(!FUNNEL_CHAIN.includes('paywall_shown'), "은퇴한 페이월이 차례에 있다 — 0에 가까워 가짜 구멍이 선다");
  // 실측 모양(10/6~10/9): 책 화면 23 → 결제창 1이 「96% 그만둠」으로 뜨던 자리.
  const d = biggestDropoff([
    row('landing_view', 766, 1), row('creation_form_started', 29, 6), row('story_start_clicked', 46, 7),
    row('chat_paywall_shown', 23, 10), row('paywall_shown', 1, 13), row('payment_started', 7, 15),
    row('payment_confirmed', 7, 16), row('preview_reached', 23, 17),
  ]);
  assert.equal(d!.from, 'landing_view', "가장 큰 구멍은 랜딩이다 — 감사 결론과 같아야 한다");
});

test("데모·결제벽 로그인은 옆길이다 — 모두가 거치는 칸이 아니다", () => {
  for (const s of ['landing_engaged', 'demo_opened', 'demo_read', 'chat_paywall_login_started', 'chat_paywall_login_done']) {
    assert.ok(FUNNEL_SIDE_BRANCHES.includes(s), `${s}가 옆길에 없다`);
  }
});

test("🔴 [2026-10-10 지시서 1-2] 1분 길은 따로 줄 선다 — 1분 결제창은 로그인 전·뒤 합계", () => {
  assert.ok(FUNNEL_CHAIN.includes("together_mode_chosen") && !FUNNEL_CHAIN.includes("quick_mode_chosen"), "15분 길에 1분 손님이 섞인다");
  const q = FUNNEL_CHAIN_QUICK;
  assert.ok(q.indexOf("quick_mode_chosen") < q.indexOf("quick_book_ready") && q.indexOf("quick_book_ready") < q.indexOf(QUICK_PAYWALL_SEEN));
  const rows = withQuickPaywallSeen([row("quick_lock_shown", 3, 18), row("paywall_shown", 2, 19)]);
  assert.equal(rows.find((r) => r.stage === QUICK_PAYWALL_SEEN)!.total, 5);
  for (const s of FUNNEL_SIDE_BRANCHES) assert.ok(!q.includes(s), `${s}이 1분 길 차례에도 옆길에도 있다`);
});
