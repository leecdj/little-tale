import { test, expect, afterEach } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { ParentTalkCard } from './ParentTalkCard';
import type { WordEntry } from '@/lib/appendix/appendixTypes';
import { getAppendixProgress, resetAppendixProgress, solvedWordsIn } from '@/lib/appendix/appendixBus';

afterEach(() => { cleanup(); resetAppendixProgress(); });

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: `${word}의 뜻이에요.`,
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const MIMETIC = (id: string, word: string): WordEntry => ({ ...W(id, word), pos: '의태어' });
const ADV = (id: string, word: string): WordEntry => ({ ...W(id, word), pos: '부사' });
const EXCL = (id: string, word: string): WordEntry => ({ ...W(id, word), pos: '감탄사' });
/** 품사가 갈래를 정하므로(`kindForPos`) 셋이 다 나오게 섞어 둔다 — 명사·의태어·부사. */
const WORDS = [W('a', '시냇물'), W('b', '둥지'), MIMETIC('c', '찰방찰방'), ADV('d', '도무지'), EXCL('e', '고마워')];
const PAGES = [{ number: 3, content: '졸졸졸 시냇물이 흘렀어요.' }, { number: 5, content: '둥지가 기울었어요.' }];

const P = (o = {}) => ({ words: WORDS, authorName: '지우', pages: PAGES, ...o });

const pick = (c: HTMLElement, i: number) =>
  fireEvent.click(c.querySelectorAll('[data-testid="pick-word"]')[i]);

test('오늘의 낱말 다섯이 고를 수 있게 서 있다', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  expect(container.querySelectorAll('[data-testid="today-word"]')).toHaveLength(5);
  expect(container.querySelectorAll('[data-testid="pick-word"]')).toHaveLength(5);
});

/**
 * 🔴 이 장의 핵심 계약 — **고르기 전에는 질문이 없다.**
 * 미리 띄워 두면 아이가 고르는 일이 장식이 되고 부모는 이미 뜬 질문을 읽어 버린다.
 */
test('고르기 전에는 질문이 뜨지 않는다 — 아이가 여는 것이다', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  expect(container.querySelector('[data-testid="picked-talk"]')).toBeNull();
  expect(container.textContent).not.toContain('찾아오기');
});

/** 🔴 **질문만 남긴다**(편집장 2026-08-07) — 갈래 배지(pill)도 쪽 링크도 이 장의 일이 아니다. */
test('낱말을 고르면 질문 말풍선 하나만 열린다 — 배지·쪽 링크 없음', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  pick(container, 0);
  expect(container.querySelector('[data-testid="picked-talk"]')).toBeTruthy();
  // 갈래 이름(찾아오기·해 보기·이야기하기)이 화면에 서지 않는다 — 갈래는 문장을 고르는 내부 장치다
  expect(container.textContent).not.toContain('찾아오기');
  expect(container.textContent).not.toContain('해 보기');
  expect(container.textContent).not.toContain('이야기하기');
  expect(container.querySelector('[data-testid="go-to-page"]')).toBeNull();
});

/**
 * 🔴 갈래는 **품사**가 정한다(2026-08-06). 종전엔 고른 자리(`pickedAt % 3`)로 돌렸는데,
 *    그러면 `찰방찰방`(소리)에 "집에서 찾아와 볼까?"가 걸린다. 배지가 사라진 뒤에도
 *    갈래는 질문 **문장**으로 살아 있다.
 */
test('품사가 질문 문장을 고른다 — 명사는 찾아오기형, 의태어는 이야기형', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  pick(container, 0); // 시냇물 = 명사
  expect(container.textContent).toContain('찾아와 볼까');
  pick(container, 2); // 찰방찰방 = 의태어
  expect(container.textContent).toContain('어떤 것이');
  expect(container.textContent).not.toContain('찾아와 볼까');
});

/** 🔴 되돌아가기 방지 — 인출 시험 문구가 이 장에 다시 서면 안 된다. */
test('정답이 있는 질문을 하지 않는다 — "어디서 나왔는지 기억나?" 금지', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  for (let i = 0; i < 5; i++) {
    pick(container, i);
    expect(container.textContent).not.toMatch(/기억나|어디서 나왔|무슨 뜻/);
  }
});

/* 🔴 **이제 어떤 갈래도 아이 이름을 싣지 않는다**(편집장 문안 교체 2026-08-06).
   이름이 들어가던 유일한 자리가 감탄사였는데, 그 문장이
   `누구에게 "고마워!" 하고 말해 본 적이 있어?`로 바뀌며 이름 자리가 사라졌다.
   이름 조사 처리(`withIdo`)는 `parentTalk.test.ts`가 함수 단위로 계속 지킨다 —
   이름을 쓰는 틀이 다시 생겼을 때 같은 함정(‘하나이도’)을 밟지 않기 위해서다. */
