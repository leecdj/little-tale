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

/**
 * 🔴 **소리를 재는 유일한 창**(2026-08-05 · reviewer 지적으로 신설).
 *    이 컴포넌트가 무엇을 읽어주는지는 스펙 §3.7 불변식 1이 정한 계약인데, 종전엔 그것을
 *    검증하는 테스트가 **하나도 없었다.** 슬롯 2가 정답 순간에 gloss 대신 word를 준다는
 *    예외를 넣으면서, 그 예외가 조용히 되돌아가지 않게 여기서 인자를 고정한다.
 *    jsdom엔 오디오 재생이 없으므로(`HTMLMediaElement.play` 미구현) 훅째로 대역을 세운다.
 */
const playSpy = vi.fn();
vi.mock('@/hooks/useAppendixAudio', () => ({
  /* 🔴 `prewarm` 도 내준다 — 2026-10-07에 미리 굽기가 붙었다(편집장 ⑤).
     모의가 그 열쇠를 빠뜨리면 **컴포넌트가 마운트에서 터진다**(실제로 50건이 그렇게 빨개졌다).
     데운 내용은 여기서 안 센다 — 미리 굽기의 계약은 `useAppendixAudio` 쪽 테스트가 본다. */
  useAppendixAudio: () => ({
    play: (...args: unknown[]) => { playSpy(...args); return Promise.resolve(); },
    prewarm: () => Promise.resolve(),
  }),
}));
import { render, cleanup, fireEvent, act } from '@testing-library/react';
import { ListenAndFind } from './ListenAndFind';
import { activeWordIn, getAppendixProgress, resetAppendixProgress, solvedWordsIn } from '@/lib/appendix/appendixBus';
import type { ListenQuestion } from '@/lib/appendix/appendixQuestions';
import type { WordEntry } from '@/lib/appendix/appendixTypes';

afterEach(() => { cleanup(); resetAppendixProgress(); confettiSpy.mockClear(); playSpy.mockClear(); });

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: `${word}의 뜻이에요.`,
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const A = W('a', '시냇물'), B = W('b', '둥지'), C = W('c', '풀숲');
const QS: ListenQuestion[] = [{ answer: A, choices: [A, B, C] }, { answer: B, choices: [B, C, A] }];

const cards = (c: HTMLElement) => [...c.querySelectorAll('[data-testid="choice-card"]')];
/** 슬롯 2 카드에는 **글자가 없다**(결정 2-A) — 그림의 alt로 찾는다. 슬롯 1은 글자 그대로. */
const findCard = (c: HTMLElement, t: string) => cards(c).find(
  (el) => el.textContent?.includes(t) || el.querySelector('img')?.getAttribute('alt') === t,
)!;
const pickText = (c: HTMLElement, t: string) => fireEvent.click(findCard(c, t));

test('보기 카드가 3장 뜬다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  expect(cards(container)).toHaveLength(3);
});

test('슬롯 2: 정답을 고르면 뜻풀이가 화면에 나온다 — 불변식 1(S4)', () => {
  const { container, getByText } = render(<ListenAndFind questions={QS} clue="gloss" slotIndex={2} />);
  pickText(container, '시냇물');
  expect(getByText(/시냇물의 뜻이에요/)).toBeTruthy();
});

/** 🔊 보상도 귀로 온다(QA 1순위 2026-08-07) — 정답 보상 화면의 문장/뜻/낱말을 눌러서 듣는다. */
test('보상 화면에 듣기 버튼이 있다 — 문장이 없으면 낱말을 읽어준다(슬롯 1 폴백)', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  pickText(container, '시냇물');
  playSpy.mockClear();
  fireEvent.click(container.querySelector('[data-testid="reward-speak"]')!);
  expect(playSpy).toHaveBeenCalledWith('시냇물');
});

