import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays, dueLabel, isOpen, isUrgent, nextOwner, snoozeTarget, splitPlanner, weekEnd, ymd,
  type AdminTask,
} from './plannerLogic.ts';

const base: AdminTask = {
  id: 'x', kind: 'todo', title: '할 일', note: null, owner: 'me', due: null,
  repeat_rule: null, link_tab: null, done_at: null, snoozed_to: null,
  source: 'human', created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z',
};
const t = (over: Partial<AdminTask>): AdminTask => ({ ...base, ...over });

test('담당은 나 → Aside → Claude로 돈다', () => {
  assert.equal(nextOwner('me'), 'aside');
  assert.equal(nextOwner('aside'), 'claude');
  assert.equal(nextOwner('claude'), 'me');
});

test('🔴 날짜는 로컬 기준 — UTC로 찍으면 한국 새벽에 하루가 밀린다', () => {
  // 한국 새벽 1시는 UTC로 전날 16시다. toISOString()을 쓰면 「어제」가 된다.
  assert.equal(ymd(new Date(2026, 9, 7, 1, 0, 0)), '2026-10-07');
  assert.equal(ymd(new Date(2026, 9, 7, 23, 59, 0)), '2026-10-07');
});

test('미루기는 다음 월요일로 — 「내일」로 미루면 내일 또 미룬다', () => {
  assert.equal(snoozeTarget('2026-10-07'), '2026-10-12'); // 수 → 다음 월
  assert.equal(snoozeTarget('2026-10-11'), '2026-10-12'); // 일 → 바로 다음 월
  assert.equal(snoozeTarget('2026-10-12'), '2026-10-19'); // 월 → 다음 주 월
});

test('미룬 것은 그 날이 와야 다시 보인다', () => {
  assert.equal(isOpen(t({ snoozed_to: '2026-10-12' }), '2026-10-07'), false);
  assert.equal(isOpen(t({ snoozed_to: '2026-10-12' }), '2026-10-12'), true);
});

test('끝낸 것은 목록에서 빠진다', () => {
  assert.equal(isOpen(t({ done_at: '2026-10-07T01:00:00Z' }), '2026-10-07'), false);
});

test('마감을 사람 말로 — 지난 것은 숨기지 않는다', () => {
  assert.equal(dueLabel('2026-10-07', '2026-10-07'), '오늘 안에');
  assert.equal(dueLabel('2026-10-08', '2026-10-07'), '내일');
  assert.equal(dueLabel('2026-10-12', '2026-10-07'), '10/12까지');
  assert.equal(dueLabel('2026-10-04', '2026-10-07'), '3일 지남');
  assert.equal(dueLabel(null, '2026-10-07'), null);
});

test('오늘이거나 지난 마감 = 지금 봐야 하는 것', () => {
  assert.equal(isUrgent('2026-10-07', '2026-10-07'), true);
  assert.equal(isUrgent('2026-10-04', '2026-10-07'), true);
  assert.equal(isUrgent('2026-10-08', '2026-10-07'), false);
  assert.equal(isUrgent(null, '2026-10-07'), false);
});

test('🔴 결정과 할 일을 섞지 않는다 — 급한 결정이 목록에 묻히면 이 화면은 실패다', () => {
  const rows = [
    t({ id: 'd1', kind: 'decision', title: '머지 버튼' }),
    t({ id: 'w1', due: '2026-10-12', title: '광고 판정' }),
    t({ id: 'i1', title: '적어 둔 것' }),
    t({ id: 'done', done_at: '2026-10-06T00:00:00Z' }),
    t({ id: 'snoozed', due: '2026-10-09', snoozed_to: '2026-10-20' }),
  ];
  const s = splitPlanner(rows, '2026-10-07');
  assert.deepEqual(s.decisions.map((x) => x.id), ['d1']);
  assert.deepEqual(s.week.map((x) => x.id), ['w1']);
  assert.deepEqual(s.inbox.map((x) => x.id), ['i1']);
});

test('마감 있는 것이 먼저, 이른 순', () => {
  const rows = [
    t({ id: 'late', due: '2026-10-20' }),
    t({ id: 'soon', due: '2026-10-08' }),
  ];
  assert.deepEqual(splitPlanner(rows, '2026-10-07').week.map((x) => x.id), ['soon', 'late']);
});

test('addDays가 달을 넘어간다', () => {
  assert.equal(addDays('2026-10-31', 1), '2026-11-01');
  assert.equal(addDays('2026-01-01', -1), '2025-12-31');
});

test('🔴 「이번 주」의 끝은 이번 주 일요일 — 이게 없으면 그 칸에 적은 줄이 「적어 두기」로 떨어진다', () => {
  assert.equal(weekEnd('2026-10-07'), '2026-10-11'); // 수 → 이번 주 일
  assert.equal(weekEnd('2026-10-11'), '2026-10-11'); // 일 → 그날
  assert.equal(weekEnd('2026-10-12'), '2026-10-18'); // 월 → 그 주 일
});

test('🔴 「이번 주」 칸에 적은 줄은 그 칸에 남는다 — 검수가 잡은 결함의 재발 방지', () => {
  const added = t({ id: 'new', kind: 'todo', due: weekEnd('2026-10-07') });
  const s = splitPlanner([added], '2026-10-07');
  assert.deepEqual(s.week.map((x) => x.id), ['new']);
  assert.deepEqual(s.inbox.map((x) => x.id), []);
});
