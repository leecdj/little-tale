import { test, expect, afterEach, vi } from 'vitest';

/**
 * canvas-confetti는 jsdom에서 **테스트가 끝난 뒤** 터진다 — `requestAnimationFrame` 콜백이
 * 캔버스 2D 컨텍스트(jsdom엔 없다)를 만지므로, 컴포넌트의 try/catch(동기)가 못 잡는다.
 * 전역 캔버스 가짜를 깔면 "테스트에선 되는데 실기기에서 안 되는" 통과를 만드므로
 * (`vitestSetup.ts`의 원칙: 깨진 것만 채운다) **여기서만** 모듈을 대역으로 바꾼다.
 * 덤: 정답에만 터지는지를 실제로 잴 수 있게 된다(아래 계약 테스트).
 */
const confettiSpy = vi.fn();
vi.mock('canvas-confetti', () => ({ default: (...args: unknown[]) => confettiSpy(...args) }));
import { render, cleanup, fireEvent, act } from '@testing-library/react';
import { ListenAndFind } from './ListenAndFind';
import { getAppendixProgress, resetAppendixProgress } from '@/lib/appendix/appendixBus';
import type { ListenQuestion } from '@/lib/appendix/appendixQuestions';
import type { WordEntry } from '@/lib/appendix/appendixTypes';

afterEach(() => { cleanup(); resetAppendixProgress(); confettiSpy.mockClear(); });

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: `${word}의 뜻이에요.`,
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const A = W('a', '시냇물'), B = W('b', '둥지'), C = W('c', '풀숲');
const QS: ListenQuestion[] = [{ answer: A, choices: [A, B, C] }, { answer: B, choices: [B, C, A] }];

const cards = (c: HTMLElement) => [...c.querySelectorAll('[data-testid="choice-card"]')];
const pickText = (c: HTMLElement, t: string) =>
  fireEvent.click(cards(c).find((el) => el.textContent?.includes(t))!);

test('보기 카드가 3장 뜬다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  expect(cards(container)).toHaveLength(3);
});

test('정답을 고르면 뜻풀이가 화면에 나온다 — 불변식 1(S4)', () => {
  const { container, getByText } = render(<ListenAndFind questions={QS} />);
  pickText(container, '시냇물');
  expect(getByText(/시냇물의 뜻이에요/)).toBeTruthy();
});

test('오답을 골라도 "틀렸어요"가 안 나온다 — 오답 개념 없음(불변식 2)', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  pickText(container, '둥지');
  expect(container.textContent).not.toMatch(/틀렸|오답|실패|아니에요/);
});

test('오답 2번이면 보기가 3 → 2로 준다 (지원 2단계)', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  const wrong = () => cards(container).find((el) => !el.textContent?.includes('시냇물'))!;
  fireEvent.click(wrong());
  fireEvent.click(wrong());
  expect(cards(container)).toHaveLength(2);
});

test('보기가 줄어도 정답 카드는 남는다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  const wrong = () => cards(container).find((el) => !el.textContent?.includes('시냇물'))!;
  fireEvent.click(wrong());
  fireEvent.click(wrong());
  expect(container.textContent).toContain('시냇물');
});

/**
 * 🔴 진행 표시가 **숫자에서 그림으로** 바뀌었다(2026-08-05 · 개선안 ③).
 *    "낱말 1 / 5"는 글자와 숫자를 읽는 사람의 표시다. 이제 자리 다섯 중 채워진 칸이 진행이고,
 *    지금 찾는 자리가 목표로 표시된다(④). 옛 `q-index`는 그 줄을 **대체**했으므로 사라졌다.
 */
test('정답을 맞히면 다음 문항으로 넘어간다 — 모은 자리가 하나 차고 목표가 옮겨간다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  const slots = () => [...container.querySelectorAll('[data-testid="collected-slot"]')];
  expect(slots().filter((s) => s.getAttribute('data-filled') === 'true')).toHaveLength(0);
  expect(slots()[0].getAttribute('data-target')).toBe('true');

  pickText(container, '시냇물');
  fireEvent.click(container.querySelector('[data-testid="next-question"]')!);

  expect(slots().filter((s) => s.getAttribute('data-filled') === 'true')).toHaveLength(1);
  // 목표는 다음 낱말로 옮겨간다 — 채워진 자리는 더 이상 목표가 아니다
  expect(slots()[0].getAttribute('data-target')).toBe('false');
  expect(slots()[1].getAttribute('data-target')).toBe('true');
});

