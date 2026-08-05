import { test, expect, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * ⚠️ `canvas-confetti`는 jsdom에서 **테스트가 끝난 뒤** 터진다 — `requestAnimationFrame`
 *    콜백이 2D 컨텍스트(jsdom엔 없다)를 만지므로 컴포넌트의 동기 try/catch가 못 잡고,
 *    러너가 unhandled error로 비정상 종료한다(실측 2026-08-06: 247건 전부 통과인데 exit 1).
 *    `ListenAndFind.test.tsx`가 같은 이유로 같은 대역을 세운다.
 */
vi.mock('canvas-confetti', () => ({ default: () => {} }));
import { render, cleanup, fireEvent } from '@testing-library/react';
import { buildAppendixLeaves } from './appendixPages';
import { getAppendixProgress, resetAppendixProgress } from '@/lib/appendix/appendixBus';
import type { AppendixWordSet, WordEntry } from '@/lib/appendix/appendixTypes';

/**
 * 🔴 **감사 재현 — 부록 진행이 책을 가리지 않는다**(FLOW-P0-001 · 2026-08-06).
 *
 * `appendixBus`의 상태는 **모듈 전역**이다(`appendixBus.ts:50` — `let state`). SPA라 라우트를
 * 옮겨도 모듈은 살아 있으므로, 한 세션에서 A책을 끝내고 B책을 열면 A의 진행이 그대로 남는다.
 * 리셋 함수(`resetAppendixProgress`)는 존재하지만 **제품 코드에서 아무도 부르지 않는다**
 * (`grep -rn resetAppendixProgress src/` → `DesignPreview.tsx`(QA 하네스)뿐).
 *
 * 결과가 표시 오류에서 그치지 않는 이유: `SlotActivity`가 `solvedSlots.includes(slot)`이면
 * 활동 대신 **완료 지도**를 그린다(`appendixPages.tsx:131,136`). 즉 B책의 부록은
 * **놀 수가 없다** — 열자마자 "다 했어요" 화면이다.
 *
 * 이 테스트는 그 사고를 재현한다. 고치면(진입 시 리셋) 이 파일이 회귀 게이트가 된다.
 */

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: `${word}의 뜻이에요.`,
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const SET = (ws: WordEntry[]): AppendixWordSet => ({ distinctive: ws, universal: [], all: ws });

/** A책과 B책은 **낱말이 다르다** — 진행이 넘어오는지 보려면 서로 다른 세트여야 한다. */
const BOOK_A = SET([W('a1', '성벽'), W('a2', '심술'), W('a3', '덜커덩'), W('a4', '씩씩'), W('a5', '두근')]);
const BOOK_B = SET([W('b1', '시냇물'), W('b2', '둥지'), W('b3', '풀숲'), W('b4', '조약돌'), W('b5', '반짝')]);

const leaves = (wordSet: AppendixWordSet) => buildAppendixLeaves({
  wordSet, authorName: '지우', mobileSpread: true, pageSide: 371,
  hasPaid: true, onPayClick: () => {},
});

afterEach(() => { cleanup(); resetAppendixProgress(); });

/**
 * ⚠️ 컨테이너에는 **네 장이 한꺼번에** 들어 있다(react-pageflip이 리프를 전부 상주시키는
 *    구조 그대로다). 그래서 "카드가 몇 장이냐"를 컨테이너 전체로 세면 슬롯 1·2가 섞인다 —
 *    반드시 그 장의 리프 안에서만 센다.
 */
const leafOf = (container: HTMLElement, slot: number): HTMLElement => {
  const stages = [...container.querySelectorAll('[data-testid="appendix-stage"]')];
  const leaf = stages[slot - 1]?.closest('.book-page');
  return (leaf as HTMLElement) ?? container;
};

/** A책 슬롯 1을 끝까지 푼다 — 실제 아이가 하는 것과 같은 경로(카드 → 다음). */
function finishSlotOne(container: HTMLElement) {
  const leaf = leafOf(container, 1);
  for (let i = 0; i < 6; i++) {
    const cards = [...leaf.querySelectorAll('[data-testid="choice-card"]')];
    if (!cards.length) break;
    for (const c of cards) {
      fireEvent.click(c);
      if (leaf.querySelector('[data-testid="next-question"]')) break;
    }
    const next = leaf.querySelector('[data-testid="next-question"]');
    if (!next) break;
    fireEvent.click(next);
  }
}

test('A책 슬롯 1을 끝내면 그 책에서는 지도가 뜬다 — 정상 동작', () => {
  const { container } = render(<>{leaves(BOOK_A)}</>);
  finishSlotOne(container);
  expect(getAppendixProgress().solvedSlots).toContain(1);
  expect(leafOf(container, 1).querySelector('[data-testid="appendix-map"]')).toBeTruthy();
});

/**
 * 🔴 **왜 리셋이 필요한가** — 이 테스트는 부록 레이어만 떼어 놓았을 때의 사실을 적는다.
 *    버스는 책을 구분하지 않으므로, **리셋이 없으면** B책 1장이 활동 대신 지도로 뜬다.
 *    (제품에서는 `PreviewStory`가 책이 바뀔 때 리셋한다 — 그 배선은 아래 소스 게이트가 지킨다.)
 */
test('리셋이 없으면 B책 부록 1장이 놀 수 없는 상태로 뜬다 — 이 구조의 사실 (FLOW-P0-001)', () => {
  const a = render(<>{leaves(BOOK_A)}</>);
  finishSlotOne(a.container);
  a.unmount(); // 라우트 이동 — 모듈 전역 버스는 살아남는다

  const b = render(<>{leaves(BOOK_B)}</>);
  const slot1 = leafOf(b.container, 1);
  // B책 1장은 아직 아무것도 안 했는데 **활동이 없고 지도가 서 있다.**
  expect(slot1.querySelector('[data-testid="appendix-map"]')).toBeTruthy();
  expect(slot1.querySelectorAll('[data-testid="choice-card"]')).toHaveLength(0);
  // …그리고 A책의 진행이 B책 것으로 남아 있다.
  expect(getAppendixProgress().solvedSlots).toContain(1);
});

/** 고침의 계약 — 새 책에 들어갈 때 `resetAppendixProgress()`를 부르면 B책이 정상으로 선다. */
test('리셋하면 B책 부록이 정상으로 선다 — 고침의 계약', () => {
  const a = render(<>{leaves(BOOK_A)}</>);
  finishSlotOne(a.container);
  a.unmount();

  resetAppendixProgress(); // ← 제품이 새 책 진입에서 해야 하는 일

  const b = render(<>{leaves(BOOK_B)}</>);
  const slot1 = leafOf(b.container, 1);
  expect(slot1.querySelectorAll('[data-testid="choice-card"]')).toHaveLength(3);
  expect(slot1.querySelector('[data-testid="appendix-map"]')).toBeNull();
});

/**
 * 🔴 **배선 게이트** — 위 사실을 제품에서 무해하게 만드는 것은 `PreviewStory`의 리셋 한 줄뿐이다.
 *    렌더 테스트로는 그 한 줄이 지워진 것을 못 잡는다(부록 레이어만 보면 동작이 같다).
 *    그래서 **소스에서** 확인한다 — 보고 있는 책 id가 바뀔 때 비우는가.
 *
 *    이 게이트가 붉어졌다면 두 번째 책의 부록이 다시 잠긴 것이다. 지우지 말고 원인을 찾을 것.
 */
test('PreviewStory가 책이 바뀔 때 부록 진행을 비운다 — FLOW-P0-001 배선 게이트', () => {
  const src = readFileSync('src/pages/PreviewStory.tsx', 'utf8');
  expect(src, 'resetAppendixProgress import가 사라졌다').toContain('resetAppendixProgress');
  // 호출이 **effect 안**에 있고 deps가 책 id여야 한다 — 마운트 1회로는 라우트 이동을 못 잡는다.
  const effect = /useEffect\(\(\) => \{\s*resetAppendixProgress\(\);\s*\}, \[routeStoryId\]\);/;
  expect(effect.test(src), 'routeStoryId를 deps로 하는 리셋 effect가 없다').toBe(true);
});
