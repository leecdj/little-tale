import { test, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { act } from 'react';
import type React from 'react';
/**
 * 🔴 motion 의 3.2초 크로스페이드는 여기서 검증 대상이 아니다 — 서드파티 라이브러리다.
 *    우리가 지켜야 할 계약은 «컴포넌트가 어떤 불투명도를 요청하는가»이고, 그걸 보려고
 *    `m.video` 를 «animate 값을 style 에 그대로 반영하는 평범한 video» 로 바꾼다.
 *    (SceneInterstitial.reduced.test.tsx 가 motion 을 부분 모킹한 것과 같은 규율)
 */
vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>();
  /* forwardRef 는 React 것이다 — motion 은 안 내보낸다. 팩토리는 hoist 되므로 안에서 가져온다. */
  const { forwardRef } = await import('react');
  /* 🔴 forwardRef 가 없으면 `ref` 를 **삼킨다** — 함수 컴포넌트는 ref 를 일반 prop 으로 못 받는다.
     그러면 「엘리먼트가 붙는 순간 play() 를 건다」가 테스트에서만 조용히 죽어, 진짜 결함을 못 본다. */
  const passthrough = (Tag: 'video' | 'div') =>
    forwardRef<HTMLElement, Record<string, unknown>>(
      ({ animate, initial, exit, transition, style, ...rest }, ref) => {
        const target = (animate ?? initial) as { opacity?: number } | undefined;
        const merged = { ...(style as React.CSSProperties ?? {}), opacity: target?.opacity ?? 0 };
        const Any = Tag as unknown as React.ElementType;
        return <Any ref={ref} {...rest} style={merged} />;
      },
    );
  return {
    ...actual,
    AnimatePresence: ({ children }: { children?: unknown }) => <>{children}</>,
    m: { ...actual.m, video: passthrough('video'), div: passthrough('div') },
  };
});
import { StageBackdrop } from './StageBackdrop';

/**
 * 플래그는 모킹한다 — `import.meta.env` 는 Vite 가 **정적 치환**해서 런타임에 못 바꾼다.
 * 플래그 «판정 자체»는 src/lib/livingStage.test.ts 가 따로 본다. 여기서 보는 것은
 * 「켜졌을 때/꺼졌을 때 무대가 어떻게 그려지는가」다.
 */
let flagOn = false;
vi.mock('@/lib/livingStageFlag', () => ({ isLivingStageEnabled: () => flagOn }));
/**
 * 🔴 배경 영상에는 **전용 스위치**가 따로 있고 **기본 OFF** 다(`stageVideoFlag.ts`,
 *    편집장 2026-10-07 「기존 그림으로 다시 돌아간다」). 아래 영상 계약들은 그 스위치가
 *    **켜졌을 때**의 행동을 지킨다 — 되살릴 날의 회귀를 막기 위해 남겨 둔다.
 *    기본값이 OFF 라는 것 자체는 맨 아래 별도 테스트가 센다.
 */
let videoFlagOn = false;
vi.mock('@/lib/stageVideoFlag', () => ({ isStageVideoEnabled: () => videoFlagOn }));

/**
 * [살아 있는 무대] 배경 영상의 **행동** 가드.
 *
 * 🔴 왜 문자열 테스트가 아니라 여기인가 (검수 FAIL 2026-09-27):
 *    1차 테스트는 `onCanPlay`·`playsInline` 같은 속성이 «코드에 있다»만 봤다.
 *    그래서 진짜 결함 셋을 **전부 통과시켰다** — 하드컷 전환·`canplay`≠`playing`·
 *    감속에서도 재생 시도. 존재≠품질의 전형이라 이벤트를 실제로 쏴서 본다.
 *
 * 계약 넷:
 *  ① 플래그 OFF 면 `<video>` 가 **아예 없다** (네트워크도 안 샌다)
 *  ② `playing` 전에는 보이지 않는다 — 자동재생이 막혀도 정지 프레임이 노출되면 안 된다
 *  ③ `error` 면 꺼진다 — 그림이 남는 것이 옳은 화면
 *  ④ 감속 설정이면 `<video>` 를 **만들지 않는다** (CSS 로 숨기기만 하면 대역폭은 그대로 나간다)
 */