test('질문은 아이 이름 없이도 완결된다 — 토큰 잔재가 없다', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  for (let i = 0; i < 5; i++) {
    pick(container, i);
    expect(container.textContent).not.toContain('{이름');
    expect(container.textContent).not.toMatch(/(^|\s)도\s/);
  }
});

/** 🔴 부록의 끝(결정 3-A) — 정답이 없는 장이라 **참여가 곧 완주**다. */
test('낱말을 하나라도 고르면 이 장이 완주로 기록된다 — 부록에 끝이 생긴다', () => {
  const { container } = render(<ParentTalkCard {...P()} slotIndex={4} />);
  expect(getAppendixProgress().solvedSlots).not.toContain(4);
  pick(container, 0);
  expect(getAppendixProgress().solvedSlots).toContain(4);
  expect(solvedWordsIn(getAppendixProgress(), 4)).toContain('a');
});

test('고른 낱말의 뜻이 부모에게 함께 보인다 — 부모가 설명해 줄 수 있어야 한다', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  pick(container, 0);
  expect(container.textContent).toContain('시냇물의 뜻이에요');
});

/** 🔴 뜻은 **폰에서도** 보인다(편집장 2026-08-07 "모바일에서는 왜 질문에 뜻이 안 나오냐"). */
test('폰에서도 고른 낱말의 뜻이 보인다', () => {
  const { container } = render(<ParentTalkCard {...P({ roomy: false })} />);
  pick(container, 0);
  expect(container.textContent).toContain('시냇물의 뜻이에요');
});

/**
 * 🔴 고른 뒤에도 카드 그림은 정사각이다 — 28px 띠로 눌리던 "찌부"의 재발 방지(2026-08-07).
 *    ⚠️ 치수 표기가 `aspect-square w-full` → **체계 상수**로 바뀌었다(2026-08-14 ·
 *       `appendixSizing.ts` ② 줄). 정사각이라는 계약은 그대로이고, 그것을 만드는 방법이
 *       "폭을 따라간다"에서 "가로·세로를 같은 값으로 못 박는다"로 바뀌었다.
 */
/*
 * ⚠️ 이 테스트는 **계약**(정사각 · 납작 금지)에 묶고 **방법**에는 안 묶는다.
 *    정사각을 만드는 방법이 세 번 바뀌었다: `aspect-square w-full`(칸 폭이 크기를 정한다) →
 *    체계 상수 `h-14 w-14`(2026-08-14) → 다시 `aspect-square w-full`(2026-08-15 · 결정 2-A로
 *    이 자리가 "줄"이 아니라 **보기 카드**가 되면서). 방법을 정규식으로 박아 두면 계약이
 *    지켜지는데도 테스트가 깨진다 — 실제로 매번 깨졌다.
 */
test('낱말을 골라도 카드 그림이 납작해지지 않는다 — 정사각 유지', () => {
  const { container } = render(<ParentTalkCard {...P({ roomy: false })} />);
  pick(container, 0);
  const imgs = [...container.querySelectorAll('[data-testid="pick-word"] img')];
  expect(imgs.length).toBeGreaterThan(0);
  for (const img of imgs) {
    const cls = img.className;
    const [, h] = cls.match(/\bh-(\d+)\b/) ?? [];
    const [, w] = cls.match(/\bw-(\d+)\b/) ?? [];
    if (h !== undefined) {
      // 치수를 직접 박는 방법 — 가로·세로가 같아야 하고 28px 띠(h-7)로 눌리면 안 된다.
      expect(w).toBe(h);
      expect(Number(h)).toBeGreaterThan(7);
    } else {
      // 칸 폭이 크기를 정하는 방법 — 비율로 정사각을 못 박는다.
      expect(cls).toMatch(/\baspect-square\b/);
      expect(cls).toMatch(/\bw-full\b/);
    }
  }
});

/** 6음절 낱말("바스락바스락")이 "바스락바…"로 잘리던 QA 결함 — 말줄임 금지 계약. */
test('카드 라벨은 말줄임하지 않는다 — 학습 대상 낱말은 잘리면 안 된다', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  for (const span of container.querySelectorAll('[data-testid="pick-word"] > span')) {
    expect(span.className).not.toContain('truncate');
  }
});

test('채점 요소가 없다 — 고르는 데 정답이 없다(스펙 §3.5)', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  pick(container, 3);
  expect(container.textContent).not.toMatch(/정답|점수|틀렸|맞혔/);
  expect(container.querySelector('[data-testid="choice-card"]')).toBeNull();
});

test('본문이 없어도 이 장은 성립한다 — 복원 경로에서 죽지 않는다', () => {
  const { container } = render(<ParentTalkCard {...P({ pages: [] })} />);
  expect(container.querySelectorAll('[data-testid="today-word"]')).toHaveLength(5);
  pick(container, 0);
  expect(container.querySelector('[data-testid="picked-talk"]')).toBeTruthy();
});
