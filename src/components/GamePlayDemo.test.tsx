import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent, act } from '@testing-library/react';
import { GamePlayDemo } from './GamePlayDemo';
import { GAME_DEMO_CLIPS } from '@/lib/gamePlayDemoCopy';

/**
 * 랜딩 게임 시연 회귀 가드.
 *
 * 무엇을 지키는가:
 *  ① 뷰포트에 들어와야 시작한다 — 그전엔 네트워크 요청도 0건(`preload="none"`)
 *  ② **고른 한 편만 무한히 돈다** — `loop` 켜짐 · `ended`로 자동 전환 **안 한다**
 *     (편집장 판정 2026-08-29: "버튼이 눌린 것만 시연" · "끊기지 않고 무한재생하듯이".
 *      종전 계약 «3편을 돌면 스스로 멈춘다»를 뒤집은 것이다 — 되돌리려면 편집장에게 묻는다.)
 *  ③ reduced-motion이면 자동재생 0, 포스터 정지 — WCAG 2.2.2에 남은 완화가 ①·③ 둘뿐이라
 *     이 둘은 **더 중요해졌다**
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

test('영상 3편이 전부 muted·playsinline — 대체 텍스트와 포스터도 있다', () => {
  stubMedia();
  const { container } = render(<GamePlayDemo />);
  const vids = container.querySelectorAll('video');
  expect(vids).toHaveLength(GAME_DEMO_CLIPS.length);
  vids.forEach((v) => {
    expect(v.muted).toBe(true);
    expect(v.getAttribute('playsinline')).not.toBeNull();
    // 대체 텍스트 — 영상은 장식이 아니라 내용이다
    expect(v.getAttribute('aria-label')?.length).toBeGreaterThan(10);
  });
  // 지금 보이는 편에는 포스터가 있어야 한다(비율 이름이 경로에 들어간다)
  expect(vids[0].getAttribute('poster')).toMatch(/\.(wide|tall)\.jpg$/);
});

/**
 * 🔴 «핑크 화면»의 원인은 늦게 받는 것이 아니라 **세 장을 다 받는 것**이었다
 * (편집장 신고 2026-08-30 · 라이브 실측: 포스터 도착 3.8초 / 시연은 첫 화면 868px 아래).
 * 보이는 포스터는 언제나 한 장인데 세 편이 다 `poster`를 달고 임계 경로를 셋으로 만들었다.
 * ⚠️ 나머지를 **영영 안 받으면** 썸네일을 눌렀을 때 거기서 또 핑크가 뜬다 — 걸쇠가 풀리면 안 된다.
 */
