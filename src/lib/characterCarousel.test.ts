import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shuffleOrder, showPrevButton, rightButton } from './characterCarousel.ts';

test('shuffleOrder returns a permutation of [0,1,2]', () => {
  const out = shuffleOrder([0.99, 0.99]);
  assert.deepEqual([...out].sort(), [0, 1, 2]);
});

test('shuffleOrder is deterministic for given randoms', () => {
  assert.deepEqual(shuffleOrder([0, 0]), shuffleOrder([0, 0]));
});

test('showPrevButton: hidden on first, shown after', () => {
  assert.equal(showPrevButton(0), false);
  assert.equal(showPrevButton(1), true);
  assert.equal(showPrevButton(2), true);
});

test('rightButton: regen at frontier with styles remaining', () => {
  assert.equal(rightButton(1, 0), 'regen');
  assert.equal(rightButton(2, 1), 'regen');
});

test('rightButton: next when an already-seen style is ahead', () => {
  assert.equal(rightButton(2, 0), 'next');
  assert.equal(rightButton(3, 0), 'next');
});

test('rightButton: none when all 3 seen and at last', () => {
  assert.equal(rightButton(3, 2), 'none');
});