test('보상 듣기 주력 경로 — 책 문장을 스토리 스코프로 읽어준다(P0-4)', () => {
  const { container } = render(
    <ListenAndFind questions={QS} pages={[{ number: 3, content: '졸졸졸 시냇물이 흘렀어요.' }]}
      tts={{ storyId: 's1', childName: '지우' }} />,
  );
  pickText(container, '시냇물');
  playSpy.mockClear();
  fireEvent.click(container.querySelector('[data-testid="reward-speak"]')!);
  expect(playSpy).toHaveBeenCalledWith('졸졸졸 시냇물이 흘렀어요.', { scoped: true });
});

test('보상 듣기 — 슬롯 2 폴백은 뜻을 읽어준다', () => {
  const { container } = render(<ListenAndFind questions={QS} clue="gloss" slotIndex={2} />);
  pickText(container, '시냇물');
  playSpy.mockClear();
  fireEvent.click(container.querySelector('[data-testid="reward-speak"]')!);
  expect(playSpy).toHaveBeenCalledWith('시냇물의 뜻이에요.');
});

test('오답을 골라도 "틀렸어요"가 안 나온다 — 오답 개념 없음(불변식 2)', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  pickText(container, '둥지');
  expect(container.textContent).not.toMatch(/틀렸|오답|실패|아니에요/);
});

/**
 * 🔴 **줄어드는 것은 보이는 카드이지 자리가 아니다**(편집장 보고 2026-08-14 · 실측).
 *
 * 종전 구현은 거른 배열을 그려 카드를 DOM에서 뺐다 — 그러면 줄이 다시 중앙정렬되며
 * **아이가 안 누른 카드가 옆으로 뛴다**(데스크탑 +88px · 폰 +54px, 게다가 transition
 * 목록에 위치가 없어 순간이동). 자리 셋을 고정하는 것이 그 이동을 원천 차단한다.
 * jsdom엔 레이아웃이 없으므로 **자리 수 · 보이는 수 · 정답의 자리 번호**로 계약을 잠근다.
 */
test('오답 2번 — 자리는 셋 그대로, 보이는 카드만 2로 준다 (지원 2단계)', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  const slots = () => [...container.querySelectorAll('li:has([data-testid="choice-card"])')];
  const shown = () => cards(container).filter((el) => !el.closest('li')!.className.includes('invisible'));
  const answerSlotIndex = () => slots().findIndex((li) => li.contains(findCard(container, '시냇물')!));

  const before = answerSlotIndex();
  const wrong = () => shown().find((el) => el !== findCard(container, '시냇물'))!;
  fireEvent.click(wrong());
  fireEvent.click(wrong());

  expect(cards(container)).toHaveLength(3);   // 자리는 안 사라진다
  expect(shown()).toHaveLength(2);            // 보이는 것만 준다
  expect(answerSlotIndex()).toBe(before);     // 정답 카드가 옮겨 앉지 않는다
});

test('사라진 카드는 눌리지 않는다 — 보이지 않는 후보를 찍을 수 없다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  const shown = () => cards(container).filter((el) => !el.closest('li')!.className.includes('invisible'));
  const wrong = () => shown().find((el) => el !== findCard(container, '시냇물'))!;
  fireEvent.click(wrong());
  fireEvent.click(wrong());
  const gone = cards(container).find((el) => el.closest('li')!.className.includes('invisible'))!;
  expect(gone).toHaveProperty('disabled', true);
  expect(gone.closest('li')!.getAttribute('aria-hidden')).toBe('true');
});

/**
 * 🔴 부록에서 **저 혼자 움직이는 것 0**(편집장 지시 2026-08-14 "정적으로 깔끔하게").
 *    `animate-pop`은 60%에서 `scale(1.04)`로 부푸는데, 변형은 조상 스크롤 상자의 범위에
 *    더해져 **오른쪽·아래 스크롤바가 깜빡였다**(실측 1200×760: 탭 직후 x1 y2가 64ms).
 *    회귀하면 그 스크롤 라인이 그대로 돌아온다.
 */
