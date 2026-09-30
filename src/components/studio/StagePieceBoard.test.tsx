import { test, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { StagePieceBoard, BOARD_SLOTS } from './StagePieceBoard';

/**
 * [살아 있는 무대] 고른 카드 보드의 **행동** 가드.
 *
 * 🔴 왜 행동인가: 같은 개편의 배경 영상에서, 속성이 「코드에 있다」만 보는 테스트가
 *    진짜 결함 셋을 **전부 통과시켰다**(검수 FAIL 2026-09-27). 그래서 여기는
 *    «화면에 무엇이 서는가»만 본다.
 *
 * 계약 넷:
 *  ① 칸은 **언제나 10개** — 아이가 몇 개 골랐든. 그래야 「몇 번 더」가 세어진다
 *  ② 안 고른 칸은 **자물쇠**, 고른 칸은 **그 카드 그림**
 *  ③ 순서는 **고른 순서 그대로** — 뒤섞이면 「내가 만든 여정」이 아니다
 *  ④ 카드에 그림 id 가 없어도 칸은 선다(글리프 폴백 — 절대 깨지지 않음 계약)
 */

afterEach(cleanup);

const lock = (c: HTMLElement) => c.querySelectorAll('svg').length;
const art = (c: HTMLElement) => [...c.querySelectorAll('img')].map((e) => e.getAttribute('src'));
const slots = (c: HTMLElement) => c.querySelectorAll('[aria-label]').length - 1; // 바깥 group 제외

test('칸은 언제나 10개 — 하나도 안 골랐어도', () => {
  const { container } = render(<StagePieceBoard pieces={[]} />);
  expect(slots(container), '칸이 줄면 「몇 번 더 고르면 되는지」를 못 센다').toBe(BOARD_SLOTS);
  expect(lock(container)).toBe(BOARD_SLOTS);
  expect(art(container)).toEqual([]);
});

test('고른 만큼 자물쇠가 열리고 그 자리에 «그 카드 그림»이 온다', () => {
  const { container } = render(
    <StagePieceBoard pieces={[{ id: 'magic.goal.0', label: '꺼진 아기 별을 켜 주자!' }]} />,
  );
  expect(slots(container)).toBe(BOARD_SLOTS);
  expect(lock(container), '고른 칸의 자물쇠는 사라져야 한다').toBe(BOARD_SLOTS - 1);
  expect(art(container)).toEqual(['/assets/choice-cards/magic.goal.0.webp']);
});

test('🔴 순서는 고른 순서 그대로 — 뒤섞이면 「내가 만든 여정」이 아니다', () => {
  const { container } = render(
    <StagePieceBoard
      pieces={[
        { id: 'magic.goal.0', label: '별' },
        { id: 'magic.helper.1', label: '부엉이' },
        { id: 'magic.advance.2', label: '달리기' },
      ]}
    />,
  );
  expect(art(container)).toEqual([
    '/assets/choice-cards/magic.goal.0.webp',
    '/assets/choice-cards/magic.helper.1.webp',
    '/assets/choice-cards/magic.advance.2.webp',
  ]);
});

test('🔴 그림 id 가 없는 카드도 «무언가»가 보인다 — 빈 사각형은 「안 골랐다」로 읽힌다', () => {
  const { container } = render(
    <StagePieceBoard pieces={[{ label: '타이핑으로 답한 것처럼 id 가 없는 경우' }]} />,
  );
  expect(art(container), '그림이 없으면 img 를 만들지 않는다').toEqual([]);
  /* 그래도 그 칸은 «채워진 칸»이라 자물쇠가 없다 */
  expect(lock(container)).toBe(BOARD_SLOTS - 1);
  /* 🔴 그리고 빈칸으로 두지 않는다 — 검수 지적 2026-09-30.
     자물쇠도 그림도 없는 사각형은 아이 눈에 「아직 안 고른 칸」과 구별되지 않는다.
     「절대 깨지지 않는 폴백」이 이 리포의 카드 계약이다(DESIGN.md). */
  const filledCell = container.querySelector('[aria-label="타이핑으로 답한 것처럼 id 가 없는 경우"]')!;
  expect(filledCell.children.length,
    '그림도 자물쇠도 없으면 빈 사각형이 된다 — 폴백 표시가 있어야 한다').toBeGreaterThan(0);
});

test('칸 수는 질문 수 상수를 따른다 — 숫자를 베껴 적지 않는다', async () => {
  const { SPROUT_QUESTION_COUNT } = await import('@/lib/storyConstants');
  expect(BOARD_SLOTS,
    '질문 수가 바뀌면 보드가 거짓말을 한다(칸이 남거나 모자란데 다 찼다고 말한다)')
    .toBe(SPROUT_QUESTION_COUNT);
});

test('열 개를 넘겨 와도 보드가 안 깨진다 — 앞 10개만', () => {
  const many = Array.from({ length: 14 }, (_, i) => ({ id: `x.${i}`, label: `${i}` }));
  const { container } = render(<StagePieceBoard pieces={many} />);
  expect(slots(container)).toBe(BOARD_SLOTS);
  expect(art(container)).toHaveLength(BOARD_SLOTS);
  expect(art(container)[0]).toBe('/assets/choice-cards/x.0.webp');
  expect(art(container)[9]).toBe('/assets/choice-cards/x.9.webp');
});

test('스크린리더는 «무엇을 골랐는지»를 듣는다 — 그림만으로는 안 읽힌다', () => {
  const { container } = render(
    <StagePieceBoard pieces={[{ id: 'magic.goal.0', label: '꺼진 아기 별을 켜 주자!' }]} />,
  );
  const labels = [...container.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label'));
  expect(labels).toContain('꺼진 아기 별을 켜 주자!');
  expect(labels).toContain('아직 고르지 않은 칸');
  expect(labels[0]).toBe(`고른 카드 1개 / ${BOARD_SLOTS}칸`);
});

test('폰은 5열(2줄) · 데스크톱은 10열(1줄)', () => {
  const { container } = render(<StagePieceBoard pieces={[]} />);
  const board = container.querySelector('[role="group"]')!;
  expect(board.className, '폰 2줄 / 데스크톱 1줄 = 편집장 확정(ADR-0060)').toMatch(/grid-cols-5/);
  expect(board.className).toMatch(/md:grid-cols-10/);
});

test('🔴 칸마다 착지 좌표가 있다 — 없으면 조각이 화면 밖으로 날아간다', () => {
  /**
   * 이 검사가 있는 이유(검수 FAIL 2026-09-30): 보석 5개 트래커를 물러나게 하면서
   * 그 트래커의 `[data-reward-slot]` 을 착지 좌표로 쓰던 `MomentReward` 를 재배선하지 않았다.
   * 결과 — 아이가 고른 카드는 보드에 이미 꽂혀 있는데, 팡 터진 조각은 **화면 하단
   * 아무 의미 없는 좌표**로 날아가 사라졌다. 연출과 결과물이 따로 놀았다.
   */
  const { container } = render(<StagePieceBoard pieces={[]} />);
  const targets = container.querySelectorAll('[data-reward-slot]');
  expect(targets, '착지 자리가 칸 수만큼 있어야 한다').toHaveLength(BOARD_SLOTS);
  expect([...targets].map((e) => e.getAttribute('data-reward-slot')))
    .toEqual(Array.from({ length: BOARD_SLOTS }, (_, i) => String(i)));
});
