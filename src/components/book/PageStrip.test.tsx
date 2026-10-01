import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { PageStrip } from './PageStrip';

afterEach(() => cleanup());

/**
 * ⚠️ jsdom엔 scrollIntoView가 없다 — 있는 척만 시킨다. 이 컴포넌트의 계약은 "어느 칸을
 *    가운데로 데려오나"가 아니라 "어느 칸을 탭하면 어디로 가나"라, 스크롤은 관심사가 아니다.
 */
Element.prototype.scrollIntoView = vi.fn();

const PAGES = Array.from({ length: 20 }, (_, i) => ({
  number: i + 1,
  imageUrl: i < 4 ? `https://img/${i + 1}.webp` : undefined,
}));

function props(overrides: Record<string, unknown> = {}) {
  return {
    currentPage: 2,
    storyPageCount: 20,
    freePreviewPages: 4,
    hasPaid: false,
    pages: PAGES,
    coverImageUrl: 'https://img/cover.webp',
    appendixCount: 5,
    appendixEntry: 21,
    freeAppendixSlots: 1,
    onJump: vi.fn(),
    ...overrides,
  };
}

const tabs = (c: HTMLElement) => Array.from(c.querySelectorAll<HTMLElement>('[role="tab"]'));
const byLabel = (c: HTMLElement, label: string) => {
  const el = c.querySelector<HTMLElement>(`[aria-label="${label}"]`);
  if (!el) throw new Error(`"${label}" 칸을 못 찾았다 — 구조가 바뀌었다`);
  return el;
};

/* ── 칸 구성 ─────────────────────────────────────────────── */

test('미결제는 8칸으로 접힌다 — 자물쇠 벽 대신 접힌 칸 하나', () => {
  const { container } = render(<PageStrip {...props()} />);
  expect(tabs(container)).toHaveLength(8);
});

test('결제자는 26칸이 전부 펼쳐진다', () => {
  const { container } = render(<PageStrip {...props({ hasPaid: true })} />);
  expect(tabs(container)).toHaveLength(26);
});

test('접힌 잠금 칸이 남은 장수를 라벨로 말한다 — 안내 텍스트 줄의 대체물', () => {
  const { container } = render(<PageStrip {...props()} />);
  expect(byLabel(container, '잠긴 16장 — 열어보기')).toBeTruthy();
  expect(byLabel(container, '잠긴 낱말놀이 4개 — 열어보기')).toBeTruthy();
});

/* ── 이동 ───────────────────────────────────────────────── */

test('열린 쪽을 탭하면 그 쪽으로 간다', () => {
  const onJump = vi.fn();
  const { container } = render(<PageStrip {...props({ onJump })} />);
  fireEvent.click(byLabel(container, '3쪽'));
  expect(onJump).toHaveBeenCalledWith(3);
});

test('표지 칸은 0쪽으로 간다', () => {
  const onJump = vi.fn();
  const { container } = render(<PageStrip {...props({ onJump })} />);
  fireEvent.click(byLabel(container, '표지'));
  expect(onJump).toHaveBeenCalledWith(0);
});

test('접힌 잠금 칸은 본문 깊숙이가 아니라 CTA 게이트 쪽으로 보낸다', () => {
  const onJump = vi.fn();
  const { container } = render(<PageStrip {...props({ onJump })} />);
  fireEvent.click(byLabel(container, '잠긴 16장 — 열어보기'));
  expect(onJump).toHaveBeenCalledWith(5);
});

test('무료 낱말놀이 칸은 실제로 부록 첫 쪽으로 이동한다 — 잠금 밖이다', () => {
  const onJump = vi.fn();
  const { container } = render(<PageStrip {...props({ onJump })} />);
  fireEvent.click(byLabel(container, '낱말놀이 1번째'));
  expect(onJump).toHaveBeenCalledWith(21);
});

/**
 * 🔴 **잠긴 낱말놀이 칸도 그 자리로 간다**(편집장 지시 2026-08-14 — 결정 A-1의 뒤집기).
 *    A-1은 "잠긴 곳으로 밀어넣으면 막다른 길"이라 안내 팝업을 열게 했는데, 그 뒤 잠긴 쪽이
 *    낱말 다섯 + 장별 데모 + 결제 버튼을 가진 **완성된 CTA 화면**이 되면서 전제가 사라졌다.
 *    ⚠️ 목적지는 **첫 잠긴 슬롯**이다 — 무료 슬롯(21) 다음 쪽. 게이트(5)로 되돌리면 안 된다.
 */
