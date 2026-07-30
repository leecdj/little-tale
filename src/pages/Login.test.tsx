import { test, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * 로그인 소실 경고 게이트 (감사 §B P0-2).
 *
 * 여기서 지키는 계약: **잃을 게 있는 익명 사용자는 로그인이 실행되기 전에 멈춘다.**
 * 판정 로직 자체는 `anonymousLossWarning.test.ts`(순수)가 덮고, 이 파일은 그 판정이
 * **실제로 `signInWithEmail` 호출을 막는지**를 본다 — 경고를 띄우면서 로그인은 그대로
 * 진행되는 형태가 가장 위험한 회귀다(경고만 있고 방어는 없는 상태).
 */
const signInWithEmail = vi.fn();
const ensureChildProfileForCurrentUser = vi.fn();
const getUser = vi.fn();
const getSavedStories = vi.fn();
const requestPasswordResetMock = vi.fn();
const linkIdentity = vi.fn();
const signInWithOAuth = vi.fn();

vi.mock('@/lib/auth', () => ({
  signInWithEmail: (...a: unknown[]) => signInWithEmail(...a),
  requestPasswordReset: (...a: unknown[]) => requestPasswordResetMock(...a),
  ensureChildProfileForCurrentUser: () => ensureChildProfileForCurrentUser(),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: {
    getUser: () => getUser(),
    linkIdentity: (...a: unknown[]) => linkIdentity(...a),
    signInWithOAuth: (...a: unknown[]) => signInWithOAuth(...a),
  } },
}));
vi.mock('@/lib/storyStorage', () => ({
  getSavedStories: () => getSavedStories(),
}));

import Login from './Login';

beforeEach(() => {
  signInWithEmail.mockReset().mockResolvedValue({ ok: true });
  ensureChildProfileForCurrentUser.mockReset().mockResolvedValue(null);
  getUser.mockReset();
  getSavedStories.mockReset().mockReturnValue([]);
  requestPasswordResetMock.mockReset().mockResolvedValue({ ok: true });
  linkIdentity.mockReset().mockResolvedValue({ error: null });
  signInWithOAuth.mockReset().mockResolvedValue({ error: null });
});
afterEach(cleanup);

function renderLogin() {
  return render(<MemoryRouter><Login /></MemoryRouter>);
}

function fillAndSubmit() {
  fireEvent.change(screen.getByLabelText('이메일'), { target: { value: 'a@b.com' } });
  fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'pw123456' } });
  fireEvent.click(screen.getByRole('button', { name: '로그인' }));
}

const warningDialog = () => document.querySelector('[data-anon-loss-warning]');

test('익명 + 이 기기에 이야기가 있으면 로그인 전에 멈춘다', async () => {
  getUser.mockResolvedValue({ data: { user: { is_anonymous: true } }, error: null });
  getSavedStories.mockReturnValue([{ id: '1' }, { id: '2' }]);
  renderLogin();
  fillAndSubmit();

  await waitFor(() => expect(warningDialog()).not.toBeNull());
  expect(warningDialog()!.textContent).toContain('옮겨지지 않아요');
  // 🔴 핵심: 경고만 뜨고 로그인이 그대로 진행되면 방어가 아니다
  expect(signInWithEmail).not.toHaveBeenCalled();
});

test('경고에서 "그래도 로그인"을 고르면 그때 실행된다 — 사용자를 막지는 않는다', async () => {
  getUser.mockResolvedValue({ data: { user: { is_anonymous: true } }, error: null });
  getSavedStories.mockReturnValue([{ id: '1' }]);
  renderLogin();
  fillAndSubmit();

  await waitFor(() => expect(warningDialog()).not.toBeNull());
  fireEvent.click(screen.getByRole('button', { name: '로그인하기' }));
  await waitFor(() => expect(signInWithEmail).toHaveBeenCalledTimes(1));
});

