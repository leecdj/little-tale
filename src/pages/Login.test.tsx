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

/**
 * 🔴 익명 소실 경고 테스트 6건을 여기서 걷어냈다 (2026-08-02, ADR-0031).
 *
 * **그 테스트들은 프로덕션에 존재한 적 없는 경로를 잠그고 있었다.**
 * `anonymousLossWarning`의 판정은 `shouldWarn = !gateEnabled && …`인데, 게이트는
 * 2026-07-31부터 프로덕션에서 ON(`VITE_CHAT_LOGIN_GATE="1"` 실측)이라 `shouldWarn`은
 * **이미 항상 false**였다. 테스트가 초록이었던 이유는 단 하나 — 테스트 환경엔 그 환경변수가
 * 없어 `gateEnabled`가 false로 계산됐기 때문이다. 즉 **테스트 환경과 프로덕션이 서로 다른
 * 분기를 타고 있었고, 그 6건은 사용자가 한 번도 본 적 없는 다이얼로그를 검증했다.**
 *
 * 익명 세션이 사라진 지금은 경고할 대상 자체가 없다(ADR-0026도 "대상이 없어져 삭제 대상"으로
 * 예고했다). 그래서 죽은 검증을 지우고, 그 자리에 **지금 실제로 지켜야 하는 계약**을 둔다:
 * 로그인·재설정이 중간 다이얼로그 없이 곧장 실행된다. 경고 코드 자체의 제거는
 * `isAnonymous` 분기 정리 배치의 몫이다(그때까지 아래 두 테스트가 도달 불가를 고정한다).
 */
test('로그인은 경고 다이얼로그 없이 바로 실행된다 — 익명 소실 경고는 대상이 없다', async () => {
  // 옛 경고가 뜨던 조건(익명 세션 + 이 기기에 로컬 이야기)을 그대로 재현한다.
  // 게이트가 항상 켜진 지금은 이 조합에서도 멈추지 않아야 한다.
  getUser.mockResolvedValue({ data: { user: { is_anonymous: true } }, error: null });
  getSavedStories.mockReturnValue([{ id: '1' }, { id: '2' }]);
  renderLogin();
  fillAndSubmit();

  await waitFor(() => expect(signInWithEmail).toHaveBeenCalledTimes(1));
  expect(warningDialog()).toBeNull();
});

test('이미 계정이 있는 세션도 그대로 바로 로그인된다 (정상 흐름 회귀 방지)', async () => {
  getUser.mockResolvedValue({ data: { user: { is_anonymous: false } }, error: null });
  getSavedStories.mockReturnValue([{ id: '1' }, { id: '2' }, { id: '3' }]);
  renderLogin();
  fillAndSubmit();

  await waitFor(() => expect(signInWithEmail).toHaveBeenCalledTimes(1));
  expect(warningDialog()).toBeNull();
});

test('세션 조회가 실패해도 로그인을 막지 않는다 — 막을 이유(익명 작업물)가 없다', async () => {
  getUser.mockRejectedValue(new Error('network'));
  getSavedStories.mockReturnValue([{ id: '1' }]);
  renderLogin();
  fillAndSubmit();

  await waitFor(() => expect(signInWithEmail).toHaveBeenCalledTimes(1));
  expect(warningDialog()).toBeNull();
});

// ── 재설정 메일 경로 ──

function openForgot() {
  fireEvent.click(screen.getByRole('button', { name: '비밀번호를 잊으셨나요?' }));
}

test('재설정 메일은 경고 없이 바로 나간다', async () => {
  getUser.mockResolvedValue({ data: { user: { is_anonymous: true } }, error: null });
  getSavedStories.mockReturnValue([{ id: '1' }]);
  renderLogin();
  openForgot();
  fireEvent.change(screen.getByLabelText('이메일'), { target: { value: 'a@b.com' } });
  fireEvent.click(screen.getByRole('button', { name: /재설정 메일 받기/ }));

  await waitFor(() => expect(requestPasswordResetMock).toHaveBeenCalledTimes(1));
  expect(warningDialog()).toBeNull();
  // 로그인은 실행되지 않아야 한다 — 두 경로가 섞이면 엉뚱한 동작이 된다
  expect(signInWithEmail).not.toHaveBeenCalled();
});
