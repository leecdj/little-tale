import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, act } from '@testing-library/react';
import { AvatarPortrait, REVEAL_HINT_MS } from './AvatarPortrait';

/**
 * 초상 탭-공개 어포던스 회귀 가드.
 *
 * 지키는 계약(전부 아이 인지에 직결 — 깨져도 에러가 안 나서 조용히 죽는다):
 *  ① 도착 후광은 **열 수 있을 때만** 뜬다(초상 로드 전엔 열 게 없다)
 *  ② REVEAL_HINT_MS가 지나면 후광은 사라지고 **링은 남는다**(신호 소멸 금지)
 *  ③ 후광 오버레이는 **탭을 먹지 않는다** — 먹으면 아래 버튼도 옆 탭-스킵도 죽는다
 *
 * jsdom은 이미지를 로드하지 않아 onLoad가 안 뜨므로, 컴포넌트가 마운트 시 확인하는
 * `img.complete && naturalWidth > 0` 경로를 흉내 내 "로드됨" 상태를 만든다.
 */
function markImagesLoaded() {
  Object.defineProperty(HTMLImageElement.prototype, 'complete', {
    configurable: true,
    get: () => true,
  });
  Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', {
    configurable: true,
    get: () => 100,
  });
}

function restoreImages() {
  // @ts-expect-error 테스트 전용 복원 — prototype 오염을 남기지 않는다
  delete HTMLImageElement.prototype.complete;
  // @ts-expect-error 위와 동일
  delete HTMLImageElement.prototype.naturalWidth;
}

const halo = () => document.querySelector('[data-reveal-halo]');
const ring = () => document.querySelector('.animate-reveal-pulse');

afterEach(() => {
  cleanup();
  restoreImages();
  vi.useRealTimers();
});

test('초상이 아직 안 떴으면 후광도 링도 없다 (열 게 없는데 알리지 않는다)', () => {
  render(<AvatarPortrait imageUrl="/p.webp" revealable onReveal={() => {}} />);
  expect(halo()).toBeNull();
  expect(ring()).toBeNull();
});

test('초상이 뜨고 열 수 있으면 후광이 퍼진다', () => {
  markImagesLoaded();
  render(<AvatarPortrait imageUrl="/p.webp" revealable onReveal={() => {}} />);
  expect(halo()).not.toBeNull();
  expect(ring()).not.toBeNull();
});

test('onReveal이 없으면 신호를 안 띄운다 (소비처가 결정한다)', () => {
  markImagesLoaded();
  render(<AvatarPortrait imageUrl="/p.webp" revealable />);
  expect(halo()).toBeNull();
  expect(ring()).toBeNull();
});

test(`${REVEAL_HINT_MS}ms 뒤: 후광은 사라지고 링은 남는다`, () => {
  vi.useFakeTimers();
  markImagesLoaded();
  render(<AvatarPortrait imageUrl="/p.webp" revealable onReveal={() => {}} />);
  expect(halo()).not.toBeNull();

  act(() => {
    vi.advanceTimersByTime(REVEAL_HINT_MS + 1);
  });

  expect(halo()).toBeNull();
  // 신호 자체는 사라지면 안 된다 — 후광은 "지금 봐라", 링은 "여기는 열린다".
  expect(ring()).not.toBeNull();
});

test('후광 오버레이는 탭을 먹지 않는다 (탭-스킵·열기 버튼 보호)', () => {
  markImagesLoaded();
  render(<AvatarPortrait imageUrl="/p.webp" revealable onReveal={() => {}} />);
  expect(halo()!.className).toContain('pointer-events-none');
});

/* ─── Vision 얼굴 상자 경로 ────────────────────────────────────────────────
 * 실루엣 스캔이 못 푸는 축(귀가 긴 캐릭터)을 여는 경로다. 여기서 잠그는 계약 —
 *  ① 상자가 있으면 **캔버스 스캔을 아예 안 돈다**(비용·CORS·재다운로드 0)
 *  ② 상자가 없으면 종전 스캔 경로가 그대로 산다 (옛 초상 회귀 금지)
 *  ③ 상자는 **값**으로 비교한다 — 매 렌더 새 객체를 받아도 다시 재지 않는다
 *     (신원으로 비교하면 이펙트 → setState → 리렌더 루프가 된다)
 */
vi.mock('@/lib/faceCrop', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/faceCrop')>();
  return {
    ...real,
    detectFaceTransform: vi.fn(() => Promise.resolve(null)),
    // 진짜 계산을 그대로 쓰되 **횟수를 센다** — 재계산 루프는 결과가 같아서 값으로는 안 잡힌다.
    faceTransformFromBox: vi.fn(real.faceTransformFromBox),
  };
});
const { detectFaceTransform, faceTransformFromBox } = await import('@/lib/faceCrop');

