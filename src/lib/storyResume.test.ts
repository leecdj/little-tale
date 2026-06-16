import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickResumeSource } from './storyResume.ts';

test('pickResumeSource: 캐시가 더 최신이면 cache', () => {
  assert.equal(pickResumeSource({ cacheUpdatedAt: 200 }, { dbUpdatedAt: 100 }), 'cache');
});
test('pickResumeSource: DB가 더 최신이면 db', () => {
  assert.equal(pickResumeSource({ cacheUpdatedAt: 100 }, { dbUpdatedAt: 200 }), 'db');
});
test('pickResumeSource: 동률이면 cache (세션 내 신뢰)', () => {
  assert.equal(pickResumeSource({ cacheUpdatedAt: 100 }, { dbUpdatedAt: 100 }), 'cache');
});
test('pickResumeSource: 캐시 없으면 db', () => {
  assert.equal(pickResumeSource(null, { dbUpdatedAt: 100 }), 'db');
});
test('pickResumeSource: DB 없으면 cache', () => {
  assert.equal(pickResumeSource({ cacheUpdatedAt: 100 }, null), 'cache');
});
test('pickResumeSource: 둘 다 없으면 none', () => {
  assert.equal(pickResumeSource(null, null), 'none');
});
