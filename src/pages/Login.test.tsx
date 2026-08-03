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

// ── 자격 실패 → 복구 경로 (2026-08-04 실사고) ──

/**
 * 실사고: 편집장이 계정으로 로그인 → "이메일 또는 비밀번호가 올바르지 않아요" →
 * 가입 시도 → "이미 가입된 이메일이에요" → 다시 로그인 → 같은 실패. **순환에 갇혔다.**
 *
 * 원인은 인증 로직이 아니다(그건 정상이었다). 화면이 **복구 경로(재설정)를 실패한
 * 경로(가입)보다 약하게** 제시한 것이다 — 에러는 작은 회색 한 줄, 그 아래 큰 버튼은
 * "로그인", 가장 눈에 띄는 링크는 굵은 밑줄 "이메일로 가입하기". 비밀번호를 잊은 사람에게
 * 화면이 가리키는 다음 행동이 하필 가입이라, 눌러 봐야 "이미 있음"으로 되돌아온다.
 *
 * 🔴 지키는 계약: **자격 실패 에러에는 반드시 복구 행동이 붙어 있다.**
 *    Supabase는 "오타"와 "잊음"을 구분해 주지 않으므로(둘 다 Invalid login credentials),
 *    앱이 할 수 있는 유일한 옳은 일은 두 경우 모두에게 나가는 문을 보여주는 것이다.
 */
test('🔴 자격 실패 시 재설정 문이 에러 옆에 열린다 — 순환 방지', async () => {
  signInWithEmail.mockResolvedValue({ ok: false, error: 'Invalid login credentials' });
  getUser.mockResolvedValue({ data: { user: null }, error: null });
  renderLogin();
  fillAndSubmit();

  await waitFor(() => expect(screen.getByText(/올바르지 않아요/)).toBeTruthy());
  // 작은 링크가 아니라 **에러에 붙은 행동**이어야 한다.
  const rescue = await screen.findByTestId('reset-offer');
  expect(rescue).toBeTruthy();
});

test('자격 실패가 아닌 오류(서버·네트워크)에는 재설정을 권하지 않는다 — 잘못된 처방', async () => {
  signInWithEmail.mockResolvedValue({ ok: false, error: 'network error' });
  getUser.mockResolvedValue({ data: { user: null }, error: null });
  renderLogin();
  fillAndSubmit();

  await waitFor(() => expect(screen.getByText(/로그인에 실패했어요|network/i)).toBeTruthy());
  expect(screen.queryByTestId('reset-offer')).toBeNull();
});

test('재설정 문을 누르면 입력한 이메일 그대로 재설정 화면이 열린다 — 다시 타이핑 없음', async () => {
  signInWithEmail.mockResolvedValue({ ok: false, error: 'Invalid login credentials' });
  getUser.mockResolvedValue({ data: { user: null }, error: null });
  renderLogin();
  fillAndSubmit();

  fireEvent.click(await screen.findByTestId('reset-offer'));
  fireEvent.click(screen.getByRole('button', { name: /재설정 메일 받기/ }));
  await waitFor(() => expect(requestPasswordResetMock).toHaveBeenCalledWith('a@b.com'));
});