/** naturalHeight까지 필요한 것은 상자 경로뿐 — 정규화 좌표를 px로 되돌려야 한다. */
function markImagesSized(w: number, h: number) {
  markImagesLoaded();
  Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', { configurable: true, get: () => w });
  Object.defineProperty(HTMLImageElement.prototype, 'naturalHeight', { configurable: true, get: () => h });
}

test('[상자] 얼굴 상자가 있으면 픽셀 스캔을 돌지 않는다', () => {
  vi.mocked(detectFaceTransform).mockClear();
  markImagesSized(1000, 1000);
  render(<AvatarPortrait imageUrl="/p.webp" faceBox={{ x: 0.3, y: 0.1, w: 0.4, h: 0.4 }} />);
  expect(detectFaceTransform).not.toHaveBeenCalled();
  const img = document.querySelector('img') as HTMLImageElement;
  expect(img.style.transform).toMatch(/scale\(/);
});

test('[폴백] 상자가 없으면 종전 픽셀 스캔이 그대로 돈다', () => {
  vi.mocked(detectFaceTransform).mockClear();
  markImagesSized(1000, 1000);
  render(<AvatarPortrait imageUrl="/p.webp" />);
  expect(detectFaceTransform).toHaveBeenCalledWith('/p.webp');
});

test('[폴백] zoom=false면 상자가 있어도 확대하지 않는다 (밀리는 이미 얼굴 컷)', () => {
  markImagesSized(1000, 1000);
  render(<AvatarPortrait imageUrl="/p.webp" zoom={false} faceBox={{ x: 0.3, y: 0.1, w: 0.4, h: 0.4 }} />);
  const img = document.querySelector('img') as HTMLImageElement;
  expect(img.style.transform).toBe('');
});

test('[루프 방지] 같은 값의 새 객체를 다시 받으면 **다시 재지 않는다**', () => {
  vi.mocked(faceTransformFromBox).mockClear();
  markImagesSized(1000, 1000);
  const { rerender } = render(<AvatarPortrait imageUrl="/p.webp" faceBox={{ x: 0.3, y: 0.1, w: 0.4, h: 0.4 }} />);
  const first = vi.mocked(faceTransformFromBox).mock.calls.length;
  expect(first).toBeGreaterThan(0);
  // 값은 같고 객체만 새것 — deps가 신원을 보면 여기서 계산이 늘고, 실제 앱에선 그게 리렌더 루프다.
  rerender(<AvatarPortrait imageUrl="/p.webp" faceBox={{ x: 0.3, y: 0.1, w: 0.4, h: 0.4 }} />);
  rerender(<AvatarPortrait imageUrl="/p.webp" faceBox={{ x: 0.3, y: 0.1, w: 0.4, h: 0.4 }} />);
  expect(vi.mocked(faceTransformFromBox).mock.calls.length).toBe(first);
});

test('[갱신] 상자 «값»이 바뀌면 다시 잰다 — 다른 초상으로 갈아탔을 때', () => {
  vi.mocked(faceTransformFromBox).mockClear();
  markImagesSized(1000, 1000);
  const { rerender } = render(<AvatarPortrait imageUrl="/p.webp" faceBox={{ x: 0.3, y: 0.1, w: 0.4, h: 0.4 }} />);
  const first = vi.mocked(faceTransformFromBox).mock.calls.length;
  rerender(<AvatarPortrait imageUrl="/p.webp" faceBox={{ x: 0.1, y: 0.2, w: 0.5, h: 0.5 }} />);
  expect(vi.mocked(faceTransformFromBox).mock.calls.length).toBeGreaterThan(first);
});

/**
 * 🔴 원형 컨테이너가 **흰색**이라는 것은 장식이 아니라 `faceCrop.ts`의 전제다.
 *
 * 크롭은 머리 위 여유를 주려고 이미지 밖으로 나가고(clamp 없음), 그 밖은 컨테이너 배경으로
 * 채워진다. 초상 배경이 순백(#FFFFFF, 생성 규약)이므로 이음매가 안 보이는 것인데,
 * 여기 배경을 바꾸면 **머리 위에 색 띠가 생긴다.** 그래서 주석이 아니라 테스트로 묶는다.
 */
test('[전제] 원형 컨테이너 배경은 흰색이다 — 크롭이 이미지 밖을 이 색으로 채운다', () => {
  markImagesSized(1000, 1000);
  render(<AvatarPortrait imageUrl="/p.webp" />);
  const shell = document.querySelector('.rounded-full.overflow-hidden') as HTMLElement;
  expect(shell).not.toBeNull();
  expect(shell.className).toContain('bg-white');
});