test('잠긴 낱말놀이 칸은 첫 잠긴 장으로 데려간다 — 그 쪽이 곧 CTA다', () => {
  const onJump = vi.fn();
  const { container } = render(<PageStrip {...props({ onJump })} />);
  fireEvent.click(byLabel(container, '잠긴 낱말놀이 4개 — 열어보기'));
  expect(onJump).toHaveBeenCalledWith(22);
});

/* ── 현재 칸 · 키보드 ────────────────────────────────────── */

test('현재 칸만 탭 정지점이다 — 26칸이 키보드를 막지 않는다', () => {
  const { container } = render(<PageStrip {...props({ hasPaid: true, currentPage: 7 })} />);
  const focusable = tabs(container).filter((t) => t.getAttribute('tabindex') === '0');
  expect(focusable).toHaveLength(1);
  expect(focusable[0].getAttribute('aria-label')).toBe('7쪽');
  expect(focusable[0].getAttribute('aria-selected')).toBe('true');
});

test('미결제가 CTA 게이트 쪽에 서면 접힌 잠금 칸이 현재 칸이 된다', () => {
  const { container } = render(<PageStrip {...props({ currentPage: 5 })} />);
  expect(byLabel(container, '잠긴 16장 — 열어보기').getAttribute('aria-selected')).toBe('true');
});

test('→ 키가 다음 칸으로 이동시킨다', () => {
  const onJump = vi.fn();
  const { container } = render(<PageStrip {...props({ onJump, hasPaid: true, currentPage: 7 })} />);
  fireEvent.keyDown(container.querySelector('[role="tablist"]')!, { key: 'ArrowRight' });
  expect(onJump).toHaveBeenCalledWith(8);
});

test('← 키가 이전 칸으로 이동시킨다', () => {
  const onJump = vi.fn();
  const { container } = render(<PageStrip {...props({ onJump, hasPaid: true, currentPage: 7 })} />);
  fireEvent.keyDown(container.querySelector('[role="tablist"]')!, { key: 'ArrowLeft' });
  expect(onJump).toHaveBeenCalledWith(6);
});

test('양 끝에서 화살표는 아무 일도 하지 않는다 — 목록 밖으로 안 샌다', () => {
  const onJump = vi.fn();
  const { container } = render(<PageStrip {...props({ onJump, currentPage: 0 })} />);
  fireEvent.keyDown(container.querySelector('[role="tablist"]')!, { key: 'ArrowLeft' });
  expect(onJump).not.toHaveBeenCalled();
});

/* ── 칸의 얼굴 ───────────────────────────────────────────── */

test('그려진 쪽은 그림을, 아직 안 그려진 쪽은 빈 칸을 보여준다 — 이게 삽화 진행 표시다', () => {
  const { container } = render(<PageStrip {...props({ hasPaid: true })} />);
  // 무료 4장 + 표지 = 그림 5개. 나머지 16쪽은 빈 칸.
  expect(container.querySelectorAll('img')).toHaveLength(5);
});

test('부록이 없으면 낱말놀이 칸 자체가 안 생긴다', () => {
  const { container } = render(<PageStrip {...props({ appendixCount: 0, appendixEntry: undefined })} />);
  expect(container.querySelector('[aria-label^="낱말놀이"]')).toBeNull();
  expect(container.querySelector('[aria-label^="잠긴 낱말놀이"]')).toBeNull();
});

/* ── 토론 칸 (「속마음 질문 2 + 낱말놀이 2」 · 스펙 §13.1 순서 역전) ────────────── */

/** 결제본 + 뒤장 4칸(속마음 질문 2 + 낱말놀이 2). 토론은 결제본에만 붙으므로 미결제 픽스처를 쓰지 않는다. */
const talkProps = (overrides: Record<string, unknown> = {}) =>
  props({ hasPaid: true, storyPageCount: 10, freePreviewPages: 10, appendixCount: 2, appendixEntry: 11, talkCount: 2, ...overrides });

test('뒤장 4칸 = 「속마음 질문」 1·2 → 낱말놀이 3·4 — 번호가 이어진다', () => {
  const { container } = render(<PageStrip {...talkProps()} />);
  // 표지 + 본문 10 + 뒤장 4 = 15칸. 뒤장 총수는 종전과 같다.
  expect(tabs(container)).toHaveLength(15);
  expect(tabs(container).slice(-4).map((t) => t.getAttribute('aria-label'))).toEqual([
    '속마음 질문 1번째', '속마음 질문 2번째', '낱말놀이 3번째', '낱말놀이 4번째',
  ]);
});