test('보기 카드와 문장 하이라이트에 확대 등장 애니가 없다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  for (const el of cards(container)) {
    expect(el.className).not.toContain('animate-pop');
    expect((el as HTMLElement).style.animationDelay).toBe('');
  }
  pickText(container, '시냇물');
  const hit = container.querySelector('[data-testid="sentence-hit"]');
  if (hit) expect(hit.className).not.toContain('animate-pop');
});

test('보기가 줄어도 정답 카드는 남는다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  const wrong = () => cards(container).find((el) => el !== findCard(container, '시냇물'))!;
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
  const wrong = () => cards(container).find((el) => el !== findCard(container, '시냇물'))!;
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

test('스피커는 있다 — 소리를 켜는 유일한 손잡이다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  expect(container.querySelector('[data-testid="speak"]')).toBeTruthy();
});

/**
 * 🔴 **버튼을 눌러야만 소리가 난다**(편집장 결정 1-B · 2026-08-06).
 *
 * 종전엔 ①문항이 바뀔 때마다 단서를 자동재생하고 ②스피커가 안 눌린 동안 맥동했다.
 * 결제 직후 생성 화면에서 그 둘이 "부록이 혼자 말하고 혼자 움직인다"로 보고됐다.
 * 이제 렌더만으로는 **아무 소리도 나지 않고**, 버튼에는 어떤 애니메이션 클래스도 없다.
 */
test('렌더만으로는 한 소리도 나지 않는다 — 자동재생 폐지', () => {
  render(<ListenAndFind questions={QS} />);
  expect(playSpy).not.toHaveBeenCalled();
});

test('스피커에 맥동·반짝임 클래스가 없다 — 버튼은 크기와 색으로만 선다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  const sp = container.querySelector('[data-testid="speak"]')!;
  expect(sp.className).not.toMatch(/animate-(pulse|breathe|twinkle|bounce|ping)/);
});

test('스피커를 눌러야 단서가 난다 — 슬롯 1은 낱말', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  fireEvent.click(container.querySelector('[data-testid="speak"]')!);
  expect(playSpy).toHaveBeenCalledWith('시냇물');
});

test('찾는 낱말을 버스에 올린다 — 무대가 그 자리를 비우는 신호다', () => {
  render(<ListenAndFind questions={QS} />);
  expect(activeWordIn(getAppendixProgress(), 1)).toBe('a');
});

test('맞히면 그 낱말이 **그 장의** 자리에 오른다 — 무대에 색이 찬다', () => {
  const { container } = render(<ListenAndFind questions={QS} slotIndex={1} />);
  pickText(container, '시냇물');
  expect(solvedWordsIn(getAppendixProgress(), 1)).toContain('a');
});

/**
 * 🔴 진행은 **장마다 따로**다(2026-08-06 · 편집장 "왜 사전에 사진이 선택되어 있는 거야").
 *    전역 하나로 두면 슬롯 1을 끝낸 아이가 슬롯 2를 펼쳤을 때 다섯 칸이 이미 꽉 차 있다.
 */
test('한 장에서 모은 것이 다른 장의 자리를 채우지 않는다', () => {
  const { container } = render(<ListenAndFind questions={QS} slotIndex={1} />);
  pickText(container, '시냇물');
  expect(solvedWordsIn(getAppendixProgress(), 1)).toContain('a');
  expect(solvedWordsIn(getAppendixProgress(), 2)).toHaveLength(0);
});

test('오답은 버스에 안 오른다 — 무대가 잘못 채워지면 진행 표시가 거짓이 된다', () => {
  const { container } = render(<ListenAndFind questions={QS} slotIndex={1} />);
  pickText(container, '둥지');
  expect(solvedWordsIn(getAppendixProgress(), 1)).toHaveLength(0);
});

/**
 * 🔴 스피커 밑 **안내 줄 폐지**(편집장 지시 2026-08-14). 같은 날 오전 감사(발견 3-2)는 이 줄을
 *    **키우자**고 했고 실제로 키웠다가 오후에 뒤집혔다 — 그래서 회귀 가드를 둔다.
 *    글 못 읽는 4~8세에게 규칙을 전하는 것은 이 줄이 아니라 소리와 카드다.
 */
