/**
 * AppendixDemo.talk.test.tsx — Task 10: 랜딩 시연의 `VITE_BOOK_TALK` ON 경로.
 *
 * `AppendixDemo.test.tsx`(기존 파일, **이 작업에서 한 글자도 안 바꿨다**)는 플래그를 전혀
 * 몰랐다 — jsdom 렌더는 ambient env의 `VITE_BOOK_TALK`를 그대로 물려받는데, 로컬/CI 둘 다
 * 기본 OFF라 그 파일은 **OFF 경로를 가만히 증명한다**(바이트까지 같은 `DEMO_BEATS` 제목·
 * 타이밍·언어 교대가 전부 그대로 통과하는 것 자체가 "OFF는 오늘과 다르지 않다"는 증거다).
 *
 * 이 파일은 ON 경로 전담이다. `ProductInfo.backMatterTail.test.tsx`와 같은 패턴 —
 * `vi.doMock("@/lib/bookTalkFlag", …)` + `vi.resetModules()` + 동적 import로 플래그를
 * ON에 고정해 실제로 렌더한다.
 */
import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, type RenderResult } from '@testing-library/react';
import { act } from 'react';
import { MAGIC_TALK } from '@/content/talk/magic';
import { talkKindLabel } from '@/lib/talk/talkTypes';
import { DEMO_BEATS_EN } from '@/lib/appendixDemoBeats.en';

/** React 18+ act 경고 끄기 — `AppendixDemo.test.tsx`와 같은 이유(브라우저 API가 아니라 테스트 플래그). */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** `AppendixDemo.test.tsx`와 같은 값 — 거기서 바뀌면 여기도 깨져서 알게 된다. */
const BEAT_MS = 2400;
const LAST_BEAT_MS = 4800;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.doUnmock('@/lib/bookTalkFlag');
  vi.resetModules();
});

/** ON으로 고정해 `AppendixDemo`를 새로 import하고 렌더한다. */
async function renderOn(): Promise<RenderResult> {
  vi.doMock('@/lib/bookTalkFlag', () => ({ isBookTalkEnabled: () => true }));
  const { AppendixDemo } = await import('./AppendixDemo');
  return render(<AppendixDemo />);
}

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

function advanceOneBeat(isLast: boolean) {
  act(() => { vi.advanceTimersByTime(isLast ? LAST_BEAT_MS : BEAT_MS); });
}

const TALK_ITEMS = MAGIC_TALK[0].items;
const TALK_TITLES = TALK_ITEMS.map((item) => talkKindLabel(item.kind));

test('ON: 첫 바퀴 제목 넷 = talkKindLabel(소원·남의 마음·내 마음·함께) — 낱말놀이 비트 0개', async () => {
  vi.useFakeTimers();
  const { container } = await renderOn();
  expect(TALK_TITLES).toEqual(['우리 책', '속마음', '속마음', '함께']);

  for (let i = 0; i < TALK_TITLES.length; i++) {
    expect(openTitle(container)).toBe(TALK_TITLES[i]);
    advanceOneBeat(i === TALK_TITLES.length - 1);
  }
  // 한 바퀴 뒤 영어로 넘어간다 — 영어 바퀴는 ON이어도 낱말놀이 그대로(아래 별도 테스트가 더 깊이 본다)
  expect(openTitle(container)).toBe(DEMO_BEATS_EN[0].title);
});

test('ON: 말풍선 문구는 MAGIC_TALK[0].items를 그대로 읽는다(복제 아님) — say·ask 둘 다', async () => {
  vi.useFakeTimers();
  const { container } = await renderOn();
  // 1비트(소원) — ask 두 줄은 {주인공} 치환이 없는 리터럴이라 그대로 나와야 한다.
  expect(container.textContent).toContain('너도 이런 마법 손이 있으면 좋겠어?');
  expect(container.textContent).toContain('마법 손으로 제일 먼저 뭘 하고 싶어?');
  // say는 {주인공:이가}가 채워진다 — heroName "토리"(받침 없음 → "가").
  expect(container.textContent).toContain('토리가 별가루를 손에 모았더니');
});

test('ON: 레일을 누르면 그 장으로 건너뛴다 — 4비트(소원·남의 마음·내 마음·함께) 전부 탐색 가능', async () => {
  vi.useFakeTimers();
  const { container } = await renderOn();
  const buttons = railButtons(container);
  expect(buttons).toHaveLength(TALK_TITLES.length * 2); // 펼침 레이아웃 + 폰 레이아웃

  act(() => { buttons[2].click(); }); // 3번째(내 마음)
  expect(openTitle(container)).toBe(TALK_TITLES[2]);
  expect(container.textContent).toContain('너도 가슴이 쿵쾅쿵쾅 뛸 때가 있어?');
});

test('ON: 레일 버튼은 초점을 받지 않는다 — aria-hidden 시연 층 WCAG 4.1.2 규율은 ON에서도 유지', async () => {
  vi.useFakeTimers();
  const { container } = await renderOn();
  for (const b of railButtons(container)) expect(b.tabIndex).toBe(-1);
});

test('ON: 스크린리더 요약 제목은 「이야기 나누기 4장」 — 낱말놀이라는 말이 없다', async () => {
  vi.useFakeTimers();
  const { container } = await renderOn();
  const h4 = container.querySelector('h4');
  expect(h4?.textContent).toBe('책 뒤에 붙는 이야기 나누기 4장');
  expect(container.textContent).not.toContain('낱말놀이');
});

test('ON: 영어 바퀴는 손대지 않는다 — DEMO_BEATS_EN 제목·순서 그대로(한영 비대칭은 의도)', async () => {
  vi.useFakeTimers();
  const { container } = await renderOn();
  for (let i = 0; i < TALK_TITLES.length; i++) advanceOneBeat(i === TALK_TITLES.length - 1);
  // 지금 영어 첫 장이어야 한다
  DEMO_BEATS_EN.forEach((b, i) => {
    expect(openTitle(container)).toBe(b.title);
    advanceOneBeat(i === DEMO_BEATS_EN.length - 1);
  });
  // 다시 한국어(토론) 1비트로 돌아온다
  expect(openTitle(container)).toBe(TALK_TITLES[0]);
});
