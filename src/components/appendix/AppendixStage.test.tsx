import { test, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { AppendixStage } from './AppendixStage';
import type { WordEntry } from '@/lib/appendix/appendixTypes';
import { markSlotSolved, markWordSolved, resetAppendixProgress, setActiveWord } from '@/lib/appendix/appendixBus';
import { APPENDIX_SLOTS } from '@/lib/appendix/appendixJourney';

afterEach(() => { cleanup(); resetAppendixProgress(); });

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: '뜻이에요.',
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const WORDS = [W('a', '졸졸졸'), W('b', '둥지'), W('c', '풀숲'), W('d', '주먹'), W('e', '다행')];

/**
 * 🔴 **여정 레일을 보는 테스트는 전부 `compact`(폰)로 렌더한다**(2026-10-07).
 *
 * 레일이 **펼침(데스크탑) 왼쪽 면에서 걷혔기** 때문이다 — 편집장 2026-10-07
 * 「부록에서 낱말카드 왼쪽 상단에 『1 듣고 찾기』 『2 뜻 알기』 이거 없애, 어차피 속마음
 * 질문에서도 그림만 있으니」. 경위·잃는 것은 `AppendixStage.tsx`의 그 자리 주석.
 *
 * ⚠️ 이 테스트들을 **지우지 않았다.** 레일은 폰에서 **여전히 무대의 전부**이고(그 분기가
 *    레일 하나만 그린다), 불 켜짐·채움 강도·배지 색·칸 수 계약은 거기서 그대로 살아야 한다.
 *    자[尺]를 버리는 대신 **자가 겨눌 화면을 옮긴 것**이다.
 */
test('🔴 펼침(데스크탑) 왼쪽 면에는 여정 레일이 없다 — 편집장 2026-10-07', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={1} />);
  expect(container.querySelector('[data-testid="journey-rail"]')).toBeNull();
  // 그림과 무대는 그대로 선다 — 걷은 것은 레일 하나다.
  expect(container.querySelector('[data-testid="journey-art"]')).not.toBeNull();
  expect(container.querySelectorAll('[data-testid="stage-word"]').length).toBeGreaterThan(0);
});

test('🔴 폰(compact)에는 레일이 그대로 있다 — 거기선 무대의 전부라 걷으면 빈 지면이 된다', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={1} compact />);
  expect(container.querySelector('[data-testid="journey-rail"]')).not.toBeNull();
  expect(container.querySelectorAll('[data-testid="rail-step"]')).toHaveLength(APPENDIX_SLOTS.length);
});

test('낱말 다섯 개가 전부 무대에 놓인다', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={1} />);
  expect(container.querySelectorAll('[data-testid="stage-word"]')).toHaveLength(5);
});

test('성장 단계가 낱말마다 data 속성으로 드러난다 — 무대가 곧 진행 표시다', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={3} />);
  for (const el of container.querySelectorAll('[data-testid="stage-word"]')) {
    expect(el.getAttribute('data-grown')).toBe('3');
  }
});

test('성장 단계는 1~5로 잘린다 — 범위 밖 값이 와도 깨지지 않는다', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={99} />);
  expect(container.querySelector('[data-testid="stage-word"]')!.getAttribute('data-grown')).toBe('5');
});

test('낱말이 없으면 무대를 그리지 않는다 — 빈 무대는 무엇이 잘못됐는지 안 보여준다', () => {
  const { container } = render(<AppendixStage words={[]} slot={1} grownUpTo={1} />);
  expect(container.querySelector('[data-testid="appendix-stage"]')).toBeNull();
});

/**
 * ⚠️ 옛 테스트("테마 배경을 쓴다 — 신규 이미지 0")는 **결정이 뒤집혀 지웠다**(2026-08-04).
 * 테마 배경 한 장을 흰 막 아래 깔면 장을 넘겨도 그림이 안 바뀌고 거의 안 보인다 —
 * 편집장 반려. 지금은 장마다 다른 여정 삽화를 쓴다.
 */
test('장마다 다른 여정 삽화가 걸린다 — 배경 한 장 반복이 사라진 자리', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={3} grownUpTo={1} />);
  const img = container.querySelector<HTMLImageElement>('[data-testid="journey-art"] img')!;
  expect(img.getAttribute('src')).toBe('/assets/appendix/journey-3.webp');
});

