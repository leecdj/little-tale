import { test, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { AppendixSlotPage } from './AppendixSlotPage';
import { AppendixStage } from './AppendixStage';
import { APPENDIX_SLOTS } from '@/lib/appendix/appendixJourney';
import type { WordEntry } from '@/lib/appendix/appendixTypes';

/**
 * 🔴 **부록 리프에서 누른 것이 책장 넘김으로 새어 나가면 안 된다.**
 *
 * react-pageflip은 책 컨테이너에 **네이티브** 리스너를 달아 눌림을 넘김으로 읽는다.
 * 그래서 이 계약은 "리프 조상에 붙인 네이티브 리스너가 발화하지 않는다"로만 잠글 수 있다 —
 * jsdom엔 그 라이브러리가 없으므로 **조상을 우리가 세워 대역으로 쓴다.**
 *
 * 사고 이력(이 파일이 존재하는 이유):
 *   - 2026-08-04: 스피커 버튼 탭이 슬롯 1 → 2 넘김이 됐다. 활동 상자만 격리해 막았다.
 *   - 2026-08-05: 편집장 "카드가 선택이 안 되고 책이 넘어감". **상자 밖**(머리글·여백·왼쪽
 *     무대 면)이 여전히 넘김 영역이었다 — 실측 1440px에서 활동 상자 25px 아래를 누르니
 *     낱말놀이 2 → 3으로 넘어갔다. 그래서 격리를 **리프 전체**로 넓혔다.
 */

afterEach(() => cleanup());

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: `${word}의 뜻이에요.`,
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const WORDS = [W('a', '시냇물'), W('b', '둥지'), W('c', '풀숲'), W('d', '주먹'), W('e', '다행')];

/** 플립북 컨테이너 대역 — 눌림이 여기까지 오면 실제 책에서는 **책장이 넘어간다**. */
function renderInFlipbook(ui: React.ReactElement) {
  const book = document.createElement('div');
  document.body.appendChild(book);
  let pressesReachingBook = 0;
  const count = () => { pressesReachingBook += 1; };
  for (const type of ['pointerdown', 'mousedown', 'touchstart']) book.addEventListener(type, count);
  const utils = render(ui, { container: book });
  return { ...utils, book, presses: () => pressesReachingBook };
}

/** 실제 라이브러리와 같은 조건 — 버블링하는 네이티브 이벤트. */
function press(el: Element) {
  for (const type of ['pointerdown', 'mousedown', 'touchstart']) {
    el.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
  }
}

test('슬롯 면 — 활동 상자를 누르면 넘김으로 새지 않는다', () => {
  const { container, presses } = renderInFlipbook(
    <AppendixSlotPage slot={APPENDIX_SLOTS[0]} authorName="지우" roomy>
      <button data-testid="card">커다란</button>
    </AppendixSlotPage>,
  );
  press(container.querySelector('[data-testid="card"]')!);
  expect(presses()).toBe(0);
});

test('🔴 슬롯 면 — 활동 상자 **밖**(머리글)도 넘김으로 새지 않는다', () => {
  // 2026-08-05 회귀 지점. 종전 구현은 여기서 눌림이 통과해 책장이 넘어갔다.
  const { container, presses } = renderInFlipbook(
    <AppendixSlotPage slot={APPENDIX_SLOTS[0]} authorName="지우" roomy>
      <button>커다란</button>
    </AppendixSlotPage>,
  );
  press(container.querySelector('h2')!);
  expect(presses()).toBe(0);
});

test('🔴 무대 면(왼쪽)도 넘김으로 새지 않는다 — 펼침의 절반이 함정으로 남지 않게', () => {
  const { container, presses } = renderInFlipbook(
    <AppendixStage words={WORDS} slot={1} grownUpTo={1} />,
  );
  press(container.querySelector('[data-testid="journey-rail"]')!);
  expect(presses()).toBe(0);
});

test('무대 면 — 폰(compact)도 같다', () => {
  const { container, presses } = renderInFlipbook(
    <AppendixStage words={WORDS} slot={1} grownUpTo={1} compact />,
  );
  press(container.querySelector('[data-testid="rail-step"]')!);
  expect(presses()).toBe(0);
});

test('격리는 리프 밖까지 먹지 않는다 — 본문 페이지의 탭 넘김은 그대로다', () => {
  // 부록만 놀이판이다. 이 대역 조상에 직접 누르면 여전히 센다 = 계약이 부록 안에 갇혀 있다.
  const { book, presses } = renderInFlipbook(
    <AppendixSlotPage slot={APPENDIX_SLOTS[0]} authorName="지우" roomy>
      <button>커다란</button>
    </AppendixSlotPage>,
  );
  press(book);
  expect(presses()).toBe(3);
});
