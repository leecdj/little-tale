import { test, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { buildAppendixLeaves } from './appendixPages';
import { APPENDIX_SLOTS } from '@/lib/appendix/appendixJourney';
import { APPENDIX_PAGE_COUNT } from '@/lib/storyConstants';
import { FREE_APPENDIX_SLOT } from '@/lib/appendix/appendixAccess';
import { getAppendixProgress, resetAppendixProgress } from '@/lib/appendix/appendixBus';
import type { AppendixWordSet, WordEntry } from '@/lib/appendix/appendixTypes';

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: '뜻이에요.',
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const WORDS = [W('a', '가'), W('b', '나'), W('c', '다'), W('d', '라'), W('e', '마')];
const SET = (all: WordEntry[]): AppendixWordSet => ({ distinctive: all.slice(0, 3), universal: all.slice(3), all });

afterEach(() => { cleanup(); resetAppendixProgress(); });

/** 장수는 **상수 하나**가 진실이다 — 4장 축소(2026-08-06) 때 리프 수를 손으로 세다 어긋나지 않게. */
test('장수는 APPENDIX_PAGE_COUNT 하나가 정한다 — 여정 배열과 어긋나면 붉어진다', () => {
  expect(APPENDIX_SLOTS).toHaveLength(APPENDIX_PAGE_COUNT);
  expect(APPENDIX_SLOTS.map((s) => s.index)).toEqual([1, 2, 3, 4]);
  expect(APPENDIX_SLOTS.map((s) => s.title)).toEqual(['듣고 찾기', '뜻 알기', '글자 쌓기', '질문하기']);
});

test('모바일: 슬롯당 리프 1장', () => {
  expect(buildAppendixLeaves({ wordSet: SET(WORDS), authorName: '지우', mobileSpread: true, pageSide: 371, hasPaid: true, onPayClick: () => {} }))
    .toHaveLength(APPENDIX_PAGE_COUNT);
});

test('데스크탑: 슬롯당 리프 2장(무대+슬롯). 본문 1페이지=2리프 규칙과 같다', () => {
  expect(buildAppendixLeaves({ wordSet: SET(WORDS), authorName: '지우', mobileSpread: false, pageSide: 576, hasPaid: true, onPayClick: () => {} }))
    .toHaveLength(APPENDIX_PAGE_COUNT * 2);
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
  // 리프 배열이 falsy 없이 (무대+슬롯)×장수 그대로여야 한다
  expect(leaves).toHaveLength(APPENDIX_PAGE_COUNT * 2);
  expect(leaves.every(Boolean)).toBe(true);
});

/**
 * 🔴 미결제 잠금(2026-08-05 · 실측 RC-2).
 *
 * 종전 분기는 `ACTIVITY_CLUE[slot]`이 잠금 판정보다 **앞**이었다. 그 표에 든 슬롯이 전부
 * 미결제인데 활동 그대로 렌더됐다 — 스트립은 잠겼다고 말하는데 실제로는 열려 있었다
 * (브라우저 실측: 미결제 화면에 스피커 버튼 3개). 스펙 D8 = 무료는 슬롯 1.
 */
test('미결제: 활동은 슬롯 1 하나뿐, 나머지는 전부 잠금 CTA 카드다', () => {
  const leaves = buildAppendixLeaves({
    wordSet: SET(WORDS), authorName: '지우', mobileSpread: true, pageSide: 371,
    hasPaid: false, onPayClick: () => {},
  });
  const { container } = render(<>{leaves}</>);
  expect(container.querySelectorAll('[data-testid="speak"]')).toHaveLength(FREE_APPENDIX_SLOT);
  expect(container.querySelectorAll('[data-testid="appendix-locked-card"]'))
    .toHaveLength(APPENDIX_PAGE_COUNT - FREE_APPENDIX_SLOT);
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
 * 🔴 **부록은 스스로 말하지 않는다**(편집장 지시 2026-08-06 — "소리는 버튼을 눌러야만").
 *
 * 종전엔 `activeSlot`으로 "펼쳐진 장에서만 울리게" 막았는데, 이제 자동재생 자체가 없다.
 * 그래서 게이트도 인자가 아니라 **행동**으로 잰다: 부록 전체를 렌더만 하고 아무것도 누르지
 * 않았을 때 진행 상태가 움직이면 안 된다(무대가 자리를 비우는 것 = 활동이 말을 걸었다는 뜻).
 */
test("slotCount=2면 데스크탑 4리프·폰 2리프, 인자 없음은 종전(8·4)", () => {
  // 파일 상단의 SET(WORDS)·'지우'가 기존 테스트와 같은 픽스처다
  const base = { wordSet: SET(WORDS), authorName: '지우', pageSide: 576, hasPaid: true, onPayClick: () => {} };
  expect(buildAppendixLeaves({ ...base, mobileSpread: false, slotCount: 2 })).toHaveLength(4);
  expect(buildAppendixLeaves({ ...base, mobileSpread: true, pageSide: 371, slotCount: 2 })).toHaveLength(2);
  expect(buildAppendixLeaves({ ...base, mobileSpread: false })).toHaveLength(8);
  expect(buildAppendixLeaves({ ...base, mobileSpread: true, pageSide: 371 })).toHaveLength(4);
});

test('아무것도 안 눌렀으면 부록은 조용하다 — 렌더만으로 진행이 움직이지 않는다', () => {
  const { container } = render(<>{buildAppendixLeaves({
    wordSet: SET(WORDS), authorName: '지우', mobileSpread: true, pageSide: 371,
    hasPaid: true, onPayClick: () => {},
  })}</>);
  // 아무것도 **풀리지** 않았다. (지금 찾는 낱말이 장마다 표시되는 것은 소리가 아니라 눈의 신호라
  //  렌더 시점에 서는 게 맞다 — 무대가 그 자리를 비워 "여기를 찾는 중"을 말한다.)
  expect(getAppendixProgress().solvedWordsBySlot).toEqual({});
  expect(getAppendixProgress().solvedSlots).toHaveLength(0);
  expect(container).toBeTruthy();
});
