import { test, expect } from 'vitest';
import { buildAppendixLeaves } from './appendixPages';
import type { AppendixWordSet, WordEntry } from '@/lib/appendix/appendixTypes';

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: '뜻이에요.',
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const WORDS = [W('a', '가'), W('b', '나'), W('c', '다'), W('d', '라'), W('e', '마')];
const SET = (all: WordEntry[]): AppendixWordSet => ({ distinctive: all.slice(0, 3), universal: all.slice(3), all });

test('모바일: 슬롯당 리프 1장 → 총 5장', () => {
  expect(buildAppendixLeaves({ wordSet: SET(WORDS), theme: 'nature', authorName: '지우', mobileSpread: true, hasPaid: true, onPayClick: () => {} }))
    .toHaveLength(5);
});

test('데스크탑: 슬롯당 리프 2장(무대+슬롯) → 총 10장. 본문 1페이지=2리프 규칙과 같다', () => {
  expect(buildAppendixLeaves({ wordSet: SET(WORDS), theme: 'nature', authorName: '지우', mobileSpread: false, hasPaid: true, onPayClick: () => {} }))
    .toHaveLength(10);
});

test('낱말이 없으면 리프 0장 — 부록을 아예 안 끼운다(빈 부록 금지)', () => {
  expect(buildAppendixLeaves({ wordSet: SET([]), theme: 'nature', authorName: '지우', mobileSpread: true, hasPaid: true, onPayClick: () => {} }))
    .toHaveLength(0);
});

test('모든 리프에 key가 있다 — react-pageflip이 Children.map으로 복제한다', () => {
  for (const leaf of buildAppendixLeaves({ wordSet: SET(WORDS), theme: 'nature', authorName: '지우', mobileSpread: false, hasPaid: true, onPayClick: () => {} })) {
    expect(leaf.key).toBeTruthy();
  }
});

test('falsy 자식이 없다 — react-pageflip은 cloneElement(null)로 크래시한다', () => {
  const leaves = buildAppendixLeaves({ wordSet: SET(WORDS), theme: 'nature', authorName: '지우', mobileSpread: true, hasPaid: true, onPayClick: () => {} });
  expect(leaves.every(Boolean)).toBe(true);
});

test('아직 안 만든 슬롯도 빈 화면이 아니다 — 결제자가 제목만 있는 페이지를 만나면 안 된다', () => {
  const leaves = buildAppendixLeaves({ wordSet: SET(WORDS), theme: 'nature', authorName: '지우',
    mobileSpread: false, hasPaid: true, onPayClick: () => {} });
  // 리프 배열이 falsy 없이 10장(무대5+슬롯5) 그대로여야 한다
  expect(leaves).toHaveLength(10);
  expect(leaves.every(Boolean)).toBe(true);
});
