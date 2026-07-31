import { test, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { ChatStartGate } from './ChatStartGate';

/**
 * 시작 관문 회귀 가드 — 여기서 고정하는 건 **문구가 아니라 계약**이다.
 *
 * 계약: ①탭 1회가 정확히 1번 onStart를 부른다(언락은 그 안에서 일어난다)
 *      ②캐릭터 이름이 없어도 관문이 죽지 않는다(초상 생성 전에 뜰 수 있다)
 *
 * 왜 ①이 중요한가: 이중 호출이면 Q1 생성이 두 번 돌아 gpt-4o 콜과 버블이 겹친다.
 * 컨테이너(pointerdown/click)와 버튼(click)이 같은 탭에서 셋 다 발화하므로 가드가 필요하다.
 */
afterEach(cleanup);

test('탭 1회 = onStart 1회 — 컨테이너·버튼 핸들러가 겹쳐도 이중 실행 없음', () => {
  const onStart = vi.fn();
  render(<ChatStartGate characterName="토끼" onStart={onStart} />);

  const button = screen.getByRole('button', { name: /시작하기/ });
  // 실제 탭 = pointerdown → click. 둘 다 발화시켜 이중 실행이 없는지 본다.
  fireEvent.pointerDown(button);
  fireEvent.click(button);

  expect(onStart).toHaveBeenCalledTimes(1);
});

test('버튼 밖(배경)을 눌러도 시작된다 — 아이가 아무 데나 탭한다', () => {
  const onStart = vi.fn();
  render(<ChatStartGate characterName="토끼" onStart={onStart} />);

  fireEvent.pointerDown(screen.getByRole('dialog'));

  expect(onStart).toHaveBeenCalledTimes(1);
});

test('캐릭터 이름이 있으면 이름으로, 없으면 일반 문구로 — 어느 쪽이든 관문은 뜬다', () => {
  const { rerender } = render(<ChatStartGate characterName="토끼" onStart={() => {}} />);
  expect(screen.getByText(/토끼가 기다리고 있어요/)).toBeTruthy();

  rerender(<ChatStartGate onStart={() => {}} />);
  expect(screen.getByText(/친구가 기다리고 있어요/)).toBeTruthy();
  expect(screen.getByRole('button', { name: /시작하기/ })).toBeTruthy();
});

test('공백뿐인 이름은 일반 문구로 떨어진다 — "가 기다리고 있어요"가 되지 않게', () => {
  render(<ChatStartGate characterName="   " onStart={() => {}} />);
  expect(screen.getByText(/친구가 기다리고 있어요/)).toBeTruthy();
});
