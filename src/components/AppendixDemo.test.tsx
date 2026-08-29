import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { act } from 'react';
import { AppendixDemo } from './AppendixDemo';
import { DEMO_BEATS } from '@/lib/appendixDemoBeats';

/**
 * 랜딩 부록 시연의 **레일 조작** 회귀 가드(편집장 지시 2026-08-30 — "클릭하면 다시 그 부록
 * 시연 페이지를 볼 수 있도록").
 *
 * 무엇을 막는가: 자동 재생 예약이 마운트 때 **네 장 × 세 단계가 통째로** 깔린다
 * (`AppendixDemo`의 effect 주석 — 비트 안에서 다음 비트를 예약하면 언마운트 뒤 예약이 샌다).
 * 그래서 레일을 누를 때 남은 예약을 걷지 않으면, 사람이 고른 장이 2.4초 뒤 다음 장에
 * **덮인다** — 클릭이 되는 것처럼 보이다가 곧 사라지는, 요청이 없애려던 바로 그 경험이다.
 * 이 파일은 (1) 눌린 장이 뜨는가 (2) 그 뒤 자동 재생이 그것을 덮지 않는가 (3) 안 누르면
 * 자동 재생이 여전히 도는가 셋을 잠근다.
 *
 * 시연은 IntersectionObserver가 없으면 즉시 시작한다(`useInViewOnce` 폴백) — jsdom이 그 경우다.
 * reduced-motion도 jsdom `matchMedia`가 언제나 `matches: false`라 자동 재생 경로로 온다.
 */

/** React 18+ act 경고 끄기 — `ChoiceDemo.test.tsx`와 같은 이유(브라우저 API가 아니라 테스트 플래그). */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** AppendixDemo.tsx의 BEAT_MS와 같은 값 — 거기서 바꾸면 여기도 깨져서 알게 된다. */
const BEAT_MS = 2400;

/**
 * 지금 펼쳐진 장 이름. 펼침·폰 두 레이아웃이 동시에 마운트돼 있어(하나는 CSS로만 숨는다)
 * 머리글 `<h3>`이 둘인데, 둘 다 같은 장을 가리켜야 한다.
 */
function openTitles(container: HTMLElement): string[] {
  const heads = [...container.querySelectorAll('h3')].map((h) => h.textContent ?? '');
  if (heads.length === 0) throw new Error('쪽 머리글을 찾지 못했다 — 시연 구조가 바뀌었다');
  return heads;
}

function railButtons(container: HTMLElement): HTMLButtonElement[] {
  return [...container.querySelectorAll<HTMLButtonElement>('ol button')];
}

test('레일을 누르면 그 장이 열리고, 남은 자동 재생이 그것을 덮지 않는다', () => {
  vi.useFakeTimers();
  const { container } = render(<AppendixDemo />);

  const buttons = railButtons(container);
  // 레이아웃 둘 × 네 장
  expect(buttons).toHaveLength(DEMO_BEATS.length * 2);

  const target = DEMO_BEATS.length - 2; // 세 번째 장 = 글자 쌓기
  act(() => { buttons[target].click(); });
  for (const t of openTitles(container)) expect(t).toBe(DEMO_BEATS[target].title);

  // 걷지 않은 예약이 남아 있으면 여기서 다음 장으로 넘어간다
  act(() => { vi.advanceTimersByTime(BEAT_MS * DEMO_BEATS.length); });
  for (const t of openTitles(container)) expect(t).toBe(DEMO_BEATS[target].title);
});

test('아무도 안 누르면 자동 재생은 그대로 네 장을 돈다', () => {
  vi.useFakeTimers();
  const { container } = render(<AppendixDemo />);

  for (const t of openTitles(container)) expect(t).toBe(DEMO_BEATS[0].title);
  act(() => { vi.advanceTimersByTime(BEAT_MS * (DEMO_BEATS.length - 1)); });
  for (const t of openTitles(container)) expect(t).toBe(DEMO_BEATS[DEMO_BEATS.length - 1].title);
});

test('레일 버튼은 초점을 받지 않는다 — 시연 층 전체가 aria-hidden이라 WCAG 4.1.2 위반이 된다', () => {
  vi.useFakeTimers();
  const { container } = render(<AppendixDemo />);
  for (const b of railButtons(container)) expect(b.tabIndex).toBe(-1);
});