/**
 * 🔴 계약이 뒤집혔다(2026-08-05). 종전엔 **넘겨 지나가기만 해도** 앞 칸이 `done`이었다.
 *    그러면 아무것도 안 한 아이의 레일이 다 끝낸 아이의 레일과 같아진다 — 무대(`stageGrowth`)는
 *    이미 "슬롯 번호가 아니라 **푼 만큼**"으로 교정돼 있었고(§4.1), 레일만 옛 규율에 남아 있었다.
 *    이제 불은 **실제로 끝낸 칸만** 켜진다. 그래야 색이 성취를 뜻하고, 꺼진 칸이 잠금을 말한다.
 */
test('여정 레일: 넘겨 지나가는 것만으로는 불이 안 켜진다 — 지금 칸은 자세로만 표시', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={3} grownUpTo={1} compact />);
  const steps = [...container.querySelectorAll('[data-testid="rail-step"]')];
  expect(steps).toHaveLength(APPENDIX_SLOTS.length);
  expect(steps.map((s) => s.getAttribute('data-state')))
    .toEqual(['todo', 'todo', 'now', 'todo']);
});

test('여정 레일: 채움 강도가 상태를 말한다 — 끝낸 칸 16% · 지금 칸 9% · 남은 칸 회색(부록 재마감 2026-08-06)', () => {
  markSlotSolved(1);
  markSlotSolved(2);
  const { container } = render(<AppendixStage words={WORDS} slot={4} grownUpTo={1} compact />);
  const steps = [...container.querySelectorAll('[data-testid="rail-step"]')];
  expect(steps.map((s) => s.getAttribute('data-state')))
    .toEqual(['done', 'done', 'todo', 'now']);
  // 상태 = 채움 강도(시연 레일과 같은 언어). 어떤 칸도 테두리를 달지 않는다.
  expect(steps[0].getAttribute('style')).toContain('16%');
  expect(steps[3].getAttribute('style')).toContain('9%');
  expect(steps[2].getAttribute('style')).toContain('--muted');
});

/**
 * 🔴 재재판정(부록 재마감 · 결정 1-A · 2026-08-06): "색이 곧 메뉴판"(사전 배정)은 살아 있되,
 *    그 자리가 **테두리 → 배지**로 옮겨졌다(시연이 허용한 유일한 무지개 자리 = 점·배지).
 *    칸의 색 테두리는 폐지("두꺼운 색 테두리 + 옅은 채움 = 촌스러움").
 *    하루 안에 세 번 움직인 항목이라 최종 상태를 잠근다.
 */
test('여정 레일: 배지는 처음부터 제 조각색, 칸 테두리는 없다 — 결정 1-A(2026-08-06)', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={3} grownUpTo={1} compact />);
  const steps = [...container.querySelectorAll<HTMLElement>('[data-testid="rail-step"]')];
  // 칸 자체는 테두리 없는 알약이다.
  for (const s of steps) expect(s.style.borderColor).toBe('');
  // 배지(첫 span)는 남은 칸도 제 조각색 — 서로 다른 색이어야 메뉴판이다.
  const badges = steps.map((s) => (s.querySelector('span') as HTMLElement).style.backgroundColor);
  for (const b of badges) expect(b).not.toBe('');
  expect(new Set(badges).size).toBe(APPENDIX_SLOTS.length);
});

test('여정 레일: 어떤 상태도 칸을 움직이거나 흐리지 않는다 — 정렬 계약(2026-08-06)', () => {
  markSlotSolved(1);
  const { container } = render(<AppendixStage words={WORDS} slot={2} grownUpTo={1} compact />);
  for (const s of container.querySelectorAll('[data-testid="rail-step"]')) {
    expect(s.className).not.toMatch(/translate-y|opacity-55/);
  }
});

test('레일은 그 장의 이름을 말한다 — 머리글과 같은 한 이름', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={1} compact />);
  const steps = [...container.querySelectorAll('[data-testid="rail-step"]')];
  expect(steps.map((s) => s.textContent))
    .toEqual(APPENDIX_SLOTS.map((s) => `${s.index}${s.title}`));
});

test('지금 찾는 낱말은 무대에서 자리가 빈다 — 소리 없이 "저게 지금 저기 있다"를 말한다', () => {
  setActiveWord(1, 'b');
  const { container } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={1} linked />);
  const active = container.querySelector('[data-active="true"]')!;
  expect(active.textContent).toBe('둥지');
  /* 자리 비움 = 글자만 투명(부록 재마감 2026-08-06 — 점선 빈칸 언어 폐지, 자리·점은 남는다) */
  expect(active.className).toContain('text-transparent');
  expect(container.querySelectorAll('[data-active="true"]')).toHaveLength(1);
});