test('스피커 밑 안내 문구가 화면에 없다', () => {
  for (const clue of ['word', 'gloss'] as const) {
    const { container } = render(<ListenAndFind questions={QS} clue={clue} slotIndex={clue === 'gloss' ? 2 : 1} />);
    for (const banned of ['듣고 골라 봐', '무슨 낱말일까요', '천천히 들어 볼까요', '잘했어요']) {
      expect(container.textContent).not.toContain(banned);
    }
    cleanup();
  }
});

test('문항이 없으면 아무것도 그리지 않는다', () => {
  const { container } = render(<ListenAndFind questions={[]} />);
  expect(container.querySelector('[data-testid="choice-card"]')).toBeNull();
});

/*
 * ── 단서 종류(슬롯 2) — 카드는 같아도 **단서가 다르면 다른 활동이다** ──
 * ⚠️ 종전엔 안내 문구('무슨 낱말일까요' vs '듣고 골라 봐')로 갈랐는데, 그 줄이 폐지되면서
 *    (편집장 지시 2026-08-14) **소리와 라벨**로 잰다. 어차피 이쪽이 진짜 계약이다 —
 *    글 못 읽는 아이에게 두 장을 가르는 것은 문구가 아니라 스피커가 무엇을 읽느냐다.
 */
test('슬롯 2(뜻 알기)는 낱말이 아니라 뜻을 단서로 준다 — teach→test', () => {
  const { container } = render(<ListenAndFind questions={QS} clue="gloss" slotIndex={2} />);
  const speak = container.querySelector('[data-testid="speak"]')!;
  expect(speak.getAttribute('aria-label')).toBe('뜻 다시 듣기');
  playSpy.mockClear();
  fireEvent.click(speak);
  expect(playSpy).toHaveBeenCalledWith(A.gloss);
  expect(playSpy).not.toHaveBeenCalledWith(A.word);
});

/**
 * ⚠️ `onset`(첫소리) 단서 테스트들은 **지웠다**(편집장 결정 1-D · 2026-08-06) —
 *    슬롯 4가 이 컴포넌트를 떠나 `WordPaint`(낱말 쓰기)가 됐다.
 */
test('완주하면 **그 슬롯 번호**가 기록된다 — 슬롯 1이 아니라', () => {
  const { container } = render(<ListenAndFind questions={QS} clue="gloss" slotIndex={2} />);
  pickText(container, '시냇물');
  fireEvent.click(container.querySelector('[data-testid="next-question"]')!);
  pickText(container, '둥지');
  fireEvent.click(container.querySelector('[data-testid="next-question"]')!);
  expect(getAppendixProgress().solvedSlots).toContain(2);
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
  expect(container.querySelector('[data-testid="book-sentence"]')!.textContent)
    .toBe('시냇물이 졸졸 흘렀어요.');
  expect(container.querySelector('[data-testid="book-quote-page"]')!.textContent)
    .toContain('3쪽');
});

/** 🔴 슬롯 1은 뜻으로 물러서지 않는다(2026-08-06) — 뜻의 집은 슬롯 2다. 낱말 글자만 남는다. */
test('슬롯 1: 책에서 못 찾으면 낱말만 크게 선다 — 없는 문장을 지어내지 않고, 뜻도 말하지 않는다', () => {
  const { container } = render(<ListenAndFind questions={QS} pages={[{ number: 3, content: '숲이 조용했어요.' }]} />);
  pickText(container, '시냇물');
  expect(container.querySelector('[data-testid="book-sentence"]')).toBeNull();
  expect(container.textContent).not.toContain('뜻이에요');
  expect(container.textContent).toContain('시냇물');
});

