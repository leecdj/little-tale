import { test, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';

/**
 * 페이지 낭독 요청의 **신원** 계약 (유료 낭독 게이트의 선행조건).
 *
 * 여기서 지키는 것: 낭독 요청이 **세션 토큰**을 싣는다. 이전에는 모든 방문자가 공유하는
 * publishable 키를 보내서 서버가 호출자를 식별할 수 없었고, 그래서 결제·소유권 게이트를
 * 붙일 대상이 없었다.
 *
 * 🔴 동시에 지키는 것: **세션이 없어도 낭독은 동작한다.** 무료 구간은 무인증으로 도는 것이
 * 절대룰 #6이라, 신원 배선이 무료 퍼널을 죽이면 그건 개선이 아니라 회귀다.
 */
const getSession = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { getSession: () => getSession() } },
}));

import { ReadAloudPlayer } from './ReadAloudPlayer';

const PAGES = [{ number: 1, content: '루비는 반짝이는 문을 열었어요.' }];

beforeEach(() => {
  getSession.mockReset();
  vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'anon-test-key');
  // jsdom엔 오디오 재생이 없다 — fetch 단언은 play() 이전에 끝나므로 삼키기만 하면 된다.
  window.HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);
  window.HTMLMediaElement.prototype.pause = vi.fn();
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ audioUrl: 'https://example.supabase.co/a.mp3' }),
  }));
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

function play() {
  render(<ReadAloudPlayer storyId="story-1" pages={PAGES} persona="grandma" playLabel="들어보기" />);
  fireEvent.click(screen.getByRole('button', { name: '들어보기' }));
}

/** 첫 generate-tts 호출의 헤더 */
async function ttsHeaders(): Promise<Record<string, string>> {
  const f = fetch as unknown as { mock: { calls: unknown[][] } };
  await waitFor(() => expect(f.mock.calls.length).toBeGreaterThan(0));
  const [, init] = f.mock.calls[0] as [string, RequestInit];
  return init.headers as Record<string, string>;
}

test('세션이 있으면 Authorization에 **세션 토큰**을 싣는다 (anon 키가 아니라)', async () => {
  getSession.mockResolvedValue({ data: { session: { access_token: 'user-jwt-123' } } });
  play();
  const h = await ttsHeaders();
  expect(h.Authorization).toBe('Bearer user-jwt-123');
  expect(h.Authorization).not.toContain('anon-test-key');
});

test('apikey는 그대로 publishable 키 — 게이트웨이 라우팅용이라 비밀이 아니다', async () => {
  getSession.mockResolvedValue({ data: { session: { access_token: 'user-jwt-123' } } });
  play();
  expect((await ttsHeaders()).apikey).toBe('anon-test-key');
});

test('🔴 세션이 없어도 낭독은 나간다 — 무료 구간 무인증(절대룰 #6)', async () => {
  getSession.mockResolvedValue({ data: { session: null } });
  play();
  const h = await ttsHeaders();
  expect(h.Authorization).toBeUndefined();
  expect(h.apikey).toBe('anon-test-key'); // 라우팅은 살아 있어야 한다
});

test('세션 조회가 던져도 낭독은 나간다 — 계측·인증 실패가 본 흐름을 죽이지 않는다', async () => {
  getSession.mockRejectedValue(new Error('storage blocked'));
  play();
  const h = await ttsHeaders();
  expect(h.Authorization).toBeUndefined();
  expect(h.apikey).toBe('anon-test-key');
});

/**
 * `disabled` — **부록 리프에서 낭독을 잠그는 스위치**(감사 2026-08-14 · 발견 3-1).
 *
 * 왜 이 계약이 테스트로 굳어야 하나: 이 prop이 막는 사고는 "누르면 소리가 안 난다"가 아니라
 * **"누르면 아이가 놀던 판이 사라진다"**였다. `playAt`이 오디오를 받아오기 **전에**
 * `onPageChange`를 부르고 뷰어가 그것을 `turnToPage`로 받기 때문에, 부록에서 이 버튼이
 * 눌리면 책이 본문으로 넘어가고 활동이 통째로 없어졌다(브라우저 실측으로 재현).
 * 눈으로만 확인하고 넘기면 다음 사람이 `disabled`를 지우고도 게이트를 통과한다.
 */
test('🔴 disabled면 눌러도 낭독이 시작되지 않는다 — 부록 활동이 사라지는 경로 차단', async () => {
  getSession.mockResolvedValue({ data: { session: { access_token: 'user-jwt-123' } } });
  const onPageChange = vi.fn();
  render(
    <ReadAloudPlayer storyId="story-1" pages={PAGES} persona="grandma" playLabel="들어보기"
      onPageChange={onPageChange} disabled />,
  );
  // jest-dom 매처는 이 리포에 없다 — DOM 속성을 직접 본다(vitestSetup에 확장 없음).
  const btn = screen.getByRole('button', { name: '들어보기' }) as HTMLButtonElement;
  expect(btn.disabled).toBe(true);
  fireEvent.click(btn);
  // 페이지 이동이 **오디오보다 먼저** 일어나는 구조라, 이 단언이 곧 "활동이 안 사라진다"이다.
  expect(onPageChange).not.toHaveBeenCalled();
  expect(fetch).not.toHaveBeenCalled();
});

test('🔴 재생 중에 disabled가 켜지면 **흐르던 낭독도 멈춘다** — 안 그러면 쪽을 계속 끌고 간다', async () => {
  getSession.mockResolvedValue({ data: { session: { access_token: 'user-jwt-123' } } });
  const onPlayingChange = vi.fn();
  const props = {
    storyId: 'story-1', pages: PAGES, persona: 'grandma' as const,
    playLabel: '들어보기', pauseLabel: '멈출게', onPlayingChange,
  };
  const { rerender } = render(<ReadAloudPlayer {...props} />);
  fireEvent.click(screen.getByRole('button', { name: '들어보기' }));
  await waitFor(() => expect(onPlayingChange).toHaveBeenCalledWith(true));

  // 부록 리프로 들어온 순간 = disabled가 켜지는 순간
  rerender(<ReadAloudPlayer {...props} disabled />);
  await waitFor(() => expect(onPlayingChange).toHaveBeenLastCalledWith(false));
  expect(window.HTMLMediaElement.prototype.pause).toHaveBeenCalled();
});
