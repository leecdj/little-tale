import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RETRY_BUBBLE_TEXT, retrySayBubbles } from './errorInWorld.ts';

test('retrySayBubbles: 단일 버블 — 시퀀서·TTS 파이프라인에 그대로 태움', () => {
  const bubbles = retrySayBubbles();
  assert.equal(bubbles.length, 1);
  assert.equal(bubbles[0], RETRY_BUBBLE_TEXT);
});

test('RETRY_BUBBLE_TEXT: 재시도 청유 포함 + TTS 친화 길이(≤60자) + 플레이스홀더 누수 0', () => {
  assert.ok(RETRY_BUBBLE_TEXT.includes('다시'));
  assert.ok(RETRY_BUBBLE_TEXT.length <= 60);
  assert.ok(!RETRY_BUBBLE_TEXT.includes('%'));
  assert.ok(RETRY_BUBBLE_TEXT.trim().length > 0);
});
