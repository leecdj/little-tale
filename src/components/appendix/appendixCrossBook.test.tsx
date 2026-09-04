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
import { getAppendixProgress, resetAppendixProgress, restoreAppendixProgress, solvedWordsIn } from '@/lib/appendix/appendixBus';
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

// [PRD-P1-002 2026-08-08] 저장소가 localStorage로 바뀌었다 — sessionStorage를 비우면
// 진행 저장본이 **테스트 사이에 살아남아** 다음 케이스를 오염시킨다(이 파일이 검증하는
// "책이 바뀌면 진행을 물려받지 않는다"가 바로 그 오염에 취약하다).
afterEach(() => { cleanup(); resetAppendixProgress(); localStorage.clear(); });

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
 * 🔴 **배선 게이트** — 위 사실을 제품에서 무해하게 만드는 것은 `PreviewStory`의 한 줄뿐이다.
 *    렌더 테스트로는 그 한 줄이 지워진 것을 못 잡는다(부록 레이어만 보면 동작이 같다).
 *    그래서 **소스에서** 확인한다 — 보고 있는 책 id가 바뀔 때 진행을 갈아끼우는가.
 *
 *    ⚠️ 계약이 한 번 바뀌었다(2026-08-06): 처음엔 `resetAppendixProgress()`만 불렀는데,
 *       EXP-P1-005(새로고침 복구)를 넣으면서 `restoreAppendixProgress(bookId)`로 옮겼다.
 *       그쪽이 **안에서 먼저 리셋**하므로 두 목적이 한 호출로 만족된다(아래 테스트가 그걸 잠근다).
 *
 *    이 게이트가 붉어졌다면 두 번째 책의 부록이 다시 잠긴 것이다. 지우지 말고 원인을 찾을 것.
 */
test('PreviewStory가 책이 바뀔 때 부록 진행을 갈아끼운다 — FLOW-P0-001 배선 게이트', () => {
  const src = readFileSync('src/pages/PreviewStory.tsx', 'utf8');
  expect(src, 'restoreAppendixProgress import가 사라졌다').toContain('restoreAppendixProgress');
  // 호출이 **effect 안**에 있고 deps가 책 id여야 한다 — 마운트 1회로는 라우트 이동을 못 잡는다.
  expect(/restoreAppendixProgress\(bookId\);\s*\}, \[routeStoryId\]\);/.test(src),
    'routeStoryId를 deps로 하는 복구 effect가 없다').toBe(true);
});

/**
 * 🔴 **부록을 그리는 화면이 늘면 이 게이트도 같이 늘어야 한다** [추가 2026-09-04 · reviewer 지적].
 *
 * 랜딩 샘플북 팝업(`SampleBookViewer`)이 `buildAppendixLeaves`의 두 번째 소비처가 됐다.
 * 위 게이트는 `PreviewStory.tsx` **소스만** 읽으므로 새 화면에서 같은 한 줄이 지워져도
 * 영원히 초록이었다 — 존재가 목표를 보증하지 않는 프록시가 될 뻔한 자리다.
 *
 * 팝업은 오히려 여기가 더 잘 터진다: 한 세션에서 세 권을 **연달아** 열기 때문이다
 * (A책 부록을 다 푼 사람이 B책을 열면 «다 했어요»로 열린다).
 */
/*
 * ⚠️ **이 게이트가 잡는 것과 못 잡는 것** (2026-09-04 반증으로 확인):
 *    잡는다 — effect·호출을 **지우면** 붉어진다(실측: 그 줄만 지우고 FAIL 확인).
 *    못 잡는다 — 호출을 **주석 처리**하면 문자열이 남아 통과한다(위 PreviewStory 게이트도 동일).
 *    소스 grep 게이트의 구조적 한계다. 주석 처리는 리뷰에서 눈에 띄는 편집이라 이 한계는
 *    감수한다 — 여기서 파서를 들이면 게이트가 게이트보다 비싸진다.
 */
test('SampleBookViewer도 책이 바뀔 때 부록 진행을 갈아끼운다 — 같은 배선 게이트', () => {
  const src = readFileSync('src/components/sample/SampleBookViewer.tsx', 'utf8');
  expect(src, 'restoreAppendixProgress import가 사라졌다').toContain('restoreAppendixProgress');
  expect(/restoreAppendixProgress\(book\.id\);\s*\}, \[book\.id\]\);/.test(src),
    'book.id를 deps로 하는 복구 effect가 없다 — 두 번째 책의 부록이 «다 했어요»로 열린다').toBe(true);
});

/**
 * 🔴 **복구가 리셋을 포함한다** — 이 성질이 깨지면 위 배선이 있어도 FLOW-P0-001이 되살아난다.
 *    저장본이 없는 책(=처음 여는 책)으로 복구를 부르면 이전 책의 진행이 남으면 안 된다.
 */
test('다른 책으로 복구하면 이전 책 진행이 남지 않는다 — 저장소가 버그를 굳히지 않게', () => {
  const a = render(<>{leaves(BOOK_A)}</>);
  finishSlotOne(a.container);
  expect(getAppendixProgress().solvedSlots).toContain(1);
  a.unmount();

  restoreAppendixProgress('another-book-id'); // 저장본 없는 다른 책

  expect(getAppendixProgress().solvedSlots).toHaveLength(0);
  const b = render(<>{leaves(BOOK_B)}</>);
  expect(leafOf(b.container, 1).querySelectorAll('[data-testid="choice-card"]')).toHaveLength(3);
});

/** 🔴 같은 책으로 돌아오면(새로고침) 진행이 살아난다 — EXP-P1-005. */
test('새로고침해도 그 책의 진행이 돌아온다 (EXP-P1-005)', () => {
  restoreAppendixProgress('book-a');       // 이 책을 연다
  const a = render(<>{leaves(BOOK_A)}</>);
  finishSlotOne(a.container);
  a.unmount();

  resetAppendixProgress();                  // 새로고침 = 메모리가 비워진 상태
  expect(getAppendixProgress().solvedSlots).toHaveLength(0);

  expect(restoreAppendixProgress('book-a'), '저장본을 못 찾았다').toBe(true);
  expect(getAppendixProgress().solvedSlots).toContain(1);
  expect(solvedWordsIn(getAppendixProgress(), 1)).toHaveLength(5);
});
