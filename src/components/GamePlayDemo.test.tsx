import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { GamePlayDemo } from './GamePlayDemo';
import { GAME_DEMO_CLIPS } from '@/lib/gamePlayDemoCopy';

/**
 * 랜딩 게임 시연 회귀 가드.
 *
 * 무엇을 지키는가 (스펙 §3.2 계약 세 줄):
 *  ① 뷰포트에 들어와야 시작한다 — 그전엔 네트워크 요청도 0건(`preload="none"`)
 *  ② 3편을 돌면 **스스로 멈춘다** — 무한 자동재생은 WCAG 2.2.2 위반
 *  ③ reduced-motion이면 자동재생 0, 포스터 정지
 *
 * ⚠️ jsdom은 `HTMLMediaElement.play/pause`를 구현하지 않는다(부르면 throw). 그래서 스텁한다 —
 *    "재생을 시도했는가"만 관찰하면 되고, 실제 디코딩은 여기서 검증할 대상이 아니다.
 * 시연은 IntersectionObserver가 없으면 즉시 시작한다(`useInViewOnce` 폴백) — jsdom이 그 경우다.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function stubMedia() {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
}

test('영상 3편이 전부 muted·playsinline·preload=none — 랜딩 첫 화면을 안 무겁게 한다', () => {
  stubMedia();
  const { container } = render(<GamePlayDemo />);
  const vids = container.querySelectorAll('video');
  expect(vids).toHaveLength(GAME_DEMO_CLIPS.length);
  vids.forEach((v) => {
    expect(v.muted).toBe(true);
    expect(v.getAttribute('playsinline')).not.toBeNull();
    expect(v.getAttribute('preload')).toBe('none');
    // 비율 이름이 경로에 들어간다 — 가로/세로를 크롭이 아니라 따로 찍기 때문
    expect(v.getAttribute('poster')).toMatch(/\.(wide|tall)\.jpg$/);
    // 대체 텍스트 — 영상은 장식이 아니라 내용이다
    expect(v.getAttribute('aria-label')?.length).toBeGreaterThan(10);
  });
});

test('webm과 mp4 두 소스를 준다 — Safari 폴백', () => {
  stubMedia();
  const { container } = render(<GamePlayDemo />);
  container.querySelectorAll('video').forEach((v) => {
    const types = [...v.querySelectorAll('source')].map((s) => s.getAttribute('type'));
    expect(types).toEqual(['video/webm', 'video/mp4']);
  });
});

test('reduced-motion이면 재생하지 않는다 — 포스터로 정지한다', () => {
  stubMedia();
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q.includes('reduce'), media: q,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  }));
  render(<GamePlayDemo />);
  expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
});

/**
 * 🔴 `wide` 분기는 jsdom에서 **저절로는 한 번도 안 돈다**(reviewer 지적 2026-08-29).
 * jsdom에 `window.matchMedia`가 없어 컴포넌트의 `typeof === 'function'` 가드가 이를 삼키고,
 * 모든 테스트가 `tall`로만 렌더된다. 뷰포트별 자산 분기는 브라우저 실측으로 증명했지만
 * 회귀를 막으려면 여기서도 잠가야 한다.
 */
test('데스크탑 폭이면 가로 영상을 고른다 — 크롭이 아니라 따로 찍은 두 벌이다', () => {
  stubMedia();
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q.includes('min-width'), media: q,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  }));
  const { container } = render(<GamePlayDemo />);
  container.querySelectorAll('video').forEach((v) => {
    expect(v.getAttribute('poster')).toMatch(/\.wide\.jpg$/);
    const srcs = [...v.querySelectorAll('source')].map((s) => s.getAttribute('src'));
    srcs.forEach((s) => expect(s).toMatch(/\.wide\.(webm|mp4)$/));
  });
  // 지면 비율도 가로로 — 세로 카드 폭 고정 클래스가 남아 있으면 안 된다
  const stage = container.querySelector('video')?.parentElement;
  expect(stage?.className).toContain('aspect-[16/10]');
  expect(stage?.className).not.toContain('aspect-[390/620]');
});

test('폰 폭이면 세로 영상을 고른다', () => {
  stubMedia();
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: false, media: q,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  }));
  const { container } = render(<GamePlayDemo />);
  container.querySelectorAll('video').forEach((v) => {
    expect(v.getAttribute('poster')).toMatch(/\.tall\.jpg$/);
  });
  expect(container.querySelector('video')?.parentElement?.className).toContain('aspect-[390/620]');
});

test('썸네일 3개가 있고 현재 편만 눌린 상태다 — 수동 전환은 언제나 열려 있다', () => {
  stubMedia();
  const { container } = render(<GamePlayDemo />);
  expect(container.querySelectorAll('button[aria-pressed]')).toHaveLength(3);
  expect(container.querySelectorAll('button[aria-pressed="true"]')).toHaveLength(1);
});

test('마지막 편이 끝나면 멈춘다 — 무한 반복은 WCAG 2.2.2 위반이다', () => {
  stubMedia();
  const { container } = render(<GamePlayDemo />);
  const vids = [...container.querySelectorAll('video')];
  // 1편 → 2편 → 3편까지 자연 종료로 넘긴다
  fireEvent.ended(vids[0]);
  expect(container.querySelectorAll('button[aria-pressed="true"]')).toHaveLength(1);
  fireEvent.ended(vids[1]);
  const playsBefore = (HTMLMediaElement.prototype.play as unknown as { mock: { calls: unknown[] } }).mock.calls.length;
  fireEvent.ended(vids[2]);   // 마지막 편 종료 → 여기서 멈춰야 한다
  const playsAfter = (HTMLMediaElement.prototype.play as unknown as { mock: { calls: unknown[] } }).mock.calls.length;
  expect(playsAfter).toBe(playsBefore);
});

test('썸네일을 누르면 그 편으로 가고 자동 순환은 그만둔다 — 사람이 만졌으면 사람 것이다', () => {
  stubMedia();
  const { container } = render(<GamePlayDemo />);
  const thumbs = [...container.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')];
  fireEvent.click(thumbs[2]);
  expect(thumbs[2].getAttribute('aria-pressed')).toBe('true');
  const vids = [...container.querySelectorAll('video')];
  const before = (HTMLMediaElement.prototype.play as unknown as { mock: { calls: unknown[] } }).mock.calls.length;
  fireEvent.ended(vids[2]);
  expect((HTMLMediaElement.prototype.play as unknown as { mock: { calls: unknown[] } }).mock.calls.length).toBe(before);
});