/** 토론 쪽 번호(11·12)·낱말놀이 쪽(13·14) 모두 본문 무료 경계보다 크다 — 게이트로 접히면 안 된다. */
test('뒤장 칸을 탭하면 그 쪽으로 간다 — CTA 게이트로 되돌리지 않는다', () => {
  const onJump = vi.fn();
  const { container } = render(<PageStrip {...talkProps({ onJump })} />);
  fireEvent.click(byLabel(container, '속마음 질문 1번째'));
  expect(onJump).toHaveBeenCalledWith(11);
  fireEvent.click(byLabel(container, '속마음 질문 2번째'));
  expect(onJump).toHaveBeenCalledWith(12);
  /* 🔴 낱말놀이가 **13**이다 — 순서 역전의 핵심. 11을 돌려주면 아이가 누른 칸이 아닌
     속마음 질문으로 날아간다(`buildStrip`의 `+ talkCount`가 빠진 모양). */
  fireEvent.click(byLabel(container, '낱말놀이 3번째'));
  expect(onJump).toHaveBeenCalledWith(13);
  fireEvent.click(byLabel(container, '낱말놀이 4번째'));
  expect(onJump).toHaveBeenCalledWith(14);
});

test('뒤장 쪽에 서 있으면 그 칸이 현재 칸이다 — 앞 칸이 눌려 있지 않다', () => {
  const { container } = render(<PageStrip {...talkProps({ currentPage: 12 })} />);
  expect(byLabel(container, '속마음 질문 2번째').getAttribute('aria-selected')).toBe('true');
  expect(byLabel(container, '속마음 질문 1번째').getAttribute('aria-selected')).toBe('false');
  expect(byLabel(container, '낱말놀이 3번째').getAttribute('aria-selected')).toBe('false');
  cleanup();
  const later = render(<PageStrip {...talkProps({ currentPage: 14 })} />);
  expect(byLabel(later.container, '낱말놀이 4번째').getAttribute('aria-selected')).toBe('true');
  expect(byLabel(later.container, '낱말놀이 3번째').getAttribute('aria-selected')).toBe('false');
});

/** 🔴 플래그 OFF = 무변경. `talkCount`를 안 주면 칸도 라벨도 오늘과 같다. */
test('talkCount가 없으면 토론 칸이 없고 종전 낱말놀이 4칸 그대로다', () => {
  const { container } = render(<PageStrip {...props({ hasPaid: true, appendixCount: 4, appendixEntry: 21 })} />);
  expect(container.querySelector('[aria-label^="속마음 질문"]')).toBeNull();
  expect(tabs(container).slice(-4).map((t) => t.getAttribute('aria-label'))).toEqual([
    '낱말놀이 1번째', '낱말놀이 2번째', '낱말놀이 3번째', '낱말놀이 4번째',
  ]);
});

/* ── 뒤장 핀(오른쪽 끝 고정 칸) — 두 플래그 상태 ───────────── */

/**
 * 핀은 **스트립이 넘칠 때 + 뒤장 첫 칸이 화면 밖일 때**만 뜬다. jsdom은 레이아웃이 0이라
 * 두 조건이 영영 false다 — 그래서 레이아웃만 흉내 낸다(핀의 **존재·문구·목적지**가 이 테스트의
 * 관심사이고, 「언제 뜨나」의 판정은 브라우저 실측이 한다 — `vitestSetup.ts` 머리말과 같은 입장).
 *
 * 🔴 이 테스트가 막는 회귀: §11이 하루 동안 뒤장 4칸을 전부 토론으로 만들었을 때, 핀 후보가
 *    `appendix` 칸뿐이던 종전 조건에서는 **핀이 통째로 사라졌다**(뒤장 단축 경로 상실).
 *    그 넓힌 조건을 **그대로 둔 덕에** §13.1(순서 역전)에서도 핀이 산다 — 아래 세 테스트가
 *    「라이브 2+2(첫 칸 = 토론)」·「낱말놀이 0칸(토론만)」·「플래그 OFF(낱말놀이 4칸)」를 모두 잰다.
 */