/** 무대와 영상을 **함께** 켠다 — 아래 영상 계약들은 「영상이 켜진 무대」를 전제한다. */
const setFlag = (on: boolean) => { flagOn = on; videoFlagOn = on; };

let matchMediaSpy: ReturnType<typeof vi.fn>;
let playSpy: ReturnType<typeof vi.fn>;
let reduceMotion = false;
let wideScreen = false;

beforeEach(() => {
  /* jsdom 엔 matchMedia 가 없다 — 기본은 «감속 아님» */
  /* 🔴 쿼리별로 답해야 한다 — 감속과 «데스크탑 폭»이 같은 matchMedia 를 쓰므로,
     한 값만 돌려주면 감속 테스트가 화면폭까지 참으로 만들어 엉뚱한 경로를 잰다. */
  reduceMotion = false; wideScreen = false;
  matchMediaSpy = vi.fn().mockImplementation((q: string) => ({
    matches: q.includes('prefers-reduced-motion') ? reduceMotion : wideScreen,
    media: q, addEventListener() {}, removeEventListener() {},
  }));
  Object.defineProperty(window, 'matchMedia', { writable: true, configurable: true, value: matchMediaSpy });
  /* jsdom 은 play() 를 구현하지 않는다 — 명시 재생이 터지지 않게 스텁 */
  playSpy = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(HTMLMediaElement.prototype, 'play', {
    writable: true, configurable: true, value: playSpy,
  });
});

afterEach(() => { cleanup(); flagOn = false; videoFlagOn = false; vi.restoreAllMocks(); });

const video = (c: HTMLElement) => c.querySelector('video');

test('플래그 OFF — video 를 아예 만들지 않는다', () => {
  setFlag(false);
  const { container } = render(<StageBackdrop theme="nature" scene={1} />);
  expect(video(container)).toBeNull();
});

test('플래그 ON — video 가 서고 src 는 그림과 같은 이름의 .mp4', () => {
  setFlag(true);
  const { container } = render(<StageBackdrop theme="nature" scene={1} />);
  const v = video(container);
  expect(v).not.toBeNull();
  expect(v!.getAttribute('src')).toBe('/assets/scenes/nature-1.mp4');
});

test('🔴 playing 전에는 보이지 않는다 — 자동재생이 막혀도 정지 프레임이 뜨면 안 된다', () => {
  setFlag(true);
  const { container } = render(<StageBackdrop theme="nature" scene={1} />);
  const v = video(container)!;

  /* canplay 는 «데이터가 쌓였다»일 뿐이다 — 이것만으로 켜지면 안 된다 */
  act(() => { v.dispatchEvent(new Event('canplay')); });
  expect(Number(v.style.opacity || '0')).toBeLessThan(0.1);

  /* playing 이 와야 비로소 보인다 */
  act(() => { v.dispatchEvent(new Event('playing')); });
  expect(Number(v.style.opacity || '0')).toBeGreaterThan(0.1);
});

test('error 가 오면 꺼진다 — 그림이 남는 것이 옳은 화면', () => {
  setFlag(true);
  const { container } = render(<StageBackdrop theme="nature" scene={1} />);
  const v = video(container)!;
  act(() => { v.dispatchEvent(new Event('playing')); });
  expect(Number(v.style.opacity || '0')).toBeGreaterThan(0.1);
  act(() => { v.dispatchEvent(new Event('error')); });
  expect(Number(v.style.opacity || '0')).toBeLessThan(0.1);
});

test('🔴 감속 설정이면 video 를 만들지 않는다 (CSS 로 숨기는 것으로는 부족하다)', () => {
  setFlag(true);
  reduceMotion = true;
  const { container } = render(<StageBackdrop theme="nature" scene={1} />);
  expect(video(container)).toBeNull();
});