test('자리는 이 책의 낱말 수만큼이다 — 카운터 줄을 쌓지 않고 대체했다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  expect(container.querySelectorAll('[data-testid="collected-slot"]')).toHaveLength(QS.length);
  // 옛 숫자 카운터가 남아 있으면 같은 정보가 두 줄이 된다(세로가 유일한 희소 자원)
  expect(container.querySelector('[data-testid="q-index"]')).toBeNull();
});

test('다음 문항에서 지원 단계가 처음으로 돌아간다 — 앞 문항의 실수가 따라오지 않는다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  const wrong = () => cards(container).find((el) => !el.textContent?.includes('시냇물'))!;
  fireEvent.click(wrong());
  fireEvent.click(wrong()); // 보기 2장으로 줄어든 상태
  pickText(container, '시냇물');
  fireEvent.click(container.querySelector('[data-testid="next-question"]')!);
  expect(cards(container)).toHaveLength(3);
});

test('마지막 문항을 맞히면 onAllDone이 불린다', () => {
  const onAllDone = vi.fn();
  const { container } = render(<ListenAndFind questions={QS} onAllDone={onAllDone} />);
  pickText(container, '시냇물');
  fireEvent.click(container.querySelector('[data-testid="next-question"]')!);
  pickText(container, '둥지');
  fireEvent.click(container.querySelector('[data-testid="next-question"]')!);
  expect(onAllDone).toHaveBeenCalled();
});

test('스피커가 있고, 아직 안 눌렀으면 맥동한다 — 무언 어포던스(대신 눌러주진 않는다)', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  const sp = container.querySelector('[data-testid="speak"]')!;
  expect(sp).toBeTruthy();
  expect(sp.className).toContain('animate-pulse');
});

test('스피커를 한 번 누르면 맥동이 멈춘다 — 할 일을 알았으니 더 조르지 않는다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  const sp = container.querySelector('[data-testid="speak"]')!;
  fireEvent.click(sp);
  expect(container.querySelector('[data-testid="speak"]')!.className).not.toContain('animate-pulse');
});

test('펼친 장에서 찾는 낱말을 버스에 올린다 — 무대가 그 자리를 비우는 신호다', () => {
  render(<ListenAndFind questions={QS} active />);
  expect(getAppendixProgress().activeWordId).toBe('a');
});

/**
 * 🔴 회귀 잠금(2026-08-05) — react-pageflip은 모든 리프를 DOM에 상주시키므로 이 컴포넌트는
 *    아이가 그 장을 열지 않아도 마운트돼 있다. `active` 없이 말을 걸면
 *    ① 책 진입에서 슬롯 1·2·4의 자동재생이 겹쳐 나고(실측 generate-tts 30건)
 *    ② 안 보이는 슬롯이 `activeWordId`를 덮어써 무대가 엉뚱한 자리를 비운다.
 */
test('펼치지 않은 장은 조용하다 — 버스도 건드리지 않는다', () => {
  render(<ListenAndFind questions={QS} />);
  expect(getAppendixProgress().activeWordId).toBeNull();
});

test('맞히면 그 낱말이 버스에 오른다 — 무대에 색이 찬다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  pickText(container, '시냇물');
  expect(getAppendixProgress().solvedWordIds).toContain('a');
});

test('오답은 버스에 안 오른다 — 무대가 잘못 채워지면 진행 표시가 거짓이 된다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  pickText(container, '둥지');
  expect(getAppendixProgress().solvedWordIds).toHaveLength(0);
});

test('문항이 없으면 아무것도 그리지 않는다', () => {
  const { container } = render(<ListenAndFind questions={[]} />);
  expect(container.querySelector('[data-testid="choice-card"]')).toBeNull();
});