test('슬롯 2: 본문을 안 넘기면 뜻풀이로 물러선다 — 복원 경로에서 pages가 없을 수 있다', () => {
  const { container } = render(<ListenAndFind questions={QS} clue="gloss" slotIndex={2} />);
  pickText(container, '시냇물');
  expect(container.querySelector('[data-testid="book-cloze"]')).toBeNull();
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
    /* 잉크 채움 구조(시연 4차 이식) — 상태는 빈칸의 data-filled, 글자색은 안쪽 낱말 스팬이 진다. */
    const blank = () => container.querySelector('[data-testid="cloze-blank"]')!;
    const word = () => container.querySelector('[data-testid="cloze-word"]')!;
    expect(blank().getAttribute('data-filled')).toBe('false');
    expect(word().className).toContain('text-transparent');
    act(() => { vi.advanceTimersByTime(600); });
    expect(blank().getAttribute('data-filled')).toBe('true');
    expect(word().className).not.toContain('text-transparent');
    /* 🔴 잉크가 `--book-caption`이다 [2026-09-03]. 대사색이 코랄 잉크로 밝아지면서 이 낱말이
       앉는 `bg-primary/20` 채움 위에서 4.12:1(기준 4.5:1)로 떨어졌다 — 같은 파일의 `sentence-hit`
       칩과 **같은 이유·같은 값**이다. `text-book-dialogue`로 되돌리면 대비가 다시 미달한다. */
    expect(word().className).toContain('text-book-caption');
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

/**
 * ── 정답 순간에 무엇을 들려주나 (스펙 §3.7 불변식 1) ──────────────────────────
 * 규칙은 "항상 gloss"가 아니라 **"아이가 아직 못 들은 쪽"** 이다.
 * 낱말·gloss 둘 다 씨딩돼 있어(`appendixAudio.ts`) 어느 쪽을 울려도 유저당 실비는 0이다.
 */
test('슬롯 2: 단서가 이미 뜻이었으니 정답 순간엔 낱말을 들려준다 — 같은 말을 두 번 하지 않는다', () => {
  const { container } = render(<ListenAndFind questions={QS} clue="gloss" slotIndex={2} pages={PAGES} />);
  playSpy.mockClear();
  pickText(container, '시냇물');
  expect(playSpy).toHaveBeenCalledWith('시냇물');
  expect(playSpy).not.toHaveBeenCalledWith('시냇물의 뜻이에요.');
});

test('오답은 그 카드의 낱말을 읽어줄 뿐 — 뜻풀이가 새어 나가면 정답이 공짜가 된다(불변식 2)', () => {
  const { container } = render(<ListenAndFind questions={QS} clue="gloss" slotIndex={2} />);
  playSpy.mockClear();
  pickText(container, '둥지'); // 오답
  expect(playSpy).toHaveBeenCalledWith('둥지');
  expect(playSpy).not.toHaveBeenCalledWith('시냇물');
  expect(playSpy).not.toHaveBeenCalledWith('시냇물의 뜻이에요.');
});

test('슬롯 1은 문장을 하이라이트로 보여준다 — 빈칸은 슬롯 2의 것이다', () => {
  const { container } = render(<ListenAndFind questions={QS} slotIndex={1} pages={PAGES} />);
  pickText(container, '시냇물');
  expect(container.querySelector('[data-testid="cloze-blank"]')).toBeNull();
  expect(container.querySelector('[data-testid="book-sentence"]')!.textContent).toBe('시냇물이 졸졸 흘렀어요.');
});

/**
 * ── 슬롯 1 — **문장 단서**(편집장 2026-08-06 "문장이 나와서 듣고 찾는 식이어야 한다") ──
 * 책 문장을 읽어주고 그 안에 나온 낱말을 찾는다. 문장은 씨딩돼 있지 않고 아이 이름이
 * 들어갈 수 있어 **스토리 스코프로만** 재생한다(P0-4). 스코프·문장이 없으면 word로 물러선다.
 */
const TTS = { storyId: 'story-1', childName: '지우' };

test('슬롯 1: 스피커는 **낱말**을 읽는다 — 문장이 아니다(편집장 지시 2026-08-06)', () => {
  const { container } = render(
    <ListenAndFind questions={QS} clue="word" slotIndex={1} pages={PAGES} tts={TTS} />,
  );
  expect(container.querySelector('[data-testid="speak"]')!.getAttribute('aria-label')).toBe('낱말 다시 듣기');
  playSpy.mockClear();
  fireEvent.click(container.querySelector('[data-testid="speak"]')!);
  expect(playSpy).toHaveBeenCalledWith('시냇물');
});

/**
 * 🔴 슬롯 1의 보상 = **책 문장**(편집장 지시 2026-08-06: "성벽 카드를 누르면 그 동화책에서
 *    나왔던 문장을 읽어주는 거야. 여기서는 이 단어의 뜻을 말하는 게 아니야").
 */
test('슬롯 1: 정답 카드를 누르면 그 책 문장을 읽어주고 화면에도 세운다', () => {
  const { container } = render(
    <ListenAndFind questions={QS} clue="word" slotIndex={1} pages={PAGES} tts={TTS} />,
  );
  playSpy.mockClear();
  pickText(container, '시냇물');
  expect(container.querySelector('[data-testid="book-sentence"]')!.textContent).toBe('시냇물이 졸졸 흘렀어요.');
  expect(container.querySelector('[data-testid="sentence-hit"]')!.textContent).toBe('시냇물');
  // 빈칸(슬롯 2의 놀이)이 아니라 하이라이트다 — 이미 답을 찾았으니 감출 것이 없다.
  expect(container.querySelector('[data-testid="cloze-blank"]')).toBeNull();
  expect(playSpy).toHaveBeenCalledWith('시냇물이 졸졸 흘렀어요.', { scoped: true });
});

test('슬롯 1: 뜻은 소리로도 글자로도 나오지 않는다 — 뜻의 집은 슬롯 2다', () => {
  const { container } = render(
    <ListenAndFind questions={QS} clue="word" slotIndex={1} pages={PAGES} tts={TTS} />,
  );
  playSpy.mockClear();
  pickText(container, '시냇물');
  expect(playSpy).not.toHaveBeenCalledWith('시냇물의 뜻이에요.');
  expect(container.textContent).not.toContain('시냇물의 뜻이에요');
});

test('스토리 스코프가 없으면 문장을 읽지 않는다 — 이름 문장이 전역 캐시로 새면 안 된다(P0-4)', () => {
  const { container } = render(
    <ListenAndFind questions={QS} clue="word" slotIndex={1} pages={PAGES} />,
  );
  playSpy.mockClear();
  pickText(container, '시냇물');
  // 글자로는 그대로 뜨지만 소리는 나지 않는다.
  expect(container.querySelector('[data-testid="book-sentence"]')).toBeTruthy();
  expect(playSpy).not.toHaveBeenCalled();
});

/**
 * 🔴 슬롯 2 = **그림으로 고른다**(편집장 결정 2-A · 2026-08-06). 글자가 카드에 없어야
 *    1장과 다른 판이 되고, 글 못 읽는 4세가 온전히 제 힘으로 푼다.
 */
test('슬롯 2: 보기 카드에 글자가 없다 — 그림으로 고른다', () => {
  const { container } = render(
    <ListenAndFind questions={QS} clue="gloss" slotIndex={2} pages={PAGES} />,
  );
  for (const card of cards(container)) {
    expect(card.textContent?.trim()).toBe('');
    expect(card.querySelector('img')).toBeTruthy();
  }
});

/**
 * 🔴 **그림이 안 뜨면 글자로 되돌린다**(감사 A11Y-P1-006 · 2026-08-06).
 *    슬롯 2는 글자를 뺐으므로 그림이 유일한 단서다 — 로드 실패 시 카드가 빈 상자가 되어
 *    고를 근거가 0이 된다. 자산 존재는 게이트가 보장하지만 네트워크 실패는 런타임 사건이다.
 */
test('슬롯 2: 그림이 실패한 카드만 글자가 돌아온다 — 빈 카드를 만들지 않는다', () => {
  const { container } = render(
    <ListenAndFind questions={QS} clue="gloss" slotIndex={2} pages={PAGES} />,
  );
  const all = cards(container);
  expect(all.every((c) => c.textContent?.trim() === '')).toBe(true); // 처음엔 전부 그림만

  fireEvent.error(all[0].querySelector('img')!);                     // 한 장만 실패

  const after = cards(container);
  expect(after[0].textContent?.trim(), '실패한 카드에 글자가 안 돌아왔다').not.toBe('');
  expect(after[1].textContent?.trim(), '멀쩡한 카드까지 글자가 켜졌다').toBe('');
});

test('슬롯 1: 보기 카드에는 글자가 남는다 — 통글자 학습의 자리다', () => {
  const { container } = render(<ListenAndFind questions={QS} clue="word" slotIndex={1} />);
  expect(cards(container).some((c) => c.textContent?.includes('시냇물'))).toBe(true);
});

test('정답에만 반짝인다 — 오답은 벌도 축포도 없다(불변식 2)', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  pickText(container, '둥지'); // 오답
  expect(confettiSpy).not.toHaveBeenCalled();
  pickText(container, '시냇물'); // 정답
  expect(confettiSpy).toHaveBeenCalledTimes(1);
  // 모션 민감 사용자에게는 라이브러리가 스스로 물러선다(DESIGN §6).
  expect(confettiSpy.mock.calls[0][0]).toMatchObject({ disableForReducedMotion: true });
});

/**
 * 🔴 **화면을 덮는 자동 확대는 폐지됐다**(편집장 D3-A · 2026-08-05).
 *    종전엔 첫 정답에서 전체화면 포털이 1.1초 열려 "탭하면 커진다"를 가르쳤는데,
 *    검수에서 **"카드 위에 또 이미지가 생기는 에러"** 로 읽혔다. 사용법을 가르치려던 장치가
 *    오작동으로 읽히면 목적이 뒤집힌 것이다. 이제 그림은 **제자리에서** 부풀었다 내려앉고,
 *    전체화면은 아이가 직접 탭했을 때만 열린다.
 *    이 테스트는 그 폐지가 되돌아오지 않게 못박는다.
 */
test('정답을 맞혀도 화면을 덮는 오버레이가 열리지 않는다 — 에러로 읽히던 연출', async () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  pickText(container, '시냇물');
  expect(document.querySelector('[data-testid="word-art-overlay"]')).toBeNull();
  // 자동으로 열리는 것이 없으니 시간이 지나도 그대로다(종전엔 1.1초 뒤 스스로 닫혔다).
  await new Promise((r) => setTimeout(r, 300));
  expect(document.querySelector('[data-testid="word-art-overlay"]')).toBeNull();
});