test('그림은 영상과 무관하게 언제나 선다 — 영상이 못 떠도 화면이 안 빈다', () => {
  setFlag(true);
  const { container } = render(<StageBackdrop theme="nature" scene={1} />);
  const img = container.querySelector('img');
  expect(img).not.toBeNull();
  expect(img!.getAttribute('src')).toBe('/assets/scenes/nature-1.webp');
});

test('🔴 재생을 «엘리먼트가 붙는 순간» 건다 — 첫 렌더', () => {
  setFlag(true);
  render(<StageBackdrop theme="nature" scene={1} />);
  expect(playSpy, 'play() 가 안 불리면 자동재생 거절을 영영 못 잡는다').toHaveBeenCalled();
});

test('🔴 씬이 바뀌면 «새» 영상에도 play() 가 걸린다', () => {
  setFlag(true);
  const { rerender } = render(<StageBackdrop theme="nature" scene={1} />);
  playSpy.mockClear();
  rerender(<StageBackdrop theme="nature" scene={2} />);
  /**
   * 🔴 이 검사가 실제 결함을 잡았다(자가 검증 2026-09-27): `useRef` + `[videoSrc]` 이펙트로
   *    짰더니 전환에서 새 영상에 play() 가 안 걸렸다. AnimatePresence 안에서는 두 엘리먼트가
   *    동시에 마운트돼 ref 하나를 놓고 다툰다. `autoPlay` 를 뺀 상태라 «전환 후 영상이
   *    영영 안 뜬다»가 될 뻔했다. ref 콜백은 그 노드를 인자로 받아 다툼이 없다.
   */
  expect(playSpy, '전환 후 play() 가 안 걸리면 새 씬에서 영상이 영영 안 뜬다').toHaveBeenCalled();
});

test('🔴 씬이 갈리면 새 영상은 «보이지 않는 상태»로 시작한다 (직전 씬의 판정을 물려받지 않는다)', () => {
  setFlag(true);
  const { container, rerender } = render(<StageBackdrop theme="nature" scene={1} />);
  act(() => { video(container)!.dispatchEvent(new Event('playing')); });
  expect(Number(video(container)!.style.opacity || '0')).toBeGreaterThan(0.1);

  /**
   * 🔴 검수 경고 2026-09-27: 「재생 중」을 boolean 으로 들고 이펙트로 리셋하면, 리셋이 한 틱
   *    늦어 새 영상이 렌더 첫 프레임에 직전 씬의 true 를 물려받는다 — 아직 한 프레임도 안 돈
   *    영상이 0.92 로 보인다. 상태에 «주소»를 담고 지금 씬과 비교하면 이 창이 구조적으로 없다.
   */
  rerender(<StageBackdrop theme="nature" scene={2} />);
  const next = video(container)!;
  expect(next.getAttribute('src')).toBe('/assets/scenes/nature-2.mp4');
  expect(Number(next.style.opacity || '0'),
    '새 영상이 playing 전에 보이면 「실제 재생 전엔 안 보인다」 계약이 깨진다').toBeLessThan(0.1);
});

test('🔴 데스크탑 폭이면 «가로» 영상을 요청한다 (그림이 -wide 로 갈리는 것과 같은 축)', () => {
  setFlag(true);
  wideScreen = true;
  const { container } = render(<StageBackdrop theme="nature" scene={1} />);
  /**
   * 🔴 이 축을 놓쳤었다(2026-09-29 편집장 지적 「모바일이랑 데스크탑 따로 굽는건가?」).
   *    세로 영상을 데스크탑에 그대로 깔면 3:4 를 16:9 칸에 object-cover 해서 세로의 41%만
   *    보인다 — 아래 «가로» 그림과 구도가 아예 다르다(864×1184 vs 2752×1536).
   *    가로 영상이 아직 없어도 맞는 주소를 요청해야 한다: 없으면 onError 로 그림이 남고,
   *    나중에 구우면 코드 변경 없이 켜진다.
   */
  expect(video(container)!.getAttribute('src'),
    '데스크탑에서 세로 영상을 깔면 가로 그림과 구도가 어긋난다').toBe('/assets/scenes/nature-1-wide.mp4');
  /* 그림 쪽 가로 소스도 같은 축으로 서 있는지 — 둘이 갈리면 그게 결함이다 */
  expect(container.querySelector('source')?.getAttribute('srcset')).toBe('/assets/scenes/nature-1-wide.webp');
});

