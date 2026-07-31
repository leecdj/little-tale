import { test, expect, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { PasswordInput } from './PasswordInput';

/**
 * 비밀번호 보기 토글 — 고정하는 건 **type 전환**과 **상태 고지**다.
 *
 * 왜: 값이 점으로만 보이면 오타를 낸 사용자가 무엇이 틀렸는지 알 방법이 없다. 그게 게이트
 * 바로 앞에서 일어나는 이탈이다. 스크린리더 사용자에게는 `aria-pressed`가 그 상태다.
 */
afterEach(cleanup);

test('기본은 가려짐(type=password) — 어깨너머 노출 방지가 기본값이어야 한다', () => {
  render(<PasswordInput aria-label="비밀번호" defaultValue="secret" />);
  expect(screen.getByLabelText('비밀번호').getAttribute('type')).toBe('password');
  expect(screen.getByRole('button', { name: '비밀번호 보기' }).getAttribute('aria-pressed')).toBe('false');
});

test('토글하면 보이고, 다시 누르면 가려진다', () => {
  render(<PasswordInput aria-label="비밀번호" defaultValue="secret" />);
  const field = screen.getByLabelText('비밀번호');

  fireEvent.click(screen.getByRole('button', { name: '비밀번호 보기' }));
  expect(field.getAttribute('type')).toBe('text');
  const hideBtn = screen.getByRole('button', { name: '비밀번호 숨기기' });
  expect(hideBtn.getAttribute('aria-pressed')).toBe('true');

  fireEvent.click(hideBtn);
  expect(field.getAttribute('type')).toBe('password');
});

test('토글이 입력값을 건드리지 않는다 — 표시만 바꾼다', () => {
  render(<PasswordInput aria-label="비밀번호" defaultValue="secret" />);
  const field = screen.getByLabelText('비밀번호') as HTMLInputElement;
  fireEvent.click(screen.getByRole('button', { name: '비밀번호 보기' }));
  expect(field.value).toBe('secret');
});

test('토글은 키보드로 도달 가능하다 — tabIndex=-1로 숨기지 않는다', () => {
  render(<PasswordInput aria-label="비밀번호" />);
  expect(screen.getByRole('button', { name: '비밀번호 보기' }).getAttribute('tabindex')).toBeNull();
});