// ── 단서 종류(슬롯 2·4) — 카드는 같아도 **단서가 다르면 다른 활동이다** ──
test('슬롯 2(뜻 알기)는 낱말이 아니라 뜻을 단서로 준다 — teach→test', () => {
  const { container } = render(<ListenAndFind questions={QS} clue="gloss" slotIndex={2} />);
  expect(container.textContent).toContain('무슨 낱말일까요');
  // 슬롯 1의 문구가 아니어야 한다 — 같은 화면을 세 번 쓰면 아이가 지루해한다
  expect(container.textContent).not.toContain('듣고 골라 봐');
});

test('슬롯 4(첫소리)는 첫 글자를 화면에도 보여준다 — 소리를 못 들어도 단서가 남는다', () => {
  const { container } = render(<ListenAndFind questions={QS} clue="onset" slotIndex={4} />);
  const clue = container.querySelector('[data-testid="onset-clue"]');
  expect(clue).toBeTruthy();
  expect(clue!.textContent).toBe('시'); // 시냇물의 첫소리
  expect(container.textContent).toContain('이 소리로 시작해요');
});

test('풀고 나면 첫소리 단서가 접힌다 — 맞히는 데 쓰는 단서라 보상 자리를 뺏으면 안 된다', () => {
  const { container } = render(<ListenAndFind questions={QS} clue="onset" slotIndex={4} />);
  pickText(container, '시냇물');
  expect(container.querySelector('[data-testid="onset-clue"]')).toBeNull();
  expect(container.querySelector('[data-testid="next-question"]')).toBeTruthy();
});

test('슬롯 1은 첫소리 단서를 안 보여준다 — 그건 슬롯 4의 것이다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  expect(container.querySelector('[data-testid="onset-clue"]')).toBeNull();
});

test('완주하면 **그 슬롯 번호**가 기록된다 — 슬롯 1이 아니라', () => {
  const { container } = render(<ListenAndFind questions={QS} clue="onset" slotIndex={4} />);
  pickText(container, '시냇물');
  fireEvent.click(container.querySelector('[data-testid="next-question"]')!);
  pickText(container, '둥지');
  fireEvent.click(container.querySelector('[data-testid="next-question"]')!);
  expect(getAppendixProgress().solvedSlots).toContain(4);
  expect(getAppendixProgress().solvedSlots).not.toContain(1);
});

/**
 * 부록은 "네 책에서 낱말이 걸어 나왔어요"라고 주장하는데, 아이가 보는 건 사전 뜻풀이뿐이라
 * **증거가 없었다**(편집장 질문 2026-08-04). 맞힌 순간 책의 그 문장을 보여준다.
 */
const PAGES = [
  { number: 3, content: '숲이 조용했어요.\n시냇물이 졸졸 흘렀어요.' },
  { number: 7, content: '둥지가 흔들렸어요.' },
];

test('정답을 맞히면 책의 그 문장과 쪽이 뜬다 — "내 책"이라는 주장의 증거', () => {
  const { container } = render(<ListenAndFind questions={QS} pages={PAGES} />);
  pickText(container, '시냇물');
  expect(container.querySelector('[data-testid="book-quote"]')!.textContent)
    .toBe('시냇물이 졸졸 흘렀어요.');
  expect(container.querySelector('[data-testid="book-quote-page"]')!.textContent)
    .toContain('3쪽');
});

test('책에서 못 찾으면 조용히 뜻풀이로 돌아간다 — 없는 문장을 지어내지 않는다', () => {
  const { container } = render(<ListenAndFind questions={QS} pages={[{ number: 3, content: '숲이 조용했어요.' }]} />);
  pickText(container, '시냇물');
  expect(container.querySelector('[data-testid="book-quote"]')).toBeNull();
  expect(container.textContent).toContain('뜻이에요');
});

test('본문을 안 넘기면 뜻풀이로 물러선다 — 슬롯 4가 이 경로다', () => {
  const { container } = render(<ListenAndFind questions={QS} clue="onset" slotIndex={4} />);
  pickText(container, '시냇물');
  expect(container.querySelector('[data-testid="book-quote"]')).toBeNull();
  expect(container.textContent).toContain('뜻이에요');
});

/**
 * ── 슬롯 2 — 맞힌 낱말이 **제 문장으로 돌아가 앉는다** ─────────────────────────
 * 종전 슬롯 2는 한 문항에 같은 뜻풀이를 세 번 냈다(단서 소리 · 정답 소리 · 화면 글).
 * 보상 자리에 새 정보가 0이었다 — 그 자리를 책 문장이 가져간다.
 */