function fakeLayout() {
  const saved = [
    ['scrollWidth', Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollWidth')],
    ['clientWidth', Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')],
    ['getBoundingClientRect', Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'getBoundingClientRect')],
  ] as const;
  Object.defineProperty(HTMLElement.prototype, 'scrollWidth', { configurable: true, get: () => 1000 });
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 300 });
  Object.defineProperty(HTMLElement.prototype, 'getBoundingClientRect', {
    configurable: true,
    // 뒤장 첫 칸만 스크롤러(0~300) 오른쪽 밖에 둔다 → `appendixOffscreen` true.
    value: function fake(this: HTMLElement) {
      const off = this.hasAttribute?.('data-appendix-first');
      const box = off ? { left: 900, width: 44 } : { left: 0, width: 300 };
      return { ...box, right: box.left + box.width, top: 0, bottom: 44, height: 44, x: box.left, y: 0, toJSON() {} } as DOMRect;
    },
  });
  return () => {
    for (const [key, desc] of saved) {
      if (desc) Object.defineProperty(HTMLElement.prototype, key, desc);
      else delete (HTMLElement.prototype as unknown as Record<string, unknown>)[key];
    }
  };
}

/** 🔴 앞칸이 **0개**인 구성(토론만) — fix round 1이 고친 바로 그 회귀를 잰다. */
test('(앞칸 0) 핀이 살아 있고 「속마음 질문으로 가기」라고 말한다 — 누르면 뒤장 첫 쪽(11)으로', () => {
  const restore = fakeLayout();
  try {
    const onJump = vi.fn();
    const { container } = render(<PageStrip {...talkProps({ appendixCount: 0, talkCount: 4, onJump })} />);
    const pin = container.querySelector<HTMLElement>('[aria-label="속마음 질문으로 가기"]');
    expect(pin, '뒤장 핀이 사라졌다 — 낱말놀이 칸만 후보로 보고 있다(fix round 1 회귀)').toBeTruthy();
    expect(container.querySelector('[aria-label="낱말놀이로 가기"]')).toBeNull();
    expect(pin!.getAttribute('aria-hidden')).toBe('false');
    fireEvent.click(pin!);
    expect(onJump).toHaveBeenCalledWith(11);
  } finally {
    restore();
  }
});

test('(OFF) 핀 문구·목적지가 종전 그대로다 — 「낱말놀이로 가기」 → 첫 낱말놀이 쪽(21)', () => {
  const restore = fakeLayout();
  try {
    const onJump = vi.fn();
    const { container } = render(<PageStrip {...props({ onJump })} />);
    const pin = container.querySelector<HTMLElement>('[aria-label="낱말놀이로 가기"]');
    expect(pin, 'OFF 경로의 핀이 사라졌다 — 플래그 OFF는 무변경이어야 한다').toBeTruthy();
    expect(container.querySelector('[aria-label="속마음 질문으로 가기"]')).toBeNull();
    fireEvent.click(pin!);
    expect(onJump).toHaveBeenCalledWith(21);
  } finally {
    restore();
  }
});

/**
 * 🔴 **라이브 ON 구성**(속마음 질문 2 + 낱말놀이 2) — §13.1로 뒤장 첫 칸이 **토론**이 되면서
 *    핀 문구도 그쪽을 말한다. 문구를 칸의 종류에서 읽는 로직(fix round 1)이 **두 번째로** 값을
 *    한 자리다 — 그 로직이 없으면 여기서 핀이 「낱말놀이로 가기」라 말하면서 11쪽(속마음 질문)
 *    으로 데려가 가리키는 곳과 말이 어긋난다.
 */
test('(ON 라이브) 핀은 뒤장 첫 칸을 말한다 — 「속마음 질문으로 가기」 → 11쪽', () => {
  const restore = fakeLayout();
  try {
    const onJump = vi.fn();
    const { container } = render(<PageStrip {...talkProps({ onJump })} />);
    const pin = container.querySelector<HTMLElement>('[aria-label="속마음 질문으로 가기"]');
    expect(pin, '라이브 ON의 뒤장 첫 칸은 토론 칸이다 — 핀이 그 종류를 못 읽고 있다').toBeTruthy();
    expect(container.querySelector('[aria-label="낱말놀이로 가기"]')).toBeNull();
    fireEvent.click(pin!);
    expect(onJump).toHaveBeenCalledWith(11);
  } finally {
    restore();
  }
});

test('본문 15장으로 바뀌어도 같은 컴포넌트가 성립한다 — 상수 결합 0', () => {
  const { container } = render(
    <PageStrip {...props({ storyPageCount: 15, freePreviewPages: 3, appendixEntry: 16 })} />,
  );
  expect(byLabel(container, '잠긴 12장 — 열어보기')).toBeTruthy();
  expect(tabs(container)).toHaveLength(7); // 표지 + 3 + 접힌본문 + 부록1 + 접힌부록
});
