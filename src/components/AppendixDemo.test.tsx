import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { act } from 'react';
import { AppendixDemo } from './AppendixDemo';
import { DEMO_BEATS } from '@/lib/appendixDemoBeats';
import { DEMO_BEATS_EN } from '@/lib/appendixDemoBeats.en';

/**
 * 랜딩 부록 시연의 **재생 계약** 회귀 가드(편집장 지시 2026-08-30).
 *
 * 계약 셋:
 *  ① 시연은 **끊기지 않는다** — 네 번째 장 다음은 첫 장이고, 멈추는 조건은 없다.
 *  ② 레일을 누르면 그 장으로 **건너뛰고 거기서부터 계속 흐른다** — 2번을 누르면 3번으로
 *     이어진다. 누른 장에 머무르면 안 된다.
 *  ③ **한 바퀴가 끝나면 언어가 바뀐다**(편집장 지시 2026-09-05 — "한국어 시연 끝나면
 *     영어로 바로 넘어가도록"). 한국어 네 장 → English 네 장 → 한국어 … 무한 교대.
 *
 * 🔴 ③이 들어오면서 ①·②의 기대값이 «같은 언어의 첫 장»에서 «반대 언어의 첫 장»으로 바뀌었다.
 *    가드를 **약하게 만든 것이 아니라** 잠그는 대상을 늘린 것이다 — 종전 판정(장 순서)은
 *    `beatsFor(lap)`으로 그대로 살아 있고, 거기에 «어느 언어의 장인가»가 더 붙었다.
 *
 * 무엇을 막는가: ②를 "그 장을 다시 재생하고 멈춘다"로 구현했던 판이 실제로 한 번 있었다
 * (같은 날 오전). 클릭이 재생을 **가져가는** 것이 아니라 재생 **위치를 옮기는** 것이라는
 * 차이라, 코드만 보면 둘 다 그럴듯해 보인다. 그래서 "누른 뒤에도 다음 장이 온다"를 잠근다.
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

/** AppendixDemo.tsx의 값과 같아야 한다 — 거기서 바꾸면 여기도 깨져서 알게 된다. */
const BEAT_MS = 2400;
/**
 * 🔴 마지막 장(질문하기)만 더 머문다. 그 장에만 **늦게 오는 블록**이 있어
 * (「이런 질문도 있어요」, `transitionDelay: 550ms`) 다 뜨는 시각이 2,200ms다 —
 * 2,400ms에 넘기면 읽을 시간이 200ms뿐이었다(편집장 신고 2026-08-30).
 */
const LAST_BEAT_MS = 4800;

/**
 * 한 장 넘긴다. **마지막 장은 더 오래 머문다**(위 `LAST_BEAT_MS`).
 *
 * ⚠️ **`act` 한 번에 여러 장을 넘길 수 없다.** 이제 예약이 비트마다 다시 깔리는데(effect가
 *    `beat`를 의존성으로 갖는다), effect는 `act`가 끝날 때 flush되므로 `act` 안에서 시계를
 *    아무리 밀어도 다음 장의 예약은 아직 존재하지 않는다. 장마다 `act`를 나눠야 한다.
 */
function advanceOneBeat(beatIndex?: number) {
  const ms = beatIndex === DEMO_BEATS.length - 1 ? LAST_BEAT_MS : BEAT_MS;
  act(() => { vi.advanceTimersByTime(ms); });
}

/**
 * 지금 펼쳐진 장 이름. 펼침·폰 두 레이아웃이 동시에 마운트돼 있어(하나는 CSS로만 숨는다)
 * 머리글 `<h3>`이 둘인데, 둘 다 같은 장을 가리켜야 한다.
 */
function openTitle(container: HTMLElement): string {
  const heads = [...container.querySelectorAll('h3')].map((h) => h.textContent ?? '');
  if (heads.length === 0) throw new Error('쪽 머리글을 찾지 못했다 — 시연 구조가 바뀌었다');
  const [first] = heads;
  for (const h of heads) expect(h).toBe(first);
  return first;
}

function railButtons(container: HTMLElement): HTMLButtonElement[] {
  return [...container.querySelectorAll<HTMLButtonElement>('ol button')];
}