/**
 * 🔴 **맞힌 그림은 저 혼자 움직이지 않는다**(결정 1-B · 2026-08-06).
 *    이력: 전체화면 포털 → 제자리 1.6배 확대(D3-A) → **둘 다 폐기**. 아이가 아무것도 안 했는데
 *    화면이 움직이는 것을 이 개편에서 전부 없앴고, 변형은 늘어나지 않는 종이에서 넘침으로도
 *    잡혔다(실측: 데스크탑 +4 · 폰 +21). 크기만 커지고 **가만히** 선다.
 */
test('맞힌 그림은 커지되 움직이지 않는다 — 확대 연출 폐지', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  pickText(container, '시냇물');
  const box = container.querySelector('[data-testid="solved-word-art"]')!;
  expect(box.className).toContain('h-24');      // 넓은 페이지 보상 크기(2026-08-06 확대)
  expect(box.className).toContain('overflow-clip'); // hidden은 스크롤 컨테이너를 만든다
  expect(box.className).not.toMatch(/scale-|transition-transform|animate-/);
  // 안쪽 래퍼는 연출과 함께 사라졌다 — 빈 블록이 디센더 4px을 만들고 있었다.
  expect(container.querySelector('[data-testid="solved-word-art-inner"]')).toBeNull();
});

