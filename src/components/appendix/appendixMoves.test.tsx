import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { CollectedWords } from './CollectedWords';
import { WordWalkIn } from './WordWalkIn';
import { LockedSlotDemo } from './LockedSlotDemo';
import { AppendixLockedCard } from './AppendixLockedCard';
import { APPENDIX_SLOTS } from '@/lib/appendix/appendixJourney';
import type { WordEntry } from '@/lib/appendix/appendixTypes';

afterEach(() => cleanup());

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: `${word}의 뜻이에요.`,
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const WORDS = [W('a', '시냇물'), W('b', '둥지'), W('c', '풀숲'), W('d', '주먹'), W('e', '다행')];

/* ── ③ 모은 낱말 자리 ─────────────────────────────────────── */

test('자리는 다섯이고, 채운 만큼만 그림이 든다', () => {
  const { container } = render(<CollectedWords words={WORDS} solvedIds={['a', 'c']} />);
  const slots = [...container.querySelectorAll('[data-testid="collected-slot"]')];
  expect(slots).toHaveLength(5);
  expect(slots.filter((s) => s.getAttribute('data-filled') === 'true')).toHaveLength(2);
  // 빈 자리엔 그림이 없다 — 아직 안 만난 낱말을 미리 보여주면 만나는 사건이 사라진다(§4.1)
  expect(container.querySelectorAll('img')).toHaveLength(2);
});

/**
 * 🔴 ④ 소리를 내는 쪽은 **안 건드렸다**(오디오 경로는 같은 날 고친 참 — 진입 자동재생 30건→0건).
 *    여기서 얻는 것은 "지금 이 자리를 채우는 중"이라는 눈의 신호다.
 */
test('지금 찾는 자리만 목표로 표시된다 — 이미 채운 자리는 아니다', () => {
  const { container } = render(<CollectedWords words={WORDS} solvedIds={['a']} activeId="a" />);
  const slots = [...container.querySelectorAll('[data-testid="collected-slot"]')];
  // 이미 채운 낱말이 activeId로 남아 있어도 목표가 되지 않는다(맞힌 직후 한 프레임)
  expect(slots[0].getAttribute('data-target')).toBe('false');
});

test('낱말이 없으면 자리 줄 자체가 없다 — 빈 홈 다섯만 남는 화면 금지', () => {
  const { container } = render(<CollectedWords words={[]} solvedIds={[]} />);
  expect(container.querySelector('[data-testid="collected-words"]')).toBeNull();
});

/* ── ① 걸어 나오는 연출 ───────────────────────────────────── */

test('탭하면 연출이 즉시 끝난다 — 기다리게 하지 않는다', () => {
  const onDone = vi.fn();
  const { container } = render(<WordWalkIn words={WORDS} narration="다섯 낱말이 걸어 나왔어요." onDone={onDone} />);
  fireEvent.click(container.querySelector('[data-testid="word-walk-in"]')!);
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('연출은 이 책의 낱말 다섯으로 돈다 — 견본 데이터 금지', () => {
  const { container } = render(<WordWalkIn words={WORDS} narration="…" onDone={() => {}} />);
  expect(container.querySelectorAll('[data-testid="walk-in-word"]')).toHaveLength(5);
});

/* ── ② 잠긴 장 데모 ───────────────────────────────────────── */

test('잠긴 장마다 다른 데모가 돈다 — 셋이 같은 화면이던 자리', () => {
  const kinds = new Set<string>();
  for (const slot of APPENDIX_SLOTS.slice(1).map((s) => s.index)) {
    const { container } = render(<LockedSlotDemo slotIndex={slot} words={WORDS} roomy />);
    const demo = container.querySelector('[data-testid="locked-slot-demo"]')!;
    expect(demo.getAttribute('data-slot')).toBe(String(slot));
    kinds.add(demo.innerHTML);
    cleanup();
  }
  expect(kinds.size).toBe(APPENDIX_SLOTS.length - 1);
});

/**
 * 🔴 잠긴 것을 **만지게 하면 막다른 길**이 된다(결정 A-1 — 잠긴 칸은 이동하지 않는다).
 *    데모는 보기만 하는 것이고, 실제 활동 컴포넌트를 자동재생하지도 않는다(상태·오디오·버스가
 *    딸려 와 잠긴 장이 진행을 기록해 버린다).
 */
test('데모는 만질 수 없다 — 보기만 한다', () => {
  const { container } = render(<LockedSlotDemo slotIndex={3} words={WORDS} roomy />);
  const demo = container.querySelector('[data-testid="locked-slot-demo"]')!;
  expect(demo.className).toContain('pointer-events-none');
  expect(demo.querySelector('button')).toBeNull();
});

/* ── 잠금 카드 문구 ───────────────────────────────────────── */

/**
 * 🔴 **설명 한 줄(`lockedTeaser`)은 잠금 카드에서 내렸다**(편집장 지시 2026-08-14).
 *    장마다 다른 말을 하는 일은 위 데모가 이미 한다(바로 앞 테스트) — 그 밑에서 같은 것을
 *    글로 한 번 더 말하면 파는 화면에 화자가 둘이 된다.
 *    ⚠️ 이 카드에 남는 문장은 **수량 한 줄**(남은 N쪽 · 낱말놀이 M개)뿐이라야 한다.
 */
test('잠금 카드는 설명 줄을 다시 세우지 않는다 — 말하는 것은 데모다', () => {
  for (const slot of APPENDIX_SLOTS.slice(1)) {
    const { container } = render(
      <AppendixLockedCard slot={slot} words={WORDS} lockedCount={4} lockedPageCount={12}
        onPayClick={() => {}} roomy />,
    );
    const text = container.querySelector('[data-testid="appendix-locked-card"]')!.textContent ?? '';
    expect(text).not.toContain(slot.lockedTeaser);
    // 폐기된 옛 문구도 되살아나지 않는다
    expect(text).not.toContain('여기서 또 놀아요');
    cleanup();
  }
});

test('잠금 카드는 책과 한 묶음이라고 말한다 — 부록만 파는 것으로 읽히면 안 된다', () => {
  const { container } = render(
    <AppendixLockedCard slot={APPENDIX_SLOTS[1]} words={WORDS} lockedCount={4} lockedPageCount={12}
      onPayClick={() => {}} roomy />,
  );
  const cta = container.querySelector('[data-testid="appendix-unlock-cta"]')!;
  expect(cta.textContent).toContain('책이랑 같이');
  expect(container.textContent).toContain('12쪽');
});
