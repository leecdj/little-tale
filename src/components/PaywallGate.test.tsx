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
const SHOTS = [
  { page: 1, url: '/a.webp' },
  { page: 2, url: '/b.webp' },
  { page: 3, url: '/c.webp' },
];

afterEach(cleanup);

// ── 전이 1: 미결제 → 페이월이 실제로 무언가를 보여준다 ─────────────────────────
test('미결제 구간: 받은 그림 + 남은 장수를 보여준다', () => {
  render(
    <LockedPagesTeaser
      freePages={FREE_PREVIEW_PAGES}
      totalPages={STORYBOOK_PAGE_COUNT}
      freeShots={SHOTS}
    />,
  );
  const locked = STORYBOOK_PAGE_COUNT - FREE_PREVIEW_PAGES;
  expect(screen.getByText(`+${locked}`)).toBeTruthy();
  expect(screen.getAllByRole('img').length).toBe(SHOTS.length);
});

/**
 * 🔴 회귀 가드 — 예전엔 alt가 배열 인덱스(`i + 1`쪽)였다.
 *
 * 목록은 **그림이 도착한 쪽만** 담는다. 무료 3·4쪽은 도달 기반 생성이라 순서가 뒤집힐 수
 * 있고(`previewLazyImages.ts`), 한 쪽만 실패해도 구멍이 난다. 그러면 인덱스는 쪽번호가
 * 아니게 되고, 화면은 **3쪽 그림을 "2쪽"이라고 읽어 준다.**
 * 인덱스를 다시 쓰면 이 테스트만 깨진다(음성 대조).
 */
test('쪽이 건너뛰어져 도착해도 alt가 진짜 쪽번호를 말한다 — 인덱스가 아니다', () => {
  render(
    <LockedPagesTeaser
      freePages={FREE_PREVIEW_PAGES}
      totalPages={STORYBOOK_PAGE_COUNT}
      // 2쪽이 아직 안 왔다 — 인덱스 기준이면 3쪽 그림이 "2쪽"으로 읽힌다
      freeShots={[{ page: 1, url: '/a.webp' }, { page: 3, url: '/c.webp' }]}
    />,
  );
  expect(screen.getByAltText('이미 받은 1쪽 그림')).toBeTruthy();
  expect(screen.getByAltText('이미 받은 3쪽 그림')).toBeTruthy();
  expect(screen.queryByAltText('이미 받은 2쪽 그림')).toBeNull();
});

/**
 * 같은 쪽을 재시도하면 URL이 바뀐다. key가 URL이던 때는 그때마다 타일이 remount돼
 * 등장 모션(animate-pop)이 그 칸만 다시 튀었다. key가 쪽번호면 src만 갈린다.
 */
test('같은 쪽의 URL이 바뀌어도 타일이 remount되지 않는다 (key = 쪽번호)', () => {
  const { rerender, container } = render(
    <LockedPagesTeaser
      freePages={FREE_PREVIEW_PAGES}
      totalPages={STORYBOOK_PAGE_COUNT}
      freeShots={[{ page: 1, url: '/old.webp' }]}
    />,
  );
  const before = container.querySelector('img')?.parentElement;
  rerender(
    <LockedPagesTeaser
      freePages={FREE_PREVIEW_PAGES}
      totalPages={STORYBOOK_PAGE_COUNT}
      freeShots={[{ page: 1, url: '/new.webp' }]}
    />,
  );
  const after = container.querySelector('img')?.parentElement;
  expect(after).toBe(before); // 같은 DOM 노드 = remount 없음
  expect(container.querySelector('img')?.getAttribute('src')).toBe('/new.webp');
});

// ── 전이 2: 결제 후 해금 → 페이월 잔재가 0이어야 한다 ──────────────────────────
test('결제 후(잠긴 장 0): 티저를 아예 그리지 않는다', () => {
  const { container } = render(
    <LockedPagesTeaser
      freePages={STORYBOOK_PAGE_COUNT}
      totalPages={STORYBOOK_PAGE_COUNT}
      freeShots={SHOTS}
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
      freeShots={[]}
    />,
  );
  expect(container.firstChild).toBeNull();
});

test('삽화 URL이 전부 빈 문자열이어도 숨긴다 (falsy 필터가 살아 있는가)', () => {
  const { container } = render(
    <LockedPagesTeaser
      freePages={FREE_PREVIEW_PAGES}
      totalPages={STORYBOOK_PAGE_COUNT}
      freeShots={[{ page: 1, url: '' }, { page: 2, url: '' }, { page: 3, url: '' }]}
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
      freeShots={SHOTS}
    />,
  );
  const cta = screen.getByRole('button');
  // 하드코딩 금지 — 상수를 바꾸면 버튼도 따라 바뀌어야 한다(둘이 갈라지면 이 단언이 깨진다).
  expect(cta.textContent).toContain(DIGITAL_PRICE_LABEL);
});

// ─── MON-P0-001: 페이월 화자는 부모다 ─────────────────────────────────
// 왜 테스트인가: 아이 호칭·캐릭터 아바타·말풍선은 "전환에 좋아 보여서" 되살아나기 쉽다.
// 되살아나도 화면은 멀쩡해 보이므로 사람 눈으로는 회귀를 못 잡는다.
// 근거: docs/audits/2026-07-31-monetization.md MON-P0-001 (AI Act Art.5(1)(b) pester-power)

