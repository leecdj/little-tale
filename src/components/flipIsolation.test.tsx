import { test, expect, afterEach } from 'vitest';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { render, cleanup } from '@testing-library/react';
import { AppendixSlotPage } from './appendix/AppendixSlotPage';
import { AppendixStage } from './appendix/AppendixStage';
import { ImagePage, TextPage, SpreadPage, CoverPage, BackCover, BlankPage, LetterPage } from './book/BookPages';
import { APPENDIX_SLOTS } from '@/lib/appendix/appendixJourney';
import type { WordEntry } from '@/lib/appendix/appendixTypes';

/**
 * 🔴 **책 안을 눌러도 페이지가 넘어가지 않는다** — 본문·부록 **전부**(편집장 결정 2026-08-05).
 *
 * react-pageflip은 책 컨테이너(`.stf__block`)에 **네이티브** 리스너를 달아 눌림을 넘김으로
 * 읽는다. 그래서 이 계약은 "리프 조상에 붙인 네이티브 리스너가 발화하지 않는다"로만 잠글 수
 * 있다 — jsdom엔 그 라이브러리가 없으므로 **조상을 우리가 세워 대역으로 쓴다.**
 *
 * 사고 이력(이 파일이 존재하는 이유):
 *   - 2026-08-04: 부록 스피커 버튼 탭이 슬롯 1 → 2 넘김이 됐다. **활동 상자만** 격리해 막았다.
 *   - 2026-08-05 ①: 편집장 "카드가 선택이 안 되고 책이 넘어감". 상자 **밖**이 여전히 넘김
 *     영역이었다(실측 1440px: 상자 25px 아래 → 낱말놀이 2 → 3). 격리를 리프 전체로 넓혔다.
 *   - 2026-08-05 ②: 편집장 "동화책은 넘어가는데 부록은 안 넘어가면 이상하잖아". 맞는 지적이라
 *     **본문 리프까지** 넓혔다. 넘기는 것은 하단 화살표와 읽기 위치 바 하나다.
 *
 * ⚠️ 이 파일이 지키는 것은 **격리**뿐이다. "하단 화살표는 여전히 넘긴다"는 프로그램 호출이라
 *    (`flipNext()`는 DOM 이벤트를 안 탄다) 이 그물 밖이고 브라우저 실측으로 확인했다.
 */

afterEach(() => cleanup());

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: `${word}의 뜻이에요.`,
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const WORDS = [W('a', '시냇물'), W('b', '둥지'), W('c', '풀숲'), W('d', '주먹'), W('e', '다행')];
const PAGE = { number: 3, content: '루비는 숲길 끝에서 반짝이는 무언가를 보았어요.' };

/** 플립북 컨테이너 대역 — 눌림이 여기까지 오면 실제 책에서는 **책장이 넘어간다**. */
function renderInFlipbook(ui: React.ReactElement) {
  const book = document.createElement('div');
  document.body.appendChild(book);
  let reached = 0;
  const count = () => { reached += 1; };
  for (const type of ['pointerdown', 'mousedown', 'touchstart']) book.addEventListener(type, count);
  const utils = render(ui, { container: book });
  return { ...utils, book, presses: () => reached };
}

/** 실제 라이브러리와 같은 조건 — 버블링하는 네이티브 이벤트. */
function press(el: Element) {
  for (const type of ['pointerdown', 'mousedown', 'touchstart']) {
    el.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
  }
}

/* ── 본문 리프 ─────────────────────────────────────────────── */

const BOOK_LEAVES: Array<[string, React.ReactElement]> = [
  ['ImagePage (그림 면)', <ImagePage page={{ number: 3 }} />],
  ['TextPage (글 면)', <TextPage page={PAGE} />],
  ['SpreadPage (폰 한 장)', <SpreadPage page={PAGE} />],
  ['CoverPage (표지)', <CoverPage title="루비와 숲속 친구들" author="지우" />],
  ['BackCover (뒤표지)', <BackCover title="루비와 숲속 친구들" author="지우" />],
  ['BlankPage (면지)', <BlankPage />],
  ['LetterPage (편지)', <LetterPage authorName="지우" />],
];

