import { test, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { LockedPagesTeaser, PaywallCtaPanel } from './PaywallGate';
import { FREE_PREVIEW_PAGES, STORYBOOK_PAGE_COUNT } from '@/lib/storyConstants';
import { DIGITAL_PRICE_LABEL } from '@/lib/checkoutProduct';

/**
 * 결제 경계 회귀 가드.
 *
 * 왜 이게 1순위인가: 결제 퍼널 컴포넌트의 자동 커버리지 0%가 S2 사고의 대가였다(BACKLOG).
 * 여기서 고정하는 건 **문구가 아니라 경계**다 — 무엇을 보여주고 무엇을 안 보여주는가.
 *
 * ⚠️ 상수를 하드코딩하지 않는다. 무료 장수·총 장수·가격은 `storyConstants`·`checkoutProduct`가
 * 진실이고(커널 P1), 테스트가 숫자를 복제하면 상수를 바꿨을 때 **테스트만 옳고 제품이 틀린**
 * 상태가 된다.
 */
const SHOTS = ['/a.webp', '/b.webp', '/c.webp'];

afterEach(cleanup);

// ── 전이 1: 미결제 → 페이월이 실제로 무언가를 보여준다 ─────────────────────────
test('미결제 구간: 받은 그림 + 남은 장수를 보여준다', () => {
  render(
    <LockedPagesTeaser
      freePages={FREE_PREVIEW_PAGES}
      totalPages={STORYBOOK_PAGE_COUNT}
      freeShotUrls={SHOTS}
    />,
  );
  const locked = STORYBOOK_PAGE_COUNT - FREE_PREVIEW_PAGES;
  expect(screen.getByText(`+${locked}`)).toBeTruthy();
  expect(screen.getAllByRole('img').length).toBe(SHOTS.length);
});

// ── 전이 2: 결제 후 해금 → 페이월 잔재가 0이어야 한다 ──────────────────────────
test('결제 후(잠긴 장 0): 티저를 아예 그리지 않는다', () => {
  const { container } = render(
    <LockedPagesTeaser
      freePages={STORYBOOK_PAGE_COUNT}
      totalPages={STORYBOOK_PAGE_COUNT}
      freeShotUrls={SHOTS}
    />,
  );
  // 잠긴 게 없으면 "남은 N장"도 그림 스트립도 남으면 안 된다 — 산 책에 결제 잔재 0.
  expect(container.firstChild).toBeNull();
});

// ── 전이 3: 이미지 실패 폴백 → 없는 것을 지어내지 않는다 ────────────────────────
/**
 * 이 계약은 제품 결정이다(PaywallGate.tsx 주석): 예전 구현은 CSS 그라데이션으로 만든
 * **가짜 페이지 16장**을 블러로 깔았다. 돈 내기 직전에 내용 없는 사각형을 "네 책"이라
 * 보여주는 셈이었다. 그림이 하나도 없으면 **그리지 않는다**가 대체 결정이다.
 */
test('삽화 생성 실패·미완: 가짜로 채우지 않고 통째로 숨긴다', () => {
  const { container } = render(
    <LockedPagesTeaser
      freePages={FREE_PREVIEW_PAGES}
      totalPages={STORYBOOK_PAGE_COUNT}
      freeShotUrls={[]}
    />,
  );
  expect(container.firstChild).toBeNull();
});

test('삽화 URL이 전부 빈 문자열이어도 숨긴다 (falsy 필터가 살아 있는가)', () => {
  const { container } = render(
    <LockedPagesTeaser
      freePages={FREE_PREVIEW_PAGES}
      totalPages={STORYBOOK_PAGE_COUNT}
      freeShotUrls={['', '', '']}
    />,
  );
  expect(container.firstChild).toBeNull();
});

// ── CTA: 가격은 단일 소스에서 온다 ─────────────────────────────────────────────
test('결제 CTA: 가격 라벨이 checkoutProduct 단일 소스와 일치한다', () => {
  render(
    <PaywallCtaPanel
      freePages={FREE_PREVIEW_PAGES}
      totalPages={STORYBOOK_PAGE_COUNT}
      freeShotUrls={SHOTS}
    />,
  );
  const cta = screen.getByRole('button');
  // 하드코딩 금지 — 상수를 바꾸면 버튼도 따라 바뀌어야 한다(둘이 갈라지면 이 단언이 깨진다).
  expect(cta.textContent).toContain(DIGITAL_PRICE_LABEL);
});