test('그림을 직접 탭하면 그때는 크게 열린다 — 확대 기능 자체는 살아 있다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  pickText(container, '시냇물');
  fireEvent.click(container.querySelector('[data-testid="solved-word-art"] button')!);
  expect(document.querySelector('[data-testid="word-art-overlay"]')).toBeTruthy();
});

/**
 * 🔴 **첫 동작 유도 — 지워진 안내문을 형태가 대신한다**(편집장 지시 2026-08-15).
 *
 * 2026-08-14에 네 슬롯의 안내 줄이 일괄 폐지되면서 "여기서 뭘 하는가"를 말하는 것이 화면에
 * 0개가 됐다. 되살린 것은 글이 아니라 **순서**다: 안 눌렀으면 스피커만 링을 두르고 카드는
 * 두께가 없다가, 누르면 링이 꺼지고 카드에 두께가 돋는다.
 *
 * 이 셋을 잠그는 이유 = `setCued` 호출 하나가 리팩터에서 빠져도 **타입도 기존 테스트도 안 걸린다**
 * (reviewer 지적 2026-08-15). 조용히 죽는 계약이라 여기서 못 박는다.
 */
const THICK = /shadow-\[0_3px_0_0/;
/** 후광은 버튼 **본체**가 아니라 형제 span이다 — 본체를 흐리면 비활성으로 읽혀 2026-08-06에
    걷어냈던 그 결함이 된다. 그래서 존재 여부를 span으로 잰다. */
const glow = (c: HTMLElement) => c.querySelector('[data-testid="cue-glow"]');

test('첫 동작 유도: 안 눌렀으면 스피커가 빛나고, 카드엔 두께가 없다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  expect(glow(container)).toBeTruthy();
  expect(cards(container)[0].className).not.toMatch(THICK);
});

