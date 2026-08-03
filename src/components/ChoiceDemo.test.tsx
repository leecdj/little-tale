import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { act } from 'react';
import { ChoiceDemo } from './ChoiceDemo';
import { CHOICE_DEMO_SETS } from '@/lib/choiceDemoSets';

/**
 * 랜딩 선택 시연 회귀 가드 — **세트가 바뀔 때 이전 노드를 재사용하지 않는다.**
 *
 * 무엇을 막는가(2026-08-03 실사고): 사이클이 넘어갈 때 `setIndex`(내용 교체)와
 * `setPhase(0)`(퇴장)이 같은 커밋에서 일어난다. 시연 컨테이너가 opacity 1인 채로
 * 살아남으면 **새 세트의 힌트 카드가 이전 세트의 퇴장 애니메이션을 대신 재생**해서,
 * 질문 문장보다 카드가 먼저 250ms 번쩍였다(브라우저 계측: 카드 opacity 0.73 → 0.11).
 * 고침 = 컨테이너에 `key={index}` → 새로 마운트되므로 퇴장 애니메이션 자체가 없다.
 *
 * ⚠️ 왜 opacity를 직접 검사하지 않는가: **jsdom은 CSS 트랜지션을 실행하지 않는다.**
 * 번쩍임 자체는 여기서 관찰할 수 없다. 그래서 그 원인이 된 구조적 조건 —
 * "이전 DOM 노드가 살아남아 재사용되는가" — 를 대신 잠근다. 이건 jsdom에서 관찰 가능하고,
 * `key`가 지워지면 정확히 이 테스트가 깨진다.
 *
 * 시연은 IntersectionObserver가 없으면 즉시 시작한다(`useInViewOnce` 폴백) — jsdom이 그 경우다.
 */

/**
 * React 18+ `act()`가 "이 환경은 act를 지원하도록 설정되지 않았다"고 경고하는 것을 끈다.
 * 공유 셋업(`vitestSetup.ts`)이 아니라 여기 두는 이유: 그 파일의 원칙이 "깨진 브라우저 API만
 * 채운다"이고 이건 브라우저 API가 아니라 React 테스트 플래그다. 쓰는 파일에서만 켠다.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** ChoiceDemo.tsx의 CYCLE_MS와 같은 값 — 거기서 바꾸면 여기도 깨져서 알게 된다. */
const CYCLE_MS = 3600;

function questionEl(container: HTMLElement): HTMLElement {
  const el = container.querySelector<HTMLElement>('p[class*="bg-sky"]');
  if (!el) throw new Error('질문 버블을 찾지 못했다 — 시연 구조가 바뀌었다');
  return el;
}

test('세트가 바뀌면 이전 질문 노드는 버려진다 — 재사용하면 새 카드가 퇴장 애니메이션을 탄다', () => {
  vi.useFakeTimers();
  const { container } = render(<ChoiceDemo />);

  // 첫 세트가 자리를 잡을 때까지(질문 단계 이후)
  act(() => { vi.advanceTimersByTime(300); });
  const first = questionEl(container);
  const firstText = first.textContent;

  // 다음 세트로 넘어간다
  act(() => { vi.advanceTimersByTime(CYCLE_MS); });
  const second = questionEl(container);

  expect(second.textContent).not.toBe(firstText);
  // 핵심: 같은 DOM 노드를 재사용하면 안 된다(재사용 = opacity 1을 물려받음 = 번쩍임)
  expect(second).not.toBe(first);
  expect(first.isConnected).toBe(false);
});

test('세 세트를 다 보여준 뒤 멈춘다 — 무한 반복은 WCAG 2.2.2 위반', () => {
  vi.useFakeTimers();
  const { container } = render(<ChoiceDemo />);

  act(() => { vi.advanceTimersByTime(300); });
  const seen = new Set<string>([questionEl(container).textContent ?? '']);

  // 세트 수만큼 더 돌리면 전부 나온다
  for (let i = 1; i < CHOICE_DEMO_SETS.length; i++) {
    act(() => { vi.advanceTimersByTime(CYCLE_MS); });
    seen.add(questionEl(container).textContent ?? '');
  }
  expect(seen.size).toBe(CHOICE_DEMO_SETS.length);

  // 한 바퀴를 다 돈 뒤에는 더 이상 바뀌지 않는다
  const settled = questionEl(container).textContent;
  act(() => { vi.advanceTimersByTime(CYCLE_MS * 2); });
  expect(questionEl(container).textContent).toBe(settled);
});