/**
 * `lap` 바퀴째에 서는 장 묶음. 짝수 바퀴 = 한국어, 홀수 바퀴 = 영어(계약 ③).
 * 두 묶음의 길이가 같다는 것도 여기서 잠근다 — 다르면 `%`로 감는 계산이 통째로 어긋난다.
 */
function beatsFor(lap: number) {
  return lap % 2 === 0 ? DEMO_BEATS : DEMO_BEATS_EN;
}
expect(DEMO_BEATS_EN).toHaveLength(DEMO_BEATS.length);

/** 재생을 `n`장 민 뒤 서 있어야 할 장 이름. `from`은 시작 장(0-기반, 한국어 바퀴 안). */
function titleAfter(from: number, n: number): string {
  const abs = from + n;
  return beatsFor(Math.floor(abs / DEMO_BEATS.length))[abs % DEMO_BEATS.length].title;
}

test('자동 재생은 마지막 장 다음에 첫 장으로 돌아온다 — 시연은 멈추지 않는다', () => {
  vi.useFakeTimers();
  const { container } = render(<AppendixDemo />);

  /* 두 바퀴를 돈다. 장 순서가 두 바퀴 모두 같으면 «끊기지 않고 계속»이 성립한다.
     🔴 두 번째 바퀴는 **영어 묶음**이다(계약 ③) — 순서는 같고 언어만 갈린다. */
  for (let lap = 0; lap < 2; lap++) {
    beatsFor(lap).forEach((b, i) => {
      expect(openTitle(container)).toBe(b.title);
      advanceOneBeat(i);
    });
  }
  // 두 바퀴를 돌면 한국어로 돌아온다 — 교대는 왕복이지 한 번 가고 마는 것이 아니다.
  expect(openTitle(container)).toBe(DEMO_BEATS[0].title);
});

/**
 * 🔴 **계약 ③ — 한 바퀴가 끝나면 언어가 바뀐다**(편집장 지시 2026-09-05).
 *
 * 무엇을 막는가: 「자동 교대」를 **장마다** 갈아 끼우는 것으로 구현하면 한국어 1장 → 영어
 * 2장처럼 한 바퀴 안에서 언어가 섞인다. 그건 시연이 아니라 고장으로 읽힌다 —
 * `DemoPack` 주석이 "묶음 하나를 위에서 정한다"고 못박은 이유가 그것이다.
 * 그래서 «바퀴 안에서는 안 바뀌고, 바퀴 경계에서만 바뀐다»를 둘 다 잠근다.
 */
test('한 바퀴가 끝나면 언어가 갈아 끼워진다 — 바퀴 안에서는 안 바뀐다', () => {
  vi.useFakeTimers();
  const { container } = render(<AppendixDemo />);

  // 첫 바퀴: 네 장 전부 한국어여야 한다(바퀴 «안»에서는 안 바뀐다)
  DEMO_BEATS.forEach((b, i) => {
    expect(openTitle(container)).toBe(b.title);
    advanceOneBeat(i);
  });

  // 바퀴 경계를 넘는 순간 영어 첫 장이다
  expect(openTitle(container)).toBe(DEMO_BEATS_EN[0].title);

  // 둘째 바퀴도 네 장 전부 영어
  DEMO_BEATS_EN.forEach((b, i) => {
    expect(openTitle(container)).toBe(b.title);
    advanceOneBeat(i);
  });
  expect(openTitle(container)).toBe(DEMO_BEATS[0].title);
});

test('레일을 누르면 그 장으로 건너뛰고, 거기서부터 계속 이어진다', () => {
  vi.useFakeTimers();
  const { container } = render(<AppendixDemo />);

  const buttons = railButtons(container);
  // 레이아웃 둘 × 네 장
  expect(buttons).toHaveLength(DEMO_BEATS.length * 2);

  const target = 1; // 2번째 장을 누른다
  act(() => { buttons[target].click(); });
  expect(openTitle(container)).toBe(DEMO_BEATS[target].title);

  /* 🔴 여기서 멈추면 안 된다 — 누른 다음 장이 이어져야 하고, 끝나면 처음으로 감긴다.
     지금 서 있는 장의 길이만큼 민다(마지막 장은 더 길다 — `advanceOneBeat` 주석).
     ⚠️ 바퀴 경계를 넘으면 언어가 갈린다(계약 ③) — `titleAfter`가 그 계산을 안고 있다.
        **누른 뒤에도 교대는 계속 돈다**: 클릭은 재생을 가져가는 것이 아니라 위치를 옮긴다. */
  for (let n = 1; n <= DEMO_BEATS.length; n++) {
    advanceOneBeat((target + n - 1) % DEMO_BEATS.length);
    expect(openTitle(container)).toBe(titleAfter(target, n));
  }
});