for (const [name, ui] of BOOK_LEAVES) {
  test(`본문 — ${name}을 눌러도 넘김으로 새지 않는다`, () => {
    const { book, presses } = renderInFlipbook(ui);
    // 리프 **안쪽**을 누른다 — 실제 손가락이 닿는 곳(그림·글자)이 리프 루트가 아니라 그 아래다.
    const shell = book.firstElementChild!.firstElementChild!;
    press(shell.firstElementChild ?? shell);
    expect(presses()).toBe(0);
  });
}

/* ── 부록 리프 ─────────────────────────────────────────────── */

test('부록 — 활동 상자를 누르면 넘김으로 새지 않는다', () => {
  const { container, presses } = renderInFlipbook(
    <AppendixSlotPage slot={APPENDIX_SLOTS[0]} authorName="지우" roomy>
      <button data-testid="card">커다란</button>
    </AppendixSlotPage>,
  );
  press(container.querySelector('[data-testid="card"]')!);
  expect(presses()).toBe(0);
});

test('🔴 부록 — 활동 상자 **밖**(머리글)도 넘김으로 새지 않는다', () => {
  // 2026-08-05 ① 회귀 지점. 종전 구현은 여기서 눌림이 통과해 책장이 넘어갔다.
  const { container, presses } = renderInFlipbook(
    <AppendixSlotPage slot={APPENDIX_SLOTS[0]} authorName="지우" roomy>
      <button>커다란</button>
    </AppendixSlotPage>,
  );
  press(container.querySelector('h2')!);
  expect(presses()).toBe(0);
});

test('🔴 부록 — 무대 면(왼쪽)도 넘김으로 새지 않는다', () => {
  const { container, presses } = renderInFlipbook(
    <AppendixStage words={WORDS} slot={1} grownUpTo={1} />,
  );
  /* 🔴 종전엔 여정 레일을 눌렀다. 레일이 **펼침에서 걷히면서**(편집장 2026-10-07 ·
     `AppendixStage.tsx` 그 자리 주석) 누를 대상이 사라졌고, 테스트는 `null.dispatchEvent`로
     죽었다. 계약 자체는 그대로 살아 있다 — **이 면 어디를 눌러도 책장이 안 넘어간다**.
     그래서 자[尺]를 버리지 않고 **남아 있는 요소**(그 장의 삽화)로 겨눈다. 삽화는 이 면의
     세로 대부분을 먹으므로 아이 손가락이 실제로 닿는 자리이기도 하다. */
  press(container.querySelector('[data-testid="journey-art"]')!);
  expect(presses()).toBe(0);
});

test('부록 — 무대 면은 폰(compact)도 같다', () => {
  const { container, presses } = renderInFlipbook(
    <AppendixStage words={WORDS} slot={1} grownUpTo={1} compact />,
  );
  press(container.querySelector('[data-testid="rail-step"]')!);
  expect(presses()).toBe(0);
});

/* ── 그물이 헐겁지 않은지 ──────────────────────────────────── */

test('격리는 리프 밖까지 먹지 않는다 — 대역 조상 자신은 여전히 센다', () => {
  const { book, presses } = renderInFlipbook(<BlankPage />);
  press(book);
  expect(presses()).toBe(3);
});

test('🔴 본문 리프를 새로 만들고 격리를 빠뜨리면 잡는다', () => {
  // 위 목록은 사람이 손으로 적는다 — 리프가 늘었는데 목록이 안 늘면 그 리프는 무방비이고
  // 테스트는 조용히 초록이다(이 계열이 두 번 그렇게 지나갔다). 소스에서 세어 대조한다.
  const src = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), 'book', 'BookPages.tsx'),
    'utf8',
  );
  const leaves = src.match(/^export const \w+ = forwardRef</gm) ?? [];
  const isolations = src.match(/useFlipIsolation</g) ?? [];
  expect(leaves.length).toBe(BOOK_LEAVES.length);
  expect(isolations.length).toBe(leaves.length);
});