test('페이월은 아이를 호명하지 않는다 (in-world 호칭 0)', () => {
  render(
    <PaywallCtaPanel
      authorName="지우"
      storyTitle="구름 위의 토끼"
      freePages={FREE_PREVIEW_PAGES}
      totalPages={STORYBOOK_PAGE_COUNT}
      freeShots={SHOTS}
    />,
  );
  // "작가님"은 챗에서 아이를 부르던 in-world 호칭 — 페이월로 새어들면 화자가 캐릭터가 된다
  expect(screen.queryByText(/작가님/)).toBeNull();
  // 권유형 어미로 아이에게 같이 가자고 말하지 않는다
  expect(screen.queryByText(/함께 확인해요/)).toBeNull();
});

test('페이월에 캐릭터 초상이 없다 (화자 신호 0)', () => {
  render(
    <PaywallCtaPanel
      authorName="지우"
      storyTitle="구름 위의 토끼"
      freePages={FREE_PREVIEW_PAGES}
      totalPages={STORYBOOK_PAGE_COUNT}
      freeShots={SHOTS}
    />,
  );
  expect(screen.queryByAltText(/초상/)).toBeNull();
});

test('페이월 CTA는 부모 어휘를 쓴다 (결제 시트 타이틀과 통일)', () => {
  render(
    <PaywallCtaPanel
      freePages={FREE_PREVIEW_PAGES}
      totalPages={STORYBOOK_PAGE_COUNT}
      freeShots={SHOTS}
    />,
  );
  const cta = screen.getByRole('button');
  expect(cta.textContent).toContain('전체 동화책 받기');
  // "읽어주기"는 아이가 조르는 말로도 읽힌다
  expect(cta.textContent).not.toContain('읽어주기');
});

// ── [Q3 페이월 Fix round 4] 레거시 CTA는 플래그를 아예 보지 않는다 ─────────────
// 왜 필요한가: round 3까지는 이 CTA 상수를 ChatPaywall과 공유해 플래그로 분기했다.
// `chatPaywallFlag.ts`가 못박은 켜는 순서(프런트 문구 먼저 → Edge 게이트 나중)가 만드는
// 창 동안은 문구 플래그가 ON이어도 이 화면(PaywallGate)은 여전히 "결제 즉시 책 전체 인도"
// 모델로 살아 있다 — 공유 상수였다면 그 창에서 이 버튼이 "끝까지 만들고 책 받기"를 잘못
// 보여줬을 것이다. 지금은 `PAYWALL_CTA_ACTION`이 플래그를 참조하지 않으므로, 플래그를
// 강제로 ON으로 목(mock)해도 이 버튼은 움직이면 안 된다 — 주장이 아니라 이 테스트가 증명한다.
//
// 🔴 [Fix round 5 · Finding 2 수정] 이 파일 3번째 줄이 `./PaywallGate`를 **정적** import한다.
// 그 시점에 `PaywallGate.tsx`→`paywallCopy.ts`→`chatPaywallFlag.ts`까지 전부 한 번
// 로드·캐시된다. 그 뒤 테스트 안에서 `vi.doMock` + `await import('./PaywallGate')`만
// 하면, 동적 import가 specifier 캐시를 그대로 재사용해 **이미 캐시된, mock 이전 인스턴스**를
// 돌려준다 — 목이 등록만 되고 한 번도 적용되지 않은 채 "그대로다"가 참이 되어, 이 테스트는
// 플래그를 진짜로 켜 본 적 없이 통과했다(독립 검수자가 격리 probe로 재현). `vi.resetModules()`
// 를 **doMock보다 먼저** 불러 캐시를 비워야, 그다음 doMock + 동적 import가 실제로 새
// 모듈 그래프를 만들고 그 안에서 mock이 적용된다.
import { vi, afterAll } from 'vitest';

afterAll(() => {
  vi.doUnmock('@/lib/chatPaywallFlag');
  vi.resetModules();
});

test('[Fix round 4] 문구 플래그를 ON으로 목해도 CTA는 그대로 "전체 동화책 받기"다', async () => {
  // 순서가 핵심이다 — resetModules로 캐시를 비운 뒤에 doMock을 등록해야, 뒤이은 동적
  // import가 파일 3번째 줄의 정적 import가 남긴 캐시가 아니라 mock이 적용된 새 인스턴스를 준다.
  vi.resetModules();
  vi.doMock('@/lib/chatPaywallFlag', () => ({ isChatPaywallCopyEnabled: () => true }));
  const { PaywallCtaPanel: PaywallCtaPanelWithFlagOn } = await import('./PaywallGate');
  render(
    <PaywallCtaPanelWithFlagOn
      freePages={FREE_PREVIEW_PAGES}
      totalPages={STORYBOOK_PAGE_COUNT}
      freeShots={SHOTS}
    />,
  );
  const cta = screen.getByRole('button');
  expect(cta.textContent).toContain('전체 동화책 받기');
  expect(cta.textContent).not.toContain('끝까지 만들고 책 받기');
});