test('같은 장을 다시 눌러도 그 장이 처음부터 선다', () => {
  vi.useFakeTimers();
  const { container } = render(<AppendixDemo />);

  // 첫 장이 끝나갈 무렵(마지막 단계)에 같은 장을 다시 누른다
  act(() => { vi.advanceTimersByTime(BEAT_MS - 200); });
  const buttons = railButtons(container);
  act(() => { buttons[0].click(); });
  expect(openTitle(container)).toBe(DEMO_BEATS[0].title);

  // 남은 200ms로 넘어가면 안 된다 — 눌린 순간부터 한 장을 온전히 받는다
  act(() => { vi.advanceTimersByTime(300); });
  expect(openTitle(container)).toBe(DEMO_BEATS[0].title);
  advanceOneBeat();
  expect(openTitle(container)).toBe(DEMO_BEATS[1].title);
});

test('레일 버튼은 초점을 받지 않는다 — 시연 층 전체가 aria-hidden이라 WCAG 4.1.2 위반이 된다', () => {
  vi.useFakeTimers();
  const { container } = render(<AppendixDemo />);
  for (const b of railButtons(container)) expect(b.tabIndex).toBe(-1);
});


/**
 * 🔴 **마지막 장은 더 머문다** — 편집장 신고(2026-08-30): "마지막 «이런 질문이 있어요»가
 * 읽히기도 전에 바로 첫 번째로 넘어간다, 너무 빠르게."
 *
 * 그 장에만 블록이 하나 더 있고 일부러 **늦게 온다**(`transitionDelay: 550ms` — 아이 버블과
 * 한 덩어리로 읽히지 않게 둔 시간차). 다 뜨는 시각이 1,350 + 550 + 300 = **2,200ms**라,
 * 보통 장과 같은 2,400ms에 넘기면 읽을 시간이 **200ms**뿐이었다.
 * 🔴 이건 무한 반복으로 바뀌면서 **생긴** 결함이다 — 종전엔 마지막 장에서 시연이 스스로
 *    멈춰서 읽을 시간이 무한이었고, 그 전제 위에 지연을 얹었다. 전제가 뒤집혔는데 값이
 *    안 따라갔다. 이 테스트가 그 자리를 잠근다.
 */
test('마지막 장은 보통 장보다 오래 머문다 — 늦게 오는 블록을 읽을 시간이다', () => {
  vi.useFakeTimers();
  const { container } = render(<AppendixDemo />);
  const last = DEMO_BEATS.length - 1;

  // 마지막 장까지 간다
  for (let i = 0; i < last; i++) advanceOneBeat(i);
  expect(openTitle(container)).toBe(DEMO_BEATS[last].title);

  // 보통 장의 시간(2,400ms)이 지나도 **아직 마지막 장**이어야 한다
  act(() => { vi.advanceTimersByTime(BEAT_MS); });
  expect(openTitle(container)).toBe(DEMO_BEATS[last].title);

  // 늦게 오는 블록이 다 뜬 뒤(2,200ms) 읽을 시간이 최소 1초는 남아야 한다
  act(() => { vi.advanceTimersByTime(1000); });
  expect(openTitle(container)).toBe(DEMO_BEATS[last].title);

  // 그리고 결국 첫 장으로 돌아온다 — 멈추지는 않는다. 바퀴가 끝났으니 영어다(계약 ③).
  act(() => { vi.advanceTimersByTime(LAST_BEAT_MS); });
  expect(openTitle(container)).toBe(DEMO_BEATS_EN[0].title);
});
