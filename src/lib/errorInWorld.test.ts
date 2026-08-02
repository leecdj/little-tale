import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RETRY_BUBBLE_TEXT, retrySayBubbles, toChildSafeMessage, CHILD_SAFE_FALLBACK } from './errorInWorld.ts';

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


// ── toChildSafeMessage — 아이 화면에 원문이 새지 않는다 (감사 W2-5) ──

test('네트워크 실패 → 한글 in-world 문구 (지하철에서 가장 흔한 경로)', () => {
  for (const raw of ['Failed to fetch', 'NetworkError when attempting to fetch resource.', 'Load failed']) {
    const out = toChildSafeMessage(new Error(raw));
    assert.match(out, /인터넷/);
    assert.ok(!out.includes(raw), `원문이 샜다: ${out}`);
  }
});

test('타임아웃·혼잡·서버오류도 각각 한글로 매핑', () => {
  assert.match(toChildSafeMessage(new Error('timeout of 45000ms exceeded')), /오래 걸리/);
  assert.match(toChildSafeMessage(new Error('AbortError')), /오래 걸리/);
  assert.match(toChildSafeMessage(new Error('429 Too Many Requests')), /친구들이 많이/);
  assert.match(toChildSafeMessage(new Error('503 Service Unavailable')), /문제가 생겼/);
});

test('🔒 모르는 에러는 fallback — 원문을 절대 반환하지 않는다', () => {
  const nasty = [
    new Error('Email not confirmed'),
    new Error('permission denied for table stories'),
    new Error('TypeError: undefined is not an object'),
    'raw string error',
    { weird: 'object' },
    null,
    undefined,
    123,
  ];
  for (const e of nasty) {
    const out = toChildSafeMessage(e, '기본 문구');
    assert.equal(out, '기본 문구', `원문이 샐 뻔했다: ${out}`);
  }
});

test('🔒 String(e)가 만들던 "[object Object]"가 화면에 안 나온다', () => {
  const out = toChildSafeMessage({ some: 'obj' }, '대체 문구');
  assert.ok(!out.includes('[object Object]'));
  assert.equal(out, '대체 문구');
});

test('출력은 항상 한글을 포함하고 영문 원문 조각이 없다', () => {
  const samples = [new Error('Failed to fetch'), new Error('503'), new Error('unknown-xyz'), null];
  for (const e of samples) {
    const out = toChildSafeMessage(e);
    assert.match(out, /[가-힣]/, `한글이 없다: ${out}`);
    assert.ok(!/[a-z]{6,}/i.test(out), `영문 덩어리가 남았다: ${out}`);
  }
});

test('fallback 기본값이 존재하고 아이 어조다', () => {
  assert.ok(CHILD_SAFE_FALLBACK.length > 0);
  assert.match(CHILD_SAFE_FALLBACK, /[가-힣]/);
  assert.equal(toChildSafeMessage(null), CHILD_SAFE_FALLBACK);
});

// ── shouldAutoRetryFirstQuestion — Q1 생성 실패 자동 재시도 판정 (T5) ──
// 원칙 하나: **재시도로 풀릴 실패만 자동 재시도한다.**
// 혼잡(429)은 2초 뒤에도 혼잡이고, 자동 재시도가 오히려 부하를 더한다 → 즉시 아이에게 버튼을 준다.
import { shouldAutoRetryFirstQuestion, FIRST_QUESTION_AUTO_RETRY_DELAY_MS } from './errorInWorld.ts';

test('자동 재시도: 일시적 실패는 재시도한다 (네트워크·시간초과·5xx)', () => {
  assert.equal(shouldAutoRetryFirstQuestion(new Error('Failed to fetch'), 0), true);
  assert.equal(shouldAutoRetryFirstQuestion(new Error('The operation was aborted'), 0), true);
  assert.equal(shouldAutoRetryFirstQuestion(new Error('Failed to generate first question (503)'), 0), true);
});

test('🔴 자동 재시도: 혼잡(429)은 재시도하지 않는다 — 2초 뒤에도 혼잡이고 부하만 더한다', () => {
  assert.equal(shouldAutoRetryFirstQuestion(new Error('429 rate limit'), 0), false);
  assert.equal(shouldAutoRetryFirstQuestion(new Error('Too Many Requests'), 0), false);
});

test('🔴 자동 재시도: 크레딧 부족(402)은 재시도해도 안 풀린다', () => {
  assert.equal(shouldAutoRetryFirstQuestion(new Error('402 credit'), 0), false);
});

test('자동 재시도: 상한 1회 — 두 번째부터는 아이에게 버튼을 준다', () => {
  assert.equal(shouldAutoRetryFirstQuestion(new Error('Failed to fetch'), 1), false);
  assert.equal(shouldAutoRetryFirstQuestion(new Error('Failed to fetch'), 2), false);
});

test('자동 재시도: 모르는 실패는 재시도하지 않는다 (fail-closed — 버튼이 더 안전하다)', () => {
  assert.equal(shouldAutoRetryFirstQuestion(new Error('[object Object]'), 0), false);
  assert.equal(shouldAutoRetryFirstQuestion(undefined, 0), false);
  assert.equal(shouldAutoRetryFirstQuestion('그냥 문자열', 0), false);
});

test('자동 재시도 지연: 즉시 재시도는 순단을 못 넘는다 — 1~5초 사이', () => {
  assert.ok(FIRST_QUESTION_AUTO_RETRY_DELAY_MS >= 1000 && FIRST_QUESTION_AUTO_RETRY_DELAY_MS <= 5000);
});