test('경고에서 "돌아가기"를 고르면 로그인하지 않는다', async () => {
  getUser.mockResolvedValue({ data: { user: { is_anonymous: true } }, error: null });
  getSavedStories.mockReturnValue([{ id: '1' }]);
  renderLogin();
  fillAndSubmit();

  await waitFor(() => expect(warningDialog()).not.toBeNull());
  fireEvent.click(screen.getByRole('button', { name: '돌아가기' }));
  await waitFor(() => expect(warningDialog()).toBeNull());
  expect(signInWithEmail).not.toHaveBeenCalled();
});

test('이미 계정이 있는 세션은 경고 없이 바로 로그인된다 (정상 흐름 회귀 방지)', async () => {
  getUser.mockResolvedValue({ data: { user: { is_anonymous: false } }, error: null });
  getSavedStories.mockReturnValue([{ id: '1' }, { id: '2' }, { id: '3' }]);
  renderLogin();
  fillAndSubmit();

  await waitFor(() => expect(signInWithEmail).toHaveBeenCalledTimes(1));
  expect(warningDialog()).toBeNull();
});

test('잃을 게 없으면 익명이어도 경고하지 않는다 — 새 방문자에게 소음 금지', async () => {
  getUser.mockResolvedValue({ data: { user: { is_anonymous: true } }, error: null });
  getSavedStories.mockReturnValue([]);
  renderLogin();
  fillAndSubmit();

  await waitFor(() => expect(signInWithEmail).toHaveBeenCalledTimes(1));
  expect(warningDialog()).toBeNull();
});

test('세션 조회가 실패해도 경고한다 — 미탐이 비가역이므로', async () => {
  getUser.mockRejectedValue(new Error('network'));
  getSavedStories.mockReturnValue([{ id: '1' }]);
  renderLogin();
  fillAndSubmit();

  await waitFor(() => expect(warningDialog()).not.toBeNull());
  expect(signInWithEmail).not.toHaveBeenCalled();
});

// ── 재설정 메일 경로 (검수 FAIL 2026-07-31: 이 경로가 게이트를 우회하고 있었다) ──

function openForgot() {
  fireEvent.click(screen.getByRole('button', { name: '비밀번호를 잊으셨나요?' }));
}

test('재설정 메일 요청도 경고에서 멈춘다 — 링크를 여는 순간이 소실 지점이므로', async () => {
  getUser.mockResolvedValue({ data: { user: { is_anonymous: true } }, error: null });
  getSavedStories.mockReturnValue([{ id: '1' }]);
  renderLogin();
  openForgot();
  fireEvent.change(screen.getByLabelText('이메일'), { target: { value: 'a@b.com' } });
  fireEvent.click(screen.getByRole('button', { name: /재설정 메일 받기/ }));

  await waitFor(() => expect(warningDialog()).not.toBeNull());
  expect(warningDialog()!.textContent).toContain('링크를 열면');
  expect(requestPasswordResetMock).not.toHaveBeenCalled();
});

test('재설정 경고에서 확인하면 그때 메일이 나간다', async () => {
  getUser.mockResolvedValue({ data: { user: { is_anonymous: true } }, error: null });
  getSavedStories.mockReturnValue([{ id: '1' }]);
  renderLogin();
  openForgot();
  fireEvent.change(screen.getByLabelText('이메일'), { target: { value: 'a@b.com' } });
  fireEvent.click(screen.getByRole('button', { name: /재설정 메일 받기/ }));

  await waitFor(() => expect(warningDialog()).not.toBeNull());
  fireEvent.click(screen.getByRole('button', { name: '메일 받기' }));
  await waitFor(() => expect(requestPasswordResetMock).toHaveBeenCalledTimes(1));
  // 로그인은 실행되지 않아야 한다 — 두 경로가 섞이면 엉뚱한 동작이 된다
  expect(signInWithEmail).not.toHaveBeenCalled();
});