/** 반짝임은 **투명도만** 움직인다 — scale/translate는 늘어나지 않는 종이에서 넘침이 된다.
    이 계약이 깨지면 브라우저에서만 잡히므로(타입도 렌더도 통과한다) 여기서 못 박는다. */
test('첫 동작 유도: 후광은 본체를 건드리지 않고 변형도 쓰지 않는다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  const g = glow(container)!;
  expect(g.className).toContain('ww-cue-glow');
  expect(g.className).toContain('absolute');
  expect(g.className).not.toMatch(/scale-|translate-|animate-pulse/);
  // 버튼 본체에는 애니메이션이 없다 — 아이콘 대비가 항상 100%여야 한다
  expect(container.querySelector('[data-testid="speak"]')!.className).not.toMatch(/animate-|ww-cue-glow/);
});

test('첫 동작 유도: 스피커를 누르면 빛이 꺼지고 카드에 두께가 돋는다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  fireEvent.click(container.querySelector('[data-testid="speak"]')!);
  expect(glow(container)).toBeNull();
  expect(cards(container)[0].className).toMatch(THICK);
});

/** 막다른 길 금지 — 스피커를 건너뛰고 카드를 먼저 눌러도 화면이 반쯤 잠든 채로 남지 않는다.
    (오답 카드 탭 = 그 낱말 읽어주기는 글 못 읽는 4세의 정규 경로다 — 막으면 안 된다.) */
test('첫 동작 유도: 카드를 먼저 눌러도 화면이 깨어난다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  expect(cards(container).some((c) => (c as HTMLButtonElement).disabled)).toBe(false);
  pickText(container, '둥지'); // 오답 — solved가 아니라 화면이 그대로 남는다
  expect(glow(container)).toBeNull();
  expect(cards(container)[0].className).toMatch(THICK);
});

/** 문항이 바뀌면 다시 스피커부터다 — 단서를 안 듣고는 고를 수가 없으니 규칙 그 자체다. */
test('첫 동작 유도: 다음 문항으로 넘어가면 링이 되살아난다', () => {
  const { container, getByTestId } = render(<ListenAndFind questions={QS} />);
  fireEvent.click(getByTestId('speak'));
  expect(glow(container)).toBeNull();
  pickText(container, '시냇물');                 // 정답
  fireEvent.click(getByTestId('next-question')); // 2번 낱말로
  expect(glow(container)).toBeTruthy();
  expect(cards(container)[0].className).not.toMatch(THICK);
});
