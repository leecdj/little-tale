/**
 * failureKind.test.ts — 실패 **종류** 판정 잠금.
 *
 * 잠그는 계약 4개:
 * 1. **청크가 network보다 먼저** — 청크 실패 메시지에 "Failed to fetch"가 들어 있어,
 *    순서가 뒤집히면 배포 사고와 사용자 회선 문제가 한 칸에 섞인다(처방이 정반대다).
 * 2. **아이 문구는 안 바뀐다** — 이 변경의 목적은 계측이지 카피가 아니다.
 *    `toChildSafeMessage`의 출력이 종류 추가 전과 같아야 한다.
 * 3. **모르면 unknown** — 못 알아본 것을 아무 칸에나 넣으면 지표가 거짓말을 한다.
 * 4. **원문이 라벨로 새지 않는다** — 반환값은 닫힌 목록뿐이다(PII 0).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { failureKind, toChildSafeMessage, CHILD_SAFE_FALLBACK } from './errorInWorld.ts';

const KINDS = ['render', 'chunk', 'network', 'timeout', 'congestion', 'server', 'unknown'] as const;

test('🔴 청크 실패가 network로 새지 않는다 — 순서 계약', () => {
  // 실제 프로덕션 메시지(App.tsx 주석이 인용한 것). "Failed to fetch"를 포함한다.
  const chunkMsgs = [
    'Failed to fetch dynamically imported module: https://littletale.co.kr/assets/Terms-XXXX.js',
    'error loading dynamically imported module',
    'ChunkLoadError: Loading chunk 42 failed.',
    'Importing a module script failed.',
  ];
  for (const m of chunkMsgs) {
    assert.equal(failureKind(new Error(m)), 'chunk', `"${m.slice(0, 40)}…"가 chunk가 아니다`);
  }
});

test('나머지 갈래가 제 칸으로 간다', () => {
  assert.equal(failureKind(new Error('Failed to fetch')), 'network');
  assert.equal(failureKind(new Error('NetworkError when attempting to fetch resource.')), 'network');
  assert.equal(failureKind(new Error('The operation timed out')), 'timeout');
  assert.equal(failureKind(new Error('AbortError: signal is aborted')), 'timeout');
  assert.equal(failureKind(new Error('429 Too Many Requests')), 'congestion');
  assert.equal(failureKind(new Error('rate limit exceeded')), 'congestion');
  assert.equal(failureKind(new Error('503 Service Unavailable')), 'server');
  assert.equal(failureKind(new Error('Internal Server Error')), 'server');
});

test('모르면 unknown — 빈 값·객체·크로스오리진 포함', () => {
  assert.equal(failureKind(new Error('')), 'unknown');
  assert.equal(failureKind(null), 'unknown');
  assert.equal(failureKind(undefined), 'unknown');
  assert.equal(failureKind({}), 'unknown');
  assert.equal(failureKind(new Error('Something completely unexpected happened')), 'unknown');
  // 브라우저가 크로스오리진 스크립트 에러에 주는 문자열 — 판정 불가가 정상이다.
  assert.equal(failureKind('Script error.'), 'unknown');
});

test('반환값은 닫힌 목록뿐 — 원문이 라벨로 새지 않는다(PII 0)', () => {
  const leaky = [
    new Error('user parent@example.com failed at story 3f2a-11bb'),
    'https://your-project-ref.supabase.co/rest/v1/stories?id=eq.abc',
    new Error('토토의 이야기가 실패했습니다'),
  ];
  for (const e of leaky) {
    const k = failureKind(e);
    assert.ok(KINDS.includes(k as typeof KINDS[number]), `${k}가 목록 밖이다`);
  }
});

test('🔴 아이 문구는 이 변경으로 바뀌지 않는다', () => {
  // 종류가 새로 갈렸어도 화면에 나가는 말은 그대로여야 한다(카피는 편집장 소관).
  assert.equal(toChildSafeMessage(new Error('Failed to fetch')), '인터넷이 잠깐 멀어졌나 봐. 다시 해볼까?');
  assert.equal(toChildSafeMessage(new Error('timed out')), '조금 오래 걸리고 있어. 다시 해볼까?');
  assert.equal(toChildSafeMessage(new Error('429')), '지금 친구들이 많이 왔대! 잠깐 뒤에 다시 해줄래?');
  assert.equal(toChildSafeMessage(new Error('503')), '잠깐 문제가 생겼어. 다시 해볼까?');
  assert.equal(toChildSafeMessage(new Error('???')), CHILD_SAFE_FALLBACK);
  // 청크 실패는 **의도적으로** 여전히 network 문구다 — 계측만 갈랐지 카피는 안 건드렸다.
  assert.equal(
    toChildSafeMessage(new Error('Failed to fetch dynamically imported module: /assets/x.js')),
    '인터넷이 잠깐 멀어졌나 봐. 다시 해볼까?',
  );
});
