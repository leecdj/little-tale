import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, act } from '@testing-library/react';
import { AvatarPortrait, REVEAL_HINT_MS } from './AvatarPortrait';

/**
 * 초상 탭-공개 어포던스 회귀 가드.
 *
 * 지키는 계약(전부 아이 인지에 직결 — 깨져도 에러가 안 나서 조용히 죽는다):
 *  ① 손가락 힌트는 **열 수 있을 때만** 뜬다(초상 로드 전엔 열 게 없다)
 *  ② REVEAL_HINT_MS가 지나면 손가락은 사라지고 **링은 남는다**(신호 소멸 금지)
 *  ③ 힌트 오버레이는 **탭을 먹지 않는다** — 먹으면 아래 버튼도 옆 탭-스킵도 죽는다
 *
 * jsdom은 이미지를 로드하지 않아 onLoad가 안 뜨므로, 컴포넌트가 마운트 시 확인하는
 * `img.complete && naturalWidth > 0` 경로를 흉내 내 "로드됨" 상태를 만든다.
 */
function markImagesLoaded() {
  Object.defineProperty(HTMLImageElement.prototype, 'complete', {
    configurable: true,
    get: () => true,
  });
  Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', {
    configurable: true,
    get: () => 100,
  });
}

function restoreImages() {
  // @ts-expect-error 테스트 전용 복원 — prototype 오염을 남기지 않는다
  delete HTMLImageElement.prototype.complete;
  // @ts-expect-error 위와 동일
  delete HTMLImageElement.prototype.naturalWidth;
}

const hint = () => document.querySelector('[data-reveal-tap-hint]');
const ring = () => document.querySelector('.animate-reveal-pulse');

afterEach(() => {
  cleanup();
  restoreImages();
  vi.useRealTimers();
});

test('초상이 아직 안 떴으면 손가락도 링도 없다 (열 게 없는데 알리지 않는다)', () => {
  render(<AvatarPortrait imageUrl="/p.webp" revealable onReveal={() => {}} />);
  expect(hint()).toBeNull();
  expect(ring()).toBeNull();
});

test('초상이 뜨고 열 수 있으면 손가락이 가리킨다', () => {
  markImagesLoaded();
  render(<AvatarPortrait imageUrl="/p.webp" revealable onReveal={() => {}} />);
  expect(hint()).not.toBeNull();
  expect(ring()).not.toBeNull();
});

test('onReveal이 없으면 신호를 안 띄운다 (소비처가 결정한다)', () => {
  markImagesLoaded();
  render(<AvatarPortrait imageUrl="/p.webp" revealable />);
  expect(hint()).toBeNull();
  expect(ring()).toBeNull();
});

test(`${REVEAL_HINT_MS}ms 뒤: 손가락은 사라지고 링은 남는다`, () => {
  vi.useFakeTimers();
  markImagesLoaded();
  render(<AvatarPortrait imageUrl="/p.webp" revealable onReveal={() => {}} />);
  expect(hint()).not.toBeNull();

  act(() => {
    vi.advanceTimersByTime(REVEAL_HINT_MS + 1);
  });

  expect(hint()).toBeNull();
  // 신호 자체는 사라지면 안 된다 — 손가락은 "지금 봐라", 링은 "여기는 열린다".
  expect(ring()).not.toBeNull();
});

test('힌트 오버레이는 탭을 먹지 않는다 (탭-스킵·열기 버튼 보호)', () => {
  markImagesLoaded();
  render(<AvatarPortrait imageUrl="/p.webp" revealable onReveal={() => {}} />);
  const overlay = hint()!.parentElement!;
  expect(overlay.className).toContain('pointer-events-none');
});
