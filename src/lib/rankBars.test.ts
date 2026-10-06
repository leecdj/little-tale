import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankBarSort, rankBarTop, rankBarWidth } from './rankBars.ts';

test('0건은 폭 0 — 없는 것을 조금 있는 것으로 그리지 않는다', () => {
  assert.equal(rankBarWidth(0, 250), 0);
  assert.equal(rankBarWidth(-3, 250), 0);
});

test('0보다 크면 최소 2% — 250 중 1건도 보인다', () => {
  assert.equal(rankBarWidth(1, 250), 2);
  assert.ok(rankBarWidth(1, 250) > 0);
});

test('가장 큰 값은 100%, 절반은 50%', () => {
  assert.equal(rankBarWidth(250, 250), 100);
  assert.equal(rankBarWidth(125, 250), 50);
});

test('기준값을 넘겨도 100%를 넘지 않는다', () => {
  assert.equal(rankBarWidth(500, 250), 100);
});

test('기준값이 0이면 폭 0 — 0으로 나누지 않는다', () => {
  assert.equal(rankBarWidth(5, 0), 0);
  assert.equal(rankBarTop([]), 0);
  assert.equal(rankBarTop([0, 0]), 0);
});

test('기준값은 가장 큰 값 — 순서와 무관하고 NaN을 주워 오지 않는다', () => {
  assert.equal(rankBarTop([3, 41, 7]), 41);
  assert.equal(rankBarTop([41, 3, 7]), 41);
  assert.equal(rankBarTop([Number.NaN, 7]), 7);
});

test('NaN 값은 폭 0 — 숫자가 없으면 막대도 없다', () => {
  assert.equal(rankBarWidth(Number.NaN, 10), 0);
});

test('큰 값부터 — 순서가 뒤집히면 눈이 1등을 잘못 읽는다', () => {
  const rows = [{ key: 'a', value: 3 }, { key: 'b', value: 41 }, { key: 'c', value: 0 }];
  assert.deepEqual(rankBarSort(rows).map((r) => r.key), ['b', 'a', 'c']);
});

test('원본 배열을 건드리지 않는다 — 호출부의 데이터는 그대로 남는다', () => {
  const rows = [{ key: 'a', value: 3 }, { key: 'b', value: 41 }];
  rankBarSort(rows);
  assert.deepEqual(rows.map((r) => r.key), ['a', 'b']);
});
