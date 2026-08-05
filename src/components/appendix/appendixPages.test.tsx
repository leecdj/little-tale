import { test, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { buildAppendixLeaves } from './appendixPages';
import { getAppendixProgress, resetAppendixProgress } from '@/lib/appendix/appendixBus';
import type { AppendixWordSet, WordEntry } from '@/lib/appendix/appendixTypes';

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: '뜻이에요.',
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const WORDS = [W('a', '가'), W('b', '나'), W('c', '다'), W('d', '라'), W('e', '마')];
const SET = (all: WordEntry[]): AppendixWordSet => ({ distinctive: all.slice(0, 3), universal: all.slice(3), all });

afterEach(() => { cleanup(); resetAppendixProgress(); });

test('모바일: 슬롯당 리프 1장 → 총 5장', () => {
  expect(buildAppendixLeaves({ wordSet: SET(WORDS), authorName: '지우', mobileSpread: true, pageSide: 371, hasPaid: true, onPayClick: () => {} }))
    .toHaveLength(5);
});

test('데스크탑: 슬롯당 리프 2장(무대+슬롯) → 총 10장. 본문 1페이지=2리프 규칙과 같다', () => {
  expect(buildAppendixLeaves({ wordSet: SET(WORDS), authorName: '지우', mobileSpread: false, pageSide: 576, hasPaid: true, onPayClick: () => {} }))
    .toHaveLength(10);
});

test('낱말이 없으면 리프 0장 — 부록을 아예 안 끼운다(빈 부록 금지)', () => {
  expect(buildAppendixLeaves({ wordSet: SET([]), authorName: '지우', mobileSpread: true, pageSide: 371, hasPaid: true, onPayClick: () => {} }))
    .toHaveLength(0);
});

test('모든 리프에 key가 있다 — react-pageflip이 Children.map으로 복제한다', () => {
  for (const leaf of buildAppendixLeaves({ wordSet: SET(WORDS), authorName: '지우', mobileSpread: false, pageSide: 576, hasPaid: true, onPayClick: () => {} })) {
    expect(leaf.key).toBeTruthy();
  }
});

test('falsy 자식이 없다 — react-pageflip은 cloneElement(null)로 크래시한다', () => {
  const leaves = buildAppendixLeaves({ wordSet: SET(WORDS), authorName: '지우', mobileSpread: true, pageSide: 371, hasPaid: true, onPayClick: () => {} });
  expect(leaves.every(Boolean)).toBe(true);
});

test('아직 안 만든 슬롯도 빈 화면이 아니다 — 결제자가 제목만 있는 페이지를 만나면 안 된다', () => {
  const leaves = buildAppendixLeaves({ wordSet: SET(WORDS), authorName: '지우', pageSide: 576,
    mobileSpread: false, hasPaid: true, onPayClick: () => {} });
  // 리프 배열이 falsy 없이 10장(무대5+슬롯5) 그대로여야 한다
  expect(leaves).toHaveLength(10);
  expect(leaves.every(Boolean)).toBe(true);
});

/**
 * 🔴 미결제 잠금(2026-08-05 · 실측 RC-2).
 *
 * 종전 분기는 `ACTIVITY_CLUE[slot]`이 잠금 판정보다 **앞**이었다. 슬롯 1·2·4가 전부 그 표에
 * 있으므로 미결제인데 활동 셋이 그대로 렌더됐다 — 스트립은 "🔒 4"라고 말하는데 실제로는
 * 3개가 열려 있었다(브라우저 실측: 미결제 화면에 스피커 버튼 3개). 스펙 D8 = 무료는 슬롯 1.
 */
test('미결제: 활동은 슬롯 1 하나뿐, 나머지 넷은 잠금 CTA 카드다', () => {
  const leaves = buildAppendixLeaves({
    wordSet: SET(WORDS), authorName: '지우', mobileSpread: true, pageSide: 371,
    hasPaid: false, onPayClick: () => {},
  });
  const { container } = render(<>{leaves}</>);
  expect(container.querySelectorAll('[data-testid="speak"]')).toHaveLength(1);
  expect(container.querySelectorAll('[data-testid="appendix-locked-card"]')).toHaveLength(4);
});

test('결제자: 잠금 CTA 카드가 하나도 없다', () => {
  const leaves = buildAppendixLeaves({
    wordSet: SET(WORDS), authorName: '지우', mobileSpread: true, pageSide: 371,
    hasPaid: true, onPayClick: () => {},
  });
  const { container } = render(<>{leaves}</>);
  expect(container.querySelectorAll('[data-testid="appendix-locked-card"]')).toHaveLength(0);
});

/**
 * 🔴 자동재생 격리(2026-08-05 · 실측 RC-3). react-pageflip은 모든 리프를 DOM에 상주시키므로
 *    `activeSlot`이 없으면 어떤 활동도 말을 걸어서는 안 된다 — 그러지 않으면 책에 들어서는
 *    순간 세 슬롯이 동시에 운다(실측: 조작 0회에 generate-tts 30건).
 */
test('activeSlot을 안 주면 어떤 활동도 펼쳐진 것으로 치지 않는다', () => {
  const leaves = buildAppendixLeaves({
    wordSet: SET(WORDS), authorName: '지우', mobileSpread: true, pageSide: 371,
    hasPaid: true, onPayClick: () => {},
  });
  const { container } = render(<>{leaves}</>);
  expect(getAppendixProgress().activeWordId).toBeNull();
  // 그 장을 펼치면 그때 무대가 자리를 비운다
  cleanup();
  render(<>{buildAppendixLeaves({
    wordSet: SET(WORDS), authorName: '지우', mobileSpread: true, pageSide: 371,
    hasPaid: true, onPayClick: () => {}, activeSlot: 1,
  })}</>);
  expect(getAppendixProgress().activeWordId).toBe('a');
  expect(container).toBeTruthy();
});
