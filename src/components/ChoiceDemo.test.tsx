import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { act } from 'react';
import { ChoiceDemo } from './ChoiceDemo';
import { CHOICE_DEMO_SETS } from '@/lib/choiceDemoSets';
import { CHOICE_DEMO_SETS_EN } from '@/lib/choiceDemoSets.en';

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

/**
 * ChoiceDemo.tsx의 CYCLE_MS와 같은 값 — 거기서 바꾸면 여기도 깨져서 알게 된다.
 * [2026-08-30] 3600 → 4200. 늘어난 600ms는 전부 **결과 문장을 읽는 시간**이다
 * (`PHASE_AT`은 안 건드렸다 — 움직이는 속도는 2026-08-01 편집장 결정 그대로).
 */
const CYCLE_MS = 4200;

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

/**
 * 🔴 이 테스트는 **뒤집힌 계약**이다. 종전 이름은 "세 세트를 다 보여준 뒤 멈춘다 — 무한
 *    반복은 WCAG 2.2.2 위반"이었고, 정확히 반대를 잠그고 있었다. 편집장이 2026-08-30에
 *    "채팅 시연도 계속 움직여야 해"로 뒤집었다(근거·대가는 `ChoiceDemo.tsx`의 사이클 주석 —
 *    정지 수단은 이제 reduced-motion 하나다). 되돌리려면 그 주석부터 읽을 것.
 */
/**
 * [2026-09-17 편집장 지시] «채팅 데모도 한국어·영어 둘 다, 부록처럼». 한 바퀴(세 세트)가
 * 끝나면 언어가 스스로 갈아 끼워진다 — 한국어 3 → English 3 → 한국어 3 …. 그래서 종전 계약
 * («두 번째 바퀴 = 첫 바퀴와 같다»)은 여기서 끝나고, 새 계약은 «두 번째 바퀴 = 영어판 ·
 * 세 번째 바퀴 = 다시 한국어판»이다. 끊기지 않는다는 점은 그대로다.
 */
test('세 세트를 다 보여주면 영어판으로, 그 다음엔 다시 한국어판으로 — 시연은 끊기지 않는다', () => {
  vi.useFakeTimers();
  const { container } = render(<ChoiceDemo />);

  const lap = () => {
    const seen: string[] = [];
    for (let i = 0; i < CHOICE_DEMO_SETS.length; i++) {
      seen.push(questionEl(container).textContent ?? '');
      act(() => { vi.advanceTimersByTime(CYCLE_MS); });
    }
    return seen;
  };

  act(() => { vi.advanceTimersByTime(300); });
  const first = lap();
  // 한 바퀴에 세트가 전부 나온다(빠진 것도, 겹친 것도 없다)
  expect(first).toEqual(CHOICE_DEMO_SETS.map((s) => s.question));

  // 🔴 두 번째 바퀴는 **영어판** 같은 순서 — 한 바퀴 뒤 자동 교대
  expect(lap()).toEqual(CHOICE_DEMO_SETS_EN.map((s) => s.question));

  // 🔴 세 번째 바퀴는 다시 한국어 — 여기서 멈추거나 영어에 머물면 «계속 도는 시연»이 아니다
  expect(lap()).toEqual(first);
});

test('스위치를 누르면 그 언어의 첫 세트부터 다시 편다 — 누른 뒤에도 교대는 계속 돈다', () => {
  vi.useFakeTimers();
  const { container, getByRole } = render(<ChoiceDemo />);
  const en = getByRole('button', { name: 'English' });
  const ko = getByRole('button', { name: '한국어' });

  // 두 번째 세트가 도는 중에 English를 누른다
  act(() => { vi.advanceTimersByTime(300 + CYCLE_MS); });
  expect(questionEl(container).textContent).toBe(CHOICE_DEMO_SETS[1].question);
  act(() => { en.click(); });
  act(() => { vi.advanceTimersByTime(300); });
  expect(questionEl(container).textContent).toBe(CHOICE_DEMO_SETS_EN[0].question);
  expect(en.getAttribute('aria-pressed')).toBe('true');
  expect(ko.getAttribute('aria-pressed')).toBe('false');

  // 같은 언어를 다시 누르면 아무 일도 없다(세트가 안 되감긴다)
  act(() => { vi.advanceTimersByTime(CYCLE_MS); });
  expect(questionEl(container).textContent).toBe(CHOICE_DEMO_SETS_EN[1].question);
  act(() => { en.click(); });
  expect(questionEl(container).textContent).toBe(CHOICE_DEMO_SETS_EN[1].question);

  // 영어 한 바퀴가 끝나면 스스로 한국어로 넘어간다 — 누른 자리에 재생이 묶이지 않는다
  act(() => { vi.advanceTimersByTime(CYCLE_MS * (CHOICE_DEMO_SETS_EN.length - 1)); });
  expect(questionEl(container).textContent).toBe(CHOICE_DEMO_SETS[0].question);
  expect(ko.getAttribute('aria-pressed')).toBe('true');
});