test('폰 폭이면 세로 영상 — 기본 경로가 안 바뀐다', () => {
  setFlag(true);
  wideScreen = false;
  const { container } = render(<StageBackdrop theme="nature" scene={1} />);
  expect(video(container)!.getAttribute('src')).toBe('/assets/scenes/nature-1.mp4');
});

/**
 * 🔴 [되돌림 2026-10-07] **무대는 켜고 영상만 끈다** — 편집장 「q1에서 영상으로 바꾼 거 그냥
 *    기존 그림으로 다시 돌아간다」.
 *
 * `VITE_LIVING_STAGE` 를 끄는 것으로 되돌리면 **무대 개편 전체**(말풍선 규격·고른 카드 보드·
 * 밀리)가 같이 사라진다. 그래서 영상 층에만 전용 스위치를 두고 기본을 OFF 로 했다.
 *
 * 이 테스트가 지키는 것 둘:
 *   ① 무대가 켜져 있어도 영상 스위치가 꺼졌으면 `<video>` 가 **아예 없다**
 *      (CSS 로 숨기기만 하면 영상 대역폭은 그대로 나간다 — 기존 계약 ④와 같은 규율)
 *   ② 그래도 **배경 그림은 그대로 선다** — 「되돌아간다」가 「배경이 사라진다」가 되면 안 된다
 */
test('🔴 [되돌림] 무대 ON + 영상 OFF — video 는 없고 배경 그림은 남는다', () => {
  flagOn = true;
  videoFlagOn = false;
  const { container } = render(<StageBackdrop theme="nature" scene={1} />);
  expect(container.querySelector('video'), '영상 스위치가 꺼졌는데 video 가 섰다 — 되돌림이 안 먹었다')
    .toBeNull();
  expect(container.querySelector('img'), '배경 그림이 사라졌다 — 되돌림이 배경까지 걷어냈다')
    .not.toBeNull();
});

/**
 * [2026-10-11 편집장 실기 «4단계 고르고 15분 채팅 시작할 때 밝은 화면이 잠깐 보인다»]
 * 퀘스트는 밤하늘인데, 배경 그림이 받아지기 전엔 그 아래 크림색 그라데이션(`via-background`)이
 * 그대로 드러나 «어두움 → 밝음 → 숲»으로 번쩍였다. 첫 그림이 뜰 때까지 밤 장막이 덮는다.
 */
test('첫 배경 그림이 로드되기 전엔 밤 장막이 덮고, 로드되면 걷힌다', () => {
  const { container } = render(<StageBackdrop theme="magic" scene={5} />);
  const curtain = container.querySelector('[data-stage-curtain]') as HTMLElement | null;
  expect(curtain).not.toBeNull();
  expect(curtain!.style.opacity).toBe('1');
  const img = container.querySelector('img') as HTMLImageElement;
  act(() => { img.dispatchEvent(new Event('load')); });
  expect(curtain!.style.opacity).toBe('0');
});

test('그림이 실패해도 장막이 영영 남지 않는다 — 실패하면 걷혀 테마 색이 받는다', () => {
  const { container } = render(<StageBackdrop theme="magic" scene={5} />);
  const curtain = container.querySelector('[data-stage-curtain]') as HTMLElement;
  const img = container.querySelector('img') as HTMLImageElement;
  act(() => { img.dispatchEvent(new Event('error')); });
  expect(curtain.style.opacity).toBe('0');
});