test('포스터는 고른 편만 먼저 받는다 — 나머지는 그 편이 돌기 시작한 뒤', () => {
  stubMedia();
  const { container } = render(<GamePlayDemo />);
  const vids = [...container.querySelectorAll('video')];
  expect(vids.filter((v) => v.getAttribute('poster')).length).toBe(1);
  expect(vids[0].getAttribute('poster')).toMatch(/\.jpg$/);

  fireEvent.playing(vids[0]);
  bufferFull(vids[0]); fireEvent.progress(vids[0]);   // 걸쇠는 «다 받았다»에 선다(아래 미리받기 테스트 참조)
  expect(vids.filter((v) => v.getAttribute('poster')).length).toBe(3);

  // 편을 바꿔도 걸쇠는 안 풀린다 — `started`와 달리 한 번 서면 그대로다
  fireEvent.click([...container.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')][1]);
  expect(vids.filter((v) => v.getAttribute('poster')).length).toBe(3);
});

/**
 * 🔴 계약이 두 단으로 좁혀졌다(2026-08-30, 편집장 «버벅거림 0»):
 *  ① 시연이 **아직 안 돌 때** — 받는 것은 고른 한 편뿐. 첫 화면 무게를 지키는 자리다.
 *  ② 첫 편이 **첫 프레임을 그린 뒤** — 나머지 둘도 받는다. 그래야 썸네일을 눌렀을 때
 *     콜드 다운로드가 없다(그 사이가 곧 «버벅거림»이었다 — 라이브에서 얼어붙는 것까지 봤다).
 * (jsdom엔 IntersectionObserver가 없어 `inView`가 즉시 참이므로 여기선 «재생 중» 상태다.)
 */
test('시연이 돌기 전엔 고른 한 편만 받는다 — 나머지 둘은 preload=none', () => {
  stubMedia();
  const { container } = render(<GamePlayDemo />);
  const vids = [...container.querySelectorAll('video')];
  const auto = vids.filter((v) => v.getAttribute('preload') === 'auto');
  expect(auto).toHaveLength(1);
  expect(vids.filter((v) => v.getAttribute('preload') === 'none')).toHaveLength(2);
  // 그 한 편은 지금 눌려 있는 편이어야 한다
  const pressed = [...container.querySelectorAll('button[aria-pressed="true"]')][0];
  expect(pressed?.textContent).toContain(GAME_DEMO_CLIPS[0].label);
  expect(auto[0].getAttribute('poster')).toContain(GAME_DEMO_CLIPS[0].slot);
});

/**
 * 🔴 걸쇠는 «재생 시작»이 아니라 **«보이는 편을 다 받은 뒤»**에 선다.
 * 재생 시작에 걸었더니 아직 받는 중인 첫 편과 나머지 둘이 대역폭을 다퉈,
 * 보이는 편이 재생 중 2번 끊겼다(Fast 4G 실측 2026-08-30).
 */
test('보이는 편을 다 받은 뒤에야 나머지 둘을 받는다 — 대역폭을 다투면 안 된다', () => {
  stubMedia();
  const { container } = render(<GamePlayDemo />);
  const vids = [...container.querySelectorAll('video')];

  fireEvent.playing(vids[0]);
  expect(vids.filter((v) => v.getAttribute('preload') === 'auto')).toHaveLength(1);   // 아직 아니다

  // 🔴 `canplaythrough`로는 부족하다 — 크롬은 1.9초분만 받고도 그걸 쏜다(실측)
  fireEvent.canPlayThrough(vids[0]);
  expect(vids.filter((v) => v.getAttribute('preload') === 'auto')).toHaveLength(1);

  bufferFull(vids[0]); fireEvent.progress(vids[0]);
  expect(vids.filter((v) => v.getAttribute('preload') === 'auto')).toHaveLength(3);

  // 걸쇠는 편을 바꿔도 안 풀린다 — 풀리면 다음 탭에서 다시 콜드가 된다
  fireEvent.click([...container.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')][1]);
  expect(vids.filter((v) => v.getAttribute('preload') === 'auto')).toHaveLength(3);
});

/**
 * 🔴 `canplaythrough`가 **안 오는** 브라우저·상황이 있다. 그때 걸쇠가 영영 안 서면
 * 탭했을 때 콜드 다운로드가 돌아온다 — 고치려던 바로 그 증상이다. 시간 폴백이 그 자리다.
 */
test('«끝까지 간다» 신호가 안 와도 결국 나머지를 받는다 — 걸쇠가 죽으면 안 된다', () => {
  vi.useFakeTimers();
  stubMedia();
  const { container } = render(<GamePlayDemo />);
  const vids = [...container.querySelectorAll('video')];
  fireEvent.playing(vids[0]);
  expect(vids.filter((v) => v.getAttribute('preload') === 'auto')).toHaveLength(1);
  act(() => { vi.advanceTimersByTime(15100); });
  expect(vids.filter((v) => v.getAttribute('preload') === 'auto')).toHaveLength(3);
  vi.useRealTimers();
});

test('reduced-motion이면 아무것도 안 받는다 — 세 편 다 preload=none (걸쇠보다 우선)', () => {
  stubMedia();
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q.includes('reduce'), media: q,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  }));
  const { container } = render(<GamePlayDemo />);
  [...container.querySelectorAll('video')].forEach((v) => {
    expect(v.getAttribute('preload')).toBe('none');
  });
});

/**
 * 🔴 webm(VP9)을 뺐다(2026-08-30). 라이브에서 얼어붙던 것이 **전부 webm 쪽**이었다
 * (`error.code 3` = MEDIA_ERR_DECODE — 파일은 다 받아 놓고 디코더가 넘어진다).
 * H.264는 하드웨어 디코드 지원이 가장 넓고 사파리가 이미 쓰던 검증된 경로다.
 * 되살릴 일이 생기면 `<source>` 한 줄이다 — `*.webm` 파일은 그대로 남겨 뒀다.
 */
test('mp4 한 벌만 준다 — VP9 디코드 실패 경로를 없앴다', () => {
  stubMedia();
  const { container } = render(<GamePlayDemo />);
  container.querySelectorAll('video').forEach((v) => {
    const types = [...v.querySelectorAll('source')].map((s) => s.getAttribute('type'));
    expect(types).toEqual(['video/mp4']);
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
    const srcs = [...v.querySelectorAll('source')].map((s) => s.getAttribute('src'));
    srcs.forEach((s) => expect(s).toMatch(/\.wide\.(webm|mp4)$/));
  });
  // 포스터는 고른 편만 달고 있다(임계 경로 — 위 «포스터는 고른 편만» 참조)
  expect(container.querySelector('video')?.getAttribute('poster')).toMatch(/\.wide\.jpg$/);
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
  expect(container.querySelector('video')?.getAttribute('poster')).toMatch(/\.tall\.jpg$/);
  expect(container.querySelector('video')?.parentElement?.className).toContain('aspect-[390/620]');
});

test('썸네일 3개가 있고 현재 편만 눌린 상태다 — 수동 전환은 언제나 열려 있다', () => {
  stubMedia();
  const { container } = render(<GamePlayDemo />);
  expect(container.querySelectorAll('button[aria-pressed]')).toHaveLength(3);
  expect(container.querySelectorAll('button[aria-pressed="true"]')).toHaveLength(1);
});

test('영상이 무한 반복한다 — 시연이 "이미 끝난 정지 화면"으로 보이면 안 된다', () => {
  stubMedia();
  const { container } = render(<GamePlayDemo />);
  const vids = [...container.querySelectorAll('video')];
  expect(vids).toHaveLength(3);
  // 속성과 프로퍼티를 **둘 다** 본다: JSX에서 `loop`가 빠져도 프로퍼티만 보면 못 잡는다
  vids.forEach((v) => {
    expect(v.hasAttribute('loop')).toBe(true);
    expect(v.loop).toBe(true);
  });
});

test('한 편이 끝나도 다음 편으로 넘어가지 않는다 — 편을 바꾸는 건 사람의 탭뿐이다', () => {
  stubMedia();
  const { container } = render(<GamePlayDemo />);
  const vids = [...container.querySelectorAll('video')];
  const thumbs = [...container.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')];
  expect(thumbs[0].getAttribute('aria-pressed')).toBe('true');
  // `loop`가 켜져 있어 실제 브라우저에선 오지도 않는 이벤트지만, 자동 전환 코드가
  // 되살아나면 여기서 잡힌다(회귀 가드).
  fireEvent.ended(vids[0]);
  expect(thumbs[0].getAttribute('aria-pressed')).toBe('true');
  expect(thumbs[1].getAttribute('aria-pressed')).toBe('false');
  expect(container.querySelectorAll('button[aria-pressed="true"]')).toHaveLength(1);
});

test('썸네일을 누르면 그 편으로 갈아타고 그 편을 재생한다', () => {
  stubMedia();
  const { container } = render(<GamePlayDemo />);
  const thumbs = [...container.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')];
  const before = (HTMLMediaElement.prototype.play as unknown as { mock: { calls: unknown[] } }).mock.calls.length;
  fireEvent.click(thumbs[2]);
  expect(thumbs[2].getAttribute('aria-pressed')).toBe('true');
  expect(thumbs[0].getAttribute('aria-pressed')).toBe('false');
  // 고른 편은 **재생을 시도해야** 한다 — 갈아타기만 하고 안 돌면 정지 화면이 된다
  expect((HTMLMediaElement.prototype.play as unknown as { mock: { calls: unknown[] } }).mock.calls.length)
    .toBeGreaterThan(before);
});

test('편을 바꾸면 지난 편은 멈추고 0으로 되감긴다 — 다시 골랐을 때 끝부분부터 돌면 안 된다', () => {
  stubMedia();
  const { container } = render(<GamePlayDemo />);
  const vids = [...container.querySelectorAll('video')];
  vids[0].currentTime = 5;
  const thumbs = [...container.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')];
  fireEvent.click(thumbs[1]);
  expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
  expect(vids[0].currentTime).toBe(0);
});

/**
 * 받는 동안의 신호 — 포스터만 떠 있으면 «사진»으로 읽혀 «로딩이 안 된다»가 된다
 * (편집장 2026-08-29). 고장이 아니라 기다림이라, 스피너가 아니라 빛으로 알린다.
 */
test('첫 프레임이 오기 전엔 빛이 훑고, 재생이 시작되면 사라진다', () => {
  stubMedia();
  const { container } = render(<GamePlayDemo />);
  const sheen = () => container.querySelector('.animate-sheen');
  expect(sheen()).not.toBeNull();
  const cur = container.querySelectorAll('video')[0];
  fireEvent.playing(cur);
  expect(sheen()).toBeNull();
});

test('편을 바꾸면 그 편이 시작될 때까지 빛이 다시 돈다', () => {
  stubMedia();
  const { container } = render(<GamePlayDemo />);
  const vids = [...container.querySelectorAll('video')];
  fireEvent.playing(vids[0]);
  expect(container.querySelector('.animate-sheen')).toBeNull();
  fireEvent.click([...container.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')][1]);
  expect(container.querySelector('.animate-sheen')).not.toBeNull();
  fireEvent.playing(vids[1]);
  expect(container.querySelector('.animate-sheen')).toBeNull();
});

test('reduced-motion이면 빛도 안 돈다 — 그 화면은 처음부터 정지 그림이다', () => {
  stubMedia();
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q.includes('reduce'), media: q,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  }));
  const { container } = render(<GamePlayDemo />);
  expect(container.querySelector('.animate-sheen')).toBeNull();
});

/**
 * 🔴 자동재생이 막히면(iOS 저전력 등) `onPlaying`이 **영영 안 온다** — 그때 빛을 안 끄면
 * «곧 움직인다»를 무한히 약속하며 거짓말을 한다(검수 지적 2026-08-29).
 * 그 경로는 우리 `PLAYTEST-QUEUE` 세션 C가 이미 적어 둔 실제 상황이고, 옳은 화면은 정지 포스터다.
 */
test('자동재생이 막히면 빛을 끈다 — 안 올 움직임을 약속하지 않는다', async () => {
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'play')
    .mockImplementation(() => Promise.reject(new DOMException('blocked', 'NotAllowedError')));
  const { container } = render(<GamePlayDemo />);
  expect(container.querySelector('.animate-sheen')).not.toBeNull();
  await new Promise((r) => setTimeout(r, 0));   // play()의 거절이 마이크로태스크로 도착한다
  expect(container.querySelector('.animate-sheen')).toBeNull();
});

test('영상이 깨져도 빛을 끈다 — 같은 이유', () => {
  stubMedia();
  const { container } = render(<GamePlayDemo />);
  fireEvent.error(container.querySelectorAll('video')[0]);
  expect(container.querySelector('.animate-sheen')).toBeNull();
});

/**
 * 🔴 **한 편이 «영영 안 열리는» 경로** — 편집장 신고(2026-08-29): «처음 접속하면
 * «민들레 꽃밭» 이 게임만 로딩 안 하고 랙 걸린 것처럼 멈춰 있는 경우가 있어».
 *
 * CDP로 재현한 실제 상태(390×844, 콜드): `readyState 1` · `networkState 1`(IDLE) ·
 * `buffered 10.03`(다 받았다) · `error.code 3`(DECODE) · `paused false`.
 * 즉 **받기는 끝났는데 재생을 못 하고, 브라우저가 스스로 다시 시도하지 않는다.**
 * `error` 이벤트가 React 핸들러까지 오지 않아 `onError` 하나로는 못 막는다.
 *
 * 아래 셋이 그 처방의 계약이다. 특히 ②를 깨뜨리면 **느린 회선이 더 느려진다**
 * (받던 것을 끊고 처음부터 다시 받는다 — 이 파일이 이미 밟은 사고).
 */
/** 그 영상이 **끝까지 다 받아졌다**고 흉내 낸다 — 걸쇠 조건이 추정이 아니라 `buffered`라서 필요하다. */
function bufferFull(v: HTMLMediaElement, seconds = 10) {
  Object.defineProperty(v, 'duration', { configurable: true, get: () => seconds });
  Object.defineProperty(v, 'buffered', {
    configurable: true,
    get: () => ({ length: 1, start: () => 0, end: () => seconds }) as unknown as TimeRanges,
  });
}

function stubMediaState(v: HTMLMediaElement, readyState: number, networkState: number) {
  Object.defineProperty(v, 'readyState', { configurable: true, get: () => readyState });
  Object.defineProperty(v, 'networkState', { configurable: true, get: () => networkState });
  Object.defineProperty(v, 'paused', { configurable: true, get: () => false });
}

test('받기를 멈췄는데 재생이 안 되면 한 번 다시 문다 — load() 뒤 play()', () => {
  vi.useFakeTimers();
  stubMedia();
  const load = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  const { container } = render(<GamePlayDemo />);
  const cur = container.querySelectorAll('video')[0];
  // NETWORK_IDLE(1) + HAVE_METADATA(1) = 신고된 그 상태
  stubMediaState(cur, 1, 1);
  const before = (HTMLMediaElement.prototype.play as unknown as { mock: { calls: unknown[] } }).mock.calls.length;
  // 🔴 한 틱으로는 안 문다 — 정상 버퍼링 중 순간 IDLE을 «고장»으로 읽으면
  //    받던 것을 끊고 처음부터 다시 받는다(이 파일이 이미 밟은 사고: 7.3s → 11.4s)
  act(() => { vi.advanceTimersByTime(1600); });
  expect(load).not.toHaveBeenCalled();
  act(() => { vi.advanceTimersByTime(1600); });
  expect(load).toHaveBeenCalledTimes(1);
  expect((HTMLMediaElement.prototype.play as unknown as { mock: { calls: unknown[] } }).mock.calls.length)
    .toBeGreaterThan(before);
  vi.useRealTimers();
});

test('아직 받는 중이면 건드리지 않는다 — 끊으면 느린 회선이 더 느려진다', () => {
  vi.useFakeTimers();
  stubMedia();
  const load = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  const { container } = render(<GamePlayDemo />);
  // NETWORK_LOADING(2) — 느리지만 정상이다
  stubMediaState(container.querySelectorAll('video')[0], 0, 2);
  act(() => { vi.advanceTimersByTime(6000); });
  expect(load).not.toHaveBeenCalled();
  vi.useRealTimers();
});

test('두 번 물어도 안 열리면 빛을 끈다 — 안 올 움직임을 약속하지 않는다', () => {
  vi.useFakeTimers();
  stubMedia();
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  const { container } = render(<GamePlayDemo />);
  stubMediaState(container.querySelectorAll('video')[0], 1, 1);
  expect(container.querySelector('.animate-sheen')).not.toBeNull();
  // 🔴 `act`로 감싼다 — 타이머가 부른 setState는 감싸지 않으면 DOM에 안 반영돼
  //    "빛이 안 꺼졌다"고 거짓 실패한다(테스트만의 사정이지 제품 동작이 아니다).
  act(() => { vi.advanceTimersByTime(3200); });   // ① 두 틱 확정 뒤 다시 문다
  expect(container.querySelector('.animate-sheen')).not.toBeNull();
  act(() => { vi.advanceTimersByTime(1600); });   // ② 그래도 안 되면 포기
  expect(container.querySelector('.animate-sheen')).toBeNull();
  vi.useRealTimers();
});

/**
 * 🔴 **거절의 이름을 봐야 한다.** 콜드 디코드 실패는 `AbortError`로 오는데(실측 2026-08-29,
 * 캐시가 빈 오리진에서 `play()` 14ms 뒤 «interrupted by a call to pause()» + `error.code 3`),
 * 종전 코드는 그것을 자동재생 차단과 한 덩어리로 읽고 **영구 포기**했다.
 * 그 결과가 편집장이 본 «민들레 꽃밭만 멈춰 있다»이다.
 */
test('AbortError는 자동재생 차단이 아니다 — load()로 한 번 다시 문다', async () => {
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const load = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play')
    .mockImplementation(() => Promise.reject(new DOMException('interrupted', 'AbortError')));
  render(<GamePlayDemo />);
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  expect(load).toHaveBeenCalledTimes(1);
  expect(play.mock.calls.length).toBeGreaterThan(1);   // 처음 + 다시 문 것
});

test('자동재생 차단(NotAllowedError)은 다시 물지 않는다 — 포스터로 남긴다', async () => {
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const load = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'play')
    .mockImplementation(() => Promise.reject(new DOMException('blocked', 'NotAllowedError')));
  const { container } = render(<GamePlayDemo />);
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  expect(load).not.toHaveBeenCalled();
  expect(container.querySelector('.animate-sheen')).toBeNull();
});


/**
 * 🔴 `v.error`가 서 있으면 **확정된 실패**다 — 두 틱을 기다릴 이유가 없다.
 * 신고된 그 상태가 정확히 이것이었다(`error.code 3` = MEDIA_ERR_DECODE, CDP 실측 2026-08-29).
 */
test('디코드 실패가 확정돼 있으면 한 틱에 다시 문다', () => {
  vi.useFakeTimers();
  stubMedia();
  const load = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  const { container } = render(<GamePlayDemo />);
  const v = container.querySelectorAll('video')[0];
  stubMediaState(v, 1, 1);
  Object.defineProperty(v, 'error', { configurable: true, get: () => ({ code: 3 }) });
  act(() => { vi.advanceTimersByTime(1600); });
  expect(load).toHaveBeenCalledTimes(1);
  vi.useRealTimers();
});

/**
 * 🔴 **재시도가 자기 자신을 «실패»로 판정하던 결함**(reviewer FAIL 2026-08-30).
 * `retry()`의 `v.load()`는 스펙상 **아직 안 끝난 `play()` 약속을 `AbortError`로 거절시킨다.**
 * 그 뒤늦은 거절이 옛 `catch`로 들어오면 그때 `retried`는 이미 참이라, 새로 건 재시도의 결과를
 * 보지도 않고 곧바로 포기(빛 소등)로 넘어갔다.
 *
 * ⚠️ 종전 테스트가 이걸 못 잡은 이유는 `play`를 **즉시 이행**하는 모의객체를 썼기 때문이다.
 *    그래서 여기서는 **영영 안 끝나는 약속**을 만들어 진짜 pending 상태를 재현한다.
 */
test('지난 시도의 뒤늦은 거절을 포기로 읽지 않는다 — 재시도 결과를 기다린다', async () => {
  vi.useFakeTimers();
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  let rejectFirst: (e: unknown) => void = () => {};
  let calls = 0;
  const first = new Promise<void>((_, rej) => { rejectFirst = rej; });
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => {
    calls += 1;
    return calls === 1 ? first : new Promise<void>(() => {});   // 재시도도 아직 안 끝났다
  });
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {
    rejectFirst(new DOMException('interrupted', 'AbortError'));  // 스펙대로 옛 약속을 끊는다
  });
  const { container } = render(<GamePlayDemo />);
  stubMediaState(container.querySelectorAll('video')[0], 1, 1);

  await act(async () => { vi.advanceTimersByTime(3200); await Promise.resolve(); await Promise.resolve(); });

  expect(HTMLMediaElement.prototype.load).toHaveBeenCalledTimes(1);
  expect(calls).toBe(2);
  // 🔴 재시도는 아직 안 끝났다 — 여기서 빛이 꺼지면 그게 회귀다
  expect(container.querySelector('.animate-sheen')).not.toBeNull();
  vi.useRealTimers();
});