test('맞힌 낱말은 색이 찬다 — 무대가 곧 진행 표시다(§4.1)', () => {
  markWordSolved(1, 'a'); markWordSolved(1, 'c');
  const { container } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={1} linked />);
  expect(container.querySelectorAll('[data-solved="true"]')).toHaveLength(2);
});

test('linked가 아니면 버스 상태를 무시한다 — 슬롯 1 밖의 무대는 활동이 없다', () => {
  setActiveWord(1, 'b'); markWordSolved(1, 'a');
  const { container } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={1} />);
  expect(container.querySelector('[data-active="true"]')).toBeNull();
  expect(container.querySelector('[data-solved="true"]')).toBeNull();
});

/**
 * 스펙 §4.1 슬롯 1 = "작고 흐린 **실루엣** → 또렷해짐".
 * 회귀 대상: `opacity-60`만 걸어 두면 글자가 그대로 읽혀 낱말을 만나는 사건이 사라진다
 * (편집장 QA 2026-08-04 — "왜 왼쪽에 미리 단어가 있는거야").
 */
test('슬롯 1에서 아직 못 만난 낱말은 흐려서 못 읽는다 — 미리 보여주면 만나는 사건이 사라진다', () => {
  markWordSolved(1, 'a');
  const { container } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={1} linked />);
  const byId = (id: string) => container.querySelector(`[data-testid="stage-word"][data-solved="${id === 'a'}"]`)!;
  // 맞힌 낱말은 또렷하다
  expect(byId('a').getAttribute('data-revealed')).toBe('true');
  // 아직 못 만난 낱말은 흐림이 걸린다 — 글자 span에만
  const hidden = [...container.querySelectorAll('[data-revealed="false"]')];
  expect(hidden.length).toBe(4);
  for (const el of hidden) {
    expect(el.querySelector('[data-testid="stage-word-text"]')!.className).toContain('blur-');
  }
});

test('슬롯 1을 마치면 다섯 낱말이 전부 또렷해진다 — 슬롯 2는 이미 만난 낱말이다', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={2} grownUpTo={2} />);
  expect(container.querySelectorAll('[data-revealed="true"]')).toHaveLength(5);
  expect(container.querySelector('[data-revealed="false"]')).toBeNull();
});

/**
 * 폰은 한 리프에 무대와 활동이 같이 들어간다. 삽화까지 담으면 활동이 페이지 밖으로 나간다
 * (브라우저 실측 2026-08-04 · 아이폰 390: +216~432px). 레일만 남긴다.
 */
test('compact면 레일만 남고 삽화·낱말 무대는 접힌다 — 폰에서 활동이 페이지를 넘던 자리', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={2} grownUpTo={2} compact />);
  expect(container.querySelector('[data-testid="journey-rail"]')).not.toBeNull();
  expect(container.querySelector('[data-testid="journey-art"]')).toBeNull();
  expect(container.querySelectorAll('[data-testid="stage-word"]')).toHaveLength(0);
});

test('compact가 아니면 삽화와 낱말 무대가 그대로 선다 — 데스크탑은 접지 않는다', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={2} grownUpTo={2} />);
  expect(container.querySelector('[data-testid="journey-art"]')).not.toBeNull();
  expect(container.querySelectorAll('[data-testid="stage-word"]')).toHaveLength(5);
});

/**
 * 🔴 **레일도 slotCount를 따른다**(controller 지적 2026-10-01 — Task 2 후속).
 *    `buildAppendixLeaves({ slotCount: 2 })`가 접은 책에서 레일이 여전히 4칸을 그리면
 *    3·4번 칸이 존재하지 않는 장으로 안내한다. 레일 칸 수는 **이 책에 실제로 선 장 수**를
 *    따라야 한다 — 인자 없는 호출부(OFF 경로)는 종전(4)과 한 글자도 안 다르다.
 */
test('slotCount=2면 레일이 2칸, 인자 없음은 종전(4칸)', () => {
  const { container: two } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={1} slotCount={2} compact />);
  expect(two.querySelectorAll('[data-testid="rail-step"]')).toHaveLength(2);
  cleanup();
  const { container: four } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={1} compact />);
  expect(four.querySelectorAll('[data-testid="rail-step"]')).toHaveLength(APPENDIX_SLOTS.length);
});

test('낱말 알약은 채움도 토큰이다 — 새 hex 발명 0, 색 테두리 0 (부록 재마감 2026-08-06)', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={5} />);
  const first = container.querySelector<HTMLElement>('[data-testid="stage-word"]')!;
  expect(first.style.backgroundColor).toContain('var(--');
  expect(first.style.borderColor).toBe('');
});
