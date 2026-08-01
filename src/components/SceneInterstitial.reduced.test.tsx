import { test, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

/**
 * 피날레 풀스크린의 **모션 감소** 경로 회귀 가드 (2026-08-01).
 *
 * ## 왜 이 테스트가 존재하는가
 * 검수 지적: `duration: 0`에 다중 키프레임(`opacity:[0,1,1,0]`)을 얹으면 라이브러리가 중간값을
 * 보간하지 않고 **마지막 값(0)으로 스냅**할 수 있다 — 조각이 "나타났다 사라짐"이 아니라
 * **아예 안 보임**이 된다. 코드만으로는 확정 불가고, OS 설정을 켠 실기기 확인은 CI에서 못 돈다.
 *
 * 그래서 구현을 바꿨다: 모션 감소면 **날아오는 조각을 렌더하지 않는다**(조각의 존재 이유가
 * 수렴하는 움직임 자체라, 정지 상태의 조각은 의미가 없다). 이 테스트는 그 계약을 고정한다 —
 * "보일지도 모르는 조각"이라는 모호함 자체를 없앤 것이 요점이다.
 */

// 컨페티는 jsdom에 캔버스가 없어 의미가 없다 — 호출만 삼킨다.
vi.mock('canvas-confetti', () => ({ default: () => {} }));

const reduced = vi.hoisted(() => ({ value: false }));
vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>();
  return { ...actual, useReducedMotion: () => reduced.value };
});

const { SceneInterstitial } = await import('./SceneInterstitial');

/** 조각(gem) = GEM_PATH를 그리는 path. 책 표지·글리프와 구분되는 유일한 마커. */
const gemCount = (root: HTMLElement) =>
  root.querySelectorAll('path[d^="M12 2l7 6"]').length;

afterEach(() => {
  cleanup();
  reduced.value = false;
});

test('기본(모션 허용): 조각 5개가 렌더된다', () => {
  const { container } = render(
    <SceneInterstitial theme="adventure" sceneIndex={5} onDone={() => {}} />,
  );
  expect(gemCount(container)).toBe(5);
});

test('🔴 모션 감소: 날아오는 조각을 아예 렌더하지 않는다 (안 보이는 조각 방지)', () => {
  reduced.value = true;
  const { container } = render(
    <SceneInterstitial theme="adventure" sceneIndex={5} onDone={() => {}} />,
  );
  expect(gemCount(container)).toBe(0);
});

test('🔴 모션 감소여도 문구와 책은 남는다 — 무슨 일이 있었는지 알 수 있어야 한다', () => {
  reduced.value = true;
  const { container } = render(
    <SceneInterstitial theme="adventure" sceneIndex={5} onDone={() => {}} />,
  );
  expect(screen.getByText(/다섯 조각이 모여 책이 태어나요/)).toBeTruthy();
  // 책 = 표지 이미지(로드 실패 시 book 글리프 폴백) — 둘 중 하나는 반드시 있다
  const book =
    container.querySelector('img[src*="book-cover"]') ??
    container.querySelector('svg');
  expect(book).toBeTruthy();
});

test('모션 감소: 자동 닫힘이 더 빠르다(연출이 없으니 기다릴 이유도 없다)', async () => {
  vi.useFakeTimers();
  try {
    reduced.value = true;
    const onDone = vi.fn();
    render(<SceneInterstitial theme="adventure" sceneIndex={5} onDone={onDone} />);
    vi.advanceTimersByTime(1999);
    expect(onDone).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2);
    expect(onDone).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});

test('배경 키는 sceneKey가 이긴다 — 무대와 같은 장소에서 책이 태어난다', () => {
  const { container } = render(
    <SceneInterstitial
      theme="family"
      sceneIndex={5}
      sceneKey="s1-g0-a3"
      onDone={() => {}}
    />,
  );
  const img = container.querySelector('img[alt=""]') as HTMLImageElement | null;
  expect(img?.getAttribute('src')).toContain('family-s1-g0-a3');
});

test('sceneKey 미지정이면 sceneIndex로 폴백(구 동작 보존)', () => {
  const { container } = render(
    <SceneInterstitial theme="family" sceneIndex={5} onDone={() => {}} />,
  );
  const img = container.querySelector('img[alt=""]') as HTMLImageElement | null;
  expect(img?.getAttribute('src')).toContain('family-5');
});