test('슬롯 2는 문장에 빈칸을 판다 — 앞뒤 맥락은 그대로 남는다', () => {
  const { container } = render(<ListenAndFind questions={QS} clue="gloss" slotIndex={2} pages={PAGES} />);
  pickText(container, '시냇물');
  expect(container.querySelector('[data-testid="book-cloze"]')!.textContent).toBe('시냇물이 졸졸 흘렀어요.');
  expect(container.querySelector('[data-testid="cloze-blank"]')!.textContent).toBe('시냇물');
  expect(container.querySelector('[data-testid="book-quote-page"]')!.textContent).toContain('3쪽');
});

test('빈칸은 잠깐 비어 있다가 채워진다 — 곧바로 채우면 낱말이 돌아간 것을 아이가 못 본다', () => {
  vi.useFakeTimers();
  try {
    const { container } = render(<ListenAndFind questions={QS} clue="gloss" slotIndex={2} pages={PAGES} />);
    pickText(container, '시냇물');
    const blank = () => container.querySelector('[data-testid="cloze-blank"]')!;
    expect(blank().className).toContain('text-transparent');
    act(() => { vi.advanceTimersByTime(600); });
    expect(blank().className).not.toContain('text-transparent');
    expect(blank().className).toContain('bg-primary/25');
  } finally {
    vi.useRealTimers();
  }
});

test('낱말이 곧 문장 전체면 빈칸 없이 문장 그대로 — 채울 자리가 없는 빈칸은 놀이가 아니다', () => {
  const { container } = render(
    <ListenAndFind questions={QS} clue="gloss" slotIndex={2} pages={[{ number: 5, content: '시냇물!' }]} />,
  );
  pickText(container, '시냇물');
  expect(container.querySelector('[data-testid="cloze-blank"]')).toBeNull();
  expect(container.querySelector('[data-testid="book-quote"]')!.textContent).toBe('시냇물!');
});

test('슬롯 1은 종전 그대로 문장을 보여준다 — 빈칸은 슬롯 2의 것이다', () => {
  const { container } = render(<ListenAndFind questions={QS} slotIndex={1} pages={PAGES} />);
  pickText(container, '시냇물');
  expect(container.querySelector('[data-testid="cloze-blank"]')).toBeNull();
  expect(container.querySelector('[data-testid="book-quote"]')!.textContent).toBe('시냇물이 졸졸 흘렀어요.');
});


test('정답에만 반짝인다 — 오답은 벌도 축포도 없다(불변식 2)', () => {
  const { container } = render(<ListenAndFind questions={QS} active />);
  pickText(container, '둥지'); // 오답
  expect(confettiSpy).not.toHaveBeenCalled();
  pickText(container, '시냇물'); // 정답
  expect(confettiSpy).toHaveBeenCalledTimes(1);
  // 모션 민감 사용자에게는 라이브러리가 스스로 물러선다(DESIGN §6).
  expect(confettiSpy.mock.calls[0][0]).toMatchObject({ disableForReducedMotion: true });
});

/**
 * ⑤ 확대는 만들어 놓고 **아무도 모르는 상태**였다(어포던스 0개). 첫 정답에서 스스로 한 번
 *    열려 보상이자 사용법이 되게 한다. **슬롯당 1회** — 매번이면 다음으로 가는 길을 막는다.
 */
test('첫 정답에서만 그림이 스스로 열린다 — 두 번째 정답은 조용하다', async () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  pickText(container, '시냇물');
  expect(document.querySelector('[data-testid="word-art-overlay"]')).toBeTruthy();
  // 스스로 열린 것은 스스로 닫힌다 — 안 닫히면 `다음` 버튼을 덮어 아이가 갇힌다
  await new Promise((r) => setTimeout(r, 1300));
  expect(document.querySelector('[data-testid="word-art-overlay"]')).toBeNull();

  fireEvent.click(container.querySelector('[data-testid="next-question"]')!);
  pickText(container, '둥지');
  expect(document.querySelector('[data-testid="word-art-overlay"]')).toBeNull();
});
